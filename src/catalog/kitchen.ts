import {
  add,
  bounds,
  contains,
  distance,
  dot,
  leftOf,
  overlap,
  rotate,
  scale,
  sub,
  unit,
} from '../model/geometry';
import { atticOf } from '../model/attic';
import { edit, roomWalls } from '../model/operations';
import { roomShapes, topology } from '../model/topology';
import type { Design, Finish, Item, Opening, Point } from '../model/types';
import { doorSwings, standingShapes } from './check';
import { itemType } from './furniture';
import { openingPreset } from './openings';
import { createItem, footprint, headroom, levelAt } from './placing';
import { isPassage } from './walking';

export const KITCHEN_SHAPES = {
  line: 'One wall',
  l: 'L-shape',
  galley: 'Two walls',
  u: 'U-shape',
} as const;
export type KitchenShape = keyof typeof KITCHEN_SHAPES;

export interface KitchenOptions {
  dishwasher: boolean;
  pantry: boolean;
  uppers: boolean;
  island: boolean;
}

export interface KitchenPlan {
  shape: KitchenShape;
  items: Item[];
  /** From the sink to the hob to the fridge and back, in metres. */
  triangle: number;
  /** Length of worktop to put things on. */
  worktop: number;
  cabinets: number;
  /** Whether there is an island, which not every room has space for. */
  island: boolean;
}

const DEPTH = 0.6;
const CORNER = 0.95;
const HOB = 0.6;
const DISHWASHER = 0.6;
const PANTRY = 0.6;
const FRIDGE = 0.7;
/** Least space to stand in front of a run, and between two of them. */
const STAND = 0.6;
const AISLE = 0.9;
/** Widths that cabinets are commonly sold in, in centimetres. */
const WIDTHS = [20, 30, 40, 45, 50, 60, 80, 90, 100];
const LONGEST = 2000;

/** Fewest cabinets that are exactly this wide together, for every centimetre. */
const exact: (number[] | null)[] = [[]];
for (let n = 1; n <= LONGEST; n++) {
  let best: number[] | null = null;
  for (const w of WIDTHS) {
    const rest = exact[n - w];
    // Very narrow ones are only good for closing a gap.
    if (rest && (!best || cost(rest) + cost([w]) < cost(best))) best = [...rest, w];
  }
  exact[n] = best;
}
function cost(widths: number[]) {
  return widths.reduce((sum, w) => sum + (w < 40 ? 1.6 : 1), 0);
}

/** Cabinets that fill a stretch of wall, and what a filler panel has to cover. */
export function fillWidth(length: number): { widths: number[]; filler: number } | null {
  const mm = Math.round(length * 1000);
  if (mm < 5) return { widths: [], filler: 0 };
  let best: { widths: number[]; filler: number; value: number } | null = null;
  for (let n = Math.min(LONGEST, Math.floor(mm / 10)); n >= 0 && mm - n * 10 < 100; n--) {
    const widths = exact[n];
    if (!widths) continue;
    const filler = mm - n * 10;
    const value = cost(widths) + (filler >= 5 ? 0.8 + filler / 200 : 0);
    if (!best || value < best.value) best = { widths, filler, value };
  }
  return (
    best && {
      widths: best.widths.map((w) => w / 100).sort((a, b) => b - a),
      filler: best.filler >= 5 ? best.filler / 1000 : 0,
    }
  );
}

/** Under a sloping ceiling, kitchens stand where it is at least this high. */
const STANDING = 2;

interface Span {
  from: number;
  to: number;
}

/** A straight stretch of wall with the room on its left. */
interface Side {
  from: Point;
  along: Point;
  normal: Point;
  length: number;
  windows: (Span & { sill: number; top: number })[];
  /** The longest stretch where cabinets can stand. */
  free: Span;
}

interface Run extends Span {
  side: Side;
  startCorner: boolean;
  endCorner: boolean;
}

interface Block extends Span {
  run: number;
  kind: 'tall' | 'sink' | 'hob';
  /** Whether the second part of the block comes first. */
  turned?: boolean;
}

