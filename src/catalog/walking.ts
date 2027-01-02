import { add, contains, distance, labelPoint, lerp, rotate, sub } from '../model/geometry';
import { floorElevation, floorHeight, SLAB, stairwells } from '../model/home';
import { wallLength } from '../model/operations';
import { roomShapes, topology } from '../model/topology';
import type { Design, Home, Opening, Point } from '../model/types';
import { gardenItems } from './garden';
import { itemType } from './furniture';
import { openingPreset } from './openings';
import { footprint } from './placing';

export interface Walker extends Point {
  /** Index of the floor they are on. */
  floor: number;
  /** Height of their feet above the ground outside. */
  feet: number;
  /** Clockwise on the plan; zero looks up the plan. */
  heading: number;
  pitch: number;
}

/** Room a person takes up. */
const RADIUS = 0.22;
/** The highest step they take without stairs. */
const STEP = 0.4;
/** Ground covered between two checks. */
const STRIDE = 0.08;
/** How near a door opens by itself. */
const DOOR_REACH = 1.3;

export interface Block extends Point {
  angle: number;
  width: number;
  depth: number;
}

export const isPassage = (o: Opening) => o.kind !== 'window' && o.sill < 0.1 && o.height > 1.5;

const cache = new WeakMap<Design, Block[]>();

/** Everything on a floor that is in a person's way. */
function blocksOf(design: Design): Block[] {
  const known = cache.get(design);
  if (known) return known;
  const blocks = wallBlocks(design);
  const around = gardenItems(design).filter(({ item }) => item.type !== 'perennials');
  for (const item of [...Object.values(design.items), ...around.map((g) => g.item)]) {
    if (item.type === 'stairs' || itemType(item.type)?.passable) continue;
    if (item.elevation > 1.8 || item.elevation + item.height < 0.2) continue;
    blocks.push({ ...item, angle: item.rotation });
  }
  cache.set(design, blocks);
  return blocks;
}

/** The walls of a floor, with gaps where people can walk through. */
export function wallBlocks(design: Design): Block[] {
  const blocks: Block[] = [];
  for (const wall of Object.values(design.walls)) {
    const a = design.points[wall.a]!;
    const b = design.points[wall.b]!;
    const length = wallLength(design, wall);
    const gaps = Object.values(design.openings)
      .filter((o) => o.wall === wall.id && isPassage(o))
      .sort((p, q) => p.at - q.at);
    let from = 0;
    for (const gap of [...gaps, null]) {
      const to = gap ? gap.at - gap.width / 2 : length;
      if (to - from > 0.001) {
        blocks.push({
          ...lerp(a, b, (from + to) / 2 / length),
          angle: Math.atan2(b.y - a.y, b.x - a.x),
          width: to - from,
          depth: wall.thickness,
        });
      }
      if (gap) from = gap.at + gap.width / 2;
    }
  }
  return blocks;
}

/** Moves a position out of everything it is too close to. */
function pushOut(design: Design, start: Point): Point {
  let p = start;
  for (let pass = 0; pass < 3; pass++) {
    for (const block of blocksOf(design)) {
      const local = rotate(sub(p, block), -block.angle);
      const [w, d] = [block.width / 2, block.depth / 2];
      const nearest = {
        x: Math.max(-w, Math.min(w, local.x)),
        y: Math.max(-d, Math.min(d, local.y)),
      };
      const gap = distance(local, nearest);
      if (gap >= RADIUS) continue;
      let out: Point;
      if (gap > 0) {
        const k = RADIUS / gap;
        out = {
          x: nearest.x + (local.x - nearest.x) * k,
          y: nearest.y + (local.y - nearest.y) * k,
        };
      } else if (w - Math.abs(local.x) < d - Math.abs(local.y)) {
        out = { x: (local.x < 0 ? -1 : 1) * (w + RADIUS), y: local.y };
      } else {
        out = { x: local.x, y: (local.y < 0 ? -1 : 1) * (d + RADIUS) };
      }
      p = add(block, rotate(out, block.angle));
    }
  }
  return p;
}

