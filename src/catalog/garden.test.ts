import { describe, expect, test } from 'vitest';
import { bounds, contains, distance } from '../model/geometry';
import {
  addCorner,
  areaOutline,
  areaSizes,
  borders,
  moveArea,
  moveCorner,
  raiseArea,
  setArea,
} from '../model/garden';
import { emptyHome } from '../model/home';
import { addOpening, addRectangle, emptyDesign } from '../model/operations';
import { parseHome } from '../model/parse';
import type { Area, Design, Point } from '../model/types';
import { areaKind, createArea, gardenItems, makeGarden } from './garden';
import { openingAt, openingPreset } from './openings';
import { quantities } from './quantities';
import { TEMPLATES } from './templates';
import { startWalk, walk } from './walking';

const square = (x: number, y: number, size: number): Point[] => [
  { x, y },
  { x: x + size, y },
  { x: x + size, y: y + size },
  { x, y: y + size },
];
const lay = (d: Design, kind: string, points: Point[], values: Partial<Area> = {}) => {
  const area = { ...createArea(areaKind(kind), points), ...values };
  return [setArea(d, area), area] as const;
};
const house = addRectangle(emptyDesign(), { x: 0, y: 0 }, { x: 4, y: 4 });
const total = (pieces: { from: Point; to: Point }[]) =>
  pieces.reduce((sum, p) => sum + distance(p.from, p.to), 0);

describe('areas', () => {
  test('count only where they can be seen', () => {
    const [one, lawn] = lay(house, 'lawn', square(-3, -3, 10));
    const [two, terrace] = lay(one, 'terrace', square(0, 4.075, 2));
    const sizes = areaSizes(two);
    // The home reaches half a wall past its corners.
    expect(sizes[lawn.id]).toBeCloseTo(100 - 4.15 ** 2 - 4, 0);
    expect(sizes[terrace.id]).toBeCloseTo(4, 1);
    expect(areaSizes(raiseArea(two, lawn.id))[terrace.id]).toBe(0);
  });

  test('a path is as wide as it says, also around a corner', () => {
    const [, path] = lay(
      emptyDesign(),
      'path',
      [
        { x: 0, y: 0 },
        { x: 5, y: 0 },
        { x: 5, y: 5 },
      ],
      { width: 1 },
    );
    const outline = areaOutline(path);
    expect(bounds(outline)).toEqual({ minX: 0, minY: -0.5, maxX: 5.5, maxY: 5 });
    expect(contains(outline, { x: 5.4, y: -0.4 })).toBe(true);
    expect(contains(outline, { x: 4.4, y: 0.6 })).toBe(false);
  });

  test('soft curves go through the corners', () => {
    const [, pond] = lay(emptyDesign(), 'pond', square(0, 0, 4));
    const outline = areaOutline(pond);
    expect(outline.length).toBeGreaterThan(20);
    for (const p of pond.points) {
      expect(Math.min(...outline.map((q) => distance(p, q)))).toBeLessThan(1e-9);
    }
  });

  test('corners move, appear and go', () => {
    const [d, lawn] = lay(emptyDesign(), 'lawn', square(0, 0, 4));
    const more = addCorner(d, lawn.id, 3, { x: -1, y: 2 });
    expect(more.areas[lawn.id]!.points).toHaveLength(5);
    expect(more.areas[lawn.id]!.points[4]).toEqual({ x: -1, y: 2 });
    const less = moveCorner(more, lawn.id, 4, { x: 0.05, y: 0 }, 0.1);
    expect(less.areas[lawn.id]!.points).toHaveLength(4);
    const three = moveCorner(less, lawn.id, 0, { x: 4, y: 0 }, 0.1);
    expect(three.areas[lawn.id]!.points).toHaveLength(3);
    // There has to be something left.
    expect(moveCorner(three, lawn.id, 0, three.areas[lawn.id]!.points[1]!, 0.1)).toBe(three);
    expect(moveArea(d, lawn.id, { x: 1, y: 2 }).areas[lawn.id]!.points[0]).toEqual({ x: 1, y: 2 });
  });

  test('the ends of a path are not beside each other', () => {
    const [d, path] = lay(emptyDesign(), 'path', square(0, 0, 4));
    const ring = moveCorner(d, path.id, 3, { x: 0, y: 0 }, 0.1);
    expect(ring.areas[path.id]!.points).toHaveLength(4);
  });
});

