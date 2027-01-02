import { describe, expect, test } from 'vitest';
import { arc, joints, leadWall, runOf, wholeWalls } from '../model/curve';
import { distance, leftOf, lerp, sub, unit, dot } from '../model/geometry';
import { addFloor, emptyHome } from '../model/home';
import { moveRoom } from '../model/moveRoom';
import * as ops from '../model/operations';
import { parseHome } from '../model/parse';
import { roofFaces, type RoofFace } from '../model/roof';
import { snapPoint } from '../model/snap';
import { floorArea, roomShapes, topology } from '../model/topology';
import type { Design } from '../model/types';
import { wallGeometry } from '../scene/geometry';
import { checkFloor } from './check';
import { wireRoom } from './electrical';
import { furnishRoom, ROOM_KINDS, type RoomKind } from './furnish';
import { itemType } from './furniture';
import { openingAt, openingPreset } from './openings';
import { createItem, footprint, placeItem } from './placing';

const box = (w = 5, d = 4) =>
  ops.addRectangle(emptyHome().floors[0]!, { x: 0, y: 0 }, { x: w, y: d });
/** The wall whose middle is at a position. */
const wallAt = (d: Design, x: number, y: number) =>
  wholeWalls(d).find((r) => distance(lerp(r.a, r.b, 0.5), { x, y }) < 0.01)!;
/** Bends the wall at the right outwards. */
const bay = (depth = 1, d = box()) => {
  const run = wholeWalls(d).find((r) => Math.abs(r.a.x - 5) + Math.abs(r.b.x - 5) < 0.01)!;
  const out = Math.sign(dot({ x: 1, y: 0 }, leftOf(sub(run.b, run.a))));
  return ops.bendWall(d, run.walls[0]!.id, depth * out);
};
const curve = (d: Design) => wholeWalls(d).find((r) => r.bend !== 0)!;
const area = (d: Design) => roomShapes(d).reduce((sum, r) => sum + floorArea(d, r.face), 0);
const segment = (chord: number, depth: number) => {
  const { radius, length } = arc({ x: 0, y: 0 }, { x: chord, y: 0 }, depth)!;
  const turn = length / radius;
  return (radius * radius * (turn - Math.sin(turn))) / 2;
};
const window = (d: Design, x: number, y: number, style = 'window') => {
  const o = openingAt(d, openingPreset(style), { x, y }, 0.3);
  return o ? ops.addOpening(d, o) : d;
};

/** What has to hold for any plan with curves. */
function sound(d: Design) {
  for (const o of Object.values(d.openings)) {
    const w = d.walls[o.wall]!;
    const margin = w.thickness / 2 + 0.02;
    expect(o.at - o.width / 2).toBeGreaterThan(margin);
    expect(o.at + o.width / 2).toBeLessThan(ops.wallLength(d, w) - margin);
  }
  const { outlines } = topology(d);
  for (const w of Object.values(d.walls)) {
    const along = unit(sub(d.points[w.b]!, d.points[w.a]!));
    const { aLeft, bLeft, aRight, bRight } = outlines[w.id]!;
    expect(dot(sub(bLeft, aLeft), along)).toBeGreaterThan(0);
    expect(dot(sub(bRight, aRight), along)).toBeGreaterThan(0);
  }
  expect(ops.normalise(d)).toEqual(d);
}

