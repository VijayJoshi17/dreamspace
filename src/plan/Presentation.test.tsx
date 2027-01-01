import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { standingShapes } from '../catalog/check';
import { TEMPLATES } from '../catalog/templates';
import { bestView, roomsToShow } from '../catalog/views';
import { contains } from '../model/geometry';
import { Presentation } from './Presentation';

const ALL = { pictures: false, plans: true, list: true, prices: true };
const NONE = { cover: null, rooms: [] };

test.each(TEMPLATES.map((t) => [t.id, t] as const))(
  'rooms of the %s are seen from inside',
  (_, t) => {
    for (const floor of t.build().floors) {
      for (const { room, outer } of roomsToShow(floor)) {
        const view = bestView(floor, room.id)!;
        expect(contains(outer, view)).toBe(true);
        expect(standingShapes(floor).some((s) => contains(s, view))).toBe(false);
        // Most furniture is in front of the camera, not behind it.
        const ahead = { x: Math.sin(view.heading), y: -Math.cos(view.heading) };
        const items = Object.values(floor.items).filter((i) => contains(outer, i));
        const seen = items.filter((i) => (i.x - view.x) * ahead.x + (i.y - view.y) * ahead.y > 0);
        expect(seen.length).toBeGreaterThan(items.length / 2);
      }
    }
  },
);

test('prices are only shown when they are wanted and known', () => {
  const home = TEMPLATES.find((t) => t.id === 'apartment')!.build();
  const priced = { ...home, costs: { currency: 'EUR', prices: { 'Furniture/sofa': 700 } } };
  const html = (h: typeof home, prices: boolean) =>
    renderToStaticMarkup(
      <Presentation home={h} units="metric" include={{ ...ALL, prices }} pictures={NONE} />,
    );
  expect(html(priced, true)).toContain('Unit price');
  expect(html(priced, true)).toContain('700.00');
  expect(html(priced, false)).not.toMatch(/Unit price|700\.00/);
  expect(html(home, true)).not.toContain('Unit price');
});
