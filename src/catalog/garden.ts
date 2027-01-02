import {
  add,
  bounds,
  contains,
  distance,
  leftOf,
  lerp,
  scale,
  signedArea,
  sub,
  unit,
} from '../model/geometry';
import { areaOutline, borders, setArea } from '../model/garden';
import { alongWall, edit, newId } from '../model/operations';
import { topology } from '../model/topology';
import type { Area, Design, Finish, Item, Point } from '../model/types';
import { itemType } from './furniture';
import { createItem } from './placing';

export interface AreaKind {
  id: string;
  name: string;
  finish: Finish;
  /** Drawn as a line with this width. */
  width?: number;
  planted?: boolean;
  curved?: boolean;
}

export const AREA_KINDS: AreaKind[] = [
  { id: 'lawn', name: 'Lawn', finish: { material: 'grass' } },
  { id: 'terrace', name: 'Terrace', finish: { material: 'paving' } },
  { id: 'deck', name: 'Deck', finish: { material: 'decking' } },
  { id: 'path', name: 'Path', finish: { material: 'gravel' }, width: 1.2 },
  { id: 'drive', name: 'Drive', finish: { material: 'cobbles' }, width: 3 },
  { id: 'bed', name: 'Flower bed', finish: { material: 'soil' }, planted: true },
  { id: 'pond', name: 'Pond', finish: { material: 'water' }, curved: true },
];

export const areaKind = (id: string) => AREA_KINDS.find((k) => k.id === id) ?? AREA_KINDS[0]!;

export const EDGES = {
  fence: { name: 'Fence', item: 'fence', slot: 'wood', depth: 0.08, height: 1.1, panel: 2 },
  hedge: { name: 'Hedge', item: 'hedge', slot: 'leaves', depth: 0.5, height: 1.2, panel: 40 },
  wall: { name: 'Wall', item: 'garden-wall', slot: 'wall', depth: 0.25, height: 0.9, panel: 40 },
} as const;

export const edgeFinish = (edge: NonNullable<Area['edge']>): Finish =>
  edge.finish ?? itemType(EDGES[edge.type].item)!.slots[EDGES[edge.type].slot]!.finish;

export function createArea(kind: AreaKind, points: Point[]): Area {
  const { name, finish, width, planted, curved } = kind;
  return {
    id: newId(),
    name,
    points,
    finish,
    ...(width !== undefined && { width }),
    ...(planted && { planted }),
    ...(curved && { curved }),
  };
}

const grown = new WeakMap<Design, { area: string; item: Item }[]>();

/** What stands on and around the areas by itself: fences, hedges, walls and flowers. */
export function gardenItems(design: Design): { area: string; item: Item }[] {
  const known = grown.get(design);
  if (known) return known;
  const result: { area: string; item: Item }[] = [];
  const put = (area: Area, type: string, values: Partial<Item>) => {
    const item = { ...createItem(itemType(type)!), ...values };
    result.push({ area: area.id, item: { ...item, id: `${area.id} ${result.length}` } });
  };
  for (const { area: id, ends, ...piece } of borders(design)) {
    const area = design.areas[id]!;
    const edge = area.edge!;
    const { item, slot, depth, panel } = EDGES[edge.type];
    const d = unit(sub(piece.to, piece.from));
    const from = sub(piece.from, scale(d, ends[0] * depth));
    const to = add(piece.to, scale(d, ends[1] * depth));
    const length = distance(from, to);
    const count = Math.max(1, Math.round(length / panel));
    for (let i = 0; i < count; i++) {
      put(area, item, {
        ...lerp(from, to, (i + 0.5) / count),
        width: length / count,
        depth,
        height: edge.height,
        rotation: Math.atan2(d.y, d.x),
        finishes: edge.finish ? { [slot]: edge.finish } : {},
      });
    }
  }
  for (const area of Object.values(design.areas)) {
    if (area.planted) for (const values of flowers(area)) put(area, 'perennials', values);
  }
  grown.set(design, result);
  return result;
}

const BLOOMS = ['#b487c4', '#e8b0c0', '#f0d27a', '#f4f1ea', '#8f9fd4', '#d9745f'];
/** More than these would slow the picture down; larger beds get larger plants. */
const MOST = 70;

