import { expect, test } from 'vitest';
import { emptyHome } from '../model/home';
import {
  addOpening,
  addRectangle,
  addWalls,
  bendWall,
  emptyDesign,
  removeWall,
  setRoomWalls,
  updateOpening,
} from '../model/operations';
import type { Design } from '../model/types';
import { inOrder, newVersion } from '../model/versions';
import { openingAt, openingPreset } from './openings';
import { isNothing, pairFloors, tasks, worksBetween } from './renovation';
import { TEMPLATES } from './templates';

const box = addRectangle(emptyDesign(), { x: 0, y: 0 }, { x: 8, y: 5 });
const divided = addWalls(box, [
  { x: 4, y: 0 },
  { x: 4, y: 5 },
]);
const divider = (d: Design) =>
  Object.values(d.walls).find((w) => d.points[w.a]!.x === 4 && d.points[w.b]!.x === 4)!;
const hang = (d: Design, style: string, x: number, y: number) =>
  addOpening(d, openingAt(d, openingPreset(style), { x, y }, 0.3)!);

test('nothing changes between equal homes, however they look', () => {
  for (const { build } of TEMPLATES) {
    const floor = build().floors[0]!;
    expect(isNothing(worksBetween(floor, floor))).toBe(true);
    const painted = setRoomWalls(floor, Object.keys(floor.rooms)[0]!, { material: 'brick' });
    expect(isNothing(worksBetween(floor, painted))).toBe(true);
  }
});

test('a wall that divides outside walls leaves those alone', () => {
  const works = worksBetween(box, divided);
  expect(works.remove).toEqual([]);
  expect(works.build).toHaveLength(1);
  expect(works.build[0]).toMatchObject({ length: 5, whole: true });
  expect(works.build[0]!.area).toBeCloseTo(5 * 2.7);
  const back = worksBetween(divided, removeWall(divided, divider(divided).id));
  expect(back.build).toEqual([]);
  expect(back.remove).toHaveLength(1);
});

test('only the part of a wall that goes is taken down', () => {
  const half = addWalls(box, [
    { x: 4, y: 0 },
    { x: 4, y: 2 },
  ]);
  const works = worksBetween(divided, half);
  expect(works.build).toEqual([]);
  expect(works.remove).toHaveLength(1);
  expect(works.remove[0]).toMatchObject({ whole: false });
  expect(works.remove[0]!.length).toBeCloseTo(3);
});

test('doors are cut, closed, moved and swapped', () => {
  const door = hang(divided, 'panel', 4, 1.5);
  const added = worksBetween(divided, door);
  expect([added.cut.length, added.close.length, added.fit.length]).toEqual([1, 0, 1]);
  const gone = worksBetween(door, divided);
  expect([gone.cut.length, gone.close.length, gone.takeOut.length]).toEqual([0, 1, 1]);

  const id = Object.keys(door.openings)[0]!;
  const moved = worksBetween(door, updateOpening(door, id, { at: 3.5 }));
  expect([moved.cut.length, moved.close.length]).toEqual([1, 1]);

  const other = worksBetween(door, updateOpening(door, id, { style: 'glazed' }));
  expect([other.cut.length, other.close.length]).toEqual([0, 0]);
  expect([other.fit.length, other.takeOut.length]).toEqual([1, 1]);
});

test('a door in a new wall needs no hole in an old one', () => {
  const works = worksBetween(box, hang(divided, 'panel', 4, 1.5));
  expect(works.cut).toEqual([]);
  expect(works.fit).toHaveLength(1);
  const { width, height } = works.fit[0]!.opening;
  expect(works.build[0]!.area).toBeCloseTo(5 * 2.7 - width * height);
  expect(tasks([works]).map((t) => t.kind)).toEqual(['build', 'fit']);
});

test('a wall that is bent is built again', () => {
  const wall = divider(divided);
  const works = worksBetween(divided, bendWall(divided, wall.id, 1));
  expect(works.remove.reduce((sum, p) => sum + p.length, 0)).toBeCloseTo(5, 0);
  expect(works.build.reduce((sum, p) => sum + p.length, 0)).toBeGreaterThan(5);
});

test('floors are matched, and those that are new or gone count as a whole', () => {
  const one = { ...emptyHome(), floors: [box] };
  const two = {
    ...one,
    floors: [box, addRectangle(emptyDesign(), { x: 0, y: 0 }, { x: 4, y: 4 })],
  };
  const works = (a: typeof one, b: typeof one) =>
    pairFloors(a, b).map((p) => worksBetween(p.before, p.after));
  expect(works(one, two).map((w) => w.build.length)).toEqual([0, 4]);
  expect(works(two, one).map((w) => w.remove.length)).toEqual([0, 4]);
});

test('the earlier version comes first', () => {
  const first = emptyHome('House');
  const second = newVersion(first, []);
  expect(inOrder(second, first)).toEqual([first, second]);
  expect(inOrder(first, second)).toEqual([first, second]);
  const other = emptyHome('Flat');
  expect(inOrder(other, first)).toEqual([other, first]);
});