const on = (side: Side, s: number, away: number) =>
  add(add(side.from, scale(side.along, s)), scale(side.normal, away));
const strip = (side: Side, s: Span, near: number, far: number) => [
  on(side, s.from, near),
  on(side, s.to, near),
  on(side, s.to, far),
  on(side, s.from, far),
];
const facing = (side: Side) => Math.atan2(-side.normal.x, side.normal.y);
const middle = (s: Span) => (s.from + s.to) / 2;
const meets = (a: Span, b: Span) => a.from < b.to - 0.001 && a.to > b.from + 0.001;

/** What is left of a stretch when others are taken out of it. */
function without(whole: Span, taken: Span[]): Span[] {
  let left = [whole];
  for (const t of taken) {
    left = left.flatMap((s) =>
      meets(s, t)
        ? [
            { from: s.from, to: Math.min(s.to, t.from) },
            { from: Math.max(s.from, t.to), to: s.to },
          ].filter((p) => p.to - p.from > 0.005)
        : [s],
    );
  }
  return left;
}

/** Whether a new kitchen takes the place of this. */
const isFitted = (item: Item) => {
  const type = itemType(item.type);
  return (
    type?.category === 'Kitchen' &&
    (type.againstWall || type.mount === 'wall' || type.id === 'island')
  );
};

/** A room without its kitchen, and without what stood on it. */
export function clearKitchen(design: Design, roomId: string): Design {
  const shape = roomShapes(design).find((r) => r.room.id === roomId);
  if (!shape) return design;
  const fitted = Object.values(design.items).filter(
    (i) => isFitted(i) && contains(shape.outer, i) && !shape.holes.some((h) => contains(h, i)),
  );
  const gone = new Set(fitted.map((i) => i.id));
  for (const item of Object.values(design.items)) {
    if (!itemType(item.type)?.tabletop || item.elevation < 0.1) continue;
    if (fitted.some((f) => contains(footprint(f), item))) gone.add(item.id);
  }
  if (gone.size === 0) return design;
  return edit(design, (draft) => {
    for (const id of gone) delete draft.items[id];
  });
}

/**
 * Kitchens of a shape that fit a room, best first. At most one for every wall
 * or corner it could stand in. The design should have been cleared before.
 */
export function planKitchens(
  design: Design,
  roomId: string,
  shape: KitchenShape,
  options: KitchenOptions,
): KitchenPlan[] {
  const room = roomShapes(design).find((r) => r.room.id === roomId);
  if (!room) return [];
  const sides = sidesOf(design, roomId);
  const ceiling = levelAt(design, on(sides[0]!, sides[0]!.length / 2, 0.3));
  const plans = layouts(sides, shape).flatMap((runs) => {
    const best = arrange(runs, options);
    if (!best) return [];
    const plan = build(design, room.outer, shape, runs, best.blocks, options, ceiling);
    const high = plan.items.filter((i) => headroom(design, i) < i.elevation + i.height - 0.001);
    // Wall cabinets can be left out where the ceiling slopes, but nothing else.
    if (high.some((i) => i.elevation === 0)) return [];
    const items = plan.items.filter((i) => !high.includes(i));
    return [{ plan: { ...plan, items }, value: best.value - high.length * 0.5 }];
  });
  return plans.sort((a, b) => b.value - a.value).map((p) => p.plan);
}

