import type { Point } from './types';

export const add = (p: Point, q: Point): Point => ({ x: p.x + q.x, y: p.y + q.y });
export const sub = (p: Point, q: Point): Point => ({ x: p.x - q.x, y: p.y - q.y });
export const scale = (p: Point, k: number): Point => ({ x: p.x * k, y: p.y * k });
export const dot = (p: Point, q: Point) => p.x * q.x + p.y * q.y;
export const cross = (p: Point, q: Point) => p.x * q.y - p.y * q.x;
export const distance = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y);
export const lerp = (p: Point, q: Point, t: number): Point => ({
  x: p.x + (q.x - p.x) * t,
  y: p.y + (q.y - p.y) * t,
});
export const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

export function unit(p: Point): Point {
  const length = Math.hypot(p.x, p.y);
  return length === 0 ? { x: 0, y: 0 } : scale(p, 1 / length);
}

/** The normal pointing to the left of a direction, as seen on the plan. */
export const leftOf = (d: Point): Point => ({ x: d.y, y: -d.x });

/** Rotates clockwise as seen on the plan. */
export function rotate(p: Point, angle: number): Point {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: p.x * c - p.y * s, y: p.x * s + p.y * c };
}

/** Closest position on segment `ab`; `t` runs from 0 at `a` to 1 at `b`. */
export function project(p: Point, a: Point, b: Point) {
  const ab = sub(b, a);
  const lengthSq = dot(ab, ab);
  const t = lengthSq === 0 ? 0 : clamp(dot(sub(p, a), ab) / lengthSq, 0, 1);
  const point = lerp(a, b, t);
  return { t, point, distance: distance(p, point) };
}

/** Where two infinite lines cross, or null when they are almost parallel. */
export function intersectLines(p: Point, d: Point, q: Point, e: Point): Point | null {
  const denominator = cross(d, e);
  if (Math.abs(denominator) < 1e-6 * Math.hypot(d.x, d.y) * Math.hypot(e.x, e.y)) return null;
  return add(p, scale(d, cross(sub(q, p), e) / denominator));
}

/** Positive when the polygon runs counter-clockwise as seen on the plan. */
export function signedArea(polygon: Point[]): number {
  let sum = 0;
  polygon.forEach((p, i) => {
    sum += cross(polygon[(i + 1) % polygon.length]!, p);
  });
  return sum / 2;
}

export function contains(polygon: Point[], p: Point): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i]!;
    const b = polygon[j]!;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) {
      inside = !inside;
    }
  }
  return inside;
}

export function bounds(points: Point[]) {
  if (points.length === 0) return null;
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  return {
    minX: Math.min(...xs),
    minY: Math.min(...ys),
    maxX: Math.max(...xs),
    maxY: Math.max(...ys),
  };
}

/** The interior position furthest from any edge: a readable place for a label. */
export function labelPoint(outer: Point[], holes: Point[][] = []): Point {
  const box = bounds(outer);
  if (!box) return { x: 0, y: 0 };
  const rings = [outer, ...holes];
  const clearance = (p: Point) => {
    if (!contains(outer, p) || holes.some((h) => contains(h, p))) return -1;
    let nearest = Infinity;
    for (const ring of rings) {
      ring.forEach((a, i) => {
        nearest = Math.min(nearest, project(p, a, ring[(i + 1) % ring.length]!).distance);
      });
    }
    return nearest;
  };
  // Starting from the middle keeps the label centred in long rectangular rooms.
  let best = { x: (box.minX + box.maxX) / 2, y: (box.minY + box.maxY) / 2 };
  let bestClearance = clearance(best);
  const steps = 12;
  for (let i = 1; i < steps; i++) {
    for (let j = 1; j < steps; j++) {
      const p = {
        x: box.minX + ((box.maxX - box.minX) * i) / steps,
        y: box.minY + ((box.maxY - box.minY) * j) / steps,
      };
      const c = clearance(p);
      if (c > bestClearance + 0.05) {
        best = p;
        bestClearance = c;
      }
    }
  }
  return best;
}

/** Whether two convex shapes reach into each other by more than `slack`. */
export function overlap(a: Point[], b: Point[], slack = 0.01): boolean {
  for (const shape of [a, b]) {
    for (let i = 0; i < shape.length; i++) {
      const axis = unit(leftOf(sub(shape[(i + 1) % shape.length]!, shape[i]!)));
      if (axis.x === 0 && axis.y === 0) continue;
      const [p, q] = [a.map((c) => dot(c, axis)), b.map((c) => dot(c, axis))];
      if (Math.max(...p) < Math.min(...q) + slack || Math.max(...q) < Math.min(...p) + slack) {
        return false;
      }
    }
  }
  return true;
}
