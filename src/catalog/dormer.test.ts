import { describe, expect, test } from 'vitest';
import { atticOf, facets, profile, roomUnder, tallAreas } from '../model/attic';
import { DORMERS, dormersOf } from '../model/dormer';
import { emptyHome } from '../model/home';
import { addOpening, addRectangle, edit, moveWall } from '../model/operations';
import { roofFaces, roofOf } from '../model/roof';
import { roomSun } from '../model/sun';
import { roomShapes } from '../model/topology';
import type { Design, Home, Slope } from '../model/types';
import { checkFloor } from './check';
import { itemType } from './furniture';
import { openingAt, openingPreset } from './openings';
import { ceilingAt, createItem, placeItem, resizeItem, settleRoof, slopeCeilings } from './placing';

const SLOPE: Slope = { type: 'gable', pitch: 45, knee: 1 };
const home = (slope: Partial<Slope> = {}): Home => {
  const h = emptyHome();
  const d = addRectangle(h.floors[0]!, { x: 0, y: 0 }, { x: 8, y: 7 });
  return slopeCeilings({ ...h, floors: [d] }, { ...SLOPE, ...slope });
};
const put = (d: Design, type: string, x: number, y: number) => {
  const item = placeItem(d, createItem(itemType(type)!), { x, y }, 0);
  return [edit(d, (draft) => void (draft.items[item.id] = item)), item] as const;
};
const withFloor = (h: Home, d: Design): Home => ({ ...h, floors: [d] });
const problems = (h: Home, d: Design) =>
  checkFloor(withFloor(h, d), d)
    .filter((i) => /roof|same place/.test(i.title))
    .map((i) => i.title);