/** The walls of a room as straight stretches, in order. */
function sidesOf(design: Design, roomId: string): Side[] {
  const { outlines } = topology(design);
  const room = design.rooms[roomId]!;
  const order = (w: { a: string; b: string }, flip: boolean) =>
    room.points.findIndex((p, i) => {
      const next = room.points[(i + 1) % room.points.length];
      return flip ? p === w.b && next === w.a : p === w.a && next === w.b;
    });
  const pieces = roomWalls(design, roomId)
    .map(([wall, side]) => {
      const line = outlines[wall.id]!;
      const flip = side === 'right';
      const [from, to] = flip ? [line.bRight, line.aRight] : [line.aLeft, line.bLeft];
      return { wall, from, to, index: order(wall, flip) };
    })
    // Walls that stand free in the room are not for kitchens.
    .filter((p) => p.index >= 0)
    .sort((p, q) => p.index - q.index);

  const merged: { from: Point; to: Point; walls: string[] }[] = [];
  const straight = (p: { from: Point; to: Point }, q: { from: Point; to: Point }) => {
    const along = unit(sub(p.to, p.from));
    return (
      dot(along, unit(sub(q.to, q.from))) > 0.9999 &&
      Math.abs(dot(sub(q.from, p.from), leftOf(along))) < 0.005
    );
  };
  for (const p of pieces) {
    const last = merged.at(-1);
    if (last && straight(last, p)) {
      last.to = p.to;
      last.walls.push(p.wall.id);
    } else merged.push({ from: p.from, to: p.to, walls: [p.wall.id] });
  }
  if (merged.length > 1 && straight(merged.at(-1)!, merged[0]!)) {
    const last = merged.pop()!;
    merged[0] = { from: last.from, to: merged[0]!.to, walls: [...last.walls, ...merged[0]!.walls] };
  }

  const position = (o: Opening) => {
    const wall = design.walls[o.wall]!;
    const a = design.points[wall.a]!;
    return add(a, scale(unit(sub(design.points[wall.b]!, a)), o.at));
  };
  const openings = Object.values(design.openings);
  const sides = merged.map(({ from, to, walls }): Side & { walls: string[] } => {
    const along = unit(sub(to, from));
    const length = distance(from, to);
    const windows = openings
      .filter((o) => o.kind === 'window' && walls.includes(o.wall))
      .map((o) => {
        const s = dot(sub(position(o), from), along);
        return { from: s - o.width / 2, to: s + o.width / 2, sill: o.sill, top: o.sill + o.height };
      });
    const free = { from: 0, to: length };
    return { from, along, normal: leftOf(along), length, windows, walls, free };
  });

  /** Where cabinets cannot be: doors with the space to get through and to open them. */
  const doors = sides.flatMap((side) =>
    openings
      .filter((o) => isPassage(o) && side.walls.includes(o.wall))
      .map((o) => {
        const s = dot(sub(position(o), side.from), side.along);
        const half = o.width / 2 + 0.05;
        return strip(side, { from: s - half, to: s + half }, 0, 0.7);
      }),
  );
  const swings = openings
    .filter((o) => o.kind === 'door' && openingPreset(o.style).hinged)
    .flatMap((o) => doorSwings(design, o));
  const standing = standingShapes(design);
  const walls = Object.values(design.walls).map((w) => {
    const [a, b] = [design.points[w.a]!, design.points[w.b]!];
    const half = scale(leftOf(unit(sub(b, a))), w.thickness / 2);
    return [add(a, half), add(b, half), sub(b, half), sub(a, half)];
  });
  const attic = atticOf(design);
  for (const side of sides) {
    // Nobody can work where the ceiling comes down.
    const low: Span[] = [];
    for (let s = 0; attic && s < side.length; s += 0.05) {
      if (attic.height(on(side, s, 0.02)) < STANDING) low.push({ from: s - 0.05, to: s + 0.05 });
    }
    const taken: Span[] = side.windows
      .filter((w) => w.sill < 0.5)
      .map((w) => ({ from: w.from - 0.05, to: w.to + 0.05 }));
    const avoid = (shapes: Point[][], near: number, far: number) => {
      for (const shape of shapes) {
        if (!overlap(shape, strip(side, { from: 0, to: side.length }, near, far))) continue;
        const along = shape.map((p) => dot(sub(p, side.from), side.along));
        taken.push({ from: Math.min(...along), to: Math.max(...along) });
      }
    };
    taken.push(...low);
    avoid([...doors, ...swings, ...standing], 0.01, DEPTH + 0.02);
    avoid([...walls, ...standing], DEPTH + 0.02, DEPTH + STAND);
    side.free = without({ from: 0, to: side.length }, taken).reduce(
      (a, b) => (b.to - b.from > a.to - a.from ? b : a),
      { from: 0, to: 0 },
    );
  }
  return sides;
}

