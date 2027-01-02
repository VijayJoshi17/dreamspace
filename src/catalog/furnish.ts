import {
  add,
  bounds,
  contains,
  distance,
  dot,
  labelPoint,
  leftOf,
  overlap,
  rotate,
  scale,
  sub,
  unit,
} from '../model/geometry';
import { atticOf } from '../model/attic';
import { edit, roomWalls } from '../model/operations';
import { floorArea, roomShapes, topology, wallPolygon } from '../model/topology';
import type { Design, Item, Opening, Point } from '../model/types';
import { itemType } from './furniture';
import { ceilingAt, createItem, footprint, placeItem } from './placing';

export const ROOM_KINDS = {
  living: 'Living room',
  bedroom: 'Bedroom',
  kids: 'Child’s room',
  kitchen: 'Kitchen',
  dining: 'Dining room',
  bathroom: 'Bathroom',
  laundry: 'Laundry',
  study: 'Study',
  hallway: 'Hallway',
} as const;
export type RoomKind = keyof typeof ROOM_KINDS;

const NAMES: [RegExp, RoomKind][] = [
  [/kid|child|nursery|play|teen/i, 'kids'],
  [/laundry|utility/i, 'laundry'],
  [/bath|shower|toilet|\bwc\b|en.?suite/i, 'bathroom'],
  [/bed|guest/i, 'bedroom'],
  [/kitchen/i, 'kitchen'],
  [/dining/i, 'dining'],
  [/study|office|work/i, 'study'],
  [/hall|entr|landing|corridor/i, 'hallway'],
  [/living|lounge|family|sitting/i, 'living'],
];

/** What a room is for, going by its name. */
export const roomKind = (name: string): RoomKind | null =>
  NAMES.find(([pattern]) => pattern.test(name))?.[1] ?? null;

interface Place extends Point {
  rotation: number;
}

/** A wall as seen from inside the room, running along its surface. */
interface Side {
  from: Point;
  along: Point;
  /** Into the room. */
  normal: Point;
  length: number;
  windows: { from: number; to: number; sill: number; top: number }[];
}

interface WallOptions {
  /** Free space needed in front. */
  clear?: number;
  /** How much of that later things have to leave free. */
  keep?: number;
  /** Takes a tight fit over none at all. */
  needed?: boolean;
  /** Higher is better. */
  score?: (place: Place, side: Side, at: number) => number;
}

const box = (at: Place, width: number, depth: number): Point[] =>
  [
    { x: -width / 2, y: -depth / 2 },
    { x: width / 2, y: -depth / 2 },
    { x: width / 2, y: depth / 2 },
    { x: -width / 2, y: depth / 2 },
  ].map((p) => add(at, rotate(p, at.rotation)));

/** Finds room for furniture, one piece after the other. */
class Planner {
  readonly items: Item[] = [];
  readonly area: number;
  readonly middle: Point;
  private sides: Side[] = [];
  private solids: Point[][] = [];
  private shapes = new Map<Item, Point[]>();
  /** Kept free so that doors open and people get through. */
  private passages: Point[][] = [];
  /** Where people stand to use things. */
  private reserved: Point[][] = [];
  private outer: Point[];

