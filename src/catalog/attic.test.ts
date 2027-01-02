import { describe, expect, test } from 'vitest';
import { wallGeometry, ceilingGeometry } from '../scene/geometry';
import { areaUnder, atticOf, profile, roomUnder, tallAreas } from '../model/attic';
import { addFloor, emptyHome } from '../model/home';
import { addOpening, addRectangle, edit, patch } from '../model/operations';
import { parseHome } from '../model/parse';
import { roofFaces, roofOf } from '../model/roof';
import { roomShapes, topology } from '../model/topology';
import type { Design, Home, Slope } from '../model/types';
import { checkFloor } from './check';
import { checkPower, wireRoom } from './electrical';
import { furnishRoom, ROOM_KINDS, type RoomKind } from './furnish';
import { itemType } from './furniture';
import { clearKitchen, planKitchens } from './kitchen';
import { openingAt, openingPreset } from './openings';
import { ceilingAt, createItem, headroom, placeItem, shapeRoof, slopeCeilings } from './placing';
import { quantities } from './quantities';

const SLOPE: Slope = { type: 'gable', pitch: 45, knee: 1 };
const home = (w = 6, d = 5, slope: Partial<Slope> | null = {}): Home => {
  const h = emptyHome();
  const floor = addRectangle(h.floors[0]!, { x: 0, y: 0 }, { x: w, y: d });
  return slopeCeilings({ ...h, floors: [floor] }, slope ? { ...SLOPE, ...slope } : undefined);
};
const top = (h: Home) => h.floors.at(-1)!;
const inner = (d: Design) => {
  const ys = roomShapes(d)[0]!.outer.map((p) => p.y);
  const half = Object.values(d.walls)[0]!.thickness / 2;
  return [Math.min(...ys) + half, Math.max(...ys) - half] as const;
};

describe('a ceiling under the roof', () => {
  test('starts at the given height and rises to the level part', () => {
    const d = top(home());
    const [y0, y1] = inner(d);
    expect(ceilingAt(d, { x: 3, y: y0 + 0.01 })).toBeCloseTo(1.01, 2);
    expect(ceilingAt(d, { x: 3, y: y1 - 0.5 })).toBeCloseTo(1.5, 2);
    expect(ceilingAt(d, { x: 3, y: 2.5 })).toBe(2.7);
    expect(ceilingAt(top(home(6, 5, null)), { x: 3, y: 0.3 })).toBe(2.7);
  });

  test('slopes from one side, and turns', () => {
    const at = (turn: number) =>
      [
        [3, 0.3],
        [5.7, 2.5],
        [3, 4.7],
        [0.3, 2.5],
      ].map(([x, y]) => ceilingAt(top(home(6, 5, { type: 'shed', turn })), { x: x!, y: y! }));
    for (const turn of [0, 1, 2, 3]) {
      expect(at(turn).findIndex((h) => h < 1.3)).toBe(turn);
      expect(at(turn).filter((h) => h < 1.3)).toHaveLength(1);
    }
  });

  test.each(['gable', 'hip', 'shed'] as const)('meets the walls below a %s roof', (type) => {
    let d = addRectangle(emptyHome().floors[0]!, { x: 0, y: 0 }, { x: 8, y: 4 });
    d = { ...addRectangle(d, { x: 0, y: 4 }, { x: 3, y: 9 }), slope: { ...SLOPE, type } };
    const attic = atticOf(d)!;
    for (const { outer, holes } of roomShapes(d)) {
      const position = ceilingGeometry([outer, ...holes], 2.7, attic).getAttribute('position');
      for (let i = 0; i < position.count; i++) {
        const p = { x: position.getX(i), y: position.getZ(i) };
        // Where roofs meet in a step, either height is right.
        const near = [-1, 1].flatMap((a) =>
          [-1, 1].map((b) => attic.height({ x: p.x + a * 1e-3, y: p.y + b * 1e-3 })),
        );
        const y = position.getY(i);
        expect(y).toBeGreaterThan(Math.min(2.7, ...near) - 0.01);
        expect(y).toBeLessThan(Math.min(2.7, Math.max(...near)) + 0.01);
      }
    }
    for (const w of Object.values(d.walls)) {
      const cut = (a: { x: number; y: number }, b: { x: number; y: number }) =>
        profile(attic, a, b, w.height);
      const [a, b] = [d.points[w.a]!, d.points[w.b]!];
      const g = wallGeometry(a, b, topology(d).outlines[w.id]!, w.height, [], [true, true], cut);
      const position = g.getAttribute('position');
      for (let i = 0; i < position.count; i++) {
        expect(Number.isFinite(position.getY(i))).toBe(true);
        expect(position.getY(i)).toBeLessThan(w.height + 1e-6);
      }
    }
  });

  test('gives the area that is high enough, and the area to paint', () => {
    const d = top(home());
    const [y0, y1] = inner(d);
    const under = roomUnder(d, roomShapes(d)[0]!.room.id, 2.7)!;
    expect(under.tall).toBeCloseTo((y1 - y0 - 2) / (y1 - y0), 1.5);
    expect(under.surface).toBeCloseTo((y1 - y0 + 3.4 * (Math.SQRT2 - 1)) / (y1 - y0), 1);
    expect(tallAreas(d)).toHaveLength(1);
    const wall = areaUnder(profile(atticOf(d)!, { x: 0.1, y: y0 }, { x: 0.1, y: y1 }, 2.7));
    expect(wall).toBeCloseTo((y1 - y0) * 2.7 - 1.7 * 1.7, 3);
    const walls = (h: Home) =>
      quantities(h)
        .filter((l) => l.group === 'Walls and ceilings')
        .reduce((sum, l) => sum + l.quantity, 0);
    expect(walls(home())).toBeLessThan(walls(home(6, 5, null)));
  });

  test('follows the roof, is saved, and ends when a floor is added', () => {
    const h = shapeRoof(home(), { pitch: 30, type: 'hip' });
    expect(top(h).slope).toMatchObject({ pitch: 30, type: 'hip', knee: 1 });
    expect(roofOf(h)).toMatchObject({ pitch: 30, type: 'hip' });
    expect(parseHome(JSON.stringify(h)).floors[0]!.slope).toEqual(
      JSON.parse(JSON.stringify(top(h).slope)),
    );
    expect(top(shapeRoof(h, { type: 'flat' })).slope).toBeUndefined();
    expect(addFloor(h).floors.map((f) => f.slope)).toEqual([undefined, undefined]);
  });

  test('lamps hang from it, and roof windows lie in it', () => {
    const h = home(6, 5, null);
    const put = (d: Design, id: string, x: number, y: number) => {
      const item = placeItem(d, createItem(itemType(id)!), { x, y }, 0);
      return edit(d, (draft) => void (draft.items[item.id] = item));
    };
    const level = put(put(top(h), 'pendant', 3, 1), 'roof-window', 3, 4.1);
    const d = top(slopeCeilings({ ...h, floors: [level] }, SLOPE));
    const [lamp, window] = Object.values(d.items);
    expect(lamp!.elevation + lamp!.height).toBeCloseTo(headroom(d, lamp!), 5);
    expect(window!.elevation).toBeCloseTo(ceilingAt(d, window!), 5);
    // Its front is downhill, towards the wall at the bottom.
    expect(Math.cos(window!.rotation)).toBeCloseTo(1, 5);
    const open = (kind: string) =>
      roofFaces(d, roofOf(h)).filter((f) => f.kind === kind && f.holes?.length);
    expect(open('cover')).toHaveLength(1);
    expect(open('trim')).toHaveLength(1);
  });
});

