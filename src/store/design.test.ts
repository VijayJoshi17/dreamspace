import { beforeEach, expect, test } from 'vitest';
import { addFloor, emptyHome } from '../model/home';
import { addRectangle, movePoints } from '../model/operations';
import { useDesign } from './design';

const store = () => useDesign.getState();
beforeEach(() => {
  const home = emptyHome();
  const floors = home.floors.map((f) => addRectangle(f, { x: 0, y: 0 }, { x: 4, y: 4 }));
  store().load({ ...home, floors });
});

test('undo and redo walk through changes', () => {
  const first = store().design;
  store().apply((d) => addRectangle(d, { x: 4, y: 0 }, { x: 8, y: 4 }));
  const second = store().design;
  store().undo();
  expect(store().design).toBe(first);
  store().redo();
  expect(store().design).toBe(second);
});

test('a drag is one step, and only its final position counts', () => {
  const before = store().design;
  const corner = Object.keys(before.points)[0]!;
  // Passing over another corner must not join them for good.
  for (const x of [4, 2, -3]) {
    store().preview((d) => movePoints(d, { [corner]: { x, y: 0 } }));
  }
  store().commit();
  expect(Object.keys(store().design.points)).toHaveLength(4);
  expect(store().past).toHaveLength(1);
  store().undo();
  expect(store().design).toBe(before);
});

test('cancelling a drag restores the design without a history step', () => {
  const before = store().design;
  const corner = Object.keys(before.points)[0]!;
  store().preview((d) => movePoints(d, { [corner]: { x: 9, y: 9 } }));
  store().cancel();
  expect(store().design).toBe(before);
  expect(store().past).toHaveLength(0);
});

test('undo returns to the floor that was changed', () => {
  const ground = store().design;
  store().applyHome(addFloor, (home) => home.floors.at(-1)!);
  const upper = store().design;
  expect(upper.id).not.toBe(ground.id);
  store().apply((d) => addRectangle(d, { x: 4, y: 0 }, { x: 8, y: 4 }));
  expect(store().home.floors[0]).toBe(ground);

  store().goToFloor(ground.id);
  expect(store().design).toBe(ground);
  store().undo();
  expect(store().design).toBe(upper);
  store().undo();
  expect(store().home.floors).toHaveLength(1);
  expect(store().design).toBe(ground);
});
