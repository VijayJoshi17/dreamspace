import { beforeEach, expect, test } from 'vitest';
import { wireRoom } from '../catalog/electrical';
import { TEMPLATES } from '../catalog/templates';
import { useDesign } from './design';
import { useEditor } from './editor';
import {
  advance,
  enterHome,
  flipSwitch,
  goTo,
  leaveHome,
  takeStairs,
  teleport,
  useWalk,
} from './walk';

const arrive = () => {
  for (let i = 0; i < 2000 && advance(1 / 60); i++);
  return useWalk.getState().walker!;
};

beforeEach(() => {
  leaveHome();
  useDesign.getState().load(TEMPLATES.find((t) => t.id === 'house')!.build());
});

test('pointing at the stairs leads up, and then down again', () => {
  enterHome();
  const stairs = Object.values(useDesign.getState().design.items).find((i) => i.type === 'stairs')!;
  teleport({ x: 6.6, y: 5.3 });
  expect(takeStairs(stairs.id)).toBe(true);
  const top = arrive();
  expect(top.floor).toBe(1);
  expect(top.feet).toBeGreaterThan(2.5);
  expect(takeStairs(stairs.id)).toBe(true);
  expect(arrive()).toMatchObject({ floor: 0, feet: 0 });
  expect(takeStairs('something else')).toBe(false);
});

test('a walk to the foot of a wall stops where the room can still be seen', () => {
  enterHome();
  teleport({ x: 2.8, y: 4.8 });
  goTo({ x: 0.4, y: 4.8 });
  expect(arrive().x).toBeGreaterThan(0.9);
  // In the open they go exactly where they were sent.
  goTo({ x: 2.8, y: 4.8 });
  expect(arrive()).toMatchObject({ x: 2.8, y: 4.8 });
});

test('a walk to a glass door stops before it', () => {
  useDesign.getState().load(TEMPLATES.find((t) => t.id === 'studio')!.build());
  enterHome();
  goTo({ x: 0.3, y: 3.29 });
  expect(arrive().x).toBeGreaterThan(0.9);
});

test('a switch turns the lights of its room on by day and off at night', () => {
  const { apply, design } = useDesign.getState();
  apply((d) => Object.keys(design.rooms).reduce(wireRoom, d));
  const items = Object.values(useDesign.getState().design.items);
  const id = items.find((i) => i.type === 'light-switch')!.id;
  const states = () => Object.values(useEditor.getState().lights);
  useEditor.getState().setHour(14);
  flipSwitch(id);
  expect(states()).toEqual([true]);
  flipSwitch(id);
  expect(states()).toEqual([false]);
  useEditor.getState().setHour(21);
  expect(states()).toEqual([]);
  flipSwitch(id);
  expect(states()).toEqual([false]);
});
