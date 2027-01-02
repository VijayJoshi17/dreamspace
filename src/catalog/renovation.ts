import { add, distance, leftOf, lerp, project, scale, sub, unit } from '../model/geometry';
import { alongWall } from '../model/operations';
import { openingPreset } from './openings';
import type { Design, Home, Opening, Point, Wall } from '../model/types';

/** A straight part of a wall. */
export interface Part {
  wall: string;
  /** All of that wall. */
  whole: boolean;
  from: Point;
  to: Point;
  thickness: number;
  height: number;
  length: number;
  /** Square metres, without the doors and windows in it. */
  area: number;
}

/** A door, a window or a passage, and where it is. */
export interface Hole {
  opening: Opening;
  from: Point;
  to: Point;
  thickness: number;
}

/** What has to be built to get from one version of a floor to another. */
export interface Works {
  /** Walls, or parts of them. */
  remove: Part[];
  build: Part[];
  /** Openings in walls that stay. */
  cut: Hole[];
  close: Hole[];
  /** Doors and windows, in old and new walls. */
  fit: Hole[];
  takeOut: Hole[];
}

/** Walls within this distance are the same one, in metres. */
const SAME = 0.05;
/** Nobody builds anything shorter. */
const SHORTEST = 0.1;

const ends = (design: Design, w: Wall) => [design.points[w.a]!, design.points[w.b]!] as const;

/** Which stretches of a line have a wall of this design on them, in metres from its start. */
function standing(design: Design, from: Point, to: Point): [number, number][] {
  const length = distance(from, to);
  const d = unit(sub(to, from));
  return Object.values(design.walls).flatMap((w): [number, number][] => {
    const places = ends(design, w).map((p) => {
      const r = sub(p, from);
      return { along: r.x * d.x + r.y * d.y, off: Math.abs(r.x * d.y - r.y * d.x) };
    });
    if (places.some((p) => p.off > SAME)) return [];
    const [s, e] = places.map((p) => p.along).sort((a, b) => a - b) as [number, number];
    return e < 0 || s > length ? [] : [[Math.max(0, s), Math.min(length, e)]];
  });
}

/** What is left of a stretch without these. */
function without(length: number, taken: [number, number][]): [number, number][] {
  let free: [number, number][] = [[0, length]];
  for (const [s, e] of taken) {
    free = free.flatMap(([from, to]): [number, number][] => [
      [from, Math.min(to, s)],
      [Math.max(from, e), to],
    ]);
    free = free.filter(([from, to]) => to > from);
  }
  return free.filter(([from, to]) => to - from > SHORTEST);
}

const holeOf = (design: Design, opening: Opening): Hole => {
  const wall = design.walls[opening.wall]!;
  return {
    opening,
    from: alongWall(design, wall, opening.at - opening.width / 2),
    to: alongWall(design, wall, opening.at + opening.width / 2),
    thickness: wall.thickness,
  };
};

/** Parts of the walls of one design that the other does not have. */
function missing(design: Design, other: Design): Part[] {
  return Object.values(design.walls).flatMap((wall) => {
    const [a, b] = ends(design, wall);
    const length = distance(a, b);
    return without(length, standing(other, a, b)).map(([s, e]) => {
      const holes = Object.values(design.openings)
        .filter((o) => o.wall === wall.id)
        .reduce((sum, o) => {
          const shared = Math.min(e, o.at + o.width / 2) - Math.max(s, o.at - o.width / 2);
          return sum + Math.max(0, shared) * o.height;
        }, 0);
      return {
        wall: wall.id,
        whole: e - s > length - 1e-6,
        from: lerp(a, b, s / length),
        to: lerp(a, b, e / length),
        thickness: wall.thickness,
        height: wall.height,
        length: e - s,
        area: Math.max(0, (e - s) * wall.height - holes),
      };
    });
  });
}

const middle = (hole: Hole) => lerp(hole.from, hole.to, 0.5);
const samePlace = (a: Hole, b: Hole) =>
  distance(middle(a), middle(b)) < SAME &&
  Math.abs(a.opening.width - b.opening.width) < SAME &&
  Math.abs(a.opening.height - b.opening.height) < SAME &&
  Math.abs(a.opening.sill - b.opening.sill) < SAME;
