import {
  add,
  distance,
  dot,
  intersectLines,
  leftOf,
  project,
  rotate,
  scale,
  sub,
  unit,
} from './geometry';
import { joints, runOf } from './curve';
import type { Design, Point } from './types';

export const GRID = 0.05;
const ANGLE_STEP = Math.PI / 12;

export interface Snap {
  point: Point;
  /** What was snapped to, when it is worth showing. */
  target?: 'corner' | 'wall';
  /** Lines to draw that explain the alignment. */
  guides: [Point, Point][];
}

interface SnapOptions {
  /** How close counts, in metres; depends on the zoom level. */
  tolerance: number;
  /** Start of the line being drawn, for snapping its angle. */
  from?: Point | null;
  /** Corners being moved, which must not attract themselves. */
  exclude?: string[];
}

const toGrid = (v: number) => Math.round(v / GRID) * GRID;

export function snapPoint(
  design: Pick<Design, 'points' | 'walls'>,
  p: Point,
  { tolerance, from, exclude = [] }: SnapOptions,
): Snap {
  const between = joints(design);
  const corners = Object.entries(design.points)
    .filter(([id]) => !exclude.includes(id) && !between.has(id))
    .map(([, q]) => q);
  const walls = Object.values(design.walls)
    .filter((w) => {
      const run = runOf(design, w.id)!;
      return ![run.walls[0]!.a, run.walls.at(-1)!.b].some((end) => exclude.includes(end));
    })
    .map((w) => [design.points[w.a]!, design.points[w.b]!] as const);

  const corner = nearest(corners, p, tolerance);
  if (corner) return { point: corner, target: 'corner', guides: [] };

  if (from) {
    const along = sub(p, from);
    const angle = Math.round(Math.atan2(along.y, along.x) / ANGLE_STEP) * ANGLE_STEP;
    const d = rotate({ x: 1, y: 0 }, angle);
    const length = dot(along, d);
    const onRay = add(from, scale(d, length));
    if (length > 0 && distance(onRay, p) < tolerance) {
      // Stop where the line meets a wall or lines up with another corner.
      const meetings = walls
        .filter(([a, b]) => project(p, a, b).distance < tolerance)
        .map(([a, b]) => intersectLines(from, d, a, sub(b, a)))
        .filter((q) => q !== null);
      const meeting = nearest(meetings, p, tolerance * 1.5);
      if (meeting) return { point: meeting, target: 'wall', guides: [] };

      for (const c of corners) {
        for (const axis of [
          { x: 1, y: 0 },
          { x: 0, y: 1 },
        ]) {
          const q = intersectLines(from, d, c, axis);
          if (q && distance(q, p) < tolerance && distance(q, from) > tolerance) {
            return { point: q, guides: [[c, q]] };
          }
        }
      }
      return { point: add(from, scale(d, toGrid(length))), guides: [] };
    }
  }

  const wall = walls
    .map(([a, b]) => project(p, a, b))
    .filter((hit) => hit.distance < tolerance)
    .sort((g, h) => g.distance - h.distance)[0];
  if (wall) return { point: wall.point, target: 'wall', guides: [] };

  const alignedX = closest(corners, (c) => Math.abs(c.x - p.x), tolerance);
  const alignedY = closest(corners, (c) => Math.abs(c.y - p.y), tolerance);
  const point = { x: alignedX?.x ?? toGrid(p.x), y: alignedY?.y ?? toGrid(p.y) };
  return {
    point,
    guides: [alignedX, alignedY].filter((c) => c !== undefined).map((c) => [c, point]),
  };
}

/** How far to move a wall sideways so that it lines up with something. */
export function snapWallShift(
  design: Pick<Design, 'points' | 'walls'>,
  wallId: string,
  delta: Point,
  tolerance: number,
): Point {
  const { a, b, walls } = runOf(design, wallId)!;
  const own = new Set(walls.flatMap((w) => [w.a, w.b]));
  const between = joints(design);
  const normal = leftOf(unit(sub(b, a)));
  const wanted = dot(delta, normal);
  const offsets = Object.entries(design.points)
    .filter(([id]) => !own.has(id) && !between.has(id))
    .map(([, p]) => dot(sub(p, a), normal));
  const aligned = closest(offsets, (o) => Math.abs(o - wanted), tolerance);
  return scale(normal, aligned ?? toGrid(wanted));
}

function closest<T>(items: T[], measure: (item: T) => number, limit: number): T | undefined {
  let best: T | undefined;
  let bestValue = limit;
  for (const item of items) {
    const value = measure(item);
    if (value < bestValue) {
      best = item;
      bestValue = value;
    }
  }
  return best;
}

const nearest = (points: Point[], p: Point, limit: number) =>
  closest(points, (q) => distance(p, q), limit);