describe.each(DORMERS)('a %s', (type) => {
  test('gives headroom where it stands, and nowhere else', () => {
    const before = home().floors[0]!;
    const [d, item] = put(before, type, 4, 5.6);
    expect(Math.cos(item.rotation)).toBeCloseTo(1);
    expect(item.depth).toBeCloseTo(item.height);
    const front = { x: 4, y: item.y + item.depth / 2 - 0.1 };
    expect(ceilingAt(before, front)).toBeLessThan(1.8);
    expect(ceilingAt(d, front)).toBeGreaterThan(ceilingAt(before, front) + 0.8);
    for (const p of [
      { x: 4, y: 1 },
      { x: 1, y: 5.6 },
      { x: 4, y: 6.9 },
    ]) {
      expect(ceilingAt(d, p)).toBe(ceilingAt(before, p));
    }
    const id = Object.keys(d.rooms)[0]!;
    expect(roomUnder(d, id, 2.7)!.tall).toBeGreaterThan(roomUnder(before, id, 2.7)!.tall);
    expect(tallAreas(d)).toHaveLength(2);
  });

  test('has a ceiling without gaps', () => {
    const [d] = put(home().floors[0]!, type, 4, 5.6);
    const attic = atticOf(d)!;
    const outer = roomShapes(d)[0]!.outer;
    let area = 0;
    for (const { polygon, plane } of facets(attic, outer, 2.7)) {
      area += Math.abs(
        polygon.reduce((sum, p, i) => {
          const q = polygon[(i + 1) % polygon.length]!;
          return sum + p.x * q.y - q.x * p.y;
        }, 0) / 2,
      );
      const middle = polygon.reduce(
        (m, p) => ({ x: m.x + p.x / polygon.length, y: m.y + p.y / polygon.length }),
        { x: 0, y: 0 },
      );
      // Flat everywhere, also near its corners.
      for (const c of polygon) {
        const p = { x: c.x * 0.98 + middle.x * 0.02, y: c.y * 0.98 + middle.y * 0.02 };
        const z = plane.base + plane.rise.x * p.x + plane.rise.y * p.y;
        expect(z).toBeCloseTo(Math.min(2.7, attic.height(p)), 4);
      }
    }
    expect(area).toBeCloseTo(56, 3);
  });

  test('lets a wall below it rise straight into it', () => {
    const [d, item] = put(home().floors[0]!, type, 4, 5.6);
    const y = item.y + item.depth / 2 - 0.2;
    const line = profile(atticOf(d)!, { x: 0.1, y }, { x: 7.9, y }, 2.7);
    const jumps = line.slice(1).filter(([s, h], i) => {
      const [s0, h0] = line[i]!;
      return s - s0 < 1e-3 && Math.abs(h - h0) > 0.3;
    });
    expect(jumps).toHaveLength(2);
  });

  test('stays between the low wall and the ridge', () => {
    for (let y = 0.1; y < 7; y += 0.2) {
      const h = home();
      const [d, item] = put(h.floors[0]!, type, 4, y);
      expect(problems(h, d)).toEqual([]);
      expect(item.elevation).toBeGreaterThanOrEqual(1);
      expect(Math.cos(item.rotation)).toBeCloseTo(y < 3.5 ? -1 : 1);
    }
  });

  test('follows the roof when that changes', () => {
    const h = home();
    const [d, item] = put(h.floors[0]!, type, 4, 5.4);
    const flatter = slopeCeilings(withFloor(h, d), { ...SLOPE, pitch: 35 }).floors[0]!;
    expect(flatter.items[item.id]!.depth).toBeCloseTo(item.height / Math.tan((35 * Math.PI) / 180));
    const taller = resizeItem(d, item.id, { height: 1.8 });
    expect(taller.items[item.id]!.depth).toBeCloseTo(1.8);
    const low = Object.values(d.walls).find(
      (w) => d.points[w.a]!.y === 7 && d.points[w.b]!.y === 7,
    )!;
    const grown = settleRoof(d, moveWall(d, low.id, { x: 0, y: 1 }));
    const moved = grown.items[item.id]!;
    expect(moved.elevation).toBeCloseTo(
      atticOf(grown)!.main.height({ x: 4, y: moved.y + moved.depth / 2 }),
    );
    expect(moved.elevation).not.toBeCloseTo(item.elevation, 1);
  });

  test('opens the roof, and covers the hole again', () => {
    const h = home();
    const [d] = put(h.floors[0]!, type, 4, 5.6);
    const faces = roofFaces(d, roofOf(withFloor(h, d)));
    const plain = roofFaces(h.floors[0]!, roofOf(h));
    const count = (list: typeof faces) => list.filter((f) => f.kind === 'cover').length;
    expect(faces.filter((f) => f.kind === 'cover' && f.holes?.length)).toHaveLength(1);
    expect(count(faces) - count(plain)).toBe(type === 'dormer' ? 2 : 1);
    for (const { corners, normal } of faces) {
      expect(Math.hypot(...normal)).toBeCloseTo(1);
      for (const c of corners) {
        expect(c.every(Number.isFinite)).toBe(true);
        const off = c.reduce((sum, v, i) => sum + (v - corners[0]![i]!) * normal[i]!, 0);
        expect(Math.abs(off)).toBeLessThan(1e-6);
      }
    }
  });

  test('lets the sun in from the side it faces', () => {
    const sun = (y: number) => {
      const h = home();
      const [d] = put(h.floors[0]!, type, 4, y);
      const next = withFloor(h, d);
      return roomSun(next, d, { north: 0, latitude: 50 }, 2)[0]!;
    };
    expect(sun(5.6).hours).toBeGreaterThan(6);
    expect(sun(1.4)).toMatchObject({ hours: 0, windows: true });
  });
});

test('dormers are checked against each other, the hips and a level ceiling', () => {
  const h = home();
  const [one] = put(h.floors[0]!, 'dormer', 4, 5.6);
  const [two] = put(one, 'dormer', 4.8, 5.6);
  expect(problems(h, two)).toHaveLength(1);
  const [apart] = put(one, 'dormer', 6.3, 5.6);
  expect(problems(h, apart)).toEqual([]);
  expect(dormersOf(apart)).toHaveLength(2);

  const hip = home({ type: 'hip' });
  const [corner] = put(hip.floors[0]!, 'shed-dormer', 1.6, 5.4);
  expect(problems(hip, corner)).toHaveLength(1);

  const level = slopeCeilings(withFloor(h, one), undefined);
  expect(problems(level, level.floors[0]!)).toHaveLength(1);
  expect(dormersOf(level.floors[0]!)).toEqual([]);
});

test('a bedroom with a dormer has daylight', () => {
  const h = home();
  let d = h.floors[0]!;
  d = addOpening(d, openingAt(d, openingPreset('panel'), { x: 0, y: 3.5 }, 0.3)!);
  const id = Object.keys(d.rooms)[0]!;
  d = { ...d, rooms: { [id]: { ...d.rooms[id]!, name: 'Bedroom' } } };
  const dark = (floor: Design) =>
    checkFloor(withFloor(h, floor), floor).some((i) => i.title === 'No window in the bedroom');
  expect(dark(d)).toBe(true);
  expect(dark(put(d, 'dormer', 4, 5.6)[0])).toBe(false);
});
