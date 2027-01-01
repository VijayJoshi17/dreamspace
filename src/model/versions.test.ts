import { expect, test } from 'vitest';
import { extras, summarise } from '../catalog/compare';
import { setProduct } from '../catalog/quantities';
import { TEMPLATES } from '../catalog/templates';
import { edit } from './operations';
import { familyOf, newVersion } from './versions';

const home = TEMPLATES.find((t) => t.id === 'apartment')!.build();

test('versions count up and belong together', () => {
  const second = newVersion(home, [home]);
  const third = newVersion(second, [home, second]);
  expect(second.name).toBe('One-bedroom apartment – version 2');
  expect(third.name).toBe('One-bedroom apartment – version 3');
  expect(new Set([home, second, third].map(familyOf))).toEqual(new Set([home.id]));
  expect(new Set([home.id, second.id, third.id]).size).toBe(3);
  // Another from the first one skips the names that are taken.
  expect(newVersion(home, [home, second, third]).name).toMatch(/version 4$/);
});

test('a long name keeps its number', () => {
  const name = newVersion({ ...home, name: 'x'.repeat(120) }, []).name;
  expect(name).toHaveLength(120);
  expect(name).toMatch(/version 2$/);
});

test('comparing shows what one has and the other has not', () => {
  const floor = home.floors[0]!;
  const sofa = Object.values(floor.items).find((i) => i.type === 'sofa')!;
  const without = {
    ...home,
    floors: [edit(floor, (d) => void delete d.items[sofa.id])],
  };
  expect(extras(home, without)).toEqual(['Sofa']);
  expect(extras(without, home)).toEqual([]);
  const [a, b] = [summarise(home), summarise(without)];
  expect(b.open - a.open).toBeCloseTo(sofa.width * sofa.depth, 5);
  expect(b.pieces).toBe(a.pieces - 1);
  const priced = summarise(setProduct(home, [sofa.id], { price: 700 }));
  expect(priced.cost).toBe(700);
  expect(priced.unpriced).toBe(a.unpriced - 1);
});
