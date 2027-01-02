import { describe, expect, test } from 'vitest';
import {
  addRectangle,
  addWalls,
  emptyDesign,
  roomWallFinish,
  setRoomWalls,
} from '../model/operations';
import { topology } from '../model/topology';
import { finishColor, materialOf, MATERIALS } from './materials';
import { PATTERNS, type Pattern } from './textures';

const TILED = ['cobbles', 'decking', 'pantiles', 'shingles'];
/** These change colour from one cell to the next, including at the seam. */
const CELLS = ['cobbles', ...TILED, 'planks', 'checked', 'weave'];

describe.each(Object.entries(PATTERNS) as [string, { pattern: Pattern }][])(
  '%s',
  (name, { pattern }) => {
    test('stays within range and is neither flat nor dark', () => {
      const values: number[] = [];
      for (let i = 0; i < 60; i++) {
        for (let j = 0; j < 60; j++) values.push(pattern((i + 0.37) / 60, (j + 0.61) / 60));
      }
      expect(Math.min(...values)).toBeGreaterThanOrEqual(0);
      expect(Math.max(...values)).toBeLessThanOrEqual(1.0001);
      expect(Math.max(...values) - Math.min(...values)).toBeGreaterThan(0.02);
      expect(values.reduce((a, b) => a + b) / values.length).toBeGreaterThan(0.55);
    });

    test.runIf(TILED.includes(name))('repeats exactly', () => {
      for (let i = 0; i < 200; i++) {
        const [u, v] = [(i * 0.618 + 0.013) % 1, (i * 0.414 + 0.027) % 1];
        expect(pattern(u + 1, v)).toBeCloseTo(pattern(u, v), 6);
        expect(pattern(u, v + 1)).toBeCloseTo(pattern(u, v), 6);
      }
    });

    test.skipIf(CELLS.includes(name))('repeats without a seam', () => {
      const e = 1e-6;
      // A joint may lie exactly on the seam, so compare most positions, not all.
      let matches = 0;
      for (let i = 0; i < 50; i++) {
        const t = (i + 0.5) / 50;
        if (Math.abs(pattern(0, t) - pattern(1 - e, t)) < 0.03) matches++;
        if (Math.abs(pattern(t, 0) - pattern(t, 1 - e)) < 0.03) matches++;
      }
      expect(matches).toBeGreaterThan(90);
    });
  },
);

test('unknown materials fall back to paint', () => {
  expect(materialOf({ material: 'unobtainium' }).id).toBe('paint');
  expect(finishColor({ material: 'oak', color: '#123456' })).toBe('#123456');
  expect(new Set(MATERIALS.map((m) => m.id)).size).toBe(MATERIALS.length);
});

test('painting a room leaves the other side of its walls alone', () => {
  const design = addWalls(addRectangle(emptyDesign(), { x: 0, y: 0 }, { x: 6, y: 4 }), [
    { x: 3, y: 0 },
    { x: 3, y: 4 },
  ]);
  const [first, second] = Object.keys(design.rooms) as [string, string];
  const green = { material: 'paint', color: '#00ff00' };
  const painted = setRoomWalls(design, first, green);
  expect(roomWallFinish(painted, first)).toEqual(green);
  expect(roomWallFinish(painted, second)).not.toEqual(green);
  const surfaces = Object.values(painted.walls).flatMap((w) => [w.left, w.right]);
  expect(surfaces.filter((f) => f === green)).toHaveLength(4);
  expect(topology(painted).faces).toHaveLength(2);
});