  constructor(
    private design: Design,
    roomId: string,
  ) {
    const shape = roomShapes(design).find((r) => r.room.id === roomId)!;
    this.outer = shape.outer;
    this.area = floorArea(design, shape.face);
    this.middle = labelPoint(shape.outer, shape.holes);
    const { outlines } = topology(design);
    for (const wall of Object.values(design.walls)) this.solids.push(wallPolygon(design, wall));
    for (const item of Object.values(design.items)) {
      if (!itemType(item.type)?.passable) this.solids.push(footprint(item));
    }
    for (const [wall, side] of roomWalls(design, roomId)) {
      const line = outlines[wall.id]!;
      const [from, to] = side === 'left' ? [line.aLeft, line.bLeft] : [line.aRight, line.bRight];
      const along = unit(sub(to, from));
      const normal = scale(leftOf(along), side === 'left' ? 1 : -1);
      const a = design.points[wall.a]!;
      const openings = Object.values(design.openings).filter((o) => o.wall === wall.id);
      const span = (o: Opening) => {
        const s = dot(sub(add(a, scale(along, o.at)), from), along);
        return { from: s - o.width / 2, to: s + o.width / 2, sill: o.sill, top: o.sill + o.height };
      };
      this.sides.push({
        from,
        along,
        normal,
        length: distance(from, to),
        windows: openings.filter((o) => o.kind === 'window').map(span),
      });
      for (const o of openings.filter((o) => o.kind !== 'window')) {
        const { from: s0, to: s1 } = span(o);
        const reach = o.style === 'sliding' ? 0.6 : Math.max(0.8, Math.min(1, o.width));
        const centre = add(from, scale(along, (s0 + s1) / 2));
        const at = { ...add(centre, scale(normal, reach / 2)), rotation: facing(normal) };
        this.passages.push(box(at, o.width + 0.1, reach));
      }
    }
  }

  private fits(shape: Point[], clear: Point[] | null = null, under?: Point[]): boolean {
    if (!shape.every((p) => contains(this.outer, p))) return false;
    const taken = [...this.solids, ...this.passages].filter((s) => s !== under);
    if (taken.some((s) => overlap(shape, s))) return false;
    return !clear || !this.solids.some((s) => overlap(clear, s));
  }

  /** Whether something this high stays below a sloping ceiling. */
  private below(shape: Point[], height: number): boolean {
    const attic = atticOf(this.design);
    return !attic || shape.every((p) => attic.height(p) >= height + 0.02);
  }

  private add(id: string, at: Place, elevation = 0): Item {
    const item = { ...createItem(itemType(id)!), ...at, elevation };
    this.items.push(item);
    if (!itemType(id)!.passable && elevation === 0) {
      const shape = footprint(item);
      this.shapes.set(item, shape);
      this.solids.push(shape);
    }
    return item;
  }

  /** The best place with its back to a wall for a shape of this size. */
  private findWall(
    [width, depth, height]: readonly [number, number, number],
    { clear = 0.5, score = () => 0 }: WallOptions,
    considerate = true,
  ): Place | null {
    let best: { place: Place; value: number } | null = null;
    for (const side of this.sides) {
      const room = side.length - width;
      if (room < 0) continue;
      const steps = Math.max(1, Math.ceil(room / 0.1));
      for (let i = 0; i <= steps; i++) {
        const at = width / 2 + (room * i) / steps;
        const blocked = side.windows.some(
          (w) => w.sill < height && at + width / 2 > w.from && at - width / 2 < w.to,
        );
        // Low backs may stand in front of a window, tall things may not.
        if (blocked && height > 1.3) continue;
        const surface = add(side.from, scale(side.along, at));
        const place = {
          ...add(surface, scale(side.normal, depth / 2)),
          rotation: facing(side.normal),
        };
        const front = add(surface, scale(side.normal, depth + clear / 2));
        const space = box({ ...front, rotation: place.rotation }, width, clear);
        const shape = box(place, width, depth);
        if (!this.fits(shape, space) || !this.below(shape, height)) continue;
        if (considerate && this.reserved.some((r) => overlap(shape, r))) continue;
        // Better where something can also stand on top of it.
        const low = this.below(shape, height + 0.5) ? 0 : 0.8;
        const value = score(place, side, at) - (blocked ? 1.5 : 0) - low;
        if (!best || value > best.value + 1e-6) best = { place, value };
      }
    }
    return best?.place ?? null;
  }

