import {
  add,
  contains,
  distance,
  dot,
  labelPoint,
  leftOf,
  rotate,
  scale,
  sub,
  unit,
} from '../model/geometry';
import { edit, roomWalls } from '../model/operations';
import { floorArea, roomShapes, topology } from '../model/topology';
import type { Design, Item, Opening, Point } from '../model/types';
import { itemType } from './furniture';
import { roomKind, type RoomKind } from './furnish';
import { openingPreset } from './openings';
import { ceilingAt, createItem, footprint, headroom } from './placing';
import { isPassage } from './walking';

/** How many double sockets a room should have at least, and how bright it should be in lux. */
const WANTED: Record<RoomKind, { sockets: (area: number) => number; lux: number }> = {
  living: { sockets: (a) => Math.max(5, Math.min(10, Math.round(a / 4))), lux: 120 },
  bedroom: { sockets: (a) => (a > 14 ? 5 : 4), lux: 100 },
  kids: { sockets: () => 4, lux: 120 },
  kitchen: { sockets: (a) => (a > 12 ? 3 : 2), lux: 250 },
  dining: { sockets: () => 3, lux: 120 },
  bathroom: { sockets: () => 1, lux: 250 },
  laundry: { sockets: () => 2, lux: 200 },
  study: { sockets: () => 5, lux: 250 },
  hallway: { sockets: (a) => (a > 8 ? 2 : 1), lux: 80 },
};
const OTHER = { sockets: () => 2, lux: 100 };

/** What a lamp usually gives, in lumens. */
const LUMENS: Record<string, number> = {
  'ceiling-light': 2000,
  chandelier: 2400,
  'pendant-trio': 1800,
  'linear-pendant': 2000,
  spotlights: 1600,
  downlight: 500,
  'table-lamp': 450,
  'mushroom-lamp': 300,
  'picture-light': 250,
  fireplace: 0,
};
const USUAL_LUMENS = 800;

/** How far a cable reaches. */
const CABLE = 1.8;
const WET = 0.6;
const WET_TYPES = ['bathtub', 'shower', 'freestanding-tub', 'walk-in-shower'];
const SOCKETS = ['double-socket', 'single-socket', 'worktop-socket'];
const WORKTOPS = [
  'base-cabinet',
  'drawer-cabinet',
  'corner-cabinet',
  'dishwasher',
  'kitchen-filler',
];
/** Worktop for each double socket above it. */
const PER_SOCKET = 1.2;

/** What needs power, and from what. */
const NEEDS: { ids: string[]; outlet: string; also?: string }[] = [
  { ids: ['cooker', 'hob-unit'], outlet: 'cooker-outlet' },
  {
    ids: 'fridge double-fridge retro-fridge dishwasher oven-tower washer dryer laundry-tower'.split(
      ' ',
    ),
    outlet: 'single-socket',
  },
  { ids: ['tv', 'wall-tv', 'tv-unit'], outlet: 'double-socket', also: 'tv-outlet' },
  {
    ids: ['desk', 'standing-desk', 'corner-desk', 'dressing-table', 'secretary'],
    outlet: 'double-socket',
  },
  {
    ids: 'floor-lamp arc-lamp tripod-lamp reading-lamp column-lamp record-player'.split(' '),
    outlet: 'double-socket',
  },
];
const BEDS = ['double-bed', 'king-bed', 'single-bed', 'upholstered-bed', 'canopy-bed', 'low-bed'];

export const isElectrical = (item: Item) => itemType(item.type)?.category === 'Electrical';

export interface PowerNote {
  /** A problem is unsafe; the rest is a matter of comfort. */
  level: 'problem' | 'advice';
  text: string;
  /** What it is about. */
  items: string[];
}

export interface RoomPower {
  room: string;
  name: string;
  sockets: number;
  wanted: number;
  lux: number;
  wantedLux: number;
  notes: PowerNote[];
}

interface Span {
  from: number;
  to: number;
}

interface Side {
  from: Point;
  along: Point;
  /** Into the room. */
  normal: Point;
  length: number;
  openings: (Span & { opening: Opening; bottom: number; top: number; latches: number[] })[];
}

interface Spot {
  side: Side;
  s: number;
}

const nameOf = (item: Item) => (itemType(item.type)?.name ?? 'item').toLowerCase();

/** One room with its walls, and what is in it, for finding places on them. */
class Wiring {
  readonly items: Item[];
  readonly added: Item[] = [];
  readonly kind: RoomKind | null;
  readonly area: number;
  private sides: Side[];
  private middle: Point;
  private inside: (p: Point) => boolean;

