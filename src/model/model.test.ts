import { describe, expect, test } from 'vitest';
import {
  addOpening,
  addRectangle,
  addWalls,
  emptyDesign,
  movePoints,
  moveWall,
  patch,
  removeWall,
  setWallLength,
  updateOpening,
  wallLength,
} from './operations';
import { addFloor, emptyHome, floorElevation, removeFloor, stairwells } from './home';
import { parseHome } from './parse';
import { floorArea, topology, wallPolygon } from './topology';
import { signedArea } from './geometry';
import type { Design, Item, Opening, Point } from './types';

const p = (x: number, y: number): Point => ({ x, y });
const count = (o: object) => Object.keys(o).length;
const square = () => addRectangle(emptyDesign(), p(0, 0), p(4, 4));
const pointAt = (d: Design, x: number, y: number) =>
  Object.keys(d.points).find((id) => Math.hypot(d.points[id]!.x - x, d.points[id]!.y - y) < 1e-6)!;
const wallBetween = (d: Design, a: Point, b: Point) => {
  const ids = [pointAt(d, a.x, a.y), pointAt(d, b.x, b.y)];
  return Object.values(d.walls).find((w) => ids.includes(w.a) && ids.includes(w.b))!;
};
const door = (wall: string, at: number, width = 0.9): Opening => ({
  id: `door-${at}`,
  wall,
  kind: 'door',
  style: 'panel',
  at,
  width,
  height: 2.1,
  sill: 0,
  hinge: 'start',
  swing: 'left',
  frame: { material: 'paint' },
});

describe('wall graph', () => {
  test('a rectangle is four walls and one room, whichever way it is drawn', () => {
    for (const [a, b] of [
      [p(0, 0), p(4, 4)],
      [p(4, 4), p(0, 0)],
      [p(4, 0), p(0, 4)],
    ] as const) {
      const d = addRectangle(emptyDesign(), a, b);
      expect([count(d.points), count(d.walls), count(d.rooms)]).toEqual([4, 4, 1]);
    }
  });

  test('a wall across a room splits it in two', () => {
    const d = addWalls(square(), [p(2, 0), p(2, 4)]);
    expect([count(d.points), count(d.walls), count(d.rooms)]).toEqual([6, 7, 2]);
  });

  test('crossing walls are split where they meet', () => {
    const d = addWalls(addWalls(emptyDesign(), [p(-1, 0), p(1, 0)]), [p(0, -1), p(0, 1)]);
    expect([count(d.points), count(d.walls)]).toEqual([5, 4]);
    expect(pointAt(d, 0, 0)).toBeDefined();
  });

  test('adjacent rectangles share their common wall', () => {
    const d = addRectangle(square(), p(4, 1), p(7, 3));
    expect(count(d.rooms)).toBe(2);
    expect([count(d.points), count(d.walls)]).toEqual([8, 9]);
  });

  test('drawing over an existing wall changes nothing but its divisions', () => {
    const before = square();
    const top = wallBetween(before, p(0, 0), p(4, 0));
    const d = addWalls(before, [p(1, 0), p(3, 0)], { thickness: 0.5 });
    expect(count(d.walls)).toBe(6);
    expect(Object.values(d.walls).every((w) => w.thickness === top.thickness)).toBe(true);
  });

  test('overlapping rectangles make three rooms', () => {
    const d = addRectangle(square(), p(2, 2), p(6, 6));
    expect(count(d.rooms)).toBe(3);
  });

  test('loose walls do not disturb the room they stand in', () => {
    const d = addWalls(square(), [p(0, 2), p(2, 2)]);
    expect(count(d.rooms)).toBe(1);
    expect(topology(d).faces[0]!.points).toHaveLength(5);
  });

  test('removing a dividing wall restores the original room', () => {
    const divided = addWalls(square(), [p(2, 0), p(2, 4)]);
    const d = removeWall(divided, wallBetween(divided, p(2, 0), p(2, 4)).id);
    expect([count(d.points), count(d.walls), count(d.rooms)]).toEqual([4, 4, 1]);
  });

  test('openings survive a wall being divided and joined again', () => {
    let d = square();
    const top = wallBetween(d, p(0, 0), p(4, 0));
    d = addOpening(d, door(top.id, 1));
    d = addOpening(d, door(top.id, 3));
    const where = (x: Design) =>
      Object.values(x.openings)
        .map((o) => {
          const w = x.walls[o.wall]!;
          const [a, b] = [x.points[w.a]!, x.points[w.b]!];
          return a.x + ((b.x - a.x) * o.at) / wallLength(x, w);
        })
        .sort();
    const before = where(d);
    const divided = addWalls(d, [p(2, 0), p(2, 4)]);
    expect(new Set(Object.values(divided.openings).map((o) => o.wall)).size).toBe(2);
    expect(where(divided)).toEqual(before);
    const joined = removeWall(divided, wallBetween(divided, p(2, 0), p(2, 4)).id);
    expect(where(joined)).toEqual(before);
  });
});

