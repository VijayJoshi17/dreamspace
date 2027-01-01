import { describe, expect, test } from 'vitest';
import { add, rotate } from '../model/geometry';
import { emptyHome, floorElevation } from '../model/home';
import { addOpening, addRectangle } from '../model/operations';
import { openingAt, openingPreset } from './openings';
import { TEMPLATES } from './templates';
import { doorsNear, startWalk, walk, type Walker } from './walking';

/** Two rooms of 4 × 4 m side by side with a door between them. */
function twoRooms(door = 'panel') {
  const home = emptyHome();
  let floor = addRectangle(home.floors[0]!, { x: 0, y: 0 }, { x: 4, y: 4 });
  floor = addRectangle(floor, { x: 4, y: 0 }, { x: 8, y: 4 });
  const opening = openingAt(floor, openingPreset(door), { x: 4, y: 2 }, 0.3)!;
  return { ...home, floors: [addOpening(floor, opening)] };
}
const at = (x: number, y: number): Walker => ({ x, y, floor: 0, feet: 0, heading: 0, pitch: 0 });

describe('walking', () => {
  test('walls stop a walker, who slides along them', () => {
    const end = walk(twoRooms(), at(2, 2), { x: -10, y: -1 });
    expect(end.x).toBeCloseTo(0.27, 1);
    expect(end.y).toBeLessThan(1.5);
  });

  test('doors let a walker through, windows do not', () => {
    expect(walk(twoRooms(), at(2, 2), { x: 4, y: 0 }).x).toBeCloseTo(6, 1);
    expect(walk(twoRooms('casement'), at(2, 2), { x: 4, y: 0 }).x).toBeLessThan(4);
    expect(walk(twoRooms(), at(2, 0.8), { x: 4, y: 0 }).x).toBeLessThan(4);
  });

  test('a door opens when someone is near', () => {
    const [floor] = twoRooms().floors;
    expect(doorsNear(floor!, { x: 3, y: 2 })).toHaveLength(1);
    expect(doorsNear(floor!, { x: 1, y: 2 })).toHaveLength(0);
  });

  test('stairs lead to the next floor and back', () => {
    const home = TEMPLATES.find((t) => t.id === 'house')!.build();
    const stairs = Object.values(home.floors[0]!.items).find((i) => i.type === 'stairs')!;
    const foot = add(stairs, rotate({ x: 0, y: stairs.depth / 2 + 0.3 }, stairs.rotation));
    const up = rotate({ x: 0, y: -stairs.depth - 0.35 }, stairs.rotation);
    // They end at a wall, with the landing beside them.
    const end = walk(home, at(foot.x, foot.y), up);
    const top = walk(home, end, { x: 0, y: -1 });
    expect(top.floor).toBe(1);
    expect(top.feet).toBeCloseTo(floorElevation(home, 1), 1);
    const back = walk(home, { ...end }, { x: -up.x, y: -up.y });
    expect(back.floor).toBe(0);
    expect(back.feet).toBeCloseTo(0, 5);
  });

  test.each(TEMPLATES.map((t) => [t.name, t] as const))('starts with room to move: %s', (_, t) => {
    const home = t.build();
    for (const floor of home.floors.keys()) {
      const start = startWalk(home, floor);
      const ahead = { x: Math.sin(start.heading), y: -Math.cos(start.heading) };
      const end = walk(home, start, ahead);
      expect(Math.hypot(end.x - start.x, end.y - start.y)).toBeGreaterThan(0.3);
    }
  });
});
