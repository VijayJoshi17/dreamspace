import { expect, test } from 'vitest';
import { emptyHome } from '../model/home';
import { addOpening, addRectangle, edit, emptyDesign, patch } from '../model/operations';
import type { Design, Item } from '../model/types';
import { checkFloor } from './check';
import { itemType } from './furniture';
import { openingAt, openingPreset } from './openings';
import { createItem } from './placing';

const check = (d: Design) => checkFloor({ ...emptyHome(), floors: [d] }, d);
const ids = (d: Design) => check(d).map((i) => i.id.split(' ')[0]);

/** A room of 4 × 4 m with a door at the bottom that opens inwards, towards the left. */
function room(name = 'Study') {
  let d = addRectangle(emptyDesign(), { x: 0, y: 0 }, { x: 4, y: 4 });
  d = addOpening(d, openingAt(d, openingPreset('panel'), { x: 3, y: 3.9 }, 0.3)!);
  return patch(d, 'rooms', Object.keys(d.rooms)[0]!, { name });
}
function put(d: Design, type: string, x: number, y: number, more: Partial<Item> = {}) {
  const item = { ...createItem(itemType(type)!), x, y, ...more };
  return edit(d, (draft) => {
    draft.items[item.id] = item;
  });
}

test('an empty room with a door is fine', () => {
  expect(check(room())).toEqual([]);
});

test('a room needs a way in, and a bedroom a window', () => {
  const closed = edit(room('Bedroom'), (d) => {
    d.openings = {};
  });
  expect(ids(closed)).toEqual(['no-door', 'no-window']);
});

test('a door that hits something can be turned in one step', () => {
  const d = put(room(), 'chest', 3, 3.3);
  const issue = check(d).find((i) => i.opening)!;
  expect(issue.level).toBe('problem');
  const fixed = issue.fix!.change(d);
  expect(check(fixed).some((i) => i.opening)).toBe(false);
});

test('a rug in front of a door is no problem', () => {
  expect(check(put(room(), 'rug', 2.5, 3))).toEqual([]);
});

test('furniture that cuts a room off is noticed', () => {
  // Nobody gets past a cabinet from wall to wall.
  const d = put(room(), 'bookcase', 2, 2.4, { width: 3.8 });
  expect(ids(d)).toContain('cut-off');
  expect(ids(put(room(), 'bookcase', 1.6, 2.4, { width: 3 }))).not.toContain('cut-off');
});

test('things in the same place are noticed, things that belong together are not', () => {
  expect(ids(put(put(room(), 'armchair', 1, 1), 'bookcase', 1.2, 1))).toContain('overlap');
  const table = put(room(), 'dining-table', 1.9, 1.7);
  expect(ids(put(table, 'dining-chair', 1.9, 1.15))).not.toContain('overlap');
  // The open corner of a corner sofa.
  const sofa = put(room(), 'corner-sofa', 1.6, 1);
  const notch = put(sofa, 'round-coffee-table', 1.3, 1.4, { width: 0.5, depth: 0.5 });
  expect(ids(notch)).not.toContain('overlap');
});

test('beds, toilets and tables need room around them', () => {
  expect(ids(put(room('Study'), 'double-bed', 0.9, 1.15))).toContain('bed');
  expect(ids(put(room('Study'), 'double-bed', 2, 1.15))).not.toContain('bed');
  // One person only needs one side.
  expect(ids(put(room('Study'), 'single-bed', 0.55, 1.15))).not.toContain('bed');
  const toilet = put(room(), 'toilet', 2, 0.39);
  expect(ids(toilet)).toEqual([]);
  expect(ids(put(toilet, 'chest', 2, 1.1))).toContain('front');
  const table = put(put(room(), 'dining-table', 2, 0.9), 'dining-chair', 2, 0.35);
  expect(ids(table)).toContain('table');
});

test('the measured distance is what is really there', () => {
  // From the toilet at 0.73 to the chest at 1.00.
  const d = put(put(room(), 'toilet', 2, 0.39), 'chest', 2, 1.23, { depth: 0.46 });
  const front = check(d).find((i) => i.id.startsWith('front'))!;
  expect(front.text('metric')).toMatch(/^0\.2[78] m free/);
});

test('tall things and low ceilings', () => {
  const d = put(room(), 'wardrobe', 1, 0.36, { height: 2.9 });
  expect(ids(d)).toContain('height');
  const plain = room();
  const window = addOpening(
    plain,
    openingAt(plain, openingPreset('twin'), { x: 1.5, y: 0.1 }, 0.3)!,
  );
  expect(ids(put(window, 'wardrobe', 1.5, 0.36))).toContain('window');
  expect(ids(put(window, 'plant', 1.5, 0.36))).not.toContain('window');
});
