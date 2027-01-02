import type { Finish } from '../model/types';

/**
 * One primitive of a piece of furniture. Positions are in metres from the
 * middle of its footprint at floor level: x to the right, y up, z to the front.
 */
export interface Part {
  /** A ring lies flat; the middle of `size` is how thick it is. */
  shape: 'box' | 'cylinder' | 'ball' | 'ring' | 'prism';
  slot: string;
  /** Centre. */
  at: [number, number, number];
  size: [number, number, number];
  /** Of a prism: its convex side from the centre, as z and y, extruded along x. */
  side?: [number, number][];
  /** Corner radius of a box. */
  round?: number;
  /** Diameter at the top of a cylinder relative to the bottom. */
  taper?: number;
  /** Rotation around x, y and z. */
  turn?: [number, number, number];
}

export interface Slot {
  label: string;
  finish: Finish;
}

export interface ItemType {
  id: string;
  name: string;
  category: Category;
  /** Extra words people may search for. */
  keywords?: string;
  size: [width: number, depth: number, height: number];
  slots: Record<string, Slot>;
  build: (width: number, depth: number, height: number) => Part[];
  /** Turns its back to a wall when it is near one. */
  againstWall?: boolean;
  /** Hangs on a wall or from the ceiling, or lies in the slope of the roof. */
  mount?: 'wall' | 'ceiling' | 'roof';
  /** Height above the floor when it is placed. */
  elevation?: number;
  /** Other things can stand on top. */
  surface?: boolean;
  /** Things come to rest at this height, as on a sofa, rather than on top. */
  seat?: number;
  /** Stands on a surface when placed over one. */
  tabletop?: boolean;
  /** People can walk over or under it. */
  passable?: boolean;
  /** Position of the bulb, as a fraction of the height. */
  light?: number;
}

export const CATEGORIES = [
  'Living',
  'Bedroom',
  'Kids',
  'Dining',
  'Kitchen',
  'Bathroom',
  'Laundry',
  'Office',
  'Hobbies',
  'Lighting',
  'Decor',
  'Plants',
  'Textiles',
  'Outdoor',
  'Structure',
  'Electrical',
] as const;
export type Category = (typeof CATEGORIES)[number];

export const box = (
  slot: string,
  [x, y, z]: [number, number, number],
  [w, h, d]: [number, number, number],
  extra: Partial<Part> = {},
): Part => ({ shape: 'box', slot, at: [x, y + h / 2, z], size: [w, h, d], ...extra });

export const tube = (
  slot: string,
  [x, y, z]: [number, number, number],
  diameter: number,
  height: number,
  extra: Partial<Part> = {},
): Part => ({
  shape: 'cylinder',
  slot,
  at: [x, y + height / 2, z],
  size: [diameter, height, diameter],
  ...extra,
});

export const ball = (
  slot: string,
  at: [number, number, number],
  size: [number, number, number],
  extra: Partial<Part> = {},
): Part => ({ shape: 'ball', slot, at, size, ...extra });

/** An upright cylinder that may be deeper than it is wide. */
export const disc = (
  slot: string,
  [x, y, z]: [number, number, number],
  [w, h, d]: [number, number, number],
  extra: Partial<Part> = {},
): Part => ({ shape: 'cylinder', slot, at: [x, y + h / 2, z], size: [w, h, d], ...extra });

/** A round bar between two points. */
export function rod(
  slot: string,
  from: [number, number, number],
  to: [number, number, number],
  thick: number,
): Part {
  const [x, y, z] = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
  const length = Math.hypot(x, y, z) || 1e-3;
  return {
    shape: 'cylinder',
    slot,
    at: [from[0] + x / 2, from[1] + y / 2, from[2] + z / 2],
    size: [thick, length, thick],
    turn: [Math.acos(y / length), Math.atan2(x, z), 0],
  };
}

export const ring = (
  slot: string,
  at: [number, number, number],
  diameter: number,
  thick: number,
  extra: Partial<Part> = {},
): Part => ({ shape: 'ring', slot, at, size: [diameter, thick, diameter], ...extra });

/** Turns something flat so that it faces the front. */
export const FACING: [number, number, number] = [Math.PI / 2, 0, 0];

/** Moves parts together. */
export const shift = (parts: Part[], x: number, y: number, z: number): Part[] =>
  parts.map((p) => ({ ...p, at: [p.at[0] + x, p.at[1] + y, p.at[2] + z] }));

/** `count` evenly spaced positions across `span`, and the width of each. */
export function spread(count: number, span: number, gap = 0) {
  const width = (span - gap * (count - 1)) / count;
  return Array.from({ length: count }, (_, i) => ({
    x: -span / 2 + width / 2 + i * (width + gap),
    width,
  }));
}

export const fitCount = (span: number, each: number) => Math.max(1, Math.round(span / each));

export const SIDES = [-1, 1] as const;

export function legs(
  slot: string,
  w: number,
  d: number,
  h: number,
  thick = 0.05,
  round = false,
): Part[] {
  return SIDES.flatMap((i) =>
    SIDES.map((j) => {
      const at: [number, number, number] = [(i * (w - thick)) / 2, 0, (j * (d - thick)) / 2];
      return round ? tube(slot, at, thick, h) : box(slot, at, [thick, h, thick]);
    }),
  );
}

export const slot = (label: string, material: string, color?: string): Slot => ({
  label,
  finish: color ? { material, color } : { material },
});

export const darkWood = slot('Legs', 'walnut');
export const steel = slot('Handles', 'steel');
export const SCREEN = slot('Screen', 'lacquer', '#15181b');
export const white = (label: string) => slot(label, 'lacquer', '#f6f6f3');
export const shade = slot('Shade', 'glow');

export const kitchenSlots = {
  fronts: slot('Fronts', 'paint', '#5f7470'),
  body: slot('Carcass', 'paint', '#55686a'),
  worktop: slot('Worktop', 'marble'),
  handles: slot('Handles', 'brass'),
};
export const black = (label: string) => slot(label, 'steel', '#2c2f31');
