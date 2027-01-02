import {
  add,
  clamp,
  cross,
  distance,
  dot,
  leftOf,
  lerp,
  rotate,
  scale,
  sub,
  unit,
} from './geometry';
import type { Design, Opening, Point, Wall } from './types';

/**
 * Curved walls. A curve is stored as a chain of straight pieces on one arc that
 * share a `curve` id, so everything that knows straight walls knows curves. The
 * shape is always read back from the pieces. Doors and windows are flat, so each
 * gets a piece that is wide enough for it.
 */

type Graph = Pick<Design, 'points' | 'walls'>;

/** How far a piece may be from the true arc. */
const ERROR = 0.003;
const MAX_STEP = Math.PI / 18;
/** Anything flatter is a straight wall. */
const FLAT = 0.02;
const SHORTEST = 0.15;

/** One wall as people see it: a curve, or a single straight wall. */
export interface Run {
  /** In order, from its start to its end. */
  walls: Wall[];
  a: Point;
  b: Point;
  /** How far the middle is from the straight line, positive to the left. */
  bend: number;
  /** Distance along the wall. */
  length: number;
  /** Where each wall is along it, and how long it is in a straight line. */
  pieces: { wall: Wall; from: number; length: number; chord: number }[];
}

const cache = new WeakMap<Design['walls'], { points: Design['points']; value: Map<string, Run> }>();

/** The run that each wall belongs to. */
export function runs({ points, walls }: Graph): Map<string, Run> {
  const hit = cache.get(walls);
  if (hit && hit.points === points) return hit.value;
  const all = Object.values(walls);
  const degree = new Map<string, number>();
  const starts = new Map<string, Wall>();
  const ends = new Set<string>();
  for (const w of all) {
    for (const p of [w.a, w.b]) degree.set(p, (degree.get(p) ?? 0) + 1);
    if (!w.curve) continue;
    starts.set(`${w.curve} ${w.a}`, w);
    ends.add(`${w.curve} ${w.b}`);
  }
  const value = new Map<string, Run>();
  const follow = (first: Wall) => {
    const chain = [first];
    value.set(first.id, null!);
    while (first.curve) {
      const { b } = chain.at(-1)!;
      const next = degree.get(b) === 2 ? starts.get(`${first.curve} ${b}`) : undefined;
      if (!next || value.has(next.id)) break;
      chain.push(next);
      value.set(next.id, null!);
    }
    const run = measure(points, chain);
    for (const w of chain) value.set(w.id, run);
  };
  for (const w of all) {
    if (!w.curve || degree.get(w.a) !== 2 || !ends.has(`${w.curve} ${w.a}`)) follow(w);
  }
  // Only rings without a start are left, which do not come from this app.
  for (const w of all) if (!value.has(w.id)) follow(w);
  cache.set(walls, { points, value });
  return value;
}

function measure(points: Design['points'], walls: Wall[]): Run {
  const a = points[walls[0]!.a]!;
  const b = points[walls.at(-1)!.b]!;
  const bend = bendThrough(a, b, walls.length > 1 ? points[middleOf(walls).a]! : a);
  const radius = arc(a, b, bend)?.radius;
  let from = 0;
  const pieces = walls.map((wall) => {
    const chord = distance(points[wall.a]!, points[wall.b]!);
    const length = radius ? 2 * radius * Math.asin(Math.min(1, chord / 2 / radius)) : chord;
    from += length;
    return { wall, from: from - length, length, chord };
  });
  return { walls, a, b, bend, length: from, pieces };
}

const middleOf = (walls: Wall[]) => walls[Math.floor(walls.length / 2)]!;

/** The bend of an arc from `a` to `b` that goes through `p`. */
function bendThrough(a: Point, b: Point, p: Point): number {
  const chord = distance(a, b);
  if (p === a || chord < 1e-6) return 0;
  const [v, w] = [sub(a, p), sub(b, p)];
  const turn = 2 * (Math.PI - Math.abs(Math.atan2(cross(v, w), dot(v, w))));
  const side = Math.sign(dot(sub(p, a), leftOf(sub(b, a))));
  return (side * chord * Math.tan(turn / 4)) / 2;
}

/** The circle through both ends of a run, or null when it is straight. */
export function arc(a: Point, b: Point, bend: number) {
  const chord = distance(a, b);
  if (Math.abs(bend) < 1e-4 || chord < 1e-6) return null;
  const radius = (chord * chord) / 8 / Math.abs(bend) + Math.abs(bend) / 2;
  const left = leftOf(unit(sub(b, a)));
  const centre = add(lerp(a, b, 0.5), scale(left, bend - Math.sign(bend) * radius));
  const turn = 4 * Math.atan((2 * Math.abs(bend)) / chord);
  const top = add(lerp(a, b, 0.5), scale(left, bend));
  const way = Math.sign(cross(sub(a, centre), sub(top, centre)));
  return {
    centre,
    radius,
    length: radius * turn,
    /** Position `s` metres along. */
    at: (s: number) => add(centre, rotate(sub(a, centre), (way * s) / radius)),
  };
}

/** The wall that stands for its whole run, for example when it is selected. */
export const leadWall = (design: Graph, id: string) => runs(design).get(id)?.walls[0]!.id ?? id;

export const runOf = (design: Graph, id: string) => runs(design).get(id);

/** Every wall as people see it. */
export const wholeWalls = (design: Graph) => [...new Set(runs(design).values())];

/** Corners between the pieces of a curve, which are not corners of the home. */
export function joints(design: Graph): Set<string> {
  return new Set(wholeWalls(design).flatMap(({ walls }) => walls.slice(1).map((w) => w.a)));
}