  /** Puts the first of these that fits against a wall. */
  wall(ids: string | string[], options: WallOptions = {}): Item | null {
    for (const considerate of options.needed ? [true, false] : [true]) {
      for (const id of [ids].flat()) {
        const place = this.findWall(itemType(id)!.size, options, considerate);
        if (!place) continue;
        const item = this.add(id, place);
        if (options.keep) this.reserve(item, 0, (item.depth + options.keep) / 2, options.keep);
        return item;
      }
    }
    return null;
  }

  /** Keeps a stretch of floor beside a thing free of furniture that comes later. */
  private reserve(anchor: Item, x: number, y: number, depth: number, width = anchor.width) {
    const at = { ...add(anchor, rotate({ x, y }, anchor.rotation)), rotation: anchor.rotation };
    this.reserved.push(box(at, width, depth));
  }

  /** Keeps both sides of a bed free, below the nightstands. */
  reserveSides(bed: Item): void {
    for (const k of [-1, 1]) this.reserve(bed, k * (bed.width / 2 + 0.31), 0, 0.9, 0.62);
  }

  /** Puts several things side by side against a wall, choosing the first list that fits. */
  row(lists: string[][], options: WallOptions = {}): Item[] {
    for (const ids of lists) {
      const sizes = ids.map((id) => itemType(id)!.size);
      const width = sizes.reduce((sum, [w]) => sum + w, 0);
      const depth = Math.max(...sizes.map(([, d]) => d));
      // The tall ones decide whether it can stand in front of a window.
      const place = this.findWall([width, depth, Math.max(...sizes.map((s) => s[2]))], options);
      if (!place) continue;
      if (options.keep) {
        const front = rotate({ x: 0, y: (depth + options.keep) / 2 }, place.rotation);
        const at = { ...add(place, front), rotation: place.rotation };
        this.reserved.push(box(at, width, options.keep));
      }
      let x = -width / 2;
      return ids.map((id, i) => {
        const [w, d] = sizes[i]!;
        const offset = rotate({ x: x + w / 2, y: (d - depth) / 2 }, place.rotation);
        x += w;
        return this.add(id, { ...add(place, offset), rotation: place.rotation });
      });
    }
    return [];
  }

  /**
   * Puts something at a position relative to another thing, whose front is
   * towards positive `y`. Chairs may be pushed in under it.
   */
  near(anchor: Item, id: string, x: number, y: number, turn = 0): Item | null {
    const [width, depth, height] = itemType(id)!.size;
    const at = {
      ...add(anchor, rotate({ x, y }, anchor.rotation)),
      rotation: anchor.rotation + turn,
    };
    const shape = box(at, width, depth);
    const free = itemType(id)!.passable
      ? shape.every((p) => contains(this.outer, p))
      : this.fits(shape, null, this.shapes.get(anchor)) &&
        (id.includes('chair') || !this.reserved.some((r) => overlap(shape, r)));
    return free && this.below(shape, height) ? this.add(id, at) : null;
  }

  /** Puts something on top of another thing, or on its seat. */
  on(anchor: Item | null | undefined, id: string, x = 0, y = 0, size: Partial<Item> = {}): void {
    if (!anchor) return;
    const type = itemType(anchor.type)!;
    const top = type.seat ? (type.seat * anchor.height) / type.size[2] : anchor.height;
    const at = add(anchor, rotate({ x, y }, anchor.rotation));
    const [width, depth, height] = itemType(id)!.size;
    const shape = box({ ...at, rotation: anchor.rotation }, width, depth);
    if (!this.below(shape, anchor.elevation + top + height)) return;
    const item = this.add(id, { ...at, rotation: anchor.rotation }, anchor.elevation + top);
    Object.assign(item, size);
  }

  /** Hangs something on a free stretch of wall. */
  mount(id: string, options: WallOptions = {}): void {
    const type = itemType(id)!;
    const [width, depth, height] = type.size;
    const elevation = type.elevation ?? 1;
    const place = this.findWall([width, depth, elevation + height], options);
    if (place) this.add(id, place, elevation);
  }