describe.each([
  { type: 'gable', knee: 1, pitch: 40 },
  { type: 'shed', knee: 1.2, pitch: 30 },
] as Slope[])('rooms under a $type roof', (slope) => {
  const empty = () => {
    let h = home(5, 4.8, slope);
    let d = top(h);
    d = addOpening(d, openingAt(d, openingPreset('panel'), { x: 4.95, y: 2.9 }, 0.5)!);
    h = { ...h, floors: [d] };
    return { h, d, id: Object.keys(d.rooms)[0]! };
  };
  const ours = (h: Home, d: Design) =>
    checkFloor({ ...h, floors: [d] }, d)
      .filter((i) => i.level === 'problem')
      .map((i) => `${i.title}: ${i.text('metric')}`);

  test.each(Object.keys(ROOM_KINDS) as RoomKind[])('%s: everything fits', (kind) => {
    const { h, d, id } = empty();
    const named = patch(d, 'rooms', id, { name: ROOM_KINDS[kind] });
    const next = wireRoom(furnishRoom(named, id, kind), id);
    expect(Object.keys(next.items).length).toBeGreaterThan(3);
    expect(ours(h, next)).toEqual([]);
    expect(checkPower(next)[0]!.sockets).toBeGreaterThan(0);
  });

  test('a kitchen stands where people can', () => {
    const { h, d, id } = empty();
    const plans = planKitchens(clearKitchen(d, id), id, 'line', {
      uppers: true,
      dishwasher: false,
      pantry: false,
      island: false,
    });
    expect(plans.length).toBeGreaterThan(0);
    for (const plan of plans) {
      const next = edit(d, (draft) => {
        for (const item of plan.items) draft.items[item.id] = item;
      });
      expect(ours(h, next)).toEqual([]);
      expect(
        checkFloor({ ...h, floors: [next] }, next).filter((i) => /upright/.test(i.title)),
      ).toEqual([]);
    }
  });
});

test('a door that is higher than the ceiling is a problem', () => {
  const d = top(home());
  const next = addOpening(d, openingAt(d, openingPreset('panel'), { x: 3, y: 0.05 }, 0.5)!);
  const titles = checkFloor({ ...home(), floors: [next] }, next).map((i) => i.title);
  expect(titles).toContain('A door reaches into the sloping ceiling');
});

test('a roof window has to lie in the slope', () => {
  const titles = (h: Home, y: number) => {
    const d = top(h);
    const item = placeItem(d, createItem(itemType('roof-window')!), { x: 3, y }, 0);
    const next = { ...d, items: { [item.id]: item } };
    return checkFloor({ ...h, floors: [next] }, next).filter((i) => /roof window/.test(i.title));
  };
  expect(titles(home(), 0.9)).toHaveLength(0);
  expect(titles(home(), 2.5)).toHaveLength(1);
  expect(titles(home(6, 5, null), 0.9)).toHaveLength(1);
  expect(titles(shapeRoof(home(6, 5, null), { type: 'flat' }), 0.9)).toHaveLength(0);
});