  constructor(
    private design: Design,
    readonly id: string,
  ) {
    const { room, face, outer, holes } = roomShapes(design).find((r) => r.room.id === id)!;
    this.kind = roomKind(room.name);
    this.area = floorArea(design, face);
    this.middle = labelPoint(outer, holes);
    this.inside = (p) => contains(outer, p) && !holes.some((h) => contains(h, p));
    this.items = Object.values(design.items).filter((i) => itemType(i.type) && this.inside(i));
    const { outlines } = topology(design);
    this.sides = roomWalls(design, id).map(([wall, face]) => {
      const line = outlines[wall.id]!;
      const left = face === 'left';
      const [from, to] = left ? [line.aLeft, line.bLeft] : [line.aRight, line.bRight];
      const along = unit(sub(to, from));
      const offset = dot(sub(design.points[wall.a]!, from), along);
      const openings = Object.values(design.openings)
        .filter((o) => o.wall === wall.id)
        .map((o) => {
          const [start, end] = [offset + o.at - o.width / 2, offset + o.at + o.width / 2];
          const hinged = o.kind === 'door' && openingPreset(o.style).hinged && o.style !== 'double';
          // Next to the handle first, where the hand is.
          const latches = hinged && o.hinge === 'end' ? [start, end] : [end, start];
          return {
            opening: o,
            from: start,
            to: end,
            bottom: o.sill,
            top: o.sill + o.height,
            latches,
          };
        });
      const normal = scale(leftOf(along), left ? 1 : -1);
      return { from, along, normal, length: distance(from, to), openings };
    });
  }

  get all() {
    return [...this.items, ...this.added];
  }

  get electrical() {
    return this.all.filter(isElectrical);
  }

  private at({ side, s }: Spot, away = 0.01) {
    return add(add(side.from, scale(side.along, s)), scale(side.normal, away));
  }

  /** Whether something of this size can be on the wall there. */
  private fits({ side, s }: Spot, width: number, low: number, high: number, hidden: boolean) {
    const half = width / 2;
    if (s < half + 0.06 || s > side.length - half - 0.06) return false;
    const onOpening = side.openings.some(
      (o) =>
        s + half > o.from - 0.06 && s - half < o.to + 0.06 && high > o.bottom - 0.03 && low < o.top,
    );
    if (onOpening) return false;
    const p = this.at({ side, s });
    if (high > ceilingAt(this.design, p) - 0.05) return false;
    for (const item of this.all) {
      const local = rotate(sub(p, item), -item.rotation);
      const gap = {
        x: Math.abs(local.x) - item.width / 2,
        y: Math.abs(local.y) - item.depth / 2,
      };
      const type = itemType(item.type)!;
      if (
        WET_TYPES.includes(item.type) &&
        Math.hypot(Math.max(0, gap.x), Math.max(0, gap.y)) < WET
      ) {
        return false;
      }
      const overlaps = high > item.elevation - 0.02 && low < item.elevation + item.height + 0.02;
      if (!overlaps || gap.y > 0.12 || type.mount === 'ceiling') continue;
      if (isElectrical(item) && gap.x < half + 0.02) return false;
      // Nobody can use a socket behind a wardrobe.
      const open = type.category === 'Textiles' && type.passable;
      if (!hidden && !isElectrical(item) && !open && gap.x < half) return false;
    }
    return true;
  }

  private spots(type: string, elevation: number, hidden: boolean): Spot[] {
    const [width, , height] = itemType(type)!.size;
    return this.sides.flatMap((side) => {
      const count = Math.floor(side.length / 0.05);
      return Array.from({ length: count }, (_, i) => ({ side, s: (i + 0.5) * 0.05 })).filter(
        (spot) => this.fits(spot, width, elevation, elevation + height, hidden),
      );
    });
  }

  private put(type: string, spot: Spot, elevation: number) {
    const item = createItem(itemType(type)!);
    const { normal } = spot.side;
    const rotation = Math.atan2(-normal.x, normal.y);
    this.added.push({ ...item, ...this.at(spot, item.depth / 2), rotation, elevation });
  }

  /** As near to a place as the wall allows. */
  near(type: string, p: Point, elevation: number, hidden = false, reach = CABLE): boolean {
    let best: { spot: Spot; gap: number } | null = null;
    for (const spot of this.spots(type, elevation, hidden)) {
      const gap = distance(this.at(spot), p);
      if (gap < reach && (!best || gap < best.gap - 0.001)) best = { spot, gap };
    }
    if (best) this.put(type, best.spot, elevation);
    return best !== null;
  }

