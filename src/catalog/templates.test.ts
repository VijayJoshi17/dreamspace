import { describe, expect, test } from 'vitest';
import { bounds, contains } from '../model/geometry';
import { parseHome } from '../model/parse';
import { checkFloor } from './check';
import { roomShapes } from '../model/topology';
import { itemType } from './furniture';
import { footprint } from './placing';
import { TEMPLATES } from './templates';

describe.each(TEMPLATES.map((t) => [t.name, t] as const))('%s', (_, template) => {
  const home = template.build();

  test('is a valid design', () => {
    const text = JSON.stringify(home);
    expect(parseHome(text)).toEqual(JSON.parse(text));
  });

  test('has nothing to complain about', () => {
    for (const floor of home.floors) {
      expect(checkFloor(home, floor).map((i) => i.title)).toEqual([]);
    }
  });

  test('furniture stands inside rooms and not in each other', () => {
    for (const floor of home.floors) {
      const rooms = roomShapes(floor);
      const items = Object.values(floor.items).map((item) => ({
        item,
        type: itemType(item.type)!,
        box: bounds(footprint(item))!,
      }));
      for (const { item } of items) {
        const room = rooms.find((r) => contains(r.outer, item));
        expect(room, `${item.type} is outside`).toBeDefined();
        for (const corner of footprint(item)) {
          expect(contains(room!.outer, corner), `${item.type} reaches through a wall`).toBe(true);
        }
      }
      const solid = items.filter((i) => !i.type.passable && !i.type.tabletop);
      for (const [n, a] of solid.entries()) {
        for (const b of solid.slice(n + 1)) {
          const x = Math.min(a.box.maxX, b.box.maxX) - Math.max(a.box.minX, b.box.minX);
          const y = Math.min(a.box.maxY, b.box.maxY) - Math.max(a.box.minY, b.box.minY);
          // Chairs may be pushed a little under a table.
          expect(Math.min(x, y), `${a.item.type} and ${b.item.type} overlap`).toBeLessThan(0.15);
        }
      }
    }
  });
});