describe('editing walls', () => {
  test('moving a corner onto another joins them', () => {
    const d = square();
    const moved = movePoints(d, { [pointAt(d, 4, 4)]: p(4, 0) });
    expect([count(moved.points), count(moved.walls), count(moved.rooms)]).toEqual([3, 3, 1]);
  });

  test('moving a wall keeps the room, its name and its finishes', () => {
    let d = square();
    const room = Object.keys(d.rooms)[0]!;
    d = patch(d, 'rooms', room, { name: 'Kitchen', floor: { material: 'tile' } });
    d = moveWall(d, wallBetween(d, p(4, 0), p(4, 4)).id, p(2, 0));
    expect(d.rooms[room]).toMatchObject({ name: 'Kitchen', floor: { material: 'tile' } });
    expect(floorArea(d, topology(d).faces[0]!)).toBeCloseTo(5.85 * 3.85);
  });

  test('setting a length moves the far end', () => {
    const d = square();
    const wall = Object.values(d.walls)[0]!;
    expect(wallLength(setWallLength(d, wall.id, 7), wall)).toBeCloseTo(7);
  });

  test('openings stay in the wall, apart, and keep their place', () => {
    let d = square();
    const wall = wallBetween(d, p(0, 0), p(4, 0));
    d = addOpening(d, door(wall.id, 1));
    d = addOpening(d, { ...door(wall.id, 1.2), id: 'second' });
    expect(Math.abs(d.openings['second']!.at - d.openings['door-1']!.at)).toBeCloseTo(0.95);
    expect(addOpening(d, door(wall.id, 2, 3))).toBe(d);
    expect(updateOpening(d, 'second', { at: 99 }).openings['second']!.at).toBeLessThan(3.5);

    const start = d.points[wall.a]!;
    const before = Math.abs(start.x - d.openings['door-1']!.at);
    const moved = movePoints(d, { [wall.a]: p(start.x === 0 ? -2 : 6, 0) });
    const after = Math.abs(moved.points[wall.a]!.x - moved.openings['door-1']!.at);
    expect(after).toBeCloseTo(before);
  });
});

describe('derived geometry', () => {
  test('floor area is measured between wall surfaces', () => {
    const d = square();
    expect(floorArea(d, topology(d).faces[0]!)).toBeCloseTo(3.85 ** 2);
  });

  test('a free-standing room inside another is taken out of it', () => {
    const d = addRectangle(addRectangle(emptyDesign(), p(0, 0), p(10, 10)), p(4, 4), p(6, 6));
    const outer = topology(d).faces.find((f) => f.holes.length > 0)!;
    expect(topology(d).faces).toHaveLength(2);
    expect(floorArea(d, outer)).toBeCloseTo(9.85 ** 2 - 2.15 ** 2);
  });

  test('mitred walls cover a corner exactly once', () => {
    const d = square();
    const covered = Object.values(d.walls)
      .map((w) => Math.abs(signedArea(wallPolygon(d, w))))
      .reduce((a, b) => a + b);
    expect(covered).toBeCloseTo(4.15 ** 2 - 3.85 ** 2);
  });

  test('a T junction leaves no gap or overlap', () => {
    const d = addWalls(square(), [p(2, 0), p(2, 4)]);
    const covered = Object.values(d.walls)
      .map((w) => Math.abs(signedArea(wallPolygon(d, w))))
      .reduce((a, b) => a + b);
    expect(covered).toBeCloseTo(4.15 ** 2 - 3.85 ** 2 + 3.85 * 0.15);
  });
});

describe('homes with several floors', () => {
  const home = { ...emptyHome(), floors: [addWalls(square(), [p(2, 0), p(2, 4)])] };

  test('a new floor starts from the outside walls below', () => {
    const upper = addFloor(home).floors[1]!;
    expect([count(upper.rooms), upper.name]).toEqual([1, 'First floor']);
    expect(floorElevation(addFloor(home), 1)).toBeCloseTo(2.95);
  });

  test('the last floor cannot be removed', () => {
    expect(removeFloor(home, home.floors[0]!.id)).toBe(home);
    const two = addFloor(home);
    expect(removeFloor(two, two.floors[0]!.id).floors).toEqual([two.floors[1]]);
  });

  test('stairs open the floor above only where they fit inside a room', () => {
    const upper = addFloor(home).floors[1]!;
    const withStairs = (x: number) => ({
      ...home.floors[0]!,
      items: { s: { id: 's', type: 'stairs', x, y: 2, width: 1, depth: 3 } as Item },
    });
    const box = (i: Item) => [
      p(i.x - 0.5, 0.5),
      p(i.x + 0.5, 0.5),
      p(i.x + 0.5, 3.5),
      p(i.x - 0.5, 3.5),
    ];
    expect(stairwells(withStairs(1), upper, box)).toHaveLength(1);
    expect(stairwells(withStairs(0), upper, box)).toHaveLength(0);
    expect(stairwells(undefined, upper, box)).toHaveLength(0);
  });
});

describe('design files', () => {
  const home = (floor: Design = square()) => ({ ...emptyHome(), floors: [floor] });

  test('a home survives being saved and read back', () => {
    const h = addFloor(home(addWalls(square(), [p(2, 0), p(2, 4)])));
    expect(parseHome(JSON.stringify(h))).toEqual(h);
  });

  test.each([
    ['not json', '{'],
    ['another format', '{"version":1}'],
    ['a wall without its point', JSON.stringify(home({ ...square(), points: {} }))],
    ['impossible numbers', JSON.stringify(home()).replace('"height":2.7', '"height":-1')],
  ])('%s is rejected', (_, text) => {
    expect(() => parseHome(text)).toThrow(/Dreamspace design|damaged/);
  });

  test('a newer version is explained', () => {
    expect(() => parseHome('{"version":2}')).toThrow(/newer version/);
  });
});
