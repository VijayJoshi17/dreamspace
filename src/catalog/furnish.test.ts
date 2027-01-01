import { describe, expect, test } from 'vitest';
import { contains } from '../model/geometry';
import { addOpening, addRectangle, edit, emptyDesign } from '../model/operations';
import { roomShapes } from '../model/topology';
import type { Design } from '../model/types';
import { checkFloor } from './check';
import { furnishRoom, roomKind, type RoomKind } from './furnish';
import { itemType } from './furniture';
import { openingAt, openingPreset } from './openings';
import { footprint } from './placing';
import { STYLES, styleRoom } from './styles';
import { walk } from './walking';
import { emptyHome } from '../model/home';

function room(width: number, depth: number) {
  let d = addRectangle(emptyDesign(), { x: 0, y: 0 }, { x: width, y: depth });
  d = addOpening(d, openingAt(d, openingPreset('panel'), { x: 0.8, y: depth }, 0.4)!);
  return addOpening(d, openingAt(d, openingPreset('casement'), { x: width / 2, y: 0 }, 0.4)!);
}
const only = (d: Design) => Object.keys(d.rooms)[0]!;
const types = (d: Design) => Object.values(d.items).map((i) => i.type);

const CASES: [RoomKind, number, number, string[]][] = [
  ['living', 5.5, 4.5, ['sofa', 'coffee-table', 'tv', 'armchair', 'rug']],
  ['living', 9, 6, ['corner-sofa', 'tv', 'bookcase', 'plant']],
  ['bedroom', 4.2, 3.8, ['king-bed', 'nightstand', 'wardrobe']],
  ['bedroom', 2.8, 2.9, ['single-bed', 'wardrobe']],
  ['kitchen', 5, 4, ['fridge', 'sink-unit', 'cooker', 'hood', 'dining-chair']],
  ['kitchen', 2.6, 2.4, ['sink-unit', 'cooker']],
  ['dining', 4, 3.6, ['dining-table', 'dining-chair', 'pendant', 'sideboard']],
  ['bathroom', 2.8, 2.4, ['bathtub', 'toilet', 'vanity']],
  ['bathroom', 2, 1.9, ['toilet', 'vanity']],
  ['study', 3.4, 3, ['desk', 'office-chair', 'monitor', 'bookcase']],
  ['kids', 4, 3.6, ['bunk-bed', 'wardrobe', 'cube-shelf', 'teddy']],
  ['kids', 2.7, 2.8, ['single-bed', 'wardrobe']],
  ['laundry', 2.8, 2, ['washer', 'dryer', 'utility-sink']],
  ['laundry', 1.6, 1.8, ['washer', 'utility-sink']],
  ['hallway', 4, 1.9, ['chest', 'mirror']],
];

describe.each(CASES)('furnishing a %s of %s × %s m', (kind, width, depth, wanted) => {
  const before = room(width, depth);
  const after = furnishRoom(before, only(before), kind);

  test('has what it needs', () => {
    expect(types(after)).toEqual(expect.arrayContaining(wanted));
  });

  test('everything stands inside and nothing in each other', () => {
    const { outer } = roomShapes(after)[0]!;
    const solid = Object.values(after.items).filter((i) => {
      const type = itemType(i.type)!;
      return !type.passable && i.elevation === 0;
    });
    const spans = solid.map((i) => {
      const corners = footprint(i);
      for (const c of corners) expect(contains(outer, c), i.type).toBe(true);
      const xs = corners.map((c) => c.x);
      const ys = corners.map((c) => c.y);
      return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)] as const;
    });
    spans.forEach((a, i) =>
      spans.slice(i + 1).forEach((b, j) => {
        const gap = Math.max(b[0] - a[1], a[0] - b[1], b[2] - a[3], a[2] - b[3]);
        // Chairs are pushed in a little.
        const tucked = `${solid[i]!.type} ${solid[i + 1 + j]!.type}`.includes('chair')
          ? 0.12
          : 0.011;
        expect(gap, `${solid[i]!.type} ${solid[i + 1 + j]!.type}`).toBeGreaterThan(-tucked);
      }),
    );
  });

  test('passes its own check', () => {
    const problems = checkFloor({ ...emptyHome(), floors: [after] }, after).filter(
      (i) => i.level === 'problem',
    );
    expect(problems.map((i) => i.title)).toEqual([]);
  });

  test('windows are dressed', () => {
    if (kind === 'hallway') return;
    expect(types(after).some((t) => t === 'curtains' || t === 'roller-blind')).toBe(true);
  });

  test('the door can be used', () => {
    const home = { ...emptyHome(), floors: [after] };
    const outside = { x: 0.8, y: depth + 0.6, floor: 0, feet: 0, heading: 0, pitch: 0 };
    expect(walk(home, outside, { x: 0, y: -1.1 }).y).toBeLessThan(depth - 0.45);
  });
});

test('only the room itself is furnished', () => {
  let d = room(5, 4);
  const first = only(d);
  d = addRectangle(d, { x: 5, y: 0 }, { x: 9, y: 4 });
  const other = Object.keys(d.rooms).find((r) => r !== first)!;
  d = furnishRoom(d, other, 'bedroom');
  const beds = types(d);
  const both = furnishRoom(furnishRoom(d, first, 'living'), first, 'study');
  expect(types(both)).toEqual(expect.arrayContaining([...beds, 'desk']));
  expect(types(both)).not.toContain('sofa');
});

test('rooms are recognised by name', () => {
  expect(roomKind('Master bedroom')).toBe('bedroom');
  expect(roomKind('Home office')).toBe('study');
  expect(roomKind('Kids bedroom')).toBe('kids');
  expect(roomKind('Utility room')).toBe('laundry');
  expect(roomKind('WC')).toBe('bathroom');
  expect(roomKind('Room 3')).toBeNull();
});

test('styles change finishes and nothing else', () => {
  const before = room(5, 4);
  const d = furnishRoom(before, only(before), 'living');
  for (const style of STYLES) {
    const styled = styleRoom(d, only(d), style);
    expect(styled.rooms[only(d)]!.floor).toEqual(style.floor);
    const plain = (x: Design) =>
      edit(x, (draft) => {
        for (const i of Object.values(draft.items)) draft.items[i.id] = { ...i, finishes: {} };
      }).items;
    expect(plain(styled)).toEqual(plain(d));
    const sofa = Object.values(styled.items).find((i) => i.type === 'sofa')!;
    expect(sofa.finishes.fabric).toEqual(style.fabric);
  }
});