/** Every set of walls that gives a kitchen of this shape. */
function layouts(sides: Side[], shape: KitchenShape): Run[][] {
  const n = sides.length;
  const run = (side: Side, startCorner = false, endCorner = false): Run => ({
    side,
    startCorner,
    endCorner,
    from: startCorner ? CORNER : side.free.from,
    to: endCorner ? side.length - CORNER : side.free.to,
  });
  /** Whether cabinets can go around the corner at the end of a side. */
  const turns = (i: number) => {
    const [a, b] = [sides[i]!, sides[(i + 1) % n]!];
    return (
      dot(b.along, a.normal) > 0.9999 &&
      a.free.to > a.length - 0.01 &&
      b.free.from < 0.01 &&
      a.free.to - a.free.from > CORNER &&
      b.free.to > CORNER
    );
  };
  const good = (r: Run) => r.to - r.from >= 0.3;
  if (shape === 'line') return sides.map((s) => [run(s)]).filter((r) => r.every(good));
  const around = sides.map((_, i) => i).filter((i) => n > 2 && turns(i));
  if (shape === 'l') {
    return around
      .map((i) => [run(sides[i]!, false, true), run(sides[(i + 1) % n]!, true)])
      .filter((r) => r.every(good));
  }
  if (shape === 'u') {
    return around
      .filter((i) => turns((i + 1) % n))
      .map((i) => [
        run(sides[i]!, false, true),
        run(sides[(i + 1) % n]!, true, true),
        run(sides[(i + 2) % n]!, true),
      ])
      .filter(
        ([a, b, c]) =>
          good(a!) &&
          good(c!) &&
          // Two corner cabinets have to fit, and someone between the arms.
          b!.to - b!.from >= Math.max(0, DEPTH * 2 + AISLE - CORNER * 2),
      );
  }
  return sides.flatMap((a, i) =>
    sides.slice(i + 1).flatMap((b) => {
      if (dot(a.along, b.along) > -0.9999) return [];
      const apart = dot(sub(b.from, a.from), a.normal);
      const runs = [run(a), run(b)];
      const long = runs.every((r) => r.to - r.from >= 1.2);
      return apart >= DEPTH * 2 + AISLE && apart < 4 && long ? [runs] : [];
    }),
  );
}

/** Finds the best places for the fridge, the sink and the hob. */
function arrange(runs: Run[], options: KitchenOptions) {
  for (const sink of [0.8, 0.6]) {
    const best = search(runs, options, sink);
    if (best) return best;
  }
  return null;
}

