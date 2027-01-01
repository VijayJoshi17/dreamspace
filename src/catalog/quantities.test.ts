import { expect, test } from 'vitest';
import { emptyHome } from '../model/home';
import { addOpening, addRectangle, emptyDesign } from '../model/operations';
import { DEFAULT_ROOF } from '../model/roof';
import { openingAt, openingPreset } from './openings';
import { quantities, toCsv } from './quantities';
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
    'Furniture,"A ""big"", sofa",,2,piece,9.5,19.00',
  );
});
