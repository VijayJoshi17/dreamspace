import { describe, expect, test } from 'vitest';
import { openingAt, openingPreset } from '../catalog/openings';
import { createItem, placeItem, slopeCeilings } from '../catalog/placing';
import { itemType } from '../catalog/furniture';
import { TEMPLATES } from '../catalog/templates';
import { bounds } from './geometry';
import { addFloor, emptyHome } from './home';
import { addOpening, addRectangle, addWalls, edit, updateWall } from './operations';
import { dayOf, PLACES, roomSun, sunAt, sunPatches } from './sun';
import type { Design, Home, Roof, Site } from './types';

const DEG = 180 / Math.PI;
const at = (latitude: number, north = 0): Site => ({ latitude, north });
const [MARCH, JUNE, DECEMBER] = [2, 5, 11];

describe('the sun', () => {
  test('is as high at noon as it should be', () => {
    expect(sunAt(at(51.5), JUNE, 12).height * DEG).toBeCloseTo(61.9, 0);
    expect(sunAt(at(51.5), DECEMBER, 12).height * DEG).toBeCloseTo(15.1, 0);
    expect(sunAt(at(0), MARCH, 12).height * DEG).toBeGreaterThan(89);
    expect(sunAt(at(-33.9), DECEMBER, 12).height * DEG).toBeCloseTo(79.5, 0);
  });

  test('rises in the east, and is in the south or the north at noon', () => {
    const rise = sunAt(at(51.5), MARCH, 6.5);
    expect(rise.x).toBeGreaterThan(0.9);
    expect(sunAt(at(51.5), MARCH, 12).y).toBeGreaterThan(0.5);
    expect(sunAt(at(-33.9), MARCH, 12).y).toBeLessThan(-0.5);
    // With north to the right of the plan, south is on the left.
    expect(sunAt(at(51.5, 90), MARCH, 12).x).toBeLessThan(-0.5);
  });

  test('makes days as long as in an almanac', () => {
    const length = (latitude: number, month: number) => {
      const [rise, set] = dayOf(at(latitude), month)!;
      return set - rise;
    };
    expect(length(51.5, JUNE)).toBeCloseTo(16.5, 0);
    expect(length(51.5, DECEMBER)).toBeCloseTo(7.8, 0);
    expect(length(0, JUNE)).toBeCloseTo(12, 1);
    for (const latitude of [...Object.values(PLACES), -66, 66]) {
      for (let m = 0; m < 12; m++) {
        for (let h = 0; h <= 24; h += 0.5) {
          const { x, y, height } = sunAt(at(latitude), m, h);
          expect(Math.hypot(x, y, Math.sin(height))).toBeCloseTo(1, 6);
        }
      }
    }
  });
});

const NO_ROOF: Roof = { type: 'none', pitch: 30, overhang: 0.4, finish: { material: 'paint' } };
const open = (d: Design, x: number, y: number, style = 'twin') =>
  addOpening(d, openingAt(d, openingPreset(style), { x, y }, 0.3)!);
const box = () => addRectangle(emptyHome().floors[0]!, { x: 0, y: 0 }, { x: 5, y: 4 });
const home = (floor: Design, roof = NO_ROOF): Home => ({ ...emptyHome(), roof, floors: [floor] });
const sunOf = (h: Home, site = at(51.5), month = MARCH) =>
  roomSun(h, h.floors[0]!, site, month)[0]!;