  /** Far from the others of its kind, so that one is always near. */
  spread(type: string, elevation: number, among: (spot: Point) => boolean, least: number): boolean {
    const others = this.electrical.filter(
      (i) => SOCKETS.includes(i.type) && this.level(i) === this.level({ elevation }),
    );
    let best: { spot: Spot; gap: number } | null = null;
    for (const spot of this.spots(type, elevation, false)) {
      const p = this.at(spot);
      if (!among(p)) continue;
      // The first one goes a little way from a corner.
      const corner = Math.min(spot.s, spot.side.length - spot.s);
      const gap = others.length
        ? Math.min(...others.map((o) => distance(o, p))) - Math.max(0, 0.3 - corner)
        : 1 - Math.abs(corner - 0.3) / 10 + least;
      if (gap >= least && (!best || gap > best.gap + 0.001)) best = { spot, gap };
    }
    if (best) this.put(type, best.spot, elevation);
    return best !== null;
  }

  private level = ({ elevation }: { elevation: number }) => (elevation > 0.95 ? 'high' : 'low');

  /** What is connected near something, of a certain kind. */
  reaches(item: Item, outlet: string): boolean {
    const shape = [item, ...footprint(item)];
    const same = outlet === 'cooker-outlet' || outlet === 'tv-outlet' ? [outlet] : SOCKETS;
    return this.electrical.some(
      (e) => same.includes(e.type) && Math.min(...shape.map((p) => distance(p, e))) < CABLE,
    );
  }

  needs() {
    return this.items.flatMap((item) => {
      const need = NEEDS.find((n) => n.ids.includes(item.type));
      if (!need) return [];
      const outlets = need.also ? [need.outlet, need.also] : [need.outlet];
      return outlets.map((outlet) => ({ item, outlet }));
    });
  }

  /** Both sides of a bed where people sleep, as points at the wall. */
  bedsides() {
    return this.items
      .filter((i) => BEDS.includes(i.type))
      .flatMap((bed) => {
        const sides = [-1, 1].map((k) => ({
          bed,
          at: add(bed, rotate({ x: k * (bed.width / 2 + 0.25), y: -bed.depth / 2 }, bed.rotation)),
        }));
        const open = sides.filter((s) =>
          this.inside(add(s.at, rotate({ x: 0, y: 0.3 }, bed.rotation))),
        );
        return bed.width < 1.3 ? open.slice(0, 1) : open;
      });
  }

  hasBedside = (at: Point) =>
    this.electrical.some((e) => SOCKETS.includes(e.type) && distance(e, at) < 0.75);

  /** Doors without a switch beside them. */
  darkDoors() {
    return this.sides.flatMap((side) =>
      side.openings
        .filter((o) => isPassage(o.opening))
        .map((o) => ({ side, door: o }))
        .filter(({ door }) => {
          const ends = [door.from, door.to].map((s) => this.at({ side, s }));
          return !this.electrical.some(
            (e) => e.type === 'light-switch' && ends.some((p) => distance(p, e) < 0.9),
          );
        }),
    );
  }

  addSwitch({ side, door }: { side: Side; door: Side['openings'][number] }) {
    const [latch, hinge] = door.latches as [number, number];
    const beside = (s: number, k: number) => ({ side, s: s + k * 0.16 });
    const out = (s: number) => (s === door.to ? 1 : -1);
    const type = itemType('light-switch')!;
    const spot = [beside(latch, out(latch)), beside(hinge, out(hinge))].find((p) =>
      this.fits(p, type.size[0], type.elevation!, type.elevation! + type.size[2], false),
    );
    if (spot) return this.put('light-switch', spot, type.elevation!);
    // Otherwise around the corner.
    this.near('light-switch', this.at({ side, s: latch }), type.elevation!, false, 0.85);
  }

  /** Whether a place on the wall is above a worktop that is free for use. */
  aboveWorktop = (p: Point) =>
    this.items.some((i) => {
      if (!WORKTOPS.includes(i.type)) return false;
      const local = rotate(sub(p, i), -i.rotation);
      return Math.abs(local.x) < i.width / 2 && Math.abs(local.y) < i.depth / 2 + 0.06;
    }) &&
    !this.items.some(
      (i) =>
        ['sink-unit', 'hob-unit', 'cooker'].includes(i.type) && distance(i, p) < i.width / 2 + 0.38,
    );

