import {
  add,
  contains,
  distance,
  intersectLines,
  leftOf,
  scale,
  signedArea,
  sub,
  unit,
} from './geometry';
import type { Design, Point, Wall } from './types';

/** Where the two faces of a wall start and end once its corners are mitred. */
export interface WallOutline {
  aLeft: Point;
  aRight: Point;
  bLeft: Point;
  bRight: Point;
}

export interface Face {
  points: string[];
  /** Outer boundaries of free-standing wall groups inside this face. */
  holes: string[][];
}

export interface Topology {
  faces: Face[];
  outlines: Record<string, WallOutline>;
  /** The face on each side of a wall, as an index into `faces`. */
  sides: Record<string, { left?: number; right?: number }>;
}

interface Edge {
  from: string;
  to: string;
  wall: Wall;
  angle: number;
}

type Graph = Pick<Design, 'points' | 'walls'>;

const cache = new WeakMap<Design['walls'], { points: Design['points']; value: Topology }>();

/** Derives rooms and wall corners. Cached until the walls or points change. */
export function topology({ points, walls }: Graph): Topology {
  const hit = cache.get(walls);
  if (hit && hit.points === points) return hit.value;

  const around = edgesAround(points, Object.values(walls));
  const faces = findFaces(points, walls);
  const value = {
    faces,
    outlines: findOutlines(points, walls, around),
    sides: findSides(walls, faces),
  };
  cache.set(walls, { points, value });
  return value;
}

/** Outgoing edges at every point, sorted clockwise. */
function edgesAround(points: Design['points'], walls: Wall[]) {
  const around = new Map<string, Edge[]>();
  for (const wall of walls) {
    for (const [from, to] of [
      [wall.a, wall.b],
      [wall.b, wall.a],
    ] as const) {
      const d = sub(points[to]!, points[from]!);
      const edge = { from, to, wall, angle: Math.atan2(d.y, d.x) };
      const list = around.get(from);
      if (list) list.push(edge);
      else around.set(from, [edge]);
    }
  }
  for (const edges of around.values()) edges.sort((e, f) => e.angle - f.angle);
  return around;
}

function findFaces(points: Design['points'], walls: Design['walls']): Face[] {
  // Walls that end in mid-air cannot enclose anything.
  let remaining = Object.values(walls);
  let around = edgesAround(points, remaining);
  for (;;) {
    const kept = remaining.filter(
      (w) => around.get(w.a)!.length > 1 && around.get(w.b)!.length > 1,
    );
    if (kept.length === remaining.length) break;
    remaining = kept;
    around = edgesAround(points, remaining);
  }

  const inner: { points: string[]; polygon: Point[]; area: number; holes: string[][] }[] = [];
  const outer: string[][] = [];
  const visited = new Set<Edge>();
  for (const start of [...around.values()].flat()) {
    if (visited.has(start)) continue;
    const cycle: string[] = [];
    let edge = start;
    do {
      visited.add(edge);
      cycle.push(edge.from);
      // Turning clockwise from the way we came keeps the face on our left.
      const options = around.get(edge.to)!;
      const back = options.findIndex((e) => e.wall === edge.wall);
      edge = options[(back + 1) % options.length]!;
    } while (edge !== start);

    const polygon = cycle.map((id) => points[id]!);
    const area = signedArea(polygon);
    if (area > 1e-4) inner.push({ points: cycle, polygon, area, holes: [] });
    else if (area < -1e-4) outer.push(cycle);
  }

  for (const boundary of outer) {
    const own = new Set(boundary);
    const probe = points[boundary[0]!]!;
    const parent = inner
      .filter((f) => !f.points.some((id) => own.has(id)) && contains(f.polygon, probe))
      // A group's own rooms never qualify: its boundary is not inside them.
      .sort((f, g) => f.area - g.area)[0];
    parent?.holes.push(boundary);
  }
  return inner.map(({ points, holes }) => ({ points, holes }));
}

