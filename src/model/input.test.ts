import { describe, expect, test } from 'vitest';
import { addRectangle, emptyDesign } from './operations';
import { snapPoint, snapWallShift } from './snap';
import { formatLength, parseLength } from './units';

describe('lengths', () => {
  test.each([
    ['3.2', 'metric', 3.2],
    ['3,2', 'metric', 3.2],
    ['320 cm', 'imperial', 3.2],
    ['10', 'imperial', 3.048],
    [`10' 6"`, 'metric', 3.2004],
    ['10ft 6', 'metric', 3.2004],
    ['6′ 2″', 'imperial', 1.8796],
    ['30"', 'metric', 0.762],
  ] as const)('%s', (text, units, metres) => {
    expect(parseLength(text, units)).toBeCloseTo(metres, 6);
  });

  test.each(['', 'abc', '-3', '3 m 2', '1e5'])('"%s" is not a length', (text) => {
    expect(parseLength(text, 'metric')).toBeNull();
  });

  test('formatting', () => {
    expect(formatLength(3.2, 'metric')).toBe('3.20 m');
    expect(formatLength(3.2004, 'imperial')).toBe('10′ 6″');
    expect(formatLength(0.3047, 'imperial')).toBe('1′ 0″');
    expect(formatLength(0.1, 'imperial')).toBe('4″');
  });
});

describe('snapping', () => {
  const room = addRectangle(emptyDesign(), { x: 0, y: 0 }, { x: 4, y: 4 });
  const snap = (x: number, y: number, from?: { x: number; y: number }) =>
    snapPoint(room, { x, y }, { tolerance: 0.15, from });

  test('corners win over walls', () => {
    expect(snap(0.1, 0.05)).toMatchObject({ point: { x: 0, y: 0 }, target: 'corner' });
    expect(snap(2, 0.1)).toMatchObject({ point: { x: 2, y: 0 }, target: 'wall' });
  });

  test('a line keeps a round angle and stops at walls', () => {
    const { point } = snap(2.08, 7, { x: 2, y: 5 });
    expect(point.x).toBeCloseTo(2);
    const hit = snap(2.05, 3.95, { x: 2, y: 2 });
    expect(hit.target).toBe('wall');
    expect(hit.point.x).toBeCloseTo(2);
    expect(hit.point.y).toBeCloseTo(4);
  });

  test('free positions line up with corners, otherwise with the grid', () => {
    expect(snap(4.1, 7.02)).toMatchObject({ point: { x: 4 } });
    expect(snap(4.1, 7.02).point.y).toBeCloseTo(7);
    expect(snap(6.52, 6.49).point.x).toBeCloseTo(6.5);
  });

  test('walls move only sideways', () => {
    const top = Object.values(room.walls).find(
      (w) => room.points[w.a]!.y === 0 && room.points[w.b]!.y === 0,
    )!;
    const shift = snapWallShift(room, top.id, { x: 1, y: -0.51 }, 0.1);
    expect(shift.x).toBeCloseTo(0);
    expect(shift.y).toBeCloseTo(-0.5);
  });
});
