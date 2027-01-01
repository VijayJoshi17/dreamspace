import { describe, expect, test } from 'vitest';
import { addRectangle, addWalls, emptyDesign } from './operations';
import { DEFAULT_ROOF, roofArea, roofFaces } from './roof';
import type { Design, Roof } from './types';

const rect = (x: number, y: number, w: number, h: number) => (d: Design) =>
  addRectangle(d, { x, y }, { x: x + w, y: y + h });
const simple = rect(0, 0, 8, 4)(emptyDesign());
const roof = (values: Partial<Roof>): Roof => ({
  ...DEFAULT_ROOF,
  pitch: 45,
  overhang: 0,
  ...values,
});
const faces = (design: Design, r: Roof, kind: string) =>
  roofFaces(design, r).filter((f) => f.kind === kind);
const peak = (design: Design, r: Roof) =>
  Math.max(...faces(design, r, 'cover').flatMap((f) => f.corners.map((c) => c[1])));

describe('roofs', () => {
  const { thickness, height } = Object.values(simple.walls)[0]!;
  const half = (4 + thickness) / 2;

  test('a gable roof has two slopes and two gables', () => {
    expect(faces(simple, roof({}), 'cover')).toHaveLength(2);
    expect(faces(simple, roof({}), 'gable')).toHaveLength(2);
    expect(peak(simple, roof({}))).toBeCloseTo(height + half + 0.16, 5);
  });

  test('a hip roof slopes on all sides to the same height', () => {
    const r = roof({ type: 'hip' });
    expect(
      faces(simple, r, 'cover')
        .map((f) => f.corners.length)
        .sort(),
    ).toEqual([3, 3, 4, 4]);
    expect(faces(simple, r, 'gable')).toHaveLength(0);
    expect(peak(simple, r)).toBeCloseTo(height + half + 0.16, 5);
  });

  test('an L-shaped home gets a roof over each wing', () => {
    const shape = rect(0, 4, 3, 5)(simple);
    expect(faces(shape, roof({}), 'cover')).toHaveLength(4);
    expect(faces(shape, roof({}), 'gable')).toHaveLength(4);
  });

  test('rooms inside do not matter', () => {
    const divided = addWalls(simple, [
      { x: 3, y: 0 },
      { x: 3, y: 4 },
    ]);
    expect(roofFaces(divided, roof({}))).toHaveLength(roofFaces(simple, roof({})).length);
  });

  test('a home at an angle still gets a gable roof', () => {
    const turn = ([x, y]: number[]) => ({ x: x! * 0.8 - y! * 0.6, y: x! * 0.6 + y! * 0.8 });
    const corners = [
      [0, 0],
      [8, 0],
      [8, 4],
      [0, 4],
      [0, 0],
    ].map(turn);
    const design = addWalls(emptyDesign(), corners);
    expect(faces(design, roof({}), 'gable')).toHaveLength(2);
    expect(peak(design, roof({}))).toBeCloseTo(height + half + 0.16, 5);
  });

  test('other shapes slope from every side', () => {
    const corners = [
      [0, 0],
      [6, 0],
      [8, 3],
      [4, 6],
      [0, 4],
      [0, 0],
    ];
    const design = addWalls(
      emptyDesign(),
      corners.map(([x, y]) => ({ x: x!, y: y! })),
    );
    expect(faces(design, roof({}), 'cover')).toHaveLength(5);
  });

  test('area follows pitch and overhang', () => {
    const plan = (8 + thickness) * (4 + thickness);
    expect(roofArea(simple, roof({ type: 'flat' }))).toBeCloseTo(plan, 3);
    expect(roofArea(simple, roof({}))).toBeCloseTo(plan * Math.SQRT2, 3);
    const wide = (9 + thickness) * (5 + thickness);
    expect(roofArea(simple, roof({ type: 'flat', overhang: 0.5 }))).toBeCloseTo(wide, 3);
  });

  test('nothing to cover', () => {
    expect(roofFaces(emptyDesign(), DEFAULT_ROOF)).toEqual([]);
    expect(roofArea(emptyDesign(), DEFAULT_ROOF)).toBe(0);
  });
});
