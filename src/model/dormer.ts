import { add, rotate, scale } from './geometry';
import type { Plane } from './roof';
import type { Design, Item, Point } from './types';

/**
 * Dormers stand in the slope of the roof, with a wall and a window in front and
 * a small roof of their own that runs back until the main roof is as high. To
 * the ceiling they are one more part of the roof. An item's depth and elevation
 * follow from the roof, and are set when it is placed.
 */

export const DORMERS = ['dormer', 'shed-dormer'];
export const isDormer = (item: Pick<Item, 'type'>) => DORMERS.includes(item.type);

/** How thick its walls are. */
export const CHEEK = 0.08;
/** How far its roof reaches past its walls. */
const EAVES = 0.15;

/** How high the front wall is where the roof of the dormer starts. */
export const eavesOf = (pointed: boolean, width: number, height: number) =>
  pointed ? height - Math.min(0.55 * height, 0.35 * width) : height * 0.7;

/** The window in the front, from the bottom of the dormer. */
export function dormerWindow(width: number, eaves: number) {
  const side = Math.min(0.16, width / 4);
  const sill = Math.min(0.22, eaves / 3);
  const head = Math.min(0.1, eaves / 6);
  return { side, sill, width: width - 2 * side, height: eaves - sill - head };
}

export interface Dormer {
  item: Item;
  /** Inside its walls, on the plan. */
  outline: Point[];
  /** Under its own roof, which goes on behind it. */
  cover: Point[];
  /** The ceiling inside is the lowest of these. */
  planes: Plane[];
  /** The middle of the front, and the way it faces. */
  front: Point;
  out: Point;
  eaves: number;
}

export function dormersOf(design: Design): Dormer[] {
  if (!design.slope) return [];
  return Object.values(design.items).filter(isDormer).map(shape);
}

function shape(item: Item): Dormer {
  const { width, depth, height, elevation, rotation } = item;
  const pointed = item.type === 'dormer';
  const eaves = eavesOf(pointed, width, height);
  const out = rotate({ x: 0, y: 1 }, rotation);
  const right = rotate({ x: 1, y: 0 }, rotation);
  const on = (x: number, y: number) => add(item, add(scale(right, x), scale(out, y)));
  const rectangle = (x: number, front: number, back: number) => [
    on(-x, back),
    on(x, back),
    on(x, front),
    on(-x, front),
  ];
  /** A plane through a point on the plan at a height. */
  const through = (p: Point, z: number, rise: Point): Plane => ({
    rise,
    base: z - rise.x * p.x - rise.y * p.y,
  });
  const front = on(0, depth / 2);
  const steep = (height - eaves) / (width / 2);
  return {
    item,
    outline: rectangle(width / 2 - CHEEK, depth / 2 - CHEEK, -depth / 2 - 0.05),
    cover: rectangle(width / 2 + EAVES, depth / 2 + EAVES, -depth / 2 - 1),
    planes: pointed
      ? [-1, 1].map((k) => through(front, elevation + height, scale(right, k * steep)))
      : [through(front, elevation + eaves, scale(out, -(height - eaves) / depth))],
    front,
    out,
    eaves,
  };
}
