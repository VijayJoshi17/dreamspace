import {
  add,
  bounds,
  contains,
  distance,
  intersectLines,
  leftOf,
  lerp,
  scale,
  signedArea,
  sub,
  unit,
} from './geometry';
import { roomShapes, wallPolygon } from './topology';
import { edit } from './operations';
import type { Area, Design, Point } from './types';

/**
 * The ground around the home is made of flat areas on the lowest floor. Later
 * ones lie on top of earlier ones, and the home on top of them all. A path is
 * an area that follows a line.
 */

export type Box = NonNullable<ReturnType<typeof bounds>>;

/** Points between two corners of a soft line. */
const SMOOTH = 8;

/** A soft line through all points. */
function soften(points: Point[], closed: boolean): Point[] {
  const n = points.length;
  if (n < 3) return points;
  const at = (i: number) => points[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))]!;
  const line: Point[] = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < SMOOTH; k++) {
      const t = k / SMOOTH;
      const along = (key: 'x' | 'y') =>
        0.5 *
        (2 * p1[key] +
          (p2[key] - p0[key]) * t +
          (2 * p0[key] - 5 * p1[key] + 4 * p2[key] - p3[key]) * t * t +
          (3 * p1[key] - p0[key] - 3 * p2[key] + p3[key]) * t * t * t);
      line.push({ x: along('x'), y: along('y') });
    }
  }
  if (!closed) line.push(points.at(-1)!);
  return line;
}

/** The two sides of a line with a width, as one outline. */
function widen(line: Point[], width: number): Point[] {
  const side = (k: number) =>
    line.map((p, i) => {
      const before = i > 0 ? unit(sub(p, line[i - 1]!)) : null;
      const after = i < line.length - 1 ? unit(sub(line[i + 1]!, p)) : null;
      const offset = (d: Point) => add(p, scale(leftOf(d), (k * width) / 2));
      if (!before || !after) return offset(before ?? after!);
      const corner = intersectLines(offset(before), before, offset(after), after);
      if (corner && distance(corner, p) < width * 1.5) return corner;
      return lerp(offset(before), offset(after), 0.5);
    });
  return [...side(1), ...side(-1).reverse()];
}

const outlines = new WeakMap<Area, Point[]>();

/** What an area covers on the plan. */
export function areaOutline(area: Area): Point[] {
  const known = outlines.get(area);
  if (known) return known;
  const points = area.points.filter((p, i, all) => i === 0 || distance(p, all[i - 1]!) > 1e-6);
  const line = area.curved ? soften(points, area.width === undefined) : points;
  const outline = area.width === undefined ? line : widen(line, area.width);
  outlines.set(area, outline);
  return outline;
}

/** The ground that the home itself stands on. */
function house(design: Design): Point[][] {
  return [
    ...roomShapes(design).map(({ outer }) => outer),
    ...Object.values(design.walls).map((w) => wallPolygon(design, w)),
  ];
}

const sizes = new WeakMap<Design, Record<string, number>>();

/** Square metres of every area that can be seen: not under another one or the home. */
export function areaSizes(design: Design): Record<string, number> {
  const known = sizes.get(design);
  if (known) return known;
  const areas = Object.values(design.areas).map((a) => ({ id: a.id, outline: areaOutline(a) }));
  const result = Object.fromEntries(areas.map(({ id }) => [id, 0]));
  const walls = house(design);
  const inBox = (polygon: Point[]) => {
    const box = bounds(polygon)!;
    return (p: Point) =>
      p.x >= box.minX &&
      p.x <= box.maxX &&
      p.y >= box.minY &&
      p.y <= box.maxY &&
      contains(polygon, p);
  };
  const covered = walls.map(inBox);
  areas.forEach(({ id, outline }, i) => {
    const box = bounds(outline);
    if (!box) return;
    const above = [...areas.slice(i + 1).map((a) => inBox(a.outline)), ...covered];
    const whole = Math.abs(signedArea(outline));
    const inside = inBox(outline);
    const [w, h] = [box.maxX - box.minX, box.maxY - box.minY];
    const cell = Math.max(0.02, Math.sqrt((w * h) / 12_000));
    let [all, seen] = [0, 0];
    for (let x = box.minX + cell / 2; x < box.maxX; x += cell) {
      for (let y = box.minY + cell / 2; y < box.maxY; y += cell) {
        const p = { x, y };
        if (!inside(p)) continue;
        all++;
        if (!above.some((covers) => covers(p))) seen++;
      }
    }
    result[id] = all ? (whole * seen) / all : 0;
  });
  sizes.set(design, result);
  return result;
}

export interface Piece {
  area: string;
  from: Point;
  to: Point;
  /** How far each end has to reach on for its corner to close, for every metre of thickness. */
  ends: [number, number];
}

const pieces = new WeakMap<Design, Piece[]>();