const random = (i: number) => {
  const v = Math.sin(i * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};

function flowers(area: Area): Partial<Item>[] {
  const outline = areaOutline(area);
  const box = bounds(outline);
  if (!box) return [];
  const gap = Math.max(0.45, Math.sqrt(Math.abs(signedArea(outline)) / MOST));
  const result: Partial<Item>[] = [];
  const columns = Math.max(1, Math.round((box.maxX - box.minX) / gap));
  const rows = Math.max(1, Math.round((box.maxY - box.minY) / gap));
  for (let i = 0; i < columns * rows; i++) {
    const shift = (k: number) => (random(i * 4 + k) - 0.5) * 0.4;
    const p = {
      x: box.minX + ((box.maxX - box.minX) * ((i % columns) + 0.5 + shift(0))) / columns,
      y: box.minY + ((box.maxY - box.minY) * (Math.floor(i / columns) + 0.5 + shift(1))) / rows,
    };
    if (!contains(outline, p)) continue;
    const size = gap * (0.85 + 0.4 * random(i * 4 + 2));
    result.push({
      ...p,
      width: size,
      depth: size,
      height: Math.min(1, size * (0.9 + 0.5 * random(i * 4 + 3))),
      rotation: random(i * 7) * Math.PI * 2,
      finishes: {
        blossoms: { material: 'paint', color: BLOOMS[Math.floor(random(i * 5) * BLOOMS.length)]! },
      },
    });
  }
  return result;
}

/* ------------------------------------------------------- a garden to start */

/** Doors that lead outside, and which way that is. */
function waysOut(design: Design) {
  const { sides } = topology(design);
  return Object.values(design.openings).flatMap((o) => {
    const wall = design.walls[o.wall]!;
    const { left, right } = sides[wall.id]!;
    if (o.kind !== 'door' || (left === undefined) === (right === undefined)) return [];
    const normal = leftOf(unit(sub(design.points[wall.b]!, design.points[wall.a]!)));
    const out = left === undefined ? normal : scale(normal, -1);
    const at = add(alongWall(design, wall, o.at), scale(out, wall.thickness / 2));
    return [{ at, out, glass: ['sliding', 'glazed', 'double'].includes(o.style) }];
  });
}

/** A lawn with a hedge, a terrace at the garden door and a path to the front door. */
export function makeGarden(design: Design): Design {
  const box = bounds(Object.values(design.points));
  if (!box) return design;
  const doors = waysOut(design);
  const front = doors.find((d) => !d.glass) ?? doors[1];
  const back = doors.find((d) => d !== front);
  const axis = (d: Point): Point =>
    Math.abs(d.x) > Math.abs(d.y) ? { x: Math.sign(d.x), y: 0 } : { x: 0, y: Math.sign(d.y) };
  const towards = back ? axis(back.out) : front ? scale(axis(front.out), -1) : { x: 0, y: 1 };
  const middle = { x: (box.minX + box.maxX) / 2, y: (box.minY + box.maxY) / 2 };
  const half = { x: (box.maxX - box.minX) / 2, y: (box.maxY - box.minY) / 2 };
  const edge = (d: Point, gap: number): Point => ({
    x: middle.x + d.x * (half.x + gap),
    y: middle.y + d.y * (half.y + gap),
  });
  const rectangle = (p: Point, q: Point): Point[] => {
    const [x1, x2] = [Math.min(p.x, q.x), Math.max(p.x, q.x)];
    const [y1, y2] = [Math.min(p.y, q.y), Math.max(p.y, q.y)];
    return [
      { x: x1, y: y1 },
      { x: x2, y: y1 },
      { x: x2, y: y2 },
      { x: x1, y: y2 },
    ];
  };
  const [SIDE, DEEP] = [3.5, 7.5];
  const along = { x: Math.abs(towards.y), y: Math.abs(towards.x) };
  const far = edge(towards, DEEP);
  const near = edge(scale(towards, -1), SIDE);
  const wide = (along.x ? half.x : half.y) + SIDE;
  const plot = rectangle(add(far, scale(along, wide)), sub(near, scale(along, wide)));

  let next = design;
  const lay = (kind: string, points: Point[], values: Partial<Area> = {}) => {
    next = setArea(next, { ...createArea(areaKind(kind), points), ...values });
  };
  lay('lawn', plot, { edge: { type: 'hedge', height: EDGES.hedge.height } });

  // As wide as the home allows, in front of the door.
  const start = back?.at ?? edge(towards, 0.1);
  const reach = along.x ? half.x : half.y;
  const centre = along.x ? middle.x : middle.y;
  const width = Math.min(5, reach * 2);
  const at = along.x ? start.x : start.y;
  const placed = Math.max(centre - reach + width / 2, Math.min(centre + reach - width / 2, at));
  const origin = along.x ? { x: placed, y: start.y } : { x: start.x, y: placed };
  const sideways = scale(along, width / 2);
  lay('terrace', rectangle(sub(origin, sideways), add(add(origin, sideways), scale(towards, 3.4))));
  if (front) {
    const out = axis(front.out);
    const box = bounds(plot)!;
    const length =
      out.x > 0
        ? box.maxX - front.at.x
        : out.x < 0
          ? front.at.x - box.minX
          : out.y > 0
            ? box.maxY - front.at.y
            : front.at.y - box.minY;
    lay('path', [front.at, add(front.at, scale(out, length + 0.3))]);
  }
  const bed = add(far, scale(towards, -0.45));
  const length = wide - 2.6;
  if (length > 1) {
    lay(
      'bed',
      rectangle(
        add(bed, scale(along, length)),
        add(sub(bed, scale(along, length)), scale(towards, -0.9)),
      ),
    );
  }
  return edit(next, (draft) => {
    const put = (type: string, p: Point, rotation = 0) => {
      const item = { ...createItem(itemType(type)!), ...p, rotation };
      draft.items[item.id] = item;
    };
    for (const k of [-1, 1]) {
      put('tree', add(add(far, scale(towards, -1.9)), scale(along, k * (wide - 1.9))));
    }
    const table = add(origin, scale(towards, 1.7));
    put('garden-table', table);
    for (const [i, k] of [-1, 1].flatMap((i) => [-1, 1].map((k) => [i, k] as const))) {
      put('garden-chair', add(table, { x: k * 0.4, y: i * 0.8 }), i < 0 ? 0 : Math.PI);
    }
  });
}