function search(runs: Run[], options: KitchenOptions, sinkWidth: number) {
  const tallWidth = FRIDGE + (options.pantry ? PANTRY : 0);
  const talls: Block[] = [];
  const sinks: Block[] = [];
  const hobs: Block[] = [];
  const wet = sinkWidth + (options.dishwasher ? DISHWASHER : 0);
  runs.forEach((r, run) => {
    const shaded = (s: Span) => r.side.windows.some((w) => meets(s, w) && w.sill < 1.9);
    for (const atStart of [true, false]) {
      if (atStart ? r.startCorner : r.endCorner) continue;
      // A fridge beside the corner would be in the way of the door there.
      const spare = (atStart ? r.endCorner : r.startCorner) ? 0.3 : 0;
      if (r.to - r.from < tallWidth + spare - 0.001) continue;
      const from = atStart ? r.from : r.to - tallWidth;
      const block: Block = { run, kind: 'tall', from, to: from + tallWidth, turned: !atStart };
      if (from >= r.from - 0.001 && block.to <= r.to + 0.001 && !shaded(block)) talls.push(block);
    }
    const places = (width: number, extra: number[] = []) => {
      const room = r.to - r.from - width;
      if (room < -0.001) return [];
      const steps = Math.floor(room / 0.1 + 0.001);
      const starts = Array.from({ length: steps + 1 }, (_, i) => r.from + i * 0.1);
      const all = [...starts, r.to - width, ...extra];
      return all.filter((s) => s >= r.from - 0.001 && s + width <= r.to + 0.001);
    };
    for (const turned of options.dishwasher ? [false, true] : [false]) {
      // The sink itself is best placed in the middle of a window.
      const offset = turned ? DISHWASHER + sinkWidth / 2 : sinkWidth / 2;
      const centred = r.side.windows.map((w) => middle(w) - offset);
      for (const from of places(wet, centred)) {
        sinks.push({ run, kind: 'sink', from, to: from + wet, turned });
      }
    }
    for (const from of places(HOB)) hobs.push({ run, kind: 'hob', from, to: from + HOB });
  });

  const at = (b: Block, s: number) => on(runs[b.run]!.side, s, DEPTH / 2);
  const sinkSpan = (b: Block): Span =>
    b.turned ? { from: b.to - sinkWidth, to: b.to } : { from: b.from, to: b.from + sinkWidth };
  const windowsAt = (b: Block, s: Span) =>
    runs[b.run]!.side.windows.reduce(
      (sum, w) => sum + Math.max(0, Math.min(w.to, s.to) - Math.max(w.from, s.from)),
      0,
    ) /
    (s.to - s.from);
  const gaps = new Map<number, number | null>();
  const gapCost = (length: number) => {
    const key = Math.round(length * 1000);
    let value = gaps.get(key);
    if (value === undefined) {
      const fill = fillWidth(length);
      value = fill && (fill.filler ? 0.25 : 0) + fill.widths.length * 0.04;
      gaps.set(key, value);
    }
    return value;
  };

  let best: { blocks: Block[]; value: number } | null = null;
  for (const tall of talls) {
    const fridgeAt = tall.turned ? tall.from + FRIDGE / 2 : tall.to - FRIDGE / 2;
    const fridge = at(tall, fridgeAt);
    for (const sink of sinks) {
      if (sink.run === tall.run && meets(sink, tall)) continue;
      const basin = sinkSpan(sink);
      const water = at(sink, middle(basin));
      const view = windowsAt(sink, basin) * 1.5;
      for (const hob of hobs) {
        if (hob.run === tall.run && meets(hob, tall)) continue;
        if (hob.run === sink.run && meets(hob, sink)) continue;
        const blocks = [tall, sink, hob];
        const fire = at(hob, middle(hob));
        const legs = [distance(fridge, water), distance(water, fire), distance(fire, fridge)];
        const triangle = legs[0]! + legs[1]! + legs[2]!;
        let value = view - windowsAt(hob, hob) * 4;
        value -= Math.max(0, triangle - 6) * 0.8 + Math.max(0, triangle - 7) * 3;
        value -= Math.max(0, 3.6 - triangle) * 0.4;
        // What fits is known once the gaps between them are.
        let possible = true;
        const beside = (b: Block, s: Span, end: -1 | 1): number => {
          const r = runs[b.run]!;
          const edge = end < 0 ? s.from : s.to;
          let limit = end < 0 ? r.from : r.to;
          let bonus = (end < 0 ? r.startCorner : r.endCorner) ? 0.6 : 0;
          for (const o of blocks) {
            if (o === b || o.run !== b.run) continue;
            const near = end < 0 ? o.to : o.from;
            if (
              end < 0 ? near <= edge + 0.001 && near > limit : near >= edge - 0.001 && near < limit
            ) {
              limit = near;
              bonus = 0;
            }
          }
          return Math.abs(edge - limit) + bonus;
        };
        for (let run = 0; run < runs.length && possible; run++) {
          const r = runs[run]!;
          const here = blocks.filter((b) => b.run === run).sort((a, b) => a.from - b.from);
          let s = r.from;
          for (const end of [...here.map((b) => b), null]) {
            const c = gapCost((end ? end.from : r.to) - s);
            if (c === null) {
              possible = false;
              break;
            }
            value -= c;
            if (end) s = end.to;
          }
        }
        if (!possible) continue;
        const room = [beside(sink, sink, -1), beside(sink, sink, 1)];
        // A dishwasher has a worktop as well.
        if (options.dishwasher) room[sink.turned ? 0 : 1]! += DISHWASHER;
        value += Math.min(0.6, Math.max(...room)) * 2 + Math.min(0.45, Math.min(...room)) * 2;
        const around = [beside(hob, hob, -1), beside(hob, hob, 1)].map((g) => Math.min(0.4, g));
        value += (around[0]! + around[1]!) * 3;
        // Most of the work happens between the sink and the hob.
        if (sink.run === hob.run) {
          const between = Math.max(hob.from - sink.to, sink.from - hob.to);
          value += Math.min(0.9, Math.max(0, between)) * 2;
        } else value += 1.2;
        value += Math.min(0.4, beside(tall, tall, tall.turned ? -1 : 1)) * 1.5;
        if (!best || value > best.value + 1e-9) best = { blocks, value };
      }
    }
  }
  return best;
}