describe('sun in a room', () => {
  test('comes when its windows face it', () => {
    const south = sunOf(home(open(box(), 2.5, 4)));
    const east = sunOf(home(open(box(), 5, 2)));
    const west = sunOf(home(open(box(), 0, 2)));
    const north = sunOf(home(open(box(), 2.5, 0)));
    expect(south.spans).toHaveLength(1);
    expect(south.spans[0]![0]).toBeLessThan(9);
    expect(south.spans[0]![1]).toBeGreaterThan(15);
    expect(east.spans[0]![1]).toBeLessThanOrEqual(12);
    expect(west.spans[0]![0]).toBeGreaterThanOrEqual(12);
    expect(east.hours).toBeCloseTo(west.hours, 5);
    expect(north).toMatchObject({ hours: 0, windows: true });
    expect(sunOf(home(box()))).toMatchObject({ hours: 0, windows: false });
  });

  test('turns with the compass, and is on the other side in the south', () => {
    const north = open(box(), 2.5, 0);
    expect(sunOf(home(north), at(51.5, 180)).hours).toBeGreaterThan(6);
    expect(sunOf(home(north), at(-33.9)).hours).toBeGreaterThan(6);
  });

  test('does not come through a closed door, but does through glass', () => {
    expect(sunOf(home(open(box(), 2.5, 4, 'panel'))).windows).toBe(false);
    expect(sunOf(home(open(box(), 2.5, 4, 'sliding'))).hours).toBeGreaterThan(6);
  });

  test('is kept out by a wall in front, unless that is low', () => {
    const walled = addWalls(open(box(), 2.5, 4), [
      { x: -6, y: 5.5 },
      { x: 11, y: 5.5 },
    ]);
    const clear = sunOf(home(open(box(), 2.5, 4)), at(51.5), DECEMBER).hours;
    expect(clear).toBeGreaterThan(4);
    expect(sunOf(home(walled), at(51.5), DECEMBER).hours).toBe(0);
    const wall = Object.values(walled.walls).find((w) => walled.points[w.a]!.y === 5.5)!;
    const low = updateWall(walled, wall.id, { height: 0.9 });
    expect(sunOf(home(low), at(51.5), DECEMBER).hours).toBeCloseTo(clear, 5);
  });

  test('is kept out in summer by a wide roof', () => {
    const wide = { ...NO_ROOF, type: 'flat' as const, overhang: 2 };
    const d = open(box(), 2.5, 4);
    expect(sunOf(home(d, wide), at(40), JUNE).hours).toBeLessThan(1);
    expect(sunOf(home(d, wide), at(40), DECEMBER).hours).toBeGreaterThan(5);
    expect(sunOf(home(d), at(40), JUNE).hours).toBeGreaterThan(5);
  });

  test('crosses a balcony, but not another room', () => {
    let d = open(box(), 2.5, 4, 'sliding');
    d = addRectangle(d, { x: 0, y: 4 }, { x: 5, y: 6 });
    const sunny = () => {
      const h = home(d);
      return roomSun(h, d, at(51.5), MARCH).reduce((sum, r) => sum + r.hours, 0);
    };
    expect(sunny()).toBe(0);
    for (const w of Object.values(d.walls)) {
      if (Math.max(d.points[w.a]!.y, d.points[w.b]!.y) > 5) d = updateWall(d, w.id, { height: 1 });
    }
    expect(sunny()).toBeGreaterThan(5);
  });

  test('comes from above through a roof window, on both sides of the roof', () => {
    let d = box();
    for (const y of [0.9, 3.1]) {
      const h = slopeCeilings(home(d), { type: 'gable', pitch: 40, knee: 1 });
      const item = placeItem(h.floors[0]!, createItem(itemType('roof-window')!), { x: 2.5, y }, 0);
      const next = edit({ ...h.floors[0]!, items: {} }, (draft) => {
        draft.items[item.id] = item;
      });
      const sun = sunOf({ ...h, floors: [next] }, at(40), JUNE);
      expect(sun.hours).toBeGreaterThan(5);
      d = box();
    }
  });

  test('counts on the floor above too', () => {
    const h = addFloor(home(box()));
    const upper = open(h.floors[1]!, 2.5, 4);
    const next = { ...h, floors: [h.floors[0]!, upper] };
    expect(roomSun(next, upper, at(51.5), MARCH)[0]!.hours).toBeGreaterThan(6);
  });
});

test('falls on the floor away from the sun, further in winter', () => {
  const d = open(box(), 2.5, 4);
  const deep = (month: number) => {
    const [patch] = sunPatches(home(d), d, sunAt(at(51.5), month, 12));
    return 4 - bounds(patch!.area)!.minY;
  };
  expect(deep(DECEMBER)).toBeGreaterThan(deep(MARCH));
  expect(deep(MARCH)).toBeGreaterThan(1);
  expect(sunPatches(home(d), d, sunAt(at(51.5), MARCH, 0))).toEqual([]);
});

test.each(TEMPLATES.map((t) => [t.name, t.build] as const))(
  '%s is quick to work out',
  (_, build) => {
    const h = build();
    const start = performance.now();
    for (const f of h.floors) {
      const rooms = roomSun(h, f, at(45), JUNE);
      expect(rooms).toHaveLength(Object.keys(f.rooms).length);
    }
    expect(performance.now() - start).toBeLessThan(1500);
  },
);
