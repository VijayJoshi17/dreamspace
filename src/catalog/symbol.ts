import type { Point } from '../model/types';
import type { ItemType, Part } from './furniture';

type Vec = [number, number, number];

/** Applies a part's rotation: around z, then x, then y. */
function turn([x, y, z]: Vec, [rx, ry, rz]: Vec): Vec {
  [x, y] = [x * Math.cos(rz) - y * Math.sin(rz), x * Math.sin(rz) + y * Math.cos(rz)];
  [y, z] = [y * Math.cos(rx) - z * Math.sin(rx), y * Math.sin(rx) + z * Math.cos(rx)];
  [x, z] = [x * Math.cos(ry) + z * Math.sin(ry), -x * Math.sin(ry) + z * Math.cos(ry)];
  return [x, y, z];
}

/** Points on the surface of a part that define its silhouette. */
function surface({ shape, size: [w, h, d], taper = 1, side = [] }: Part): Vec[] {
  const points: Vec[] = [];
  if (shape === 'prism') {
    return side.flatMap(([z, y]): Vec[] => [
      [-w / 2, y, z],
      [w / 2, y, z],
    ]);
  }
  if (shape === 'box') {
    for (const i of [-1, 1]) {
      for (const j of [-1, 1])
        for (const k of [-1, 1]) points.push([(i * w) / 2, (j * h) / 2, (k * d) / 2]);
    }
    return points;
  }
  // Rings from bottom to top, with their relative radius.
  const rings =
    shape === 'cylinder' || shape === 'ring'
      ? [
          [-1, 1],
          [1, taper],
        ]
      : [-1, -0.7, 0, 0.7, 1].map((y) => [y, Math.sqrt(1 - y * y)]);
  for (const [y, r] of rings) {
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      points.push([(Math.cos(a) * r! * w) / 2, (y! * h) / 2, (Math.sin(a) * r! * d) / 2]);
    }
  }
  return points;
}

/** The parts of an item with their extents, as used by the plan and by tests. */
export function outlines(type: ItemType, width: number, depth: number, height: number) {
  return type.build(width, depth, height).map((part) => {
    const points = surface(part).map((p) => {
      const [x, y, z] = part.turn ? turn(p, part.turn) : p;
      return [x + part.at[0], y + part.at[1], z + part.at[2]] as Vec;
    });
    return { part, points, top: Math.max(...points.map((p) => p[1])) };
  });
}

const cache = new Map<string, { slot: string; d: string }[]>();

/** The view of an item from above: one outline per part, lowest first. */
export function planSymbol(type: ItemType, width: number, depth: number, height: number) {
  const key = [type.id, width, depth, height].join();
  const hit = cache.get(key);
  if (hit) return hit;
  const shapes = outlines(type, width, depth, height)
    .sort((p, q) => p.top - q.top)
    .map(({ part, points }) => {
      const ring = hull(points.map(([x, , z]) => ({ x, y: z })));
      return {
        slot: part.slot,
        d: `M${ring.map((p) => `${p.x.toFixed(4)} ${p.y.toFixed(4)}`).join('L')}Z`,
      };
    });
  if (cache.size > 500) cache.clear();
  cache.set(key, shapes);
  return shapes;
}

/** The convex hull of some points. */
function hull(points: Point[]): Point[] {
  const sorted = [...points].sort((p, q) => p.x - q.x || p.y - q.y);
  const half = (list: Point[]) => {
    const chain: Point[] = [];
    for (const p of list) {
      while (chain.length > 1) {
        const a = chain.at(-2)!;
        const b = chain.at(-1)!;
        if ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x) > 1e-9) break;
        chain.pop();
      }
      chain.push(p);
    }
    return chain.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.reverse())];
}