function build(
  design: Design,
  outer: Point[],
  shape: KitchenShape,
  runs: Run[],
  blocks: Block[],
  options: KitchenOptions,
  ceiling: number,
): KitchenPlan {
  const items: Item[] = [];
  let worktop = 0;
  const put = (side: Side, type: string, s: number, width: number, more: Partial<Item> = {}) => {
    const item = { ...createItem(itemType(type)!), width, ...more };
    Object.assign(item, on(side, s + width / 2, item.depth / 2), { rotation: facing(side) });
    items.push(item);
    return item;
  };
  const centre = { fridge: { x: 0, y: 0 }, sink: { x: 0, y: 0 }, hob: { x: 0, y: 0 } };
  const tall = blocks.find((b) => b.kind === 'tall')!;
  const hob = blocks.find((b) => b.kind === 'hob')!;
  const sink = blocks.find((b) => b.kind === 'sink')!;

  runs.forEach((r, n) => {
    const { side } = r;
    if (r.endCorner) {
      put(side, 'corner-cabinet', side.length - CORNER, CORNER, { depth: CORNER });
      worktop += CORNER * 2 - DEPTH;
    }
    const here = blocks.filter((b) => b.run === n).sort((a, b) => a.from - b.from);
    const ends = [...here, null];
    let s = r.from;
    ends.forEach((next, i) => {
      const previous = here[i - 1];
      const gap = { from: s, to: next ? next.from : r.to };
      const fill = fillWidth(gap.to - gap.from)!;
      worktop += gap.to - gap.from;
      // Fillers belong at a wall, where the plaster is never quite straight.
      const fillFirst = !previous && !r.startCorner;
      let x = gap.from;
      if (fill.filler && fillFirst) {
        put(side, 'kitchen-filler', x, fill.filler);
        x += fill.filler;
      }
      // Pans are kept in drawers beside the hob.
      const widths = previous?.kind === 'hob' ? fill.widths : [...fill.widths].reverse();
      widths.forEach((w, k) => {
        const besideHob =
          (previous?.kind === 'hob' && k === 0) ||
          (next?.kind === 'hob' && k === widths.length - 1);
        put(side, besideHob && w >= 0.4 ? 'drawer-cabinet' : 'base-cabinet', x, w);
        x += w;
      });
      if (fill.filler && !fillFirst) put(side, 'kitchen-filler', x, fill.filler);
      if (next) s = next.to;
    });
  });

  const tallSide = runs[tall.run]!.side;
  const pantryFirst = !tall.turned;
  let x = tall.from;
  if (options.pantry && pantryFirst) x += put(tallSide, 'tall-cabinet', x, PANTRY).width;
  centre.fridge = put(tallSide, 'fridge', x, FRIDGE);
  if (options.pantry && !pantryFirst) put(tallSide, 'tall-cabinet', x + FRIDGE, PANTRY);

  const sinkSide = runs[sink.run]!.side;
  const sinkWidth = sink.to - sink.from - (options.dishwasher ? DISHWASHER : 0);
  const sinkFrom = sink.turned ? sink.to - sinkWidth : sink.from;
  centre.sink = put(sinkSide, 'sink-unit', sinkFrom, sinkWidth);
  if (options.dishwasher) {
    put(sinkSide, 'dishwasher', sink.turned ? sink.from : sink.to - DISHWASHER, DISHWASHER);
    worktop += DISHWASHER;
  }

  const hobSide = runs[hob.run]!.side;
  centre.hob = put(hobSide, 'hob-unit', hob.from, HOB);
  const hoodType = itemType('hood')!;
  const blocked = hobSide.windows.some((w) => meets(w, hob) && w.top > hoodType.elevation!);
  const hood = !blocked && ceiling > hoodType.elevation! + 0.4;
  if (hood) {
    put(hobSide, 'hood', hob.from, HOB, {
      height: Math.min(hoodType.size[2], ceiling - hoodType.elevation!),
    });
  }

  const upper = itemType('wall-cabinet')!;
  const [, upperDepth, upperHeight] = upper.size;
  if (options.uppers && ceiling >= upper.elevation! + upperHeight) {
    runs.forEach((r, n) => {
      const { side } = r;
      const whole = {
        from: r.startCorner ? upperDepth + 0.02 : r.from,
        to: r.endCorner ? side.length : r.to,
      };
      const taken: Span[] = [
        ...side.windows
          .filter((w) => w.top > upper.elevation!)
          .map((w) => ({ from: w.from - 0.05, to: w.to + 0.05 })),
        ...blocks.filter((b) => b.run === n && b.kind === 'tall'),
        ...(hob.run === n ? [hob] : []),
      ];
      for (const free of without(whole, taken)) {
        const fill = fillWidth(free.to - free.from);
        if (!fill) continue;
        // What is left over stays open, away from whatever it stands next to.
        let s = free.from === whole.from && !r.startCorner ? free.to : free.from;
        const back = s === free.to;
        for (const w of fill.widths) {
          put(side, 'wall-cabinet', back ? s - w : s, w);
          s += back ? -w : w;
        }
      }
    });
  }

  const planned = [...items];
  const island = options.island && addIsland(design, outer, runs[0]!, planned);
  if (island) {
    items.push(...island);
    worktop += island[0]!.width;
  }

  return {
    shape,
    items,
    triangle:
      distance(centre.fridge, centre.sink) +
      distance(centre.sink, centre.hob) +
      distance(centre.hob, centre.fridge),
    worktop,
    cabinets: items.filter((i) => /cabinet|sink-unit|island/.test(i.type)).length,
    island: !!island,
  };
}