  worktop() {
    return this.items
      .filter((i) => WORKTOPS.includes(i.type))
      .reduce((sum, i) => sum + (i.type === 'corner-cabinet' ? i.width * 1.4 : i.width), 0);
  }

  lumens() {
    return this.all.reduce(
      (sum, i) =>
        sum + (itemType(i.type)?.light === undefined ? 0 : (LUMENS[i.type] ?? USUAL_LUMENS)),
      0,
    );
  }

  count = (types: string[]) => this.electrical.filter((i) => types.includes(i.type)).length;

  get wanted() {
    const { sockets, lux } = (this.kind && WANTED[this.kind]) || OTHER;
    return { sockets: sockets(this.area), lux };
  }

  private hang(type: string, p: Point) {
    const item = createItem(itemType(type)!);
    const placed = { ...item, x: p.x, y: p.y };
    const elevation = Math.max(0, headroom(this.design, placed) - item.height);
    this.added.push({ ...placed, elevation });
  }

  /** Adds lights until it is bright enough for what people do here. */
  light() {
    const ceiling = this.all.some((i) => {
      const type = itemType(i.type)!;
      return type.mount === 'ceiling' && type.light !== undefined;
    });
    const missing = this.wanted.lux * this.area - this.lumens();
    if (missing <= 0) return;
    if (!ceiling && missing <= LUMENS['ceiling-light']!)
      return this.hang('ceiling-light', this.middle);
    const count = Math.ceil(missing / LUMENS.downlight!);
    // On a grid that is as even as the shape of the room allows.
    const xs = this.sides.map((s) => s.from.x);
    const ys = this.sides.map((s) => s.from.y);
    const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
    const [w, d] = [Math.max(...xs) - x0, Math.max(...ys) - y0];
    let grid: Point[] = [];
    for (let n = count; grid.length < count && n < count * 4; n++) {
      const columns = Math.max(1, Math.round(Math.sqrt((n * w) / d)));
      const rows = Math.ceil(n / columns);
      grid = Array.from({ length: columns * rows }, (_, i) => ({
        x: x0 + ((i % columns) + 0.5) * (w / columns),
        y: y0 + (Math.floor(i / columns) + 0.5) * (d / rows),
      })).filter(
        (p) =>
          this.inside(p) &&
          !this.all.some((i) => itemType(i.type)!.mount === 'ceiling' && distance(i, p) < 0.2),
      );
    }
    for (const p of grid) this.hang('downlight', p);
  }

  addDetector() {
    const lamps = this.all.filter((i) => itemType(i.type)!.mount === 'ceiling');
    for (const r of [0, 0.5, 0.8]) {
      for (let t = 0; t < 8; t++) {
        const a = (t / 8) * Math.PI * 2;
        const p = add(this.middle, { x: Math.cos(a) * r, y: Math.sin(a) * r });
        if (!this.inside(p) || lamps.some((l) => distance(l, p) < 0.4)) continue;
        return this.hang('smoke-detector', p);
      }
    }
  }

  /** Where people should be woken up, or smoke passes first. */
  get wantsDetector() {
    return (
      this.kind !== null &&
      ['bedroom', 'kids', 'hallway'].includes(this.kind) &&
      this.count(['smoke-detector']) === 0
    );
  }

  wetSockets() {
    const wet = this.items.filter((i) => WET_TYPES.includes(i.type));
    return this.electrical.filter(
      (e) =>
        [...SOCKETS, 'light-switch', 'tv-outlet', 'cooker-outlet'].includes(e.type) &&
        wet.some((w) => {
          const local = rotate(sub(e, w), -w.rotation);
          return (
            Math.hypot(
              Math.max(0, Math.abs(local.x) - w.width / 2),
              Math.max(0, Math.abs(local.y) - w.depth / 2),
            ) <
            WET - 0.02
          );
        }),
    );
  }
}