const onPart = (hole: Hole, parts: Part[]) =>
  parts.some((p) => project(middle(hole), p.from, p.to).distance < SAME);

export function worksBetween(before: Design, after: Design): Works {
  const remove = missing(before, after);
  const build = missing(after, before);
  const all = (d: Design) => Object.values(d.openings).map((o) => holeOf(d, o));
  const [old, next] = [all(before), all(after)];
  const gone = old.filter((h) => !next.some((n) => samePlace(h, n)));
  const fresh = next.filter((h) => !old.some((o) => samePlace(h, o)));
  // A door of another style can hang where the old one did.
  const swapped = (h: Hole, others: Hole[]) =>
    others.some((o) => samePlace(h, o) && o.opening.style !== h.opening.style);
  const filled = (h: Hole) => h.opening.kind !== 'opening';
  return {
    remove,
    build,
    cut: fresh.filter((h) => !onPart(h, build)),
    close: gone.filter((h) => !onPart(h, remove)),
    fit: [...fresh, ...next.filter((h) => swapped(h, old))].filter(filled),
    takeOut: [...gone, ...old.filter((h) => swapped(h, next))].filter(filled),
  };
}

export const isNothing = (works: Works) => Object.values(works).every((list) => list.length === 0);

const NOWHERE: Pick<Design, 'points' | 'walls' | 'openings'> = {
  points: {},
  walls: {},
  openings: {},
};

/** The floors of two versions of a home side by side. Either may lack one. */
export function pairFloors(before: Home, after: Home): { before: Design; after: Design }[] {
  const used = new Set<Design>();
  const pairs = after.floors.map((floor, i) => {
    const match =
      before.floors.find((f) => f.id === floor.id) ??
      (after.floors.some((f) => f.id === before.floors[i]?.id) ? undefined : before.floors[i]);
    if (match) used.add(match);
    return { before: match ?? { ...floor, ...NOWHERE }, after: floor };
  });
  const gone = before.floors
    .filter((f) => !used.has(f))
    .map((floor) => ({ before: floor, after: { ...floor, ...NOWHERE, rooms: {}, items: {} } }));
  return [...pairs, ...gone];
}

export interface Task {
  kind: keyof Works;
  text: string;
  /** Metres of wall, and square metres of it. */
  length?: number;
  area?: number;
  count?: number;
}

/** The work as a list for a builder. */
export function tasks(works: Works[]): Task[] {
  const list: Task[] = [];
  const walls = (kind: 'remove' | 'build', text: string) => {
    const byThickness = new Map<number, Part[]>();
    for (const part of works.flatMap((w) => w[kind])) {
      const key = Math.round(part.thickness * 1000) / 1000;
      byThickness.set(key, [...(byThickness.get(key) ?? []), part]);
    }
    for (const [thickness, parts] of [...byThickness].sort((a, b) => a[0] - b[0])) {
      list.push({
        kind,
        text: `${text}, ${Math.round(thickness * 1000) / 10} cm thick`,
        length: parts.reduce((sum, p) => sum + p.length, 0),
        area: parts.reduce((sum, p) => sum + p.area, 0),
      });
    }
  };
  const holes = (kind: 'cut' | 'close' | 'fit' | 'takeOut', text: (name: string) => string) => {
    const counts = new Map<string, number>();
    for (const { opening: o } of works.flatMap((w) => w[kind])) {
      const size = `${Math.round(o.width * 100)} × ${Math.round(o.height * 100)} cm`;
      const name =
        kind === 'cut' || kind === 'close' ? size : `${openingPreset(o.style).name}, ${size}`;
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    for (const [name, count] of counts) list.push({ kind, text: text(name), count });
  };
  walls('remove', 'Take down wall');
  holes('takeOut', (name) => `Take out: ${name}`);
  holes('cut', (size) => `Cut an opening in a wall, ${size}`);
  holes('close', (size) => `Close an opening, ${size}`);
  walls('build', 'Build wall');
  holes('fit', (name) => `Fit: ${name}`);
  return list;
}

/** The corners of a part of a wall on the plan. */
export function partPolygon({ from, to, thickness }: Pick<Part, 'from' | 'to' | 'thickness'>) {
  const half = scale(leftOf(unit(sub(to, from))), thickness / 2);
  return [add(from, half), add(to, half), sub(to, half), sub(from, half)];
}