  /** Curtains at every window, or a blind where something stands in their way. */
  dressWindows(curtains = true): void {
    for (const side of this.sides) {
      for (const w of side.windows) {
        const middle = (w.from + w.to) / 2;
        const ends = [w.from, w.to].map((s) =>
          ceilingAt(
            this.design,
            add(add(side.from, scale(side.along, s)), scale(side.normal, 0.05)),
          ),
        );
        const ceiling = Math.min(...ends);
        const spare = Math.min(w.from, side.length - w.to, 0.25);
        const at = (depth: number): Place => ({
          ...add(add(side.from, scale(side.along, middle)), scale(side.normal, depth / 2 + 0.005)),
          rotation: facing(side.normal),
        });
        const width = w.to - w.from + spare * 2;
        const depth = itemType('curtains')!.size[1];
        const shape = box(at(depth), width, depth);
        if (curtains && spare > 0.1 && !this.solids.some((s) => overlap(shape, s))) {
          const item = this.add('curtains', at(depth), 0.02);
          Object.assign(item, { width, height: Math.min(w.top + 0.2, ceiling - 0.05) - 0.02 });
        } else {
          const height = (w.top - w.sill) * 0.35;
          const item = this.add('roller-blind', at(itemType('roller-blind')!.size[1]));
          Object.assign(item, { width: w.to - w.from, height, elevation: w.top - height + 0.04 });
        }
      }
    }
  }

  /** Hangs something on the wall behind a thing, unless there is a window. */
  above(anchor: Item | null | undefined, id: string, elevation: number): void {
    if (!anchor) return;
    const [width, depth, height] = itemType(id)!.size;
    let at = add(anchor, rotate({ x: 0, y: (depth - anchor.depth) / 2 }, anchor.rotation));
    // Something wider than what is below it must not reach into the next wall.
    for (const side of this.sides) {
      const s = dot(sub(at, side.from), side.along);
      if (Math.abs(dot(sub(at, side.from), side.normal)) > 0.3 || s < 0 || s > side.length)
        continue;
      const inside = Math.max(width / 2, Math.min(side.length - width / 2, s));
      at = add(at, scale(side.along, inside - s));
    }
    const blocked = this.sides.some((side) => {
      const s = dot(sub(at, side.from), side.along);
      const away = dot(sub(at, side.from), side.normal);
      return (
        Math.abs(away) < 0.3 &&
        side.windows.some(
          (w) => s + width / 2 > w.from && s - width / 2 < w.to && elevation + height > w.sill,
        )
      );
    });
    const shape = box({ ...at, rotation: anchor.rotation }, width, depth);
    if (!blocked && this.below(shape, elevation + height))
      this.add(id, { ...at, rotation: anchor.rotation }, elevation);
  }

  hang(id: string, p: Point): void {
    const item = placeItem(this.design, createItem(itemType(id)!), p, 0);
    this.items.push({ ...item, x: p.x, y: p.y });
  }

  /** A free-standing table with its chairs, as near the middle as possible. */
  table(options: { id: string; chairs: [number, number, number][]; space: number }[]) {
    const around = bounds(this.outer)!;
    for (const { id, chairs, space } of options) {
      const [width, depth] = itemType(id)!.size;
      let best: { place: Place; value: number } | null = null;
      for (let x = around.minX; x <= around.maxX; x += 0.1) {
        for (let y = around.minY; y <= around.maxY; y += 0.1) {
          for (const { along } of this.sides.slice(0, 2)) {
            const place = { x, y, rotation: Math.atan2(along.y, along.x) };
            const value = -distance(place, this.middle);
            if (best && value <= best.value) continue;
            const shape = box(place, width + space * 2, depth + space * 2);
            const low = this.below(box(place, width, depth), 1.2);
            if (low && this.fits(shape) && !this.reserved.some((r) => overlap(shape, r))) {
              best = { place, value };
            }
          }
        }
      }
      if (!best) continue;
      const table = this.add(id, best.place);
      for (const [x, y, turn] of chairs) this.near(table, 'dining-chair', x, y, turn);
      this.hang('pendant', table);
      return table;
    }
    return null;
  }
}