/** Where fences, hedges and garden walls stand. They stop at the home and at paths. */
export function borders(design: Design): Piece[] {
  const known = pieces.get(design);
  if (known) return known;
  const all = Object.values(design.areas);
  const edged = all.filter((a) => a.edge);
  const home = edged.length ? house(design) : [];
  const result = edged.flatMap((area) => {
    const gaps = [
      ...home,
      ...all.filter((a) => a !== area && a.width !== undefined).map(areaOutline),
    ];
    const outline = areaOutline(area);
    return outline.flatMap((from, i) => {
      const to = outline[(i + 1) % outline.length]!;
      const n = outline.length;
      const turn = (p: Point, corner: Point, q: Point) => {
        const [d, e] = [unit(sub(corner, p)), unit(sub(q, corner))];
        const angle = Math.acos(Math.max(-1, Math.min(1, d.x * e.x + d.y * e.y)));
        return Math.min(1, Math.tan(Math.min(angle, 3) / 2)) / 2;
      };
      const start = turn(outline[(i + n - 1) % n]!, from, to);
      const end = turn(from, to, outline[(i + 2) % n]!);
      return outside(from, to, gaps).map((piece) => ({
        area: area.id,
        ...piece,
        ends: [
          distance(piece.from, from) < 1e-6 ? start : 0,
          distance(piece.to, to) < 1e-6 ? end : 0,
        ] as [number, number],
      }));
    });
  });
  pieces.set(design, result);
  return result;
}

/** The parts of a line that are in none of these shapes. */
function outside(from: Point, to: Point, shapes: Point[][]): { from: Point; to: Point }[] {
  const length = distance(from, to);
  if (length < 1e-6) return [];
  const d = sub(to, from);
  const stops = [0, 1];
  for (const shape of shapes) {
    shape.forEach((p, i) => {
      const e = sub(shape[(i + 1) % shape.length]!, p);
      const across = d.x * e.y - d.y * e.x;
      if (Math.abs(across) < 1e-12) return;
      const r = sub(p, from);
      const t = (r.x * e.y - r.y * e.x) / across;
      const s = (r.x * d.y - r.y * d.x) / across;
      if (t > 0 && t < 1 && s >= 0 && s <= 1) stops.push(t);
    });
  }
  stops.sort((a, b) => a - b);
  const free: [number, number][] = [];
  for (let i = 1; i < stops.length; i++) {
    const [a, b] = [stops[i - 1]!, stops[i]!];
    if (b - a < 1e-9) continue;
    const middle = lerp(from, to, (a + b) / 2);
    if (shapes.some((s) => contains(s, middle))) continue;
    const last = free.at(-1);
    if (last && a - last[1] < 1e-9) last[1] = b;
    else free.push([a, b]);
  }
  return free
    .filter(([a, b]) => (b - a) * length > (length < 0.5 ? 0.01 : 0.15))
    .map(([a, b]) => ({ from: lerp(from, to, a), to: lerp(from, to, b) }));
}

/** The corners that new areas line up with: of the home's outside and of other areas. */
export function gardenCorners(design: Design, except?: string): Point[] {
  return [
    ...Object.values(design.walls).flatMap((w) => wallPolygon(design, w)),
    ...Object.values(design.areas)
      .filter((a) => a.id !== except)
      .flatMap((a) => a.points),
  ];
}

/* ------------------------------------------------------------------ edits */

export const leastPoints = (area: Pick<Area, 'width'>) => (area.width === undefined ? 3 : 2);

export function setArea(design: Design, area: Area): Design {
  return edit(design, (draft) => {
    draft.areas[area.id] = area;
  });
}

export function moveArea(design: Design, id: string, delta: Point): Design {
  const area = design.areas[id];
  if (!area) return design;
  return setArea(design, { ...area, points: area.points.map((p) => add(p, delta)) });
}

/** Moves a corner. Dropped on the one beside it, it goes. */
export function moveCorner(
  design: Design,
  id: string,
  index: number,
  to: Point,
  reach: number,
): Design {
  const area = design.areas[id];
  if (!area?.points[index]) return design;
  const points = area.points.map((p, i) => (i === index ? to : p));
  const n = points.length;
  const beside = [index - 1, index + 1]
    .filter((i) => area.width === undefined || (i >= 0 && i < n))
    .map((i) => points[(i + n) % n]!);
  if (beside.some((p) => distance(p, to) < reach)) {
    if (n <= leastPoints(area)) return design;
    points.splice(index, 1);
  }
  return setArea(design, { ...area, points });
}

/** Adds a corner after another one. */
export function addCorner(design: Design, id: string, after: number, at: Point): Design {
  const area = design.areas[id];
  if (!area) return design;
  return setArea(design, { ...area, points: area.points.toSpliced(after + 1, 0, at) });
}

/** Puts an area on top of the others. */
export function raiseArea(design: Design, id: string): Design {
  const { [id]: area, ...others } = design.areas;
  return area ? { ...design, areas: { ...others, [id]: area } } : design;
}
