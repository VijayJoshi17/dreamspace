import { expect, test } from 'vitest';
import { contains } from '../model/geometry';
import { roomShapes } from '../model/topology';
import { approach, EYES } from './approach';
import { itemType } from './furniture';
import { footprint } from './placing';
import { TEMPLATES } from './templates';
import { startWalk } from './walking';

test.each(TEMPLATES.map((t) => [t.id, t] as const))(
  'things in the %s can be seen up close',
  (_, t) => {
    const home = t.build();
    let seen = 0;
    let all = 0;
    home.floors.forEach((floor, level) => {
      const walker = startWalk(home, level);
      for (const item of Object.values(floor.items)) {
        const type = itemType(item.type)!;
        if (item.type === 'stairs' || type.passable) continue;
        const room = roomShapes(floor).find((r) => contains(r.outer, item));
        if (!room) continue;
        all++;
        const close = approach(home, walker, item.id, 16 / 9);
        if (!close) continue;
        seen++;
        const { walker: at, eyes, fov } = close;
        expect(contains(room.outer, at), item.type).toBe(true);
        // Nobody stands in what they look at, unless it hangs above or lies on something.
        if (item.elevation < 0.1) expect(contains(footprint(item), at), item.type).toBe(false);
        expect(Math.hypot(at.x - item.x, at.y - item.y)).toBeLessThan(5);
        expect(eyes).toBeGreaterThanOrEqual(0.9);
        expect(eyes).toBeLessThanOrEqual(EYES);
        expect(fov).toBeGreaterThanOrEqual(22);
        // They face it.
        const ahead = { x: Math.sin(at.heading), y: -Math.cos(at.heading) };
        expect((item.x - at.x) * ahead.x + (item.y - at.y) * ahead.y).toBeGreaterThan(0);
      }
    });
    expect(seen / Math.max(1, all)).toBeGreaterThan(0.95);
  },
);
