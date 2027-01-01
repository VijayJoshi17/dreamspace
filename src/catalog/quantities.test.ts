import { expect, test } from 'vitest';
import { emptyHome } from '../model/home';
import { addOpening, addRectangle, emptyDesign } from '../model/operations';
import { DEFAULT_ROOF } from '../model/roof';
import { productSchema } from '../model/types';
import { openingAt, openingPreset } from './openings';
import { lineCost, quantities, setProduct, toBuy, toCsv, unitPrice } from './quantities';
import { TEMPLATES } from './templates';

const room = addRectangle(emptyDesign(), { x: 0, y: 0 }, { x: 5, y: 4 });
const { thickness: t, height } = Object.values(room.walls)[0]!;
const total = (home: Parameters<typeof quantities>[0], group: string) =>
  quantities(home)
    .filter((l) => l.group === group)
    .reduce((sum, l) => sum + l.quantity, 0);

test('surfaces are measured where they can be seen', () => {
  const home = { ...emptyHome(), floors: [room] };
  const floor = (5 - t) * (4 - t);
  expect(total(home, 'Floors')).toBeCloseTo(floor, 5);
  const inside = 2 * (5 - t + 4 - t) * height;
  const outside = 2 * (5 + t + 4 + t) * height;
  expect(total(home, 'Walls and ceilings')).toBeCloseTo(inside + outside + floor, 5);
});

test('doors and windows are counted by size, and leave a hole on both sides', () => {
  const before = total({ ...emptyHome(), floors: [room] }, 'Walls and ceilings');
  const door = openingAt(room, openingPreset('panel'), { x: 2, y: 0 }, 0.5)!;
  const home = { ...emptyHome(), floors: [addOpening(room, door)] };
  expect(total(home, 'Doors and windows')).toBe(1);
  expect(before - total(home, 'Walls and ceilings')).toBeCloseTo(2 * door.width * door.height, 5);
});

test('furniture is added up over all floors', () => {
  const home = TEMPLATES.find((x) => x.id === 'house')!.build();
  const items = home.floors.flatMap((f) => Object.values(f.items));
  expect(total(home, 'Furniture')).toBe(items.length);
});

test('a roof counts once it has been chosen', () => {
  const home = { ...emptyHome(), floors: [room] };
  expect(total(home, 'Roof')).toBe(0);
  expect(total({ ...home, roof: DEFAULT_ROOF }, 'Roof')).toBeGreaterThan(20);
});

test('the spreadsheet quotes what needs it', () => {
  const line = {
    priceKey: 'k',
    group: 'Furniture',
    name: 'A "big", sofa',
    quantity: 2,
    unit: 'piece',
  } as const;
  expect(toCsv([line], { k: 9.5 }, 'EUR').split('\r\n')[1]).toBe(
    'Furniture,"A ""big"", sofa",,2,piece,2,9.5,19.00,',
  );
});

test('real products get a line and a price of their own', () => {
  const home = TEMPLATES.find((x) => x.id === 'apartment')!.build();
  const chairs = quantities(home).find((l) => l.name === 'Dining chair')!;
  expect(chairs.quantity).toBe(2);
  const prices = { [chairs.priceKey]: 50 };
  const changed = setProduct(home, [chairs.items![0]!], { name: 'Oslo', price: 80 });
  const lines = quantities(changed);
  const oslo = lines.find((l) => l.name === 'Oslo')!;
  expect(unitPrice(oslo, prices)).toBe(80);
  expect(
    unitPrice(
      lines.find((l) => l.name === 'Dining chair')!,
      prices,
    ),
  ).toBe(50);

  // A named product never takes the price of its kind.
  const unpriced = quantities(setProduct(changed, oslo.items!, { price: undefined }));
  expect(
    unitPrice(
      unpriced.find((l) => l.name === 'Oslo')!,
      prices,
    ),
  ).toBeUndefined();
});

test('what is already owned costs nothing, and leaves no trace when undone', () => {
  const home = TEMPLATES.find((x) => x.id === 'studio')!.build();
  const line = quantities(home).find((l) => l.priceKey === 'Furniture/fridge')!;
  const owned = setProduct(home, line.items!, { owned: true });
  const prices = { [line.priceKey]: 400 };
  expect(lineCost(line, prices)).toBe(400);
  expect(
    lineCost(
      quantities(owned).find((l) => l.priceKey === 'Furniture/fridge')!,
      prices,
    ),
  ).toBe(0);
  expect(setProduct(owned, line.items!, { owned: false })).toEqual(home);
});

test('paint is bought by the litre, everything else with some to spare', () => {
  const surface = { group: 'Floors', name: '', quantity: 20, unit: 'm²' } as const;
  expect(toBuy({ ...surface, priceKey: 'Walls and ceilings/paint' })).toEqual({
    amount: 4,
    unit: 'l',
  });
  expect(toBuy({ ...surface, priceKey: 'Floors/tile' })).toEqual({ amount: 22, unit: 'm²' });
});

test('links may only lead to web pages', () => {
  expect(productSchema.safeParse({ link: 'https://example.com/sofa?id=1' }).success).toBe(true);
  expect(productSchema.safeParse({ link: 'javascript:alert(1)' }).success).toBe(false);
});

test('a name cannot become a formula in the spreadsheet', () => {
  const line = { priceKey: 'k', group: 'Furniture', quantity: 1, unit: 'piece' } as const;
  expect(toCsv([{ ...line, name: '=1+1' }], {}, 'EUR')).toContain("'=1+1");
});
