import { contains, distance, dot, lerp, project, sub } from './geometry';
import { roomWalls } from './operations';
import { clip, heightOn, roofPlanes, type Plane } from './roof';
import { roomShapes } from './topology';
import type { Design, Point } from './types';

/** Room enough for most people to stand upright. Often only this counts in full as living space. */
export const UPRIGHT = 2;

/** Ceilings that follow the roof. All heights are above the floor. */
export interface Attic {
  /** The lower surface of the roof over a place. */
  over: (p: Point) => Plane;
  height: (p: Point) => number;
  /** Lines on the plan where the surface changes direction, as planes that are zero there. */
  creases: Plane[];
  planes: Plane[];
  steep: number;
}

const cache = new WeakMap<Design, Attic | null>();

/** The sloped ceiling of a floor, or null if its ceilings are level. */
export function atticOf(design: Design): Attic | null {
  const known = cache.get(design);
  if (known !== undefined) return known;
  const attic = design.slope ? build(design) : null;
  cache.set(design, attic);
  return attic;
}

const minus = (a: Plane, b: Plane): Plane => ({
  rise: sub(a.rise, b.rise),
  base: a.base - b.base,
});
export const level = (height: number): Plane => ({ rise: { x: 0, y: 0 }, base: height });
const steepness = ({ rise }: Plane) => Math.hypot(rise.x, rise.y);

function build(design: Design): Attic | null {
  const parts = roofPlanes(design, design.slope!);
  if (parts.length === 0) return null;
  const lowest = (planes: Plane[], p: Point) =>
    planes.reduce((a, b) => (heightOn(b, p) < heightOn(a, p) ? b : a));
  const over = (p: Point) => {
    const here = parts.filter((part) => contains(part.outline, p));
    return (here.length ? here : parts)
      .map((part) => lowest(part.planes, p))
      .reduce((a, b) => (heightOn(b, p) > heightOn(a, p) ? b : a));
  };
  const planes = parts.flatMap((p) => p.planes);
  const creases = planes.flatMap((a, i) => planes.slice(i + 1).map((b) => minus(a, b)));
  if (parts.length > 1) {
    for (const { outline } of parts) {
      outline.forEach((p, i) => {
        const q = outline[(i + 1) % outline.length]!;
        const rise = { x: q.y - p.y, y: p.x - q.x };
        creases.push({ rise, base: -dot(rise, p) });
      });
    }
  }
  return {
    over,
    height: (p) => heightOn(over(p), p),
    creases: creases.filter((c) => steepness(c) > 1e-9),
    planes,
    steep: Math.tan((design.slope!.pitch * Math.PI) / 180),
  };
}

export interface Facet {
  /** Convex, on the plan. */
  polygon: Point[];
  plane: Plane;
}

/** Cuts a convex area into pieces that are each under one flat piece of ceiling. */
export function facets(attic: Attic, polygon: Point[], ceiling: number): Facet[] {
  const flat = level(ceiling);
  let pieces = [polygon];
  for (const line of [...attic.creases, ...attic.planes.map((p) => minus(p, flat))]) {
    pieces = pieces.flatMap((piece) => {
      const values = piece.map((p) => heightOn(line, p));
      if (Math.min(...values) > -1e-6 || Math.max(...values) < 1e-6) return [piece];
      return [clip(piece, (p) => heightOn(line, p)), clip(piece, (p) => -heightOn(line, p))].filter(
        (p) => p.length > 2,
      );
    });
  }
  return pieces.map((piece) => {
    const sum = piece.reduce((a, p) => ({ x: a.x + p.x, y: a.y + p.y }), { x: 0, y: 0 });
    const middle = { x: sum.x / piece.length, y: sum.y / piece.length };
    const plane = attic.over(middle);
    return { polygon: piece, plane: heightOn(plane, middle) < ceiling ? plane : flat };
  });
}

/** How high something up to `ceiling` can be along a line: pairs of distance and height. */
export function profile(attic: Attic, from: Point, to: Point, ceiling: number): [number, number][] {
  const length = distance(from, to);
  const stops = [0, 1];
  for (const line of [...attic.creases, ...attic.planes.map((p) => minus(p, level(ceiling)))]) {
    const [v, w] = [heightOn(line, from), heightOn(line, to)];
    if (v * w < 0) stops.push(v / (v - w));
  }
  const all = stops
    .sort((a, b) => a - b)
    .filter((t, i, list) => i === 0 || (t - list[i - 1]!) * length > 1e-4)
    .map((t): [number, number] => [t * length, Math.min(ceiling, attic.height(lerp(from, to, t)))]);
  // Most lines cross where nothing changes.
  return all.filter(([s, y], i) => {
    const [before, after] = [all[i - 1], all[i + 1]];
    if (!before || !after) return true;
    const straight =
      before[1] + ((after[1] - before[1]) * (s - before[0])) / (after[0] - before[0]);
    return Math.abs(straight - y) > 1e-5;
  });
}

/** The area under a profile. */
export const areaUnder = (line: [number, number][]) =>
  line.slice(1).reduce((sum, [s, y], i) => {
    const [s0, y0] = line[i]!;
    return sum + ((s - s0) * (y + y0)) / 2;
  }, 0);

const CELL = 0.05;

/** How much of a room has a certain height, and how large its ceiling is. */
export function roomUnder(design: Design, roomId: string, ceiling: number, wanted = UPRIGHT) {
  const attic = atticOf(design);
  const shape = roomShapes(design).find((r) => r.room.id === roomId);
  if (!attic || !shape) return null;
  const xs = shape.outer.map((p) => p.x);
  const ys = shape.outer.map((p) => p.y);
  // The outline runs along the middle of the walls.
  const walls = roomWalls(design, roomId).map(([w]) => ({
    a: design.points[w.a]!,
    b: design.points[w.b]!,
    half: w.thickness / 2,
  }));
  let [all, tall, surface] = [0, 0, 0];
  for (let x = Math.min(...xs) + CELL / 2; x < Math.max(...xs); x += CELL) {
    for (let y = Math.min(...ys) + CELL / 2; y < Math.max(...ys); y += CELL) {
      const p = { x, y };
      if (!contains(shape.outer, p) || shape.holes.some((h) => contains(h, p))) continue;
      if (walls.some(({ a, b, half }) => project(p, a, b).distance < half)) continue;
      const height = attic.height(p);
      all++;
      if (Math.min(height, ceiling) >= wanted) tall++;
      surface += height < ceiling ? Math.hypot(1, attic.steep) : 1;
    }
  }
  return all ? { tall: tall / all, surface: surface / all } : null;
}

/** Areas where the roof is at least this high, for marking them on the plan. */
export function tallAreas(design: Design, wanted = UPRIGHT): Point[][] {
  return roofPlanes(design, design.slope!)
    .map(({ outline, planes }) =>
      planes.reduce((rest, plane) => clip(rest, (p) => wanted - heightOn(plane, p)), outline),
    )
    .filter((p) => p.length > 2);
}
