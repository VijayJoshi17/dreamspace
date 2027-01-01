import { describe, expect, test } from 'vitest';
import { addRectangle, edit, emptyDesign } from '../model/operations';
import type { Design, Item } from '../model/types';
import { ITEMS, itemType, searchItems } from './furniture';
import { MATERIALS } from './materials';
import { createItem, footprint, placeItem } from './placing';
import { outlines } from './symbol';

describe.each(ITEMS.map((i) => [i.id, i] as const))('%s', (_, type) => {
  const [w, d, h] = type.size;

  test('fills its stated size without spilling over', () => {
    const points = outlines(type, w, d, h).flatMap((p) => p.points);
    const [xs, ys, zs] = [0, 1, 2].map((i) => points.map((p) => p[i]!)) as [
      number[],
      number[],
      number[],
    ];
    // Handles, overhangs and soft edges may stick out a little.
    const slack = 0.09;
    expect(Math.min(...ys)).toBeGreaterThan(-0.03);
    expect(Math.max(...ys)).toBeGreaterThan(h * 0.85);
    expect(Math.max(...ys)).toBeLessThan(h + 0.26);
    expect(Math.min(...xs)).toBeGreaterThan(-w / 2 - slack);
    expect(Math.max(...xs)).toBeLessThan(w / 2 + slack);
    expect(Math.min(...zs)).toBeGreaterThan(-d / 2 - slack);
    expect(Math.max(...zs)).toBeLessThan(d / 2 + slack);
  });

  test('uses exactly the slots it declares, with known materials', () => {
    const used = new Set(type.build(w, d, h).map((p) => p.slot));
    expect([...used].sort()).toEqual(Object.keys(type.slots).sort());
    for (const { finish } of Object.values(type.slots)) {
      expect(MATERIALS.some((m) => m.id === finish.material)).toBe(true);
    }
  });

  test('survives extreme sizes', () => {
    for (const k of [0.2, 3]) {
      for (const part of type.build(w * k, d * k, h * k)) {
        expect([...part.at, ...part.size].every(Number.isFinite)).toBe(true);
      }
    }
  });
});

test('search matches names, categories and keywords', () => {
  expect(searchItems('couch').map((i) => i.id)).toContain('sofa');
  expect(searchItems('round table').map((i) => i.id)).toEqual([
    'round-coffee-table',
    'round-table',
  ]);
  expect(searchItems('zzz')).toEqual([]);
});

describe('placing', () => {
  const room = addRectangle(emptyDesign(), { x: 0, y: 0 }, { x: 5, y: 4 });
  const put = (d: Design, id: string, x: number, y: number) =>
    placeItem(d, createItem(itemType(id)!), { x, y }, 0.15);
  const having = (d: Design, item: Item) =>
    edit(d, (draft) => {
      draft.items[item.id] = item;
    });

  test.each([
    ['top', 2.5, 0.6, 0],
    ['bottom', 2.5, 3.4, Math.PI],
    ['left', 0.6, 2, -Math.PI / 2],
    ['right', 4.4, 2, Math.PI / 2],
  ])('a sofa turns its back to the %s wall', (_, x, y, rotation) => {
    const sofa = put(room, 'sofa', x, y);
    expect(Math.cos(sofa.rotation - rotation)).toBeCloseTo(1);
    const gap = Math.min(
      ...footprint(sofa).flatMap((p) => [p.x - 0.075, p.y - 0.075, 4.925 - p.x, 3.925 - p.y]),
    );
    expect(gap).toBeCloseTo(0);
  });

  test('cabinets fit into the corner and against each other', () => {
    const first = put(room, 'base-cabinet', 0.72, 0.4);
    expect(first.x - 0.6).toBeCloseTo(0.075);
    const second = put(having(room, first), 'cooker', 1.63, 0.4);
    expect(second.x - 0.3).toBeCloseTo(first.x + 0.6);
  });

  test('a chair in the open keeps its rotation', () => {
    const item = { ...createItem(itemType('dining-chair')!), rotation: 1 };
    expect(placeItem(room, item, { x: 2.52, y: 0.5 }, 0.15)).toMatchObject({
      x: 2.5,
      y: 0.5,
      rotation: 1,
    });
  });

  test('lamps stand on tables and hang from ceilings', () => {
    const table = put(room, 'side-table', 2, 2);
    expect(put(having(room, table), 'table-lamp', 2, 2).elevation).toBeCloseTo(0.52);
    expect(put(room, 'table-lamp', 2, 2).elevation).toBe(0);
    expect(put(room, 'pendant', 2, 2).elevation).toBeCloseTo(1.8);
  });

  test('pictures find a wall from a distance', () => {
    expect(put(room, 'picture', 2.5, 1.2).y).toBeCloseTo(0.075 + 0.015);
  });
});

test('things put on a sofa rest on its seat, and on a table on its top', () => {
  const put = (under: string, id: string) => {
    const base = { ...createItem(itemType(under)!), x: 2, y: 2 };
    const design = { ...emptyDesign(), items: { [base.id]: base } };
    return placeItem(design, createItem(itemType(id)!), { x: 2, y: 2 }, 0).elevation;
  };
  expect(put('sofa', 'cushion')).toBeCloseTo(0.46);
  expect(put('dining-table', 'fruit-bowl')).toBeCloseTo(0.75, 1);
  expect(put('dining-chair', 'vase')).toBe(0);
});