/** How far up its stairs a position is, or null when it is not on any. */
function climb(design: Design | undefined, p: Point): number | null {
  for (const item of Object.values(design?.items ?? {})) {
    if (item.type !== 'stairs') continue;
    const local = rotate(sub(p, item), -item.rotation);
    if (Math.abs(local.x) > item.width / 2 || Math.abs(local.y) > item.depth / 2) continue;
    return item.elevation + (0.5 - local.y / item.depth) * item.height;
  }
  return null;
}

/** Whether stairs at a position lead through the floor above them. */
const leadsUp = (home: Home, floor: number, p: Point) => {
  const above = home.floors[floor + 1];
  return (
    above !== undefined &&
    stairwells(home.floors[floor], above, footprint).some((well) => contains(well, p))
  );
};

function ground(home: Home, floor: number, p: Point): number {
  const up = climb(home.floors[floor], p);
  if (up !== null) return floorElevation(home, floor) + up;
  const down = floor > 0 && leadsUp(home, floor - 1, p) ? climb(home.floors[floor - 1], p) : null;
  if (down !== null) return floorElevation(home, floor - 1) + down;
  return floorElevation(home, floor);
}

/** Takes a walk in a straight line, sliding along whatever is in the way. */
export function walk(home: Home, walker: Walker, move: Point): Walker {
  const length = Math.hypot(move.x, move.y);
  const count = Math.ceil(length / STRIDE);
  let w = walker;
  for (let i = 0; i < count; i++) {
    const step = { x: move.x / count, y: move.y / count };
    const options = [step, { x: step.x, y: 0 }, { x: 0, y: step.y }];
    for (const option of options) {
      const p = pushOut(home.floors[w.floor]!, add(w, option));
      const feet = ground(home, w.floor, p);
      if (Math.abs(feet - w.feet) > STEP) continue;
      w = { ...w, ...p, feet, floor: floorAt(home, w.floor, p, feet) };
      break;
    }
  }
  return w;
}

/** Changes floors a little past the middle of the stairs. */
function floorAt(home: Home, floor: number, p: Point, feet: number): number {
  const rise = (i: number) =>
    (feet - floorElevation(home, i)) / (floorHeight(home.floors[i]!) + SLAB);
  if (rise(floor) > 0.6 && leadsUp(home, floor, p)) return floor + 1;
  if (floor > 0 && rise(floor - 1) < 0.4) return floor - 1;
  return floor;
}

/** Somewhere to start on a floor: the largest room, looking along it. */
export function startWalk(home: Home, floor: number): Walker {
  const design = home.floors[floor]!;
  const { faces } = topology(design);
  const size = (points: Point[]) => {
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    return { x: Math.max(...xs) - Math.min(...xs), y: Math.max(...ys) - Math.min(...ys) };
  };
  const room = roomShapes(design).sort((a, b) => {
    const [p, q] = [size(a.outer), size(b.outer)];
    return q.x * q.y - p.x * p.y;
  })[0];
  const middle = room && faces.length ? labelPoint(room.outer, room.holes) : { x: 0, y: 0 };
  const extent = room ? size(room.outer) : { x: 1, y: 0 };
  const along = extent.x > extent.y;
  // Standing back from the middle shows more of the room.
  const back = along ? { x: extent.x * 0.3, y: 0 } : { x: 0, y: extent.y * 0.3 };
  const start = pushOut(design, add(middle, back));
  const inside = !room || contains(room.outer, start) ? start : middle;
  return {
    ...inside,
    floor,
    feet: ground(home, floor, inside),
    heading: along ? -Math.PI / 2 : 0,
    pitch: -0.08,
  };
}

/** Puts a walker down somewhere else on their floor. */
export function standAt(home: Home, walker: Walker, p: Point): Walker {
  const at = pushOut(home.floors[walker.floor]!, p);
  return { ...walker, ...at, feet: ground(home, walker.floor, at) };
}

/** The doors that open because someone is near. */
export function doorsNear(design: Design, p: Point): string[] {
  return Object.values(design.openings)
    .filter((o) => {
      const wall = design.walls[o.wall];
      if (o.kind !== 'door' || !wall) return false;
      const t = o.at / wallLength(design, wall);
      const at = lerp(design.points[wall.a]!, design.points[wall.b]!, t);
      return distance(at, p) < DOOR_REACH + (openingPreset(o.style).hinged ? 0 : o.width / 4);
    })
    .map((o) => o.id);
}
