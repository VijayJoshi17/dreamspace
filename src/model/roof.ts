import { add, bounds, cross, distance, dot, leftOf, rotate, scale, sub, unit } from './geometry';
import { floorHeight } from './home';
import { topology } from './topology';
import type { Design, Point, Roof } from './types';

export const DEFAULT_ROOF: Roof = {
  type: 'gable',
  pitch: 35,
  overhang: 0.4,
  finish: { material: 'roof-tiles' },
};

/** Thickness of the covering, measured straight up. */
const COVER = 0.16;
/** Walls this close to lining up are treated as if they did. */
const ALIGNED = 0.03;

/** A convex area under one simple roof. */
interface Part {
  outline: Point[];
  /** Which edges the roof slopes up from. The others end in a gable. */
  eaves: boolean[];
}

export interface RoofFace {
  kind: 'cover' | 'trim' | 'gable';
  /** Flat and convex. The second number is the height. */
  corners: [number, number, number][];
  normal: [number, number, number];
  /** Texture position of each corner in metres. */
  uvs: [number, number][];
}

/** The walls around the outside, and how thick they are. */
function outside(design: Design) {
  const { sides } = topology(design);
  const walls = Object.values(design.walls).filter(
    ({ id }) => (sides[id]!.left === undefined) !== (sides[id]!.right === undefined),
  );
  return {
    walls,
    edges: walls.map((w) => [design.points[w.a]!, design.points[w.b]!] as const),
    thickness: Math.max(0, ...walls.map((w) => w.thickness)),
  };
}

/** Divides the home into areas that each get a simple roof, grown by `margin`. */
function roofParts(design: Design, type: Roof['type'], margin: number): Part[] {
  const { edges } = outside(design);
  if (edges.length < 3) return [];
  const [a, b] = edges.reduce((best, e) => (distance(...e) > distance(...best) ? e : best));
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  const local = edges.map(([p, q]) => [rotate(p, -angle), rotate(q, -angle)] as const);
  const square = local.every(
    ([p, q]) => Math.min(Math.abs(p.x - q.x), Math.abs(p.y - q.y)) < ALIGNED,
  );
  if (!square) {
    // Anything else gets one roof over the whole of it, sloping on all sides.
    const hull = convexHull(edges.flat());
    return [{ outline: grow(hull, margin), eaves: hull.map(() => true) }];
  }
  return largestRectangles(local).map(({ minX, minY, maxX, maxY }) => {
    const [x0, x1] = [minX - margin, maxX + margin];
    const [y0, y1] = [minY - margin, maxY + margin];
    const along = maxX - minX >= maxY - minY;
    return {
      outline: [
        { x: x0, y: y0 },
        { x: x1, y: y0 },
        { x: x1, y: y1 },
        { x: x0, y: y1 },
      ].map((p) => rotate(p, angle)),
      eaves: type === 'hip' ? [true, true, true, true] : [along, !along, along, !along],
    };
  });
}

/**
 * All rectangles inside an outline with square corners that cannot be made any
 * larger. Together they cover it, and roofs over each of them meet in the right
 * valleys by themselves.
 */
