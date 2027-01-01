import { expect, test } from 'vitest';
import { addOpening, addRectangle, emptyDesign } from '../model/operations';
import { openingAt, openingPreset } from './openings';

const room = addRectangle(emptyDesign(), { x: 0, y: 0 }, { x: 4, y: 4 });

test('a door opens towards the side it is placed from', () => {
  const door = openingPreset('panel');
  const inside = openingAt(room, door, { x: 2, y: 0.2 }, 0.3)!;
  const outside = openingAt(room, door, { x: 2, y: -0.2 }, 0.3)!;
  expect(inside.wall).toBe(outside.wall);
  expect(inside.swing).not.toBe(outside.swing);
});

test('nothing is placed away from walls or where there is no space', () => {
  expect(openingAt(room, openingPreset('panel'), { x: 2, y: 2 }, 0.3)).toBeNull();
  const wide = openingAt(room, openingPreset('sliding'), { x: 2, y: 0 }, 0.3)!;
  const full = addOpening(room, wide);
  expect(openingAt(full, openingPreset('sliding'), { x: 2, y: 0 }, 0.3)).toBeNull();
});
