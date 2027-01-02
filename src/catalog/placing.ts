import { atticOf } from '../model/attic';
import { arc, runOf } from '../model/curve';
import {
  add,
  bounds,
  contains,
  dot,
  leftOf,
  project,
  rotate,
  scale,
  sub,
  unit,
} from '../model/geometry';
import { edit, newId } from '../model/operations';
import { GRID } from '../model/snap';
import { isDormer } from '../model/dormer';
import { heightOn, roofOf } from '../model/roof';
import { roomShapes, topology } from '../model/topology';
import type { Design, Home, Item, Point, Roof, Slope } from '../model/types';
import { itemType, type ItemType } from './furniture';

export function createItem(type: ItemType): Item {
  const [width, depth, height] = type.size;
  return {
    id: newId(),
    type: type.id,
    x: 0,
    y: 0,
    rotation: 0,
    elevation: type.elevation ?? 0,
    width,
    depth,
    height,
    finishes: {},
  };
}

/** The corners of an item's footprint on the plan. */
export function footprint(item: Item): Point[] {
  return (
    [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const
  ).map(([i, j]) =>
    add(item, rotate({ x: (i * item.width) / 2, y: (j * item.depth) / 2 }, item.rotation)),
  );
}

const onGrid = (v: number) => Math.round(v / GRID) * GRID;

/**
 * Where an item comes to rest when it is brought to a position: back against a
 * nearby wall, flush with its neighbours, and on top of furniture or under the
 * ceiling where that is what it is for.
 */
export function placeItem(design: Design, item: Item, p: Point, tolerance: number): Item {
  const type = itemType(item.type);
  let placed: Item = { ...item, x: onGrid(p.x), y: onGrid(p.y) };
  if (!type) return placed;

  if (type.againstWall || type.mount === 'wall') {
    // Things that hang always need a wall, so they look further for one.
    const reach = type.mount === 'wall' ? 1.5 : Math.max(0.15, tolerance);
    placed = backToWall(design, placed, p, reach, tolerance) ?? placed;
  }
  if (type.mount === 'ceiling' || type.mount === 'roof') {
    placed = hangUp(design, placed);
  } else if (type.tabletop) {
    placed.elevation = surfaceUnder(design, placed);
  }
  return placed;
}

function backToWall(
  design: Design,
  item: Item,
  p: Point,
  reach: number,
  tolerance: number,
): Item | null {
  let best: { gap: number; surface: Point; normal: Point } | null = null;
  for (const wall of Object.values(design.walls)) {
    const a = design.points[wall.a]!;
    const b = design.points[wall.b]!;
    const hit = project(p, a, b);
    if (hit.t === 0 || hit.t === 1) continue;
    const run = runOf(design, wall.id)!;
    const curve = arc(run.a, run.b, run.bend);
    const left = curve ? unit(sub(curve.centre, hit.point)) : leftOf(unit(sub(b, a)));
    const normal = dot(sub(p, hit.point), left) >= 0 ? left : scale(left, -1);
    // On the inside of a curve, its back corners touch the wall first.
    const hollow = curve && normal === left;
    const inner = hollow ? curve.radius - wall.thickness / 2 : Infinity;
    const off = hollow ? inner - Math.sqrt(Math.max(0, inner ** 2 - (item.width / 2) ** 2)) : 0;
    const gap = hit.distance - wall.thickness / 2 - item.depth / 2 - off;
    if (gap > reach || (best && gap >= best.gap)) continue;
    best = { gap, surface: add(hit.point, scale(normal, wall.thickness / 2 + off)), normal };
  }
  if (!best) return null;

  const { surface, normal } = best;
  const d = { x: -normal.y, y: normal.x };
  const centre = add(surface, scale(normal, item.depth / 2));
  const slide = alignSides(design, item, centre, d, tolerance);
  return {
    ...item,
    ...add(centre, scale(d, slide)),
    rotation: Math.atan2(-normal.x, normal.y),
  };
}

/** How far to slide along a wall so that one side is flush with something. */
function alignSides(design: Design, item: Item, centre: Point, d: Point, tolerance: number) {
  const half = item.width / 2;
  const stops: number[] = [];
  for (const wall of Object.values(design.walls)) {
    const a = design.points[wall.a]!;
    const b = design.points[wall.b]!;
    if (Math.abs(dot(unit(sub(b, a)), d)) > 0.02) continue;
    if (project(centre, a, b).distance > half + wall.thickness + tolerance) continue;
    const s = dot(sub(a, centre), d);
    stops.push(s - wall.thickness / 2, s + wall.thickness / 2);
  }
  for (const other of Object.values(design.items)) {
    if (other.id === item.id || itemType(other.type)?.passable) continue;
    const corners = footprint(other).map((c) => sub(c, centre));
    const across = corners.map((c) => dot(c, leftOf(d)));
    // Only things that stand beside it, not across the room.
    if (Math.min(...across) > item.depth / 2 || Math.max(...across) < -item.depth / 2) continue;
    const along = corners.map((c) => dot(c, d));
    stops.push(Math.min(...along), Math.max(...along));
  }
  let slide = Infinity;
  for (const stop of stops) {
    // The side nearest the stop is the one that can touch it.
    const side = stop > 0 ? half : -half;
    if (Math.abs(stop - side) < Math.abs(slide)) slide = stop - side;
  }
  return Math.abs(slide) <= Math.max(0.1, tolerance) ? slide : 0;
}

/** Brings something that hangs, or lies in the roof, to the right height where it is. */
function hangUp(design: Design, item: Item): Item {
  if (itemType(item.type)?.mount === 'ceiling') {
    return { ...item, elevation: Math.max(0, headroom(design, item) - item.height) };
  }
  if (isDormer(item)) return standInRoof(design, item);
  const uphill = atticOf(design)?.over(item).rise;
  const rotation =
    uphill && slopeAt(design, item) > 0 ? Math.atan2(uphill.x, -uphill.y) : item.rotation;
  return { ...item, rotation, elevation: ceilingAt(design, item) };
}

const isInRoof = (item: Item) => itemType(item.type)?.mount === 'roof';

/** Keeps what is in the roof there after the walls below it have moved. */
export function settleRoof(before: Design, design: Design): Design {
  if (!design.slope || (before.points === design.points && before.walls === design.walls)) {
    return design;
  }
  return edit(design, (draft) => {
    for (const item of Object.values(design.items)) {
      if (!isInRoof(item)) continue;
      const hung = hangUp(design, item);
      const same = (['x', 'y', 'rotation', 'elevation', 'depth'] as const).every(
        (key) => Math.abs(hung[key] - item[key]) < 1e-6,
      );
      if (!same) draft.items[item.id] = hung;
    }
  });
}

/** Changes the size of something, and what follows from it. */
export function resizeItem(
  design: Design,
  id: string,
  size: Partial<Pick<Item, 'width' | 'depth' | 'height'>>,
): Design {
  const item = design.items[id];
  if (!item) return design;
  const next = { ...item, ...size };
  return edit(design, (draft) => {
    draft.items[id] = isDormer(item) ? hangUp(design, next) : next;
  });
}

/** Stands a dormer in the slope, between the low wall and the ridge. */
function standInRoof(design: Design, item: Item): Item {
  const main = atticOf(design)?.main;
  if (!main) return { ...item, elevation: levelAt(design, item) };
  const plane = main.over(item);
  const steep = Math.hypot(plane.rise.x, plane.rise.y);
  const uphill = unit(plane.rise);
  const depth = item.height / steep;
  const height = (p: Point, up: number) => heightOn(plane, add(p, scale(uphill, up)));
  let at: Point = { x: item.x, y: item.y };
  // Not above the ridge, where the roof comes down again.
  for (let i = 0; i < 100; i++) {
    const back = add(at, scale(uphill, depth / 2));
    if (heightOn(plane, back) - main.height(back) < 0.01) break;
    at = add(at, scale(uphill, -0.05));
  }
  const lowest = design.slope!.knee + 0.05 * steep;
  const short = lowest - height(at, -depth / 2);
  if (short > 0) at = add(at, scale(uphill, short / steep));
  return {
    ...item,
    ...at,
    depth,
    rotation: Math.atan2(plane.rise.x, -plane.rise.y),
    elevation: height(at, -depth / 2),
  };
}

/** How steep the ceiling is at a place: 0 where it is level. */
export function slopeAt(design: Design, p: Point): number {
  const attic = atticOf(design);
  if (!attic || attic.height(p) >= levelAt(design, p)) return 0;
  const { rise } = attic.over(p);
  return Math.hypot(rise.x, rise.y);
}

/** Height of the ceiling over all of something. */
export function headroom(design: Design, item: Item): number {
  const attic = atticOf(design);
  const level = ceilingAt(design, item);
  return attic ? Math.min(level, ...footprint(item).map(attic.height)) : level;
}

/** Lets the roof come down into the top floor, or makes its ceilings level again. */
export function slopeCeilings(home: Home, slope: Slope | undefined): Home {
  const top = home.floors.at(-1)!;
  const next = { ...top, slope };
  const floor = edit(next, (draft) => {
    for (const item of Object.values(next.items)) {
      const mount = itemType(item.type)?.mount;
      if (mount === 'ceiling' || mount === 'roof') draft.items[item.id] = hangUp(next, item);
    }
  });
  return { ...home, floors: [...home.floors.slice(0, -1), floor] };
}

/** Changes the roof of a home, and the ceilings with it where they follow it. */
export function shapeRoof(home: Home, values: Partial<Roof>): Home {
  const roof = { ...roofOf(home), ...values };
  const next = { ...home, roof };
  const slope = home.floors.at(-1)!.slope;
  if (!slope) return next;
  const { type, pitch, turn } = roof;
  if (type === 'none' || type === 'flat') return slopeCeilings(next, undefined);
  return slopeCeilings(next, { ...slope, type, pitch, turn });
}

/** Height of the ceiling at a place. */
export const ceilingAt = (design: Design, p: Point): number =>
  Math.min(levelAt(design, p), atticOf(design)?.height(p) ?? Infinity);

/** Height of the level part of the ceiling in the room at a place. */
export function levelAt(design: Design, p: Point): number {
  const { faces, sides } = topology(design);
  const room = roomShapes(design).find(
    ({ outer, holes }) => contains(outer, p) && !holes.some((h) => contains(h, p)),
  );
  if (!room) return 2.7;
  const index = faces.indexOf(room.face);
  return Math.min(
    ...Object.values(design.walls)
      .filter((w) => sides[w.id]!.left === index || sides[w.id]!.right === index)
      .map((w) => w.height),
  );
}

function surfaceUnder(design: Design, item: Item): number {
  const tops = Object.values(design.items)
    .filter((o) => o.id !== item.id && contains(footprint(o), item))
    .flatMap((o) => {
      const type = itemType(o.type);
      if (type?.seat) return o.elevation + (type.seat * o.height) / type.size[2];
      return type?.surface ? o.elevation + o.height : [];
    });
  return Math.max(0, ...tops);
}

/** Copies placed just beside the originals, keeping their arrangement. */
export function duplicateItems(items: Item[]): Item[] {
  const box = bounds(items.flatMap(footprint));
  if (!box) return [];
  // One item goes beside itself, whichever way it faces.
  const [only] = items;
  const beside =
    items.length === 1
      ? rotate({ x: only!.width + 0.05, y: 0 }, only!.rotation)
      : { x: box.maxX - box.minX + 0.05, y: 0 };
  return items.map((item) => ({ ...item, ...add(item, beside), id: newId() }));
}

export function shiftItems(design: Design, ids: string[], delta: Point): Design {
  return edit(design, (draft) => {
    for (const id of ids) {
      const item = draft.items[id];
      if (!item) continue;
      const moved = { ...item, ...add(item, delta) };
      draft.items[id] = isInRoof(item) ? hangUp(design, moved) : moved;
    }
  });
}

/** Turns items around the middle of all of them. */
export function turnItems(design: Design, ids: string[], angle: number): Design {
  const items = ids.flatMap((id) => design.items[id] ?? []);
  const box = bounds(items.flatMap(footprint));
  if (!box) return design;
  const middle =
    items.length === 1 ? items[0]! : { x: (box.minX + box.maxX) / 2, y: (box.minY + box.maxY) / 2 };
  return edit(design, (draft) => {
    for (const item of items) {
      const at = add(middle, rotate(sub(item, middle), angle));
      const turned = { ...item, ...at, rotation: item.rotation + angle };
      // The roof decides which way its windows face.
      draft.items[item.id] = isInRoof(item) ? hangUp(design, turned) : turned;
    }
  });
}