describe('a curved wall', () => {
  test.each([0.1, 0.5, 1, 1.5, 2])('goes %s m deep and adds that much room', (depth) => {
    const d = bay(depth);
    sound(d);
    expect(Object.keys(d.rooms)).toEqual(
      Object.keys(box().rooms).length ? [expect.any(String)] : [],
    );
    expect(Math.abs(curve(d).bend)).toBeCloseTo(depth, 2);
    expect(wholeWalls(d)).toHaveLength(4);
    const grown = area(d) - area(box());
    expect(Math.abs(grown - segment(4, depth))).toBeLessThan(0.25);
  });

  test('bends the other way, no further than half a circle, and back', () => {
    const d = box();
    const id = wallAt(d, 5, 2).walls[0]!.id;
    expect(Math.abs(runOf(ops.bendWall(d, id, 9), id)!.bend)).toBeCloseTo(2, 2);
    const there = ops.bendWall(ops.bendWall(d, id, 1), id, -1);
    expect(runOf(there, id)!.bend).toBeCloseTo(-1, 3);
    const back = ops.bendWall(there, id, 0);
    expect(Object.keys(back.walls).sort()).toEqual(Object.keys(d.walls).sort());
    expect(Object.keys(back.points).sort()).toEqual(Object.keys(d.points).sort());
    expect(back.walls[id]!.curve).toBeUndefined();
    expect(area(back)).toBeCloseTo(area(d), 6);
    expect(back.rooms).toEqual(d.rooms);
  });

  test('keeps its bend when it is moved, and its shape when it grows', () => {
    const d = bay();
    const { walls, bend } = curve(d);
    const moved = ops.moveWall(d, walls[3]!.id, { x: 1, y: 0 });
    sound(moved);
    expect(curve(moved).bend).toBeCloseTo(bend, 3);
    expect(curve(moved).a.x).toBeCloseTo(6);
    const longer = ops.setWallLength(d, walls[0]!.id, 6);
    sound(longer);
    expect(curve(longer).bend).toBeCloseTo(bend * 1.5, 2);
    for (const p of joints(longer)) expect(longer.points[p]).toBeDefined();
  });

  test('is one wall to change and to remove', () => {
    const d = bay();
    const id = leadWall(d, curve(d).walls[4]!.id);
    expect(id).toBe(curve(d).walls[0]!.id);
    const tall = ops.updateWall(d, id, { height: 3.1, thickness: 0.3 });
    sound(tall);
    expect(new Set(curve(tall).walls.map((w) => w.height + w.thickness))).toEqual(new Set([3.4]));
    const without = ops.removeWall(d, id);
    expect(Object.keys(without.walls)).toHaveLength(3);
    expect(Object.keys(without.points)).toHaveLength(4);
    const corner = ops.removePoint(d, curve(d).walls[0]!.a);
    expect(Object.keys(corner.walls)).toHaveLength(2);
  });

  test('is saved, copied to a new floor, and not taken for corners', () => {
    const d = bay();
    const home = { ...emptyHome(), floors: [d] };
    expect(parseHome(JSON.stringify(home)).floors[0]).toEqual(JSON.parse(JSON.stringify(d)));
    expect(curve(addFloor(home).floors[1]!).bend).toBeCloseTo(curve(d).bend, 6);
    const middle = d.points[curve(d).walls[5]!.a]!;
    expect(snapPoint(d, middle, { tolerance: 0.1 }).target).toBe('wall');
  });

  test('is divided by a wall that meets it, and goes on as two', () => {
    const d = ops.addWalls(bay(), [
      { x: 0, y: 1.9 },
      { x: 7, y: 1.9 },
    ]);
    sound(d);
    expect(Object.keys(d.rooms)).toHaveLength(2);
    const bent = wholeWalls(d).filter((r) => r.walls[0]!.curve);
    expect(bent).toHaveLength(2);
    const flat = ops.bendWall(d, bent[0]!.walls[0]!.id, 0);
    sound(flat);
    expect(Object.keys(flat.rooms)).toHaveLength(2);
    expect(wholeWalls(flat).filter((r) => r.walls[0]!.curve)).toHaveLength(1);
  });

  test('moves along with a room that shares it', () => {
    const d = bay(0.8, ops.addRectangle(box(), { x: 5, y: 0 }, { x: 9, y: 4 }));
    const [right] = roomShapes(d).filter((r) => r.outer.some((p) => p.x > 8));
    const moved = moveRoom(d, right!.room.id, { x: 3, y: 0 });
    sound(moved);
    expect(Object.keys(moved.rooms)).toHaveLength(2);
    const bends = wholeWalls(moved).filter((r) => r.bend !== 0);
    expect(bends.map((r) => Math.abs(r.bend).toFixed(2))).toEqual(['0.80', '0.80']);
  });
});

