import { contains, distance, sub } from '../model/geometry';
import { roomShapes } from '../model/topology';
import type { Design, Point } from '../model/types';
import { standingShapes } from './check';
import { itemType } from './furniture';
import { ceilingAt, footprint, levelAt } from './placing';

export interface RoomView extends Point {
  /** Zero looks up the plan, like someone walking. */
  heading: number;
}

/** Half of what a picture shows from left to right. */
const HALF = 0.66;
const TURNS = 24;

/** Where to stand and look in a room to see the most of what is in it. */
export function bestView(design: Design, roomId: string): RoomView | null {
  const shape = roomShapes(design).find((r) => r.room.id === roomId);
  if (!shape) return null;
  const inside = (p: Point) => contains(shape.outer, p) && !shape.holes.some((h) => contains(h, p));
  const near = 0.3;
  const clear = (p: Point) =>
    [
      [0, 0],
      [near, near],
      [near, -near],
      [-near, near],
      [-near, -near],
    ].every(([x, y]) => inside({ x: p.x + x!, y: p.y + y! }));
  const things = Object.values(design.items).filter((i) => {
    const type = itemType(i.type);
    return type && type.category !== 'Textiles' && inside(i);
  });
  const standing = standingShapes(design);
  const tall = things.filter((i) => i.elevation < 1.4 && i.elevation + i.height > 1.3);
  const walls = [...shape.outer];
  const xs = walls.map((p) => p.x);
  const ys = walls.map((p) => p.y);

  let best: (RoomView & { value: number }) | null = null;
  for (let x = Math.min(...xs) + near; x <= Math.max(...xs); x += 0.25) {
    for (let y = Math.min(...ys) + near; y <= Math.max(...ys); y += 0.25) {
      const p = { x, y };
      if (!clear(p) || ceilingAt(design, p) < 1.8 || standing.some((s) => contains(s, p))) continue;
      const seen = [
        ...things.map((i) => ({
          at: sub(i, p),
          far: distance(i, p),
          worth: Math.sqrt(i.width * Math.max(i.depth, i.height)),
          blocks: tall.includes(i),
        })),
        // An empty room is best seen from a corner.
        ...walls.map((w) => ({ at: sub(w, p), far: distance(w, p), worth: 0.4, blocks: false })),
      ];
      for (let t = 0; t < TURNS; t++) {
        const heading = (t / TURNS) * Math.PI * 2;
        let value = 0;
        for (const { at, far, worth, blocks } of seen) {
          const turn = Math.atan2(at.x, -at.y) - heading;
          const off = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
          if (blocks && far < 1.3 && off < HALF + 0.3) value -= 3;
          if (off > HALF) continue;
          value += worth * Math.min(1, far / 2.2) * (1 - (off / HALF) * 0.3);
        }
        if (!best || value > best.value + 1e-9) best = { x, y, heading, value };
      }
    }
  }
  return best && { x: best.x, y: best.y, heading: best.heading };
}

/** Rooms worth a picture, in the order of the floor, and how high they are. */
export const roomsToShow = (design: Design) =>
  roomShapes(design).filter(
    ({ outer, holes }) =>
      Object.values(design.items).filter(
        (i) =>
          contains(outer, i) &&
          !holes.some((h) => contains(h, i)) &&
          footprint(i).length > 0 &&
          !['Structure', 'Electrical'].includes(itemType(i.type)?.category ?? ''),
      ).length > 1,
  );

export const heightOf = (design: Design, outer: Point[]) => levelAt(design, outer[0]!);
