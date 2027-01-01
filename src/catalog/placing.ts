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
import { roomShapes, topology } from '../model/topology';
import type { Design, Item, Point } from '../model/types';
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
  if (type.mount === 'ceiling') {
    placed.elevation = Math.max(0, ceilingAt(design, p) - item.height);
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
    const left = leftOf(unit(sub(b, a)));
    const normal = dot(sub(p, a), left) >= 0 ? left : scale(left, -1);
    const gap = hit.distance - wall.thickness / 2 - item.depth / 2;
    if (gap > reach || (best && gap >= best.gap)) continue;
    best = { gap, surface: add(hit.point, scale(normal, wall.thickness / 2)), normal };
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

export function ceilingAt(design: Design, p: Point): number {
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
      if (item) draft.items[id] = { ...item, ...add(item, delta) };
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
      draft.items[item.id] = { ...item, ...at, rotation: item.rotation + angle };
    }
  });
}