describe('openings in a curve', () => {
  test('get a flat piece, slide along, and leave it round', () => {
    const d = bay();
    const with1 = window(d, 6, 2);
    sound(with1);
    const [o] = Object.values(with1.openings);
    expect(o).toBeDefined();
    expect(Math.abs(curve(with1).bend)).toBeCloseTo(1, 2);
    const with2 = window(with1, 5.5, 0.6);
    expect(Object.keys(with2.openings)).toHaveLength(2);
    sound(with2);

    const target = curve(with2).walls.at(-1)!;
    const slid = ops.updateOpening(with2, o!.id, { wall: target.id, at: 0.1 });
    sound(slid);
    expect(Object.keys(slid.openings)).toHaveLength(2);

    const away = ops.updateOpening(with2, o!.id, {
      wall: wallAt(with2, 2.5, 0).walls[0]!.id,
      at: 2,
    });
    sound(away);
    expect(away.walls[away.openings[o!.id]!.wall]!.curve).toBeUndefined();
    const back = ops.updateOpening(away, o!.id, { wall: curve(away).walls[2]!.id, at: 0.1 });
    sound(back);
    expect(back.walls[back.openings[o!.id]!.wall]!.curve).toBeDefined();

    const gone = ops.remove(with1, 'openings', o!.id);
    sound(gone);
    expect(Object.keys(gone.walls)).toHaveLength(Object.keys(d.walls).length);
  });

  test('stay when a wall with openings is bent', () => {
    let d = window(window(box(), 5, 1), 5, 3);
    expect(Object.keys(d.openings)).toHaveLength(2);
    d = bay(0.7, d);
    sound(d);
    expect(Object.keys(d.openings)).toHaveLength(2);
    const back = ops.bendWall(d, curve(d).walls[0]!.id, 0);
    for (const o of Object.values(back.openings)) expect([1, 3]).toContain(Math.round(o.at));
  });

  test('are refused where there is no room', () => {
    const d = bay(0.7, box(5, 1.6));
    const c = curve(d);
    const middle = d.points[c.walls[Math.floor(c.walls.length / 2)]!.a]!;
    expect(openingAt(d, openingPreset('double'), middle, 0.3)).toBeNull();
  });
});

test('looks round, with a texture that runs on', () => {
  const d = bay();
  const run = curve(d);
  const { outlines } = topology(d);
  const w = run.walls[4]!;
  const g = wallGeometry(
    d.points[w.a]!,
    d.points[w.b]!,
    outlines[w.id]!,
    2.7,
    [],
    [false, false],
    undefined,
    { turns: [-0.05, 0.05], from: 1 },
  );
  const normal = g.getAttribute('normal');
  const seen = new Set<string>();
  for (let i = 0; i < 6; i++) {
    expect(Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i))).toBeCloseTo(1);
    seen.add(normal.getX(i).toFixed(4));
  }
  expect(seen.size).toBe(2);
  expect(g.getAttribute('uv').getX(0)).toBeGreaterThan(0.9);
});

describe.each(Object.keys(ROOM_KINDS) as RoomKind[])('a %s with a curved wall', (kind) => {
  test.each([0.8, 1.9, -0.8])('can be furnished at a depth of %s', (depth) => {
    let d = bay(depth, box(5, 4.4));
    d = ops.addOpening(d, openingAt(d, openingPreset('panel'), { x: 0.05, y: 2.2 }, 0.3)!);
    const id = Object.keys(d.rooms)[0]!;
    d = ops.patch(d, 'rooms', id, { name: ROOM_KINDS[kind] });
    d = wireRoom(furnishRoom(d, id, kind), id);
    expect(Object.keys(d.items).length).toBeGreaterThan(3);
    const home = { ...emptyHome(), floors: [d] };
    const problems = checkFloor(home, d).filter((i) => i.level === 'problem');
    expect(problems.map((i) => `${i.title}: ${i.text('metric')}`)).toEqual([]);
  });
});

test('furniture on the inside of a curve does not stand in it', () => {
  const d = bay(1.5);
  const item = placeItem(d, createItem(itemType('bookcase')!), { x: 6.2, y: 2 }, 0.3);
  const { centre, radius } = arc(curve(d).a, curve(d).b, curve(d).bend)!;
  for (const p of footprint(item)) {
    expect(distance(p, centre)).toBeLessThan(radius - 0.07);
  }
});

test.each(['gable', 'hip', 'shed', 'flat'] as const)('a %s roof covers the curve', (type) => {
  const d = bay(1);
  const roof = { type, pitch: 30, overhang: 0.3, finish: { material: 'roof-tiles' } };
  const faces: RoofFace[] = roofFaces(d, roof);
  const xs = faces.flatMap((f) => f.corners.map(([x]) => x));
  expect(Math.max(...xs)).toBeCloseTo(6 + 0.075 + 0.3, 1);
  expect(Math.min(...xs)).toBeCloseTo(-0.375, 1);
  expect(xs.every(Number.isFinite)).toBe(true);
});