/** The rotation that turns a thing's back to a wall. */
const facing = (normal: Point) => Math.atan2(-normal.x, normal.y);

const centred = (_: Place, side: Side, at: number) =>
  side.length * 0.2 - Math.abs(at - side.length / 2);
const cornered = (_: Place, side: Side, at: number) => -Math.min(at, side.length - at);

/** In front of something and looking back at it. */
const opposite = (anchor: Item) => (place: Place) => {
  const local = rotate(sub(place, anchor), -anchor.rotation);
  const turned = Math.cos(place.rotation - anchor.rotation);
  return -Math.abs(local.x) * 2 - turned * 4 - (local.y < 0 ? 5 : 0);
};
const farFrom = (anchor: Item | null) => (place: Place, side: Side, at: number) =>
  (anchor ? distance(place, anchor) * 0.5 : 0) + cornered(place, side, at);

const LONG_TABLE: [number, number, number][] = [
  [-0.45, -0.6, 0],
  [0.45, -0.6, 0],
  [-0.45, 0.6, Math.PI],
  [0.45, 0.6, Math.PI],
];
const ROUND_TABLE: [number, number, number][] = [
  [0, -0.75, 0],
  [0, 0.75, Math.PI],
  [-0.75, 0, -Math.PI / 2],
  [0.75, 0, Math.PI / 2],
];
const TABLES = [
  { id: 'dining-table', chairs: LONG_TABLE, space: 0.55 },
  { id: 'round-table', chairs: ROUND_TABLE, space: 0.5 },
];