/** Not more than half a circle. */
export const mostBend = (run: Pick<Run, 'a' | 'b'>) => distance(run.a, run.b) / 2;

/**
 * Divides a run into new pieces for another shape, or other openings. Openings
 * keep their place along it, and the one that is `moving` gives way to the
 * others. Returns false when something does not fit, without changing anything.
 */
export function shapeRun(
  draft: Design,
  run: Run,
  wanted: number,
  newId: () => string,
  moving?: string,
): boolean {
  const first = run.walls[0]!;
  const last = run.walls.at(-1)!;
  const a = draft.points[first.a]!;
  const b = draft.points[last.b]!;
  const bend = clamp(wanted, -mostBend({ a, b }), mostBend({ a, b }));
  const shape = Math.abs(bend) < FLAT ? null : arc(a, b, bend);
  if (shape && shape.radius < first.thickness * 2) return false;
  const length = shape?.length ?? distance(a, b);

  const openings = Object.values(draft.openings).flatMap((opening) => {
    const piece = run.pieces.find((p) => p.wall.id === opening.wall);
    if (!piece) return [];
    const at = ((piece.from + (piece.length * opening.at) / piece.chord) / run.length) * length;
    return [{ opening, at }];
  });

  const walls: Wall[] = [];
  const points: Record<string, Point> = {};
  const placed: Opening[] = [];
  if (!shape) {
    walls.push({ ...first, b: last.b, curve: undefined });
    for (const { opening, at } of openings) placed.push({ ...opening, wall: first.id, at });
  } else {
    const slots = arrange(openings, length, shape.radius, first.thickness, moving);
    if (!slots) return false;
    const step = Math.min(MAX_STEP, 2 * Math.acos(1 - ERROR / shape.radius)) * shape.radius;
    const stops: { to: number; opening?: Opening }[] = [];
    let reached = 0;
    const fill = (to: number) => {
      const n = Math.ceil((to - reached) / step - 1e-9);
      const from = reached;
      for (let i = 1; i <= n; i++) stops.push({ to: from + ((to - from) * i) / n });
      reached = to;
    };
    for (const { opening, from, to } of slots) {
      fill(from);
      stops.push({ to, opening });
      reached = to;
    }
    fill(length);
    if (stops.length < 2) return false;

    const curve = newId();
    let from = first.a;
    let start = a;
    stops.forEach(({ to, opening }, i) => {
      const end = i === stops.length - 1;
      const id = run.walls[i]?.id ?? newId();
      const next = end ? last.b : (run.walls[i + 1]?.a ?? newId());
      const p = end ? b : shape.at(to);
      if (!end) points[next] = p;
      walls.push({ ...first, id, a: from, b: next, curve });
      if (opening) placed.push({ ...opening, wall: id, at: distance(start, p) / 2 });
      from = next;
      start = p;
    });
  }

  for (const w of run.walls) delete draft.walls[w.id];
  for (const w of run.walls.slice(1)) delete draft.points[w.a];
  Object.assign(draft.points, points);
  for (const w of walls) draft.walls[w.id] = w;
  for (const o of placed) draft.openings[o.id] = o;
  return true;
}

interface Slot {
  opening: Opening;
  from: number;
  to: number;
}

/** Finds a stretch of a curve for every opening, or null if there is not enough. */
function arrange(
  openings: { opening: Opening; at: number }[],
  length: number,
  radius: number,
  thickness: number,
  moving?: string,
): Slot[] | null {
  const needed = openings.map(({ opening, at }) => {
    const chord = opening.width + thickness + 0.07;
    // A flat piece that is wide for its curve would stand far off it.
    if (chord > radius * 1.6) return null;
    return { opening, at, size: 2 * radius * Math.asin(chord / 2 / radius) };
  });
  if (needed.some((n) => n === null)) return null;
  const all = needed.filter((n) => n !== null).sort((p, q) => p.at - q.at);
  const still = all.filter((n) => n.opening.id !== moving);

  // Pushed apart from the start, and then back from the end.
  const slots: Slot[] = [];
  for (const { opening, at, size } of still) {
    const from = Math.max(at - size / 2, slots.at(-1)?.to ?? 0);
    slots.push({ opening, from, to: from + size });
  }
  let limit = length;
  for (const slot of [...slots].reverse()) {
    const back = Math.max(0, slot.to - limit);
    slot.from -= back;
    slot.to -= back;
    limit = slot.from;
  }
  if (limit < -1e-6) return null;

  const mover = all.find((n) => n.opening.id === moving);
  if (mover) {
    let best: Slot | null = null;
    for (let i = 0; i <= slots.length; i++) {
      const low = slots[i - 1]?.to ?? 0;
      const high = (slots[i]?.from ?? length) - mover.size;
      if (high < low - 1e-9) continue;
      const from = clamp(mover.at - mover.size / 2, low, Math.max(low, high));
      const off = (s: Slot) => Math.abs(s.from + mover.size / 2 - mover.at);
      const slot = { opening: mover.opening, from, to: from + mover.size };
      if (!best || off(slot) < off(best)) best = slot;
    }
    if (!best) return null;
    slots.push(best);
    slots.sort((p, q) => p.from - q.from);
  }

  // Pieces that are very short would not leave room for the corners beside them.
  slots.forEach((slot, i) => {
    const before = slots[i - 1]?.to ?? 0;
    if (slot.from - before < SHORTEST) slot.from = before;
    if (i === slots.length - 1 && length - slot.to < SHORTEST) slot.to = length;
  });
  return slots;
}
