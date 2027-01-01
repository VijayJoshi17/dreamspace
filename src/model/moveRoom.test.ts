import { describe, expect, test } from 'vitest';
import { addOpening, addRectangle, edit, emptyDesign } from './operations';
import { moveRoom, snapRoomShift } from './moveRoom';
import { roomShapes } from './topology';
import type { Design } from './types';

/** Two rooms of 4 × 3 m beside each other, with a chair in the right one. */
function pair() {
  let d = addRectangle(emptyDesign(), { x: 0, y: 0 }, { x: 4, y: 3 });
  d = addRectangle(d, { x: 4, y: 0 }, { x: 8, y: 3 });
  const right = at(d, 6)!;
  d = edit(d, (draft) => {
    draft.rooms[right.room.id] = { ...right.room, name: 'Right' };
    draft.items.chair = {
      id: 'chair',
      type: 'dining-chair',
      x: 6,
      y: 1,
      rotation: 0,
      elevation: 0,
      width: 0.4,
      depth: 0.4,
      height: 0.8,
      finishes: {},
    };
  });
  return { d, id: right.room.id };
}
const box = (d: Design, name: string) => {
  const { outer } = roomShapes(d).find((r) => r.room.name === name)!;
  const xs = outer.map((p) => p.x);
  const ys = outer.map((p) => p.y);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map(
    (v) => Math.round(v * 100) / 100,
  );
};
const at = (d: Design, x: number) =>
  roomShapes(d).find(({ outer }) => outer.some((p) => p.x > x) && outer.every((p) => p.x > x - 3));

describe('moving a room', () => {
  test('leaves its neighbour whole and takes its contents along', () => {
    const { d, id } = pair();
    const moved = moveRoom(d, id, { x: 2, y: 1 });
    expect(box(moved, 'Room 1')).toEqual([0, 0, 4, 3]);
    expect(box(moved, 'Right')).toEqual([6, 1, 10, 4]);
    expect(moved.rooms[id]!.name).toBe('Right');
    expect(moved.items.chair).toMatchObject({ x: 8, y: 2 });
    expect(Object.keys(moved.walls)).toHaveLength(8);
  });

  test('joins up again when it comes back', () => {
    const { d, id } = pair();
    const back = moveRoom(moveRoom(d, id, { x: 2, y: 0 }), id, { x: -2, y: 0 });
    expect(Object.keys(back.walls)).toHaveLength(7);
    expect(box(back, 'Right')).toEqual([4, 0, 8, 3]);
  });

  test('doors in its own walls come along, those in shared walls stay', () => {
    const { d, id } = pair();
    const wall = (x: number) =>
      Object.values(d.walls).find((w) => d.points[w.a]!.x === x && d.points[w.b]!.x === x)!.id;
    const door = {
      kind: 'door',
      style: 'panel',
      at: 1.5,
      width: 0.9,
      height: 2,
      sill: 0,
      hinge: 'start',
      swing: 'left',
      frame: { material: 'paint' },
    } as const;
    let doors = addOpening(d, { ...door, id: 'own', wall: wall(8) });
    doors = addOpening(doors, { ...door, id: 'shared', wall: wall(4) });
    const moved = moveRoom(doors, id, { x: 2, y: 0 });
    const x = (o: string) => moved.points[moved.walls[moved.openings[o]!.wall]!.a]!.x;
    expect([x('own'), x('shared')]).toEqual([10, 4]);
  });

  test('settles with its corners on those of others', () => {
    const { d, id } = pair();
    const away = moveRoom(d, id, { x: 2, y: 0 });
    expect(snapRoomShift(away, id, { x: -1.93, y: 0.06 }, 0.1)).toEqual({ x: -2, y: 0 });
    expect(snapRoomShift(away, id, { x: 1.02, y: 1.51 }, 0.1).x).toBeCloseTo(1);
  });
});