/** An island in front of a run, with stools, where there is room to walk all around it. */
function addIsland(design: Design, outer: Point[], run: Run, kitchen: Item[]): Item[] | null {
  const { side } = run;
  const box = bounds(outer.map((p) => ({ x: dot(sub(p, side.from), side.along), y: 0 })))!;
  const solids = [
    ...standingShapes(design),
    ...kitchen.filter((i) => i.elevation === 0).map(footprint),
  ];
  const swings = Object.values(design.openings)
    .filter((o) => o.kind === 'door' && openingPreset(o.style).hinged)
    .flatMap((o) => doorSwings(design, o));
  const depth = itemType('island')!.size[1];
  const aim = middle(run);
  for (const width of [2.4, 1.8, 1.4]) {
    for (const away of [1.1, 1, 0.9]) {
      let best: number | null = null;
      for (let s = box.minX + width / 2; s <= box.maxX - width / 2; s += 0.1) {
        const near = DEPTH + away;
        const around = strip(
          side,
          { from: s - width / 2 - 0.9, to: s + width / 2 + 0.9 },
          near - 0.85,
          near + depth + 1,
        );
        const own = strip(
          side,
          { from: s - width / 2, to: s + width / 2 },
          near,
          near + depth + 0.4,
        );
        if (!around.every((p) => contains(outer, p))) continue;
        if (solids.some((o) => overlap(o, around)) || swings.some((o) => overlap(o, own))) continue;
        if (best === null || Math.abs(s - aim) < Math.abs(best - aim)) best = s;
      }
      if (best === null) continue;
      // Its drawers face the run, and people sit on the other side.
      const rotation = facing(side) + Math.PI;
      const island: Item = {
        ...createItem(itemType('island')!),
        ...on(side, best, DEPTH + away + depth / 2),
        width,
        rotation,
      };
      const count = Math.floor(width / 0.6);
      const stools = Array.from({ length: count }, (_, i) => ({
        ...createItem(itemType('bar-stool')!),
        ...add(
          island,
          rotate({ x: ((i + 0.5) / count - 0.5) * width, y: -depth / 2 - 0.12 }, rotation),
        ),
        rotation,
      }));
      return [island, ...stools];
    }
  }
  return null;
}