const RECIPES: Record<RoomKind, (p: Planner) => void> = {
  kids(p) {
    const bed = p.wall(p.area > 9 ? ['bunk-bed', 'single-bed'] : 'single-bed', {
      clear: 0.6,
      score: cornered,
    });
    p.wall(['wardrobe', 'chest'], { needed: true, clear: 0.62, keep: 0.62, score: farFrom(bed) });
    const shelf = p.wall('cube-shelf', { clear: 0.6, score: centred });
    p.on(shelf, 'teddy', -0.45);
    p.on(shelf, 'globe', 0.4);
    p.above(shelf, 'landscape', 1.6);
    p.wall('toy-chest', { clear: 0.4, score: cornered });
    const table = p.table([{ id: 'play-table', chairs: [], space: 0.25 }]);
    if (table) p.near(table, 'round-rug', 0, 0);
    p.dressWindows();
    if (!table) p.hang('ceiling-light', p.middle);
  },
  laundry(p) {
    const row = p.row(
      [
        ['washer', 'dryer', 'utility-sink', 'base-cabinet'],
        ['washer', 'dryer', 'utility-sink'],
        ['washer', 'utility-sink'],
        ['laundry-tower'],
      ],
      { clear: 0.82, keep: 0.82, score: cornered },
    );
    if (row.length > 1) p.above(row[0], 'wall-cabinet', 1.5);
    p.wall('ironing-board', { clear: 0.5, score: centred });
    p.wall('laundry-basket', { clear: 0.2, score: cornered });
    p.dressWindows(false);
    p.hang('ceiling-light', p.middle);
  },
  living(p) {
    const sofa = p.wall(p.area > 30 ? ['corner-sofa', 'sofa', 'loveseat'] : ['sofa', 'loveseat'], {
      clear: 1.7,
      score: centred,
    });
    if (sofa) {
      const front = sofa.depth / 2;
      const shift = sofa.type === 'corner-sofa' ? -0.5 : 0;
      p.near(sofa, 'rug', shift, front + 0.65);
      const table = p.near(sofa, 'coffee-table', shift, front + 0.75);
      p.on(table, 'vase', 0.3);
      p.on(table, 'book-stack', -0.2, 0.05);
      if (sofa.type !== 'corner-sofa') {
        for (const k of [-1, 1]) {
          p.on(sofa, 'cushion-pair', k * (sofa.width / 2 - 0.58), 0.42 - sofa.depth / 2);
        }
      }
      const media = p.wall('tv-unit', { clear: 0.8, score: opposite(sofa) });
      p.on(media, 'tv');
      p.on(media, 'trailing-plant', 0.72);
      if (!p.near(sofa, 'armchair', -1.75, front + 0.85, -Math.PI / 2)) {
        p.near(sofa, 'armchair', 1.75, front + 0.85, Math.PI / 2);
      }
      const side = sofa.width / 2 + 0.3;
      const back = 0.25 - sofa.depth / 2;
      if (!p.near(sofa, 'floor-lamp', side, back)) p.near(sofa, 'floor-lamp', -side, back);
      p.above(sofa, sofa.width > 2 ? 'triptych' : 'landscape', 1.3);
      const end = -side - 0.05;
      p.on(p.near(sofa, 'side-table', end, back), 'candles');
    }
    p.wall('bookcase', { clear: 0.7, score: farFrom(sofa) });
    p.dressWindows();
    p.wall('plant', { clear: 0, score: cornered });
    p.hang('ceiling-light', p.middle);
  },
  bedroom(p) {
    const beds = ['king-bed', 'double-bed', 'single-bed'];
    const bed = p.wall(beds.slice(p.area > 14 ? 0 : p.area > 8.5 ? 1 : 2), {
      clear: 0.6,
      score: p.area > 9 ? centred : cornered,
    });
    if (bed && bed.width > 1.3) p.reserveSides(bed);
    // Nothing else is as hard to find room for.
    p.wall(['wardrobe', 'chest'], { needed: true, clear: 0.62, keep: 0.62, score: farFrom(bed) });
    if (bed) {
      for (const k of [-1, 1]) {
        const stand = p.near(bed, 'nightstand', k * (bed.width / 2 + 0.28), 0.2 - bed.depth / 2);
        p.on(stand, 'table-lamp');
      }
      p.near(bed, 'rug', 0, bed.depth / 4);
      p.above(bed, 'landscape', 1.5);
      p.on(bed, 'bed-throw', 0, bed.depth * 0.26, { width: bed.width + 0.03 });
      if (p.area > 14) p.near(bed, 'bed-bench', 0, bed.depth / 2 + 0.25);
    }
    const chest = p.wall('chest', { clear: 0.7, keep: 0.62, score: farFrom(bed) });
    p.above(chest, 'mirror', 1.2);
    p.on(chest, 'flowers', 0.25);
    p.dressWindows();
    p.wall('plant', { clear: 0, score: cornered });
    p.hang('ceiling-light', p.middle);
  },
  kitchen(p) {
    const row = p.row(
      [
        ['fridge', 'base-cabinet', 'sink-unit', 'cooker', 'drawer-cabinet'],
        ['fridge', 'sink-unit', 'drawer-cabinet', 'cooker'],
        ['base-cabinet', 'sink-unit', 'cooker', 'drawer-cabinet'],
        ['sink-unit', 'drawer-cabinet', 'cooker'],
        ['sink-unit', 'cooker'],
      ],
      // Tables leave room for chairs around them as well.
      { clear: 0.92, keep: 0.38, score: cornered },
    );
    if (!row.some((i) => i.type === 'fridge')) p.wall('fridge', { clear: 0.8, score: cornered });
    p.above(
      row.find((i) => i.type === 'cooker'),
      'hood',
      1.55,
    );
    p.on(
      row.find((i) => i.type === 'base-cabinet'),
      'herbs',
      0.3,
      -0.15,
    );
    const drawers = row.find((i) => i.type === 'drawer-cabinet');
    p.on(drawers, 'kettle', 0.12, 0.05);
    p.on(drawers, 'toaster', -0.1, -0.15);
    const table = p.table(TABLES);
    p.on(table, 'fruit-bowl');
    p.dressWindows(false);
    if (!table) p.hang('ceiling-light', p.middle);
  },
  dining(p) {
    const table = p.table(TABLES);
    if (table?.type === 'dining-table') p.on(table, 'place-settings');
    p.on(table, 'flowers');
    const board = p.wall('sideboard', { clear: 0.6, score: centred });
    p.on(board, 'vase', -0.5);
    p.on(board, 'candlesticks', 0.45);
    p.above(board, 'triptych', 1.2);
    p.dressWindows();
    p.wall('plant', { clear: 0, score: cornered });
    if (!table) p.hang('ceiling-light', p.middle);
  },
  bathroom(p) {
    const tub = p.wall(p.area > 4.5 ? ['bathtub', 'shower'] : ['shower'], {
      clear: 0.57,
      keep: 0.57,
      score: cornered,
    });
    const basin = p.wall('vanity', { needed: true, clear: 0.6, keep: 0.57, score: centred });
    p.above(basin, 'mirror', 1.25);
    p.wall('toilet', { needed: true, clear: 0.57, keep: 0.57, score: farFrom(tub) });
    if (tub) p.near(tub, 'bath-mat', 0, tub.depth / 2 + 0.3);
    p.mount('towel-radiator', { clear: 0.4, score: cornered });
    if (p.area > 5) p.wall('bathroom-shelf', { clear: 0.5, score: cornered });
    p.dressWindows(false);
    p.hang('ceiling-light', p.middle);
  },
  study(p) {
    const desk = p.wall('desk', { clear: 1, keep: 0.8, score: centred });
    if (desk) {
      p.on(desk, 'monitor', 0.07, -0.15);
      p.on(desk, 'keyboard', 0.07, 0.16);
      p.on(desk, 'desk-lamp', -0.49, -0.15);
      p.on(desk, 'desk-organiser', 0.5, -0.18);
      p.above(desk, 'pinboard', 1.4);
      p.near(desk, 'office-chair', 0, 0.62, Math.PI);
    }
    p.wall('bookcase', { clear: 0.7, score: farFrom(desk) });
    p.wall(['loveseat', 'armchair'], { clear: 0.7, score: farFrom(desk) });
    p.dressWindows();
    p.wall('plant', { clear: 0, score: cornered });
    p.hang('ceiling-light', p.middle);
  },
  hallway(p) {
    const chest = p.wall('chest', { clear: 0.8, score: centred });
    p.above(chest, 'mirror', 1.2);
    p.on(chest, 'vase', 0.3);
    if (chest) p.near(chest, 'runner', 0, chest.depth / 2 + 0.5);
    p.mount('wall-hooks', { clear: 0.5, score: cornered });
    p.wall('plant', { clear: 0.6, score: cornered });
    p.hang('ceiling-light', p.middle);
  },
};

/** Replaces what is in a room with furniture that suits it. Stairs and sockets stay. */
export function furnishRoom(design: Design, roomId: string, kind: RoomKind): Design {
  const shape = roomShapes(design).find((r) => r.room.id === roomId);
  if (!shape) return design;
  const stays = (item: Item) =>
    ['Structure', 'Electrical'].includes(itemType(item.type)?.category ?? '') ||
    !contains(shape.outer, item) ||
    shape.holes.some((h) => contains(h, item));
  const cleared = edit(design, (draft) => {
    for (const item of Object.values(draft.items)) if (!stays(item)) delete draft.items[item.id];
  });
  const planner = new Planner(cleared, roomId);
  RECIPES[kind](planner);
  return edit(cleared, (draft) => {
    for (const item of planner.items) draft.items[item.id] = item;
  });
}
