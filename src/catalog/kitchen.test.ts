import { describe, expect, test } from 'vitest';
import { emptyHome } from '../model/home';
import { addOpening, addRectangle, edit, patch } from '../model/operations';
import type { Design, Item } from '../model/types';
import { checkFloor } from './check';
import {
  clearKitchen,
  fillWidth,
  KITCHEN_SHAPES,
  kitchenIn,
  placeKitchen,
  planKitchens,
  type KitchenOptions,
  type KitchenShape,
} from './kitchen';
import { itemType } from './furniture';
import { openingAt, openingPreset } from './openings';
import { createItem } from './placing';
import { quantities, setProduct } from './quantities';

const SHAPES = Object.keys(KITCHEN_SHAPES) as KitchenShape[];
const OPTIONS: KitchenOptions = { dishwasher: true, pantry: false, uppers: true, island: false };
const home = emptyHome();

/** A room with a door at the bottom right and a window at the top. */
function room(w: number, d: number, turn = 0) {
  let f = addRectangle(home.floors[0]!, { x: 0, y: 0 }, { x: w, y: d });
  f = addOpening(f, openingAt(f, openingPreset('panel'), { x: w - 0.8, y: d - 0.1 }, 0.5)!);
  f = addOpening(f, openingAt(f, openingPreset('casement'), { x: w / 2, y: 0.1 }, 0.5)!);
  const id = Object.keys(f.rooms)[0]!;
  f = patch(f, 'rooms', id, { name: 'Kitchen' });
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  f = edit(f, (draft) => {
    for (const [key, p] of Object.entries(draft.points)) {
      draft.points[key] = { ...p, x: p.x * c - p.y * s, y: p.x * s + p.y * c };
    }
  });
  return { f, id };
}
const plan = (f: Design, id: string, s: KitchenShape, options = {}) =>
  planKitchens(f, id, s, { ...OPTIONS, ...options });
const findings = (f: Design) =>
  checkFloor({ ...home, floors: [f] }, f).map((i) => `${i.title}: ${i.text('metric')}`);
const has = (items: Item[], type: string) => items.filter((i) => i.type === type).length;

test('cabinets fill a wall to the millimetre', () => {
  for (let mm = 300; mm < 6000; mm += 7) {
    const fill = fillWidth(mm / 1000)!;
    const sum = fill.widths.reduce((a, b) => a + b, 0) + fill.filler;
    expect(sum).toBeCloseTo(mm / 1000, 2);
    expect(fill.filler).toBeLessThan(0.1);
  }
  expect(fillWidth(0)).toEqual({ widths: [], filler: 0 });
  expect(fillWidth(0.15)).toBeNull();
});

describe.each([
  [2.6, 2.4],
  [3, 3],
  [3.63, 3.17],
  [4, 3.5],
  [6, 5],
])('a kitchen of %s × %s m', (w, d) => {
  test.each([0, 0.7])('works in every shape, turned by %s', (turn) => {
    const { f, id } = room(w, d, turn);
    let found = 0;
    for (const shape of SHAPES) {
      for (const options of [{}, { pantry: true, island: true }, { dishwasher: false }]) {
        for (const p of plan(f, id, shape, options)) {
          found++;
          for (const one of ['fridge', 'sink-unit', 'hob-unit']) expect(has(p.items, one)).toBe(1);
          expect(findings(placeKitchen(f, id, p, {}))).toEqual([]);
        }
      }
    }
    expect(found).toBeGreaterThan(2);
  });
});

test('the hob is not under a window, and has worktop on both sides', () => {
  const { f, id } = room(4, 3.5);
  const [best] = plan(f, id, 'l');
  const hob = best!.items.find((i) => i.type === 'hob-unit')!;
  expect(hob.y < 0.7 && Math.abs(hob.x - 2) < 0.8).toBe(false);
  expect(has(best!.items, 'hood')).toBe(1);
  expect(has(best!.items, 'corner-cabinet')).toBe(1);
  expect(best!.triangle).toBeLessThan(7);
});

test('the check still sees what stands in front of a corner cabinet', () => {
  const { f, id } = room(4, 3.5);
  const [best] = plan(f, id, 'l');
  const corner = best!.items.find((i) => i.type === 'corner-cabinet')!;
  const inRoom = { x: corner.x < 2 ? 1 : -1, y: corner.y < 1.75 ? 1 : -1 };
  const crate = {
    ...createItem(itemType('chest')!),
    x: corner.x + inRoom.x * 0.75,
    y: corner.y + inRoom.y * 0.75,
  };
  const blocked = edit(placeKitchen(f, id, best!, {}), (d) => void (d.items[crate.id] = crate));
  expect(findings(blocked).join()).toContain('Little room to work in the kitchen');
  // And a kitchen that is planned around it is as good as one without.
  const around = edit(f, (d) => void (d.items[crate.id] = crate));
  const plans = SHAPES.flatMap((s) => plan(around, id, s));
  expect(plans.length).toBeGreaterThan(0);
  for (const p of plans) {
    expect(findings(placeKitchen(around, id, p, {})).join()).not.toMatch(/same place|is in the/);
  }
});

test('an island only comes where people can walk around it', () => {
  const small = room(3, 3);
  const large = room(6, 5);
  expect(plan(small.f, small.id, 'l', { island: true })[0]!.island).toBe(false);
  expect(plan(large.f, large.id, 'l', { island: true })[0]!.island).toBe(true);
});

test('a new kitchen replaces the old one and keeps what was chosen', () => {
  const { f, id } = room(4, 3.5);
  const first = placeKitchen(f, id, plan(f, id, 'line')[0]!, {});
  const fridge = Object.values(first.items).find((i) => i.type === 'fridge')!;
  const chosen = setProduct({ ...home, floors: [first] }, [fridge.id], { price: 900 }).floors[0]!;
  const empty = clearKitchen(chosen, id);
  expect(Object.keys(empty.items)).toEqual([]);
  const [next] = plan(empty, id, 'l');
  const second = placeKitchen(chosen, id, next!, { fronts: { material: 'oak' } });
  expect(kitchenIn(second, id)).toHaveLength(next!.items.length);
  const items = Object.values(second.items);
  expect(items.find((i) => i.type === 'fridge')!.product).toEqual({ price: 900 });
  expect(items.find((i) => i.type === 'corner-cabinet')!.finishes.fronts!.material).toBe('oak');
  const names = quantities({ ...home, floors: [second] }).map((l) => l.name);
  expect(names.some((n) => /^Base cabinet, \d+ cm$/.test(n))).toBe(true);
});