/** Adds what is missing to a room: what is there stays where it is. */
export function wireRoom(design: Design, roomId: string): Design {
  if (!roomShapes(design).some((r) => r.room.id === roomId)) return design;
  const w = new Wiring(design, roomId);
  for (const door of w.darkDoors()) w.addSwitch(door);
  for (const { at } of w.bedsides()) {
    // Above the nightstand, where a phone lies.
    if (w.hasBedside(at) || w.near('double-socket', at, 0.7, false, 0.7)) continue;
    // A low window may leave only the wall behind it.
    w.near('double-socket', at, 0.3, true, 0.7);
  }
  for (const { item, outlet } of w.needs()) {
    if (w.reaches(item, outlet)) continue;
    const back = add(item, rotate({ x: 0, y: -item.depth / 2 }, item.rotation));
    w.near(outlet, back, itemType(outlet)!.elevation!, true);
  }
  const perWorktop = Math.round(w.worktop() / PER_SOCKET);
  while (w.count(['worktop-socket']) < perWorktop) {
    if (!w.spread('worktop-socket', itemType('worktop-socket')!.elevation!, w.aboveWorktop, 0.5))
      break;
  }
  // In a bathroom it is for the mirror, higher up.
  const height = w.kind === 'bathroom' ? 1.12 : 0.3;
  const basin = w.items.find((i) => /vanity|basin/.test(i.type));
  while (w.count(['double-socket']) < w.wanted.sockets) {
    if (w.kind === 'bathroom' && basin && w.near('double-socket', basin, height, false, 1.4))
      continue;
    if (!w.spread('double-socket', height, () => true, 0.6)) break;
  }
  w.light();
  if (w.wantsDetector) w.addDetector();
  if (w.added.length === 0) return design;
  return edit(design, (draft) => {
    for (const item of w.added) draft.items[item.id] = item;
  });
}

const known = new WeakMap<Design, RoomPower[]>();

/** How every room on a floor is supplied with power and light. */
export function checkPower(design: Design): RoomPower[] {
  const done = known.get(design);
  if (done) return done;
  const rooms = roomShapes(design).map(({ room }): RoomPower => {
    const w = new Wiring(design, room.id);
    const notes: PowerNote[] = [];
    const wet = w.wetSockets();
    if (wet.length > 0) {
      notes.push({
        level: 'problem',
        text: 'A socket or switch is less than 0.6 m from the bath or shower',
        items: wet.map((i) => i.id),
      });
    }
    const dark = w.darkDoors().length;
    if (dark > 0) {
      notes.push({
        level: 'advice',
        text: dark === 1 ? 'No light switch beside a door' : `No light switch beside ${dark} doors`,
        items: [],
      });
    }
    const beds = w.bedsides().filter((b) => !w.hasBedside(b.at));
    if (beds.length > 0) {
      notes.push({
        level: 'advice',
        text: 'No socket beside the bed',
        items: beds.map((b) => b.bed.id),
      });
    }
    for (const { item, outlet } of w.needs()) {
      if (w.reaches(item, outlet)) continue;
      const what = outlet.endsWith('socket') ? 'socket' : itemType(outlet)!.name.replace(/^C/, 'c');
      notes.push({
        level: 'advice',
        text: `No ${what} near the ${nameOf(item)}`,
        items: [item.id],
      });
    }
    if (w.worktop() >= PER_SOCKET && w.count(['worktop-socket']) === 0) {
      notes.push({ level: 'advice', text: 'No socket above the worktop', items: [] });
    }
    const lux = Math.round(w.lumens() / w.area / 10) * 10;
    if (lux < w.wanted.lux * 0.8) {
      notes.push({
        level: 'advice',
        text: 'Too dark in the evening for this kind of room',
        items: [],
      });
    }
    if (w.wantsDetector) notes.push({ level: 'advice', text: 'No smoke detector', items: [] });
    return {
      room: room.id,
      name: room.name,
      sockets: w.count(SOCKETS),
      wanted: w.wanted.sockets,
      lux,
      wantedLux: w.wanted.lux,
      notes,
    };
  });
  known.set(design, rooms);
  return rooms;
}

/** The lamps that the switches in each room turn on, for drawing lines between them. */
export function circuits(design: Design): { from: Item; to: Item }[] {
  return roomShapes(design).flatMap(({ outer, holes }) => {
    const here = Object.values(design.items).filter(
      (i) => contains(outer, i) && !holes.some((h) => contains(h, i)),
    );
    const lamps = here.filter((i) => {
      const type = itemType(i.type);
      return type?.light !== undefined && type.mount !== undefined;
    });
    return here
      .filter((i) => i.type === 'light-switch')
      .flatMap((from) => {
        // From lamp to lamp, each time to the nearest one that is left.
        const left = [...lamps];
        const lines: { from: Item; to: Item }[] = [];
        let last = from;
        while (left.length > 0) {
          left.sort((a, b) => distance(a, last) - distance(b, last));
          const to = left.shift()!;
          lines.push({ from: last, to });
          last = to;
        }
        // Another switch for the same lamps only has to join them.
        const first = here.find((i) => i.type === 'light-switch');
        return first === from ? lines : lines.slice(0, 1);
      });
  });
}