function findSides(walls: Design['walls'], faces: Face[]) {
  const between = wallsByEnds(walls);
  const sides: Topology['sides'] = {};
  for (const id of Object.keys(walls)) sides[id] = {};
  faces.forEach((face, index) => {
    for (const ring of [face.points, ...face.holes]) {
      ring.forEach((from, i) => {
        const wall = between.get(`${from} ${ring[(i + 1) % ring.length]!}`)!;
        sides[wall.id]![wall.a === from ? 'left' : 'right'] = index;
      });
    }
  });
  return sides;
}

/** Looks walls up by `from to`, in either direction. */
function wallsByEnds(walls: Design['walls']) {
  const between = new Map<string, Wall>();
  for (const w of Object.values(walls)) {
    between.set(`${w.a} ${w.b}`, w);
    between.set(`${w.b} ${w.a}`, w);
  }
  return between;
}

function findOutlines(
  points: Design['points'],
  walls: Design['walls'],
  around: Map<string, Edge[]>,
) {
  const outlines: Record<string, WallOutline> = {};
  for (const wall of Object.values(walls)) {
    outlines[wall.id] = {} as WallOutline;
  }
  for (const [id, edges] of around) {
    const p = points[id]!;
    edges.forEach((edge, i) => {
      // Between an edge and the next one clockwise lies a single corner, shared
      // by the right face of the first and the left face of the second.
      const next = edges[(i + 1) % edges.length]!;
      const d = unit(sub(points[edge.to]!, p));
      const e = unit(sub(points[next.to]!, p));
      let right = add(p, scale(leftOf(d), -edge.wall.thickness / 2));
      let left = add(p, scale(leftOf(e), next.wall.thickness / 2));
      if (next !== edge) {
        const corner = intersectLines(right, d, left, e);
        // Very sharp corners would grow long spikes; leave those square.
        const limit = 3 * Math.max(edge.wall.thickness, next.wall.thickness);
        if (corner && distance(corner, p) < limit) right = left = corner;
      }
      outlines[edge.wall.id]![edge.from === edge.wall.a ? 'aRight' : 'bLeft'] = right;
      outlines[next.wall.id]![next.from === next.wall.a ? 'aLeft' : 'bRight'] = left;
    });
  }
  return outlines;
}

/** The area a wall covers on the plan. */
export function wallPolygon(design: Graph, wall: Wall): Point[] {
  const { aLeft, aRight, bLeft, bRight } = topology(design).outlines[wall.id]!;
  return [design.points[wall.a]!, aLeft, bLeft, design.points[wall.b]!, bRight, aRight];
}

/** A ring of walls moved inwards to where the wall surfaces are. */
function surfaceRing(design: Graph, ring: string[]): Point[] {
  const between = wallsByEnds(design.walls);
  const faces = ring.map((id, i) => {
    const next = ring[(i + 1) % ring.length]!;
    const from = design.points[id]!;
    const d = unit(sub(design.points[next]!, from));
    const half = (between.get(`${id} ${next}`)?.thickness ?? 0) / 2;
    return { p: add(from, scale(leftOf(d), half)), d };
  });
  return faces.map((face, i) => {
    const previous = faces[(i + faces.length - 1) % faces.length]!;
    return intersectLines(previous.p, previous.d, face.p, face.d) ?? face.p;
  });
}

/** Usable floor area in square metres, measured between wall surfaces. */
export function floorArea(design: Graph, face: Face): number {
  const areas = [face.points, ...face.holes].map((r) => signedArea(surfaceRing(design, r)));
  return Math.max(
    0,
    areas.reduce((sum, a) => sum + a, 0),
  );
}

/** Each room with its face and the corner positions of its boundaries. */
export function roomShapes(design: Design) {
  const byRing = new Map(topology(design).faces.map((f) => [f.points.join(' '), f]));
  return Object.values(design.rooms).flatMap((room) => {
    const face = byRing.get(room.points.join(' '));
    if (!face) return [];
    const ring = (ids: string[]) => ids.map((id) => design.points[id]!);
    return [{ room, face, outer: ring(face.points), holes: face.holes.map(ring) }];
  });
}
