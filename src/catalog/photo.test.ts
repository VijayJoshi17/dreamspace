import { expect, test } from 'vitest';
import { emptyDesign } from '../model/operations';
import type { Design, Item } from '../model/types';
import { fromShareHash, toShareHash } from '../model/share';
import { emptyHome } from '../model/home';
import { parseHome } from '../model/parse';
import { ITEMS, itemType } from './furniture';
import { crop, framePhoto, holdsPhoto, photoPart } from './photo';
import { createItem } from './placing';

const addItem = (d: Design, item: Item): Design => ({ ...d, items: { [item.id]: item } });
const SRC = 'data:image/jpeg;base64,AAAA';
const frames = ITEMS.filter(holdsPhoto);

test('there are frames for the wall and the table', () => {
  expect(frames.map((t) => t.mount)).toContain('wall');
  expect(frames.some((t) => t.tabletop)).toBe(true);
});

test.each(frames.map((t) => [t.name, t] as const))('%s takes on a picture', (_, type) => {
  const item = createItem(type);
  const design = addItem(emptyDesign(), item);
  for (const aspect of [1.5, 1, 2 / 3]) {
    const framed = framePhoto(design, item.id, SRC, aspect).items[item.id]!;
    expect(framed.photo).toBe(SRC);
    const [w, h] = photoPart(type, framed)!.size;
    expect(w / h).toBeCloseTo(aspect, 1);
    expect(Math.max(framed.width, framed.height)).toBeCloseTo(Math.max(item.width, item.height));
    if (type.mount === 'wall') {
      const middle = (i: typeof item) => i.elevation + i.height / 2;
      expect(middle(framed)).toBeCloseTo(middle(item));
    }
  }
});

test('other furniture does not take pictures', () => {
  const sofa = createItem(itemType('dining-table')!);
  const design = addItem(emptyDesign(), sofa);
  expect(framePhoto(design, sofa.id, SRC, 1)).toBe(design);
});

test('a picture fills its frame without being distorted', () => {
  expect(crop(2, 1)).toEqual([0.5, 1]);
  expect(crop(1, 2)).toEqual([1, 0.5]);
  expect(crop(1.5, 1.5)).toEqual([1, 1]);
});

test('pictures are kept in files but not in links', async () => {
  const item = { ...createItem(frames[0]!), photo: SRC };
  const home = { ...emptyHome(), floors: [addItem(emptyDesign(), item)] };
  expect(parseHome(JSON.stringify(home)).floors[0]!.items[item.id]!.photo).toBe(SRC);
  const shared = await fromShareHash(await toShareHash(home));
  expect(shared.floors[0]!.items[item.id]).toMatchObject({ type: frames[0]!.id });
  expect(shared.floors[0]!.items[item.id]!.photo).toBeUndefined();
  const odd = { ...home, floors: [addItem(emptyDesign(), { ...item, photo: 'https://x.test/a' })] };
  expect(() => parseHome(JSON.stringify(odd))).toThrow();
});