function largestRectangles(edges: (readonly [Point, Point])[]) {
  const stops = (values: number[]) =>
    values.sort((p, q) => p - q).filter((v, i, all) => i === 0 || v - all[i - 1]! > ALIGNED);
  const xs = stops(edges.flat().map((p) => p.x));
  const ys = stops(edges.flat().map((p) => p.y));
  const filled = xs.slice(1).map((x1, i) =>
    ys.slice(1).map((y1, j) => {
      const p = { x: (xs[i]! + x1) / 2, y: (ys[j]! + y1) / 2 };
      const crossings = edges.filter(
        ([a, b]) =>
          a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x,
      );
      return crossings.length % 2 === 1;
    }),
  );
  const found: { i0: number; i1: number; j0: number; j1: number }[] = [];
  // For every range of columns, the unbroken runs of rows they all share.
  for (let i0 = 0; i0 < filled.length; i0++) {
    const shared = ys.slice(1).map(() => true);
    for (let i1 = i0; i1 < filled.length; i1++) {
      shared.forEach((s, j) => (shared[j] = s && filled[i1]![j]!));
      for (let j0 = 0; j0 < shared.length; j0++) {
        if (!shared[j0] || shared[j0 - 1]) continue;
        let j1 = j0;
        while (shared[j1 + 1]) j1++;
        found.push({ i0, i1, j0, j1 });
      }
    }
  }
  return found
    .filter(
      (r) =>
        !found.some((o) => o !== r && o.i0 <= r.i0 && o.i1 >= r.i1 && o.j0 <= r.j0 && o.j1 >= r.j1),
    )
    .map((r) => ({
      minX: xs[r.i0]!,
      maxX: xs[r.i1 + 1]!,
      minY: ys[r.j0]!,
      maxY: ys[r.j1 + 1]!,
    }));
}

/** The corners of the smallest convex outline, clockwise on the plan. */
function convexHull(points: Point[]): Point[] {
  const sorted = [...points].sort((p, q) => p.x - q.x || p.y - q.y);
  const half = (list: Point[]) => {
    const chain: Point[] = [];
    for (const p of list) {
      while (
        chain.length > 1 &&
        cross(sub(chain.at(-1)!, chain.at(-2)!), sub(p, chain.at(-1)!)) <= 1e-9
      ) {
        chain.pop();
      }
      chain.push(p);
    }
    return chain.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.reverse())];
}

/** Moves every edge of a clockwise convex outline outwards. */
function grow(outline: Point[], margin: number): Point[] {
  const n = outline.length;
  return outline.map((p, i) => {
    const before = leftOf(unit(sub(p, outline[(i + n - 1) % n]!)));
    const after = leftOf(unit(sub(outline[(i + 1) % n]!, p)));
    return add(p, scale(add(before, after), margin / (1 + dot(before, after))));
  });
}

/** The part of a polygon where `value` is not positive. `value` must be linear. */
function clip(polygon: Point[], value: (p: Point) => number): Point[] {
  return polygon.flatMap((p, i) => {
    const q = polygon[(i + 1) % polygon.length]!;
    const [v, w] = [value(p), value(q)];
    const kept = v <= 1e-9 ? [p] : [];
    if ((v < -1e-9 && w > 1e-9) || (v > 1e-9 && w < -1e-9)) {
      kept.push(add(p, scale(sub(q, p), v / (v - w))));
    }
    return kept;
  });
}

