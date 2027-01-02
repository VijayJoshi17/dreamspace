import { describe, expect, test } from 'vitest';
import { distance } from '../model/geometry';
import { addOpening, addRectangle, edit, emptyDesign, patch } from '../model/operations';
import type { Design, Item } from '../model/types';
import { checkFloor } from './check';
import { checkPower, circuits, isElectrical, wireRoom } from './electrical';
import { furnishRoom, ROOM_KINDS, type RoomKind } from './furnish';
import { itemType } from './furniture';
import { openingAt, openingPreset } from './openings';
import { createItem } from './placing';
import { quantities } from './quantities';
import { TEMPLATES } from './templates';

const wireAll = (d: Design) => Object.keys(d.rooms).reduce(wireRoom, d);
const notes = (d: Design) =>
  checkPower(d).flatMap((r) => r.notes.map((n) => `${r.name}: ${n.text}`));
const wired = (d: Design) => Object.values(d.items).filter(isElectrical);

describe.each(TEMPLATES.map((t) => [t.id, t] as const))('%s', (_, template) => {
  const home = template.build();
  test.each(home.floors.map((f) => [f.name, f] as const))('%s gets all it needs', (__, floor) => {
    const before = notes(floor);
    if (Object.keys(floor.rooms).length > 0) expect(before.length).toBeGreaterThan(0);
    const next = wireAll(floor);
    expect(notes(next)).toEqual([]);
    for (const r of checkPower(next)) expect(r.sockets).toBeGreaterThanOrEqual(1);
    // The rest of the home is as good as it was.
    const index = home.floors.indexOf(floor);
    const whole = { ...home, floors: home.floors.map((f, i) => (i === index ? next : f)) };
    expect(checkFloor(whole, next)).toEqual(checkFloor(home, floor));
    // Nothing is added twice.
    expect(wireAll(next)).toBe(next);
  });
});

test.each(Object.keys(ROOM_KINDS) as RoomKind[])('a furnished %s can be wired', (kind) => {
  let d = addRectangle(emptyDesign(), { x: 0, y: 0 }, { x: 4, y: 3.4 });
  d = addOpening(d, openingAt(d, openingPreset('panel'), { x: 3.2, y: 3.35 }, 0.5)!);
  d = addOpening(d, openingAt(d, openingPreset('casement'), { x: 2, y: 0.05 }, 0.5)!);
  const id = Object.keys(d.rooms)[0]!;
  d = patch(d, 'rooms', id, { name: ROOM_KINDS[kind] });
  const next = wireRoom(furnishRoom(d, id, kind), id);
  expect(notes(next)).toEqual([]);
  for (const item of wired(next)) {
    const onWall = itemType(item.type)!.mount === 'wall';
    const gap = Math.min(item.x, item.y, 4 - item.x, 3.4 - item.y);
    if (onWall) expect(gap).toBeLessThan(0.15);
    // Not on the door or the window.
    if (onWall && item.y > 3) expect(Math.abs(item.x - 3.2)).toBeGreaterThan(0.45);
  }
  // Other furniture leaves the sockets in the wall.
  const again = furnishRoom(next, id, 'living');
  expect(wired(again)).toHaveLength(wired(next).length);
});

test('a socket beside the shower is a problem', () => {
  let d = addRectangle(emptyDesign(), { x: 0, y: 0 }, { x: 3, y: 3 });
  const id = Object.keys(d.rooms)[0]!;
  d = patch(d, 'rooms', id, { name: 'Bathroom' });
  const put = (type: string, x: number, y: number): Item => ({
    ...createItem(itemType(type)!),
    x,
    y,
  });
  const [shower, socket] = [put('shower', 0.6, 0.6), put('double-socket', 1.4, 0.07)];
  d = edit(d, (draft) => {
    draft.items[shower.id] = shower;
    draft.items[socket.id] = socket;
  });
  const [bath] = checkPower(d);
  expect(bath!.notes[0]).toMatchObject({ level: 'problem', items: [socket.id] });
});

test('switches are joined to the lamps of their room and appear on the list', () => {
  const home = TEMPLATES.find((t) => t.id === 'apartment')!.build();
  const floor = wireAll(home.floors[0]!);
  const lines = circuits(floor);
  expect(lines.length).toBeGreaterThan(3);
  for (const { from, to } of lines) expect(distance(from, to)).toBeLessThan(8);
  const list = quantities({ ...home, floors: [floor] }).filter((l) => l.group === 'Electrical');
  expect(list.map((l) => l.name)).toContain('Double socket');
});
