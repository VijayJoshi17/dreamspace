import { expect, test } from 'vitest';
import { TEMPLATES } from '../catalog/templates';
import { fromShareHash, toShareHash } from './share';

test.each(TEMPLATES.map((t) => [t.name, t] as const))(
  'a link holds all of it: %s',
  async (_, t) => {
    const home = t.build();
    const hash = await toShareHash(home);
    expect(hash).toMatch(/^#home=[\w-]+$/);
    // Chat apps and browsers cope with links of this length.
    expect(hash.length).toBeLessThan(8000);
    const back = await fromShareHash(hash);
    expect(back.name).toBe(home.name);
    back.floors.forEach((floor, i) => {
      expect(Object.keys(floor.items)).toEqual(Object.keys(home.floors[i]!.items));
      expect(Object.keys(floor.rooms)).toEqual(Object.keys(home.floors[i]!.rooms));
    });
  },
);

test('traced pictures are not shared', async () => {
  const home = TEMPLATES[0]!.build();
  const trace = { src: 'data:image/png;base64,AAAA', x: 0, y: 0, width: 1, height: 1, opacity: 1 };
  home.floors[0] = { ...home.floors[0]!, trace };
  const back = await fromShareHash(await toShareHash(home));
  expect(back.floors[0]!.trace).toBeUndefined();
});

test('damaged links are refused', async () => {
  const hash = await toShareHash(TEMPLATES[0]!.build());
  await expect(fromShareHash(hash.slice(0, -40))).rejects.toThrow('incomplete');
  await expect(fromShareHash('#home=%%%')).rejects.toThrow('incomplete');
  await expect(fromShareHash('#home=')).rejects.toThrow();
});