export const FRONTS: { name: string; finish: Finish }[] = [
  { name: 'White', finish: { material: 'lacquer', color: '#f4f4f1' } },
  { name: 'Sage', finish: { material: 'paint', color: '#a9bfa8' } },
  { name: 'Green grey', finish: { material: 'paint', color: '#5f7470' } },
  { name: 'Navy', finish: { material: 'paint', color: '#2c4251' } },
  { name: 'Black', finish: { material: 'paint', color: '#1f2224' } },
  { name: 'Oak', finish: { material: 'oak' } },
  { name: 'Walnut', finish: { material: 'walnut' } },
];

export const WORKTOPS: { name: string; finish: Finish }[] = [
  { name: 'Marble', finish: { material: 'marble' } },
  { name: 'Oak', finish: { material: 'oak' } },
  { name: 'Walnut', finish: { material: 'walnut' } },
  { name: 'Terrazzo', finish: { material: 'terrazzo' } },
  { name: 'Concrete', finish: { material: 'concrete' } },
  { name: 'Slate', finish: { material: 'slate' } },
];

/** Gives all cabinets the same fronts or worktop. */
export function finishKitchen(items: Item[], slots: { fronts?: Finish; worktop?: Finish }): Item[] {
  return items.map((item) => {
    const type = itemType(item.type);
    if (!type || type.category !== 'Kitchen') return item;
    const finishes = { ...item.finishes };
    if (slots.worktop && type.slots.worktop) finishes.worktop = slots.worktop;
    if (slots.fronts && type.slots.fronts) {
      finishes.fronts = slots.fronts;
      if (type.slots.body) finishes.body = slots.fronts;
    }
    if (slots.fronts && type.id === 'hob-unit') finishes.body = slots.fronts;
    return { ...item, finishes };
  });
}

/** The fitted kitchen in a room, if there is one. */
export function kitchenIn(design: Design, roomId: string): Item[] {
  const shape = roomShapes(design).find((r) => r.room.id === roomId);
  return shape
    ? Object.values(design.items).filter((i) => isFitted(i) && contains(shape.outer, i))
    : [];
}

/** Puts a kitchen in a room in place of the one that was there. */
export function placeKitchen(
  design: Design,
  roomId: string,
  plan: KitchenPlan,
  slots: { fronts?: Finish; worktop?: Finish },
): Design {
  const old = kitchenIn(design, roomId);
  return edit(clearKitchen(design, roomId), (draft) => {
    for (const item of finishKitchen(plan.items, slots)) {
      // What is known about a fridge that was chosen stays with the fridge.
      const at = old.findIndex(
        (o) => o.product && o.type === item.type && Math.abs(o.width - item.width) < 0.005,
      );
      const [same] = at < 0 ? [] : old.splice(at, 1);
      draft.items[item.id] = same ? { ...item, product: same.product } : item;
    }
  });
}