/** Everything to draw for a roof on top of a floor, from the floor's surface up. */
export function roofFaces(design: Design, roof: Roof): RoofFace[] {
  const { thickness } = outside(design);
  const top = floorHeight(design);
  const margin = thickness / 2 + roof.overhang;
  const flat = roof.type === 'flat';
  const slope = flat ? 0 : Math.tan((roof.pitch * Math.PI) / 180);
  const faces: RoofFace[] = [];

  for (const { outline, eaves } of roofParts(design, roof.type, margin)) {
    const lines = outline.map((from, i) => {
      const along = unit(sub(outline[(i + 1) % outline.length]!, from));
      const inwards = scale(leftOf(along), -1);
      return { from, along, inwards, depth: (p: Point) => dot(sub(p, from), inwards) };
    });
    const sloping = lines.filter((_, i) => eaves[i]);

    for (const line of flat ? lines.slice(0, 1) : sloping) {
      const area = flat
        ? outline
        : sloping.reduce(
            (rest, other) =>
              other === line ? rest : clip(rest, (p) => line.depth(p) - other.depth(p)),
            outline,
          );
      if (area.length < 3) continue;
      const height = (p: Point) => top + slope * (line.depth(p) - roof.overhang);
      const stretch = Math.hypot(1, slope);
      const uvs = area.map((p): [number, number] => [
        dot(sub(p, line.from), line.along),
        line.depth(p) * stretch,
      ]);
      const normal: RoofFace['normal'] = [
        (-line.inwards.x * slope) / stretch,
        1 / stretch,
        (-line.inwards.y * slope) / stretch,
      ];
      faces.push(
        { kind: 'cover', corners: area.map((p) => [p.x, height(p) + COVER, p.y]), normal, uvs },
        {
          kind: 'trim',
          corners: area.map((p) => [p.x, height(p), p.y]),
          normal: [-normal[0], -normal[1], -normal[2]],
          uvs,
        },
      );
      area.forEach((p, i) => {
        const q = area[(i + 1) % area.length]!;
        const edge = lines.find((l) => Math.max(Math.abs(l.depth(p)), Math.abs(l.depth(q))) < 1e-6);
        if (!edge) return;
        const width = distance(p, q);
        faces.push({
          kind: 'trim',
          corners: [
            [p.x, height(p), p.y],
            [q.x, height(q), q.y],
            [q.x, height(q) + COVER, q.y],
            [p.x, height(p) + COVER, p.y],
          ],
          normal: [-edge.inwards.x, 0, -edge.inwards.y],
          uvs: [
            [0, 0],
            [width, 0],
            [width, COVER],
            [0, COVER],
          ],
        });
      });
    }

    // Gables continue the wall below, in line with its outer surface.
    lines.forEach((line, i) => {
      if (flat || eaves[i]) return;
      const width = distance(line.from, outline[(i + 1) % outline.length]!) - 2 * roof.overhang;
      const at = (s: number) =>
        add(
          line.from,
          add(scale(line.along, roof.overhang + s), scale(line.inwards, roof.overhang)),
        );
      const corners = [
        { p: at(0), y: 0 },
        { p: at(width), y: 0 },
        { p: at(width / 2), y: (slope * width) / 2 },
      ];
      faces.push({
        kind: 'gable',
        corners: corners.map(({ p, y }) => [p.x, top + y, p.y]),
        normal: [-line.inwards.x, 0, -line.inwards.y],
        uvs: [
          [0, 0],
          [width, 0],
          [width / 2, (slope * width) / 2],
        ],
      });
    });
  }
  return faces;
}

/** The surface to be covered, in square metres. */
export function roofArea(design: Design, roof: Roof): number {
  const parts = roofParts(design, roof.type, outside(design).thickness / 2 + roof.overhang);
  const box = bounds(parts.flatMap((p) => p.outline));
  if (!box) return 0;
  // Parts overlap, so count slices that are in any of them.
  const slices = 400;
  const step = (box.maxY - box.minY) / slices;
  let plan = 0;
  for (let i = 0; i < slices; i++) {
    const y = box.minY + step * (i + 0.5);
    const spans = parts
      .flatMap(({ outline }) => {
        const xs = outline.flatMap((p, k) => {
          const q = outline[(k + 1) % outline.length]!;
          return p.y > y === q.y > y ? [] : [p.x + ((q.x - p.x) * (y - p.y)) / (q.y - p.y)];
        });
        return xs.length < 2 ? [] : [[Math.min(...xs), Math.max(...xs)] as const];
      })
      .sort((p, q) => p[0] - q[0]);
    let reached = -Infinity;
    for (const [from, to] of spans) {
      plan += Math.max(0, to - Math.max(from, reached)) * step;
      reached = Math.max(reached, to);
    }
  }
  return roof.type === 'flat' ? plan : plan / Math.cos((roof.pitch * Math.PI) / 180);
}

/** What the outside of the home is finished with, for the gables. */
export function outsideFinish(design: Design) {
  const { sides } = topology(design);
  const [longest] = outside(design).walls.sort(
    (v, w) =>
      distance(design.points[w.a]!, design.points[w.b]!) -
      distance(design.points[v.a]!, design.points[v.b]!),
  );
  return longest && (sides[longest.id]!.left === undefined ? longest.left : longest.right);
}