describe('edges', () => {
  const edge = { type: 'fence', height: 1 } as const;

  test('go all the way round, except along the home and across paths', () => {
    const [free] = lay(house, 'lawn', square(-10, -10, 5), { edge });
    expect(total(borders(free))).toBeCloseTo(20);
    const [beside] = lay(house, 'lawn', square(-2, 2, 6), { edge });
    // One side runs through the home from -0.075 to 4, another from 2 to 4.075.
    expect(total(borders(beside))).toBeCloseTo(24 - 4.075 - 2.075);
    const [open] = lay(
      free,
      'path',
      [
        { x: -12, y: -7 },
        { x: -8, y: -7 },
      ],
      { width: 1.2 },
    );
    expect(total(borders(open))).toBeCloseTo(18.8);
  });

  test('are in the way, and the gaps are not', () => {
    const home = emptyHome();
    const [fenced] = lay(house, 'lawn', square(-10, -10, 8), { edge });
    const from = { ...startWalk({ ...home, floors: [house] }, 0), x: -6, y: -6 };
    const step = { x: -8, y: 0 };
    expect(walk({ ...home, floors: [fenced] }, from, step).x).toBeGreaterThan(-10);
    const [open] = lay(fenced, 'path', [
      { x: -12, y: -6 },
      { x: -6, y: -6 },
    ]);
    expect(walk({ ...home, floors: [open] }, from, step).x).toBeCloseTo(-14);
  });
});

test('flowers stay in their bed, and there are never too many', () => {
  for (const size of [1, 4, 30]) {
    const [d, bed] = lay(emptyDesign(), 'bed', square(0, 0, size));
    const plants = gardenItems(d);
    expect(plants.length).toBeGreaterThan(1);
    expect(plants.length).toBeLessThan(90);
    for (const { item } of plants) expect(contains(areaOutline(bed), item)).toBe(true);
  }
});

test('the list has the surfaces, metres of fence and plants', () => {
  const [d] = lay(emptyDesign(), 'bed', square(0, 0, 3), { edge: { type: 'fence', height: 0.8 } });
  const lines = quantities({ ...emptyHome(), floors: [d] });
  expect(lines.every((l) => l.group === 'Garden')).toBe(true);
  expect(lines.find((l) => l.unit === 'm')).toMatchObject({ name: 'Fence, 80 cm', quantity: 12 });
  expect(lines.find((l) => l.unit === 'm²')!.quantity).toBeCloseTo(9);
  expect(lines.find((l) => l.unit === 'piece')!.quantity).toBe(
    gardenItems(d).filter((g) => g.item.type === 'perennials').length,
  );
});

describe('a garden made in one go', () => {
  test.each(TEMPLATES.map((t) => [t.name, t] as const))('fits %s', (_, template) => {
    const floor = makeGarden(template.build().floors[0]!);
    const areas = Object.values(floor.areas);
    expect(areas.map((a) => a.name)).toEqual(
      expect.arrayContaining(['Lawn', 'Terrace', 'Path', 'Flower bed']),
    );
    for (const size of Object.values(areaSizes(floor))) expect(size).toBeGreaterThan(1);
    // The path leads out through the hedge.
    const lawn = areas.find((a) => a.name === 'Lawn')!;
    const path = areas.find((a) => a.name === 'Path')!;
    expect(contains(lawn.points, path.points[1]!)).toBe(false);
    expect(parseHome(JSON.stringify({ ...emptyHome(), floors: [floor] })).floors[0]!.areas).toEqual(
      floor.areas,
    );
  });

  test('puts the terrace at the garden door', () => {
    let d = house;
    d = addOpening(d, openingAt(d, openingPreset('panel'), { x: 2, y: 0 }, 0.3)!);
    d = addOpening(d, openingAt(d, openingPreset('sliding'), { x: 4, y: 2 }, 0.3)!);
    const areas = Object.values(makeGarden(d).areas);
    const terrace = areas.find((a) => a.name === 'Terrace')!;
    expect(contains(areaOutline(terrace), { x: 5, y: 2 })).toBe(true);
    const path = areas.find((a) => a.name === 'Path')!;
    expect(contains(areaOutline(path), { x: 2, y: -2 })).toBe(true);
  });
});

test('homes from before gardens still open', () => {
  const home = emptyHome();
  const old = JSON.parse(JSON.stringify(home)) as { floors: { areas?: unknown }[] };
  delete old.floors[0]!.areas;
  expect(parseHome(JSON.stringify(old)).floors[0]!.areas).toEqual({});
});
