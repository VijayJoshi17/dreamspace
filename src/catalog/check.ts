import { atticOf, UPRIGHT } from '../model/attic';
import {
  add,
  bounds,
  contains,
  distance,
  leftOf,
  overlap,
  project,
  rotate,
  scale,
  sub,
  unit,
} from '../model/geometry';
import { isDormer } from '../model/dormer';
import { stairwells } from '../model/home';
import { alongWall, roomWalls, updateOpening } from '../model/operations';
import { ROOF_WINDOW, roofOf, type Plane } from '../model/roof';
import { roomShapes } from '../model/topology';
import type { Design, Home, Item, Opening, Point, Room } from '../model/types';
import { formatLength, type Units } from '../model/units';
import { itemType } from './furniture';
import { roomKind } from './furnish';
import { openingPreset } from './openings';
import { ceilingAt, footprint, headroom, levelAt } from './placing';
import { isPassage, wallBlocks, type Block } from './walking';

/** Something about a floor that would be a nuisance to live with. */
export interface Issue {
  /** Stays the same while the design changes around it. */
  id: string;
  /** A problem gets in the way; advice is a matter of comfort. */
  level: 'problem' | 'advice';
  title: string;
  text: (units: Units) => string;
  /** What it is about. */
  items: string[];
  opening?: string;
  room?: string;
  /** Where it is, for marking it on the plan. */
  areas: Point[][];
  /** A change that solves it. */
  fix?: { label: string; change: (design: Design) => Design };
}

/** Narrower than this and nobody gets past. */
const PASSAGE = 0.5;
/** The size of a step when looking for a way through. */
const CELL = 0.1;

interface Rule {
  ids: string[];
  /** Metres to have in front for comfort, and to be usable at all. */
  comfort: number;
  least: number;
  title: (name: string) => string;
  why: string;
}

const FRONT: Rule[] = [
  {
    ids: 'cooker hob-unit oven-tower sink-unit dishwasher fridge double-fridge retro-fridge base-cabinet drawer-cabinet corner-cabinet tall-cabinet'.split(
      ' ',
    ),
    comfort: 0.9,
    least: 0.6,
    title: () => 'Little room to work in the kitchen',
    why: 'to open doors and stand in front of them',
  },
  {
    ids: 'toilet wall-toilet bidet vanity double-vanity pedestal-basin bathtub freestanding-tub shower walk-in-shower'.split(
      ' ',
    ),
    comfort: 0.55,
    least: 0.4,
    title: (name) => `Little room in front of the ${name}`,
    why: 'to use it comfortably',
  },
  {
    ids: ['washer', 'dryer', 'laundry-tower'],
    comfort: 0.8,
    least: 0.55,
    title: (name) => `Little room in front of the ${name}`,
    why: 'to open and load it',
  },
  {
    ids: ['wardrobe', 'sliding-wardrobe', 'chest', 'tall-chest', 'sideboard', 'display-cabinet'],
    comfort: 0.6,
    least: 0.45,
    title: (name) => `Little room in front of the ${name}`,
    why: 'to open it and see inside',
  },
  {
    ids: ['desk', 'standing-desk', 'secretary', 'dressing-table'],
    comfort: 0.75,
    least: 0.55,
    title: (name) => `Little room to sit at the ${name}`,
    why: 'to push a chair back',
  },
];

const BEDS = new Set([
  'double-bed',
  'king-bed',
  'single-bed',
  'upholstered-bed',
  'canopy-bed',
  'low-bed',
]);
const CHAIRS = new Set([
  'dining-chair',
  'upholstered-chair',
  'spindle-chair',
  'rattan-chair',
  'high-chair',
  'bar-stool',
  'stool',
  'office-chair',
  'executive-chair',
  'piano-stool',
  'pouf',
  'bean-bag',
]);
const TABLES = new Set([
  'dining-table',
  'round-table',
  'long-table',
  'oval-table',
  'bistro-table',
  'meeting-table',
]);
const SOFAS = new Set(['sofa', 'loveseat', 'chesterfield', 'velvet-sofa']);
const COFFEE_TABLES = new Set([
  'coffee-table',
  'round-coffee-table',
  'glass-coffee-table',
  'nesting-tables',
]);

const nameOf = (item: Item) =>
  item.product?.name ?? (itemType(item.type)?.name ?? 'item').toLowerCase();

/** A rectangle in the coordinates of something, whose front is towards positive `y`. */
const localBox = (
  at: Point & { rotation: number },
  x1: number,
  y1: number,
  x2: number,
  y2: number,
) =>
  [
    { x: x1, y: y1 },
    { x: x2, y: y1 },
    { x: x2, y: y2 },
    { x: x1, y: y2 },
  ].map((p) => add(at, rotate(p, at.rotation)));

const blockShape = (b: Block) =>
  localBox({ ...b, rotation: b.angle }, -b.width / 2, -b.depth / 2, b.width / 2, b.depth / 2);

interface Solid {
  shape: Point[];
  bottom: number;
  top: number;
}

const solidCache = new WeakMap<Item, Solid[]>();

/** The parts of an item as boxes. Those at an angle are small, and left out. */
function partsOf(item: Item): Solid[] {
  const known = solidCache.get(item);
  if (known) return known;
  const whole = {
    shape: footprint(item),
    bottom: item.elevation,
    top: item.elevation + item.height,
  };
  const parts = (itemType(item.type)?.build(item.width, item.depth, item.height) ?? [])
    .filter((p) => !p.turn)
    .map(({ at: [x, y, z], size: [w, h, d] }) => ({
      shape: localBox(item, x - w / 2, z - d / 2, x + w / 2, z + d / 2),
      bottom: item.elevation + y - h / 2,
      top: item.elevation + y + h / 2,
    }));
  const solids = parts.length ? parts : [whole];
  solidCache.set(item, solids);
  return solids;
}

/** What an item leaves no room for on the floor, which for a corner sofa is not all of it. */
function floorShapes(item: Item): Point[][] {
  const parts = partsOf(item).filter((p) => p.bottom < 1.8);
  let covered = 0;
  const steps = 8;
  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < steps; j++) {
      const local = {
        x: ((i + 0.5) / steps - 0.5) * item.width,
        y: ((j + 0.5) / steps - 0.5) * item.depth,
      };
      const p = add(item, rotate(local, item.rotation));
      if (parts.some((s) => contains(s.shape, p))) covered++;
    }
  }
  // Most things are solid enough to be taken as a whole.
  return covered >= steps * steps * 0.7 ? [footprint(item)] : parts.map((p) => p.shape);
}

/** Whether something stands on the floor and is in the way. */
const isStanding = (i: Item) => {
  const type = itemType(i.type);
  return (
    !!type &&
    !type.passable &&
    i.type !== 'stairs' &&
    i.elevation < 1.2 &&
    i.elevation + i.height > 0.2
  );
};

/** What is taken by things that are not easily moved. */
export const standingShapes = (design: Design): Point[][] =>
  Object.values(design.items)
    .filter((i) => (isStanding(i) || i.type === 'stairs') && !CHAIRS.has(i.type))
    .flatMap(floorShapes);

interface Obstacle {
  item?: Item;
  shape: Point[];
}

/** Checks one floor of a home for things that do not work in daily life. */
export function checkFloor(home: Home, floor: Design): Issue[] {
  const below = home.floors[home.floors.indexOf(floor) - 1];
  const flat = floor === home.floors.at(-1) && ['flat', 'none'].includes(roofOf(home).type);
  const known = checked.get(floor);
  if (known && known.below === below && known.flat === flat) return known.issues;
  const issues = new Checker(floor, below, flat).run();
  checked.set(floor, { below, flat, issues });
  return issues;
}
const checked = new WeakMap<
  Design,
  { below: Design | undefined; flat: boolean; issues: Issue[] }
>();

class Checker {
  private issues: Issue[] = [];
  private rooms;
  private items: Item[];
  /** What stands on the floor and is in the way. */
  private standing: Item[];
  private walls: Obstacle[];
  private obstacles: Obstacle[];

  constructor(
    private design: Design,
    private below: Design | undefined,
    /** Whether there is a flat roof right above. */
    private flat: boolean,
  ) {
    this.rooms = roomShapes(design);
    this.items = Object.values(design.items).filter((i) => itemType(i.type));
    this.standing = this.items.filter(isStanding);
    this.walls = wallBlocks(design).map((b) => ({ shape: blockShape(b) }));
    this.obstacles = [
      ...this.walls,
      ...this.standing.flatMap((item) => floorShapes(item).map((shape) => ({ item, shape }))),
    ];
  }

  run(): Issue[] {
    this.checkRooms();
    this.checkWays();
    this.checkDoors();
    this.checkOverlaps();
    this.checkHeights();
    this.checkSlopes();
    this.checkRoofWindows();
    this.checkWindows();
    this.checkFronts();
    this.checkBeds();
    this.checkTables();
    return this.issues.sort((a, b) => Number(a.level === 'advice') - Number(b.level === 'advice'));
  }

  private roomAt(p: Point): Room | undefined {
    return this.rooms.find(
      ({ outer, holes }) => contains(outer, p) && !holes.some((h) => contains(h, p)),
    )?.room;
  }

  /** How far a strip can grow towards the front of something before it meets anything. */
  private free(
    strip: (depth: number) => Point[],
    wanted: number,
    isInWay: (o: Obstacle) => boolean,
  ): number {
    const near = this.obstacles.filter((o) => isInWay(o) && overlap(strip(wanted), o.shape));
    if (near.length === 0) return wanted;
    let [low, high] = [0, wanted];
    while (high - low > 0.005) {
      const middle = (low + high) / 2;
      if (near.some((o) => overlap(strip(middle), o.shape))) high = middle;
      else low = middle;
    }
    return low;
  }

  private checkRooms() {
    const arrivals = stairwells(this.below, this.design, footprint);
    for (const { room, outer } of this.rooms) {
      const walls = new Set(roomWalls(this.design, room.id).map(([w]) => w.id));
      const openings = Object.values(this.design.openings).filter((o) => walls.has(o.wall));
      if (!openings.some(isPassage) && !arrivals.some((a) => contains(outer, a[0]!))) {
        this.issues.push({
          id: `no-door ${room.id}`,
          level: 'problem',
          title: `No way into the ${room.name.toLowerCase()}`,
          text: () => 'Add a door or an open passage',
          items: [],
          room: room.id,
          areas: [outer],
        });
      }
      const kind = roomKind(room.name);
      const light =
        openings.some(
          (o) => o.kind === 'window' || o.style === 'sliding' || o.style === 'glazed',
        ) || this.items.some((i) => (i.type === ROOF_WINDOW || isDormer(i)) && contains(outer, i));
      if (!light && (kind === 'bedroom' || kind === 'kids' || kind === 'living')) {
        this.issues.push({
          id: `no-window ${room.id}`,
          level: 'advice',
          title: `No window in the ${room.name.toLowerCase()}`,
          text: () => 'Building rules often ask for daylight where people live and sleep',
          items: [],
          room: room.id,
          areas: [outer],
        });
      }
    }
  }

  /** Looks for rooms, or parts of them, that the furniture cuts off. */
  private checkWays() {
    const box = bounds(Object.values(this.design.points));
    if (!box || this.rooms.length === 0) return;
    const columns = Math.ceil((box.maxX - box.minX) / CELL) + 1;
    const rows = Math.ceil((box.maxY - box.minY) / CELL) + 1;
    // Something this large is not a home, and would take too long.
    if (columns * rows > 400_000) return;
    const at = (i: number): Point => ({
      x: box.minX + (i % columns) * CELL,
      y: box.minY + Math.floor(i / columns) * CELL,
    });

    const each = (shape: Point[], margin: number, visit: (i: number, p: Point) => void) => {
      const b = bounds(shape)!;
      const clampTo = (v: number, max: number) => Math.max(0, Math.min(max - 1, v));
      const x1 = clampTo(Math.ceil((b.minX - margin - box.minX) / CELL), columns);
      const x2 = clampTo(Math.floor((b.maxX + margin - box.minX) / CELL), columns);
      const y1 = clampTo(Math.ceil((b.minY - margin - box.minY) / CELL), rows);
      const y2 = clampTo(Math.floor((b.maxY + margin - box.minY) / CELL), rows);
      for (let y = y1; y <= y2; y++) {
        for (let x = x1; x <= x2; x++) visit(y * columns + x, at(y * columns + x));
      }
    };
    /** Room of each cell, or the gap of a doorway, or nothing to walk on. */
    const OUTSIDE = -2;
    const DOORWAY = -1;
    const where = new Int16Array(columns * rows).fill(OUTSIDE);
    for (const wall of Object.values(this.design.walls)) {
      const [a, b] = [this.design.points[wall.a]!, this.design.points[wall.b]!];
      each([a, b], wall.thickness, (i, p) => {
        if (project(p, a, b).distance <= wall.thickness / 2 + CELL / 2) where[i] = DOORWAY;
      });
    }
    this.rooms.forEach(({ outer, holes }, n) =>
      each(outer, 0, (i, p) => {
        if (contains(outer, p) && !holes.some((h) => contains(h, p))) where[i] = n;
      }),
    );

    /** Numbers every connected stretch of floor that a person fits through. */
    const explore = (obstacles: Obstacle[]) => {
      const areas = new Int32Array(columns * rows);
      const reach = PASSAGE / 2;
      for (const { shape } of obstacles) {
        each(shape, reach, (i, p) => {
          if (areas[i] === -1) return;
          const near = shape.some(
            (c, k) => project(p, c, shape[(k + 1) % shape.length]!).distance < reach - 0.01,
          );
          if (near || contains(shape, p)) areas[i] = -1;
        });
      }
      let count = 0;
      for (let start = 0; start < areas.length; start++) {
        if (areas[start] !== 0 || where[start] === OUTSIDE) continue;
        areas[start] = ++count;
        const queue = [start];
        for (let i = queue.pop(); i !== undefined; i = queue.pop()) {
          const x = i % columns;
          const around = [x > 0 ? i - 1 : i, x < columns - 1 ? i + 1 : i, i - columns, i + columns];
          for (const next of around) {
            if (areas[next] === 0 && where[next] !== OUTSIDE) {
              areas[next] = count;
              queue.push(next);
            }
          }
        }
      }
      return areas;
    };

    const empty = explore(this.walls);
    const furnished = explore(this.obstacles);
    /** For each part of the home that hangs together when empty: its floor once furnished. */
    const parts = new Map<number, Map<number, number>>();
    const roomCells = this.rooms.map(() => new Map<number, number>());
    const partOf: (number | undefined)[] = [];
    /** The stretches of floor that lead to a door. */
    const entered = new Set<number>();
    for (let i = 0; i < furnished.length; i++) {
      const room = where[i]!;
      if (room === DOORWAY && furnished[i]! > 0) entered.add(furnished[i]!);
      if (room < 0 || empty[i]! < 1) continue;
      partOf[room] ??= empty[i]!;
      const area = furnished[i]!;
      if (area < 1) continue;
      const part = parts.get(empty[i]!) ?? new Map<number, number>();
      parts.set(empty[i]!, part);
      part.set(area, (part.get(area) ?? 0) + 1);
      roomCells[room]!.set(area, (roomCells[room]!.get(area) ?? 0) + 1);
    }
    const largest = (m: Map<number, number>) => [...m].sort((a, b) => b[1] - a[1])[0]?.[0];
    this.rooms.forEach(({ room, outer }, n) => {
      const cells = roomCells[n]!;
      const total = [...cells.values()].reduce((sum, c) => sum + c, 0);
      const part = parts.get(partOf[n] ?? 0) ?? new Map<number, number>();
      const main = largest(new Map([...part].filter(([a]) => entered.has(a)))) ?? largest(part);
      // Too small to stand in even when empty.
      if (main === undefined || partOf[n] === undefined) return;
      const reached = cells.get(main) ?? 0;
      if (total > 0 && reached >= total * 0.4) return;
      this.issues.push({
        id: `cut-off ${room.id}`,
        level: 'problem',
        title: `Furniture blocks the way into the ${room.name.toLowerCase()}`,
        text: (units) =>
          `There is no path at least ${formatLength(PASSAGE, units)} wide to most of this room`,
        items: [],
        room: room.id,
        areas: [outer],
      });
    });
  }

  private checkDoors() {
    const doors = Object.values(this.design.openings).filter(
      (o) => o.kind === 'door' && openingPreset(o.style).hinged && this.design.walls[o.wall],
    );
    const hits = (o: Opening) => {
      const leaves = doorSwings(this.design, o);
      return this.standing.filter(
        (i) =>
          i.elevation < o.sill + o.height &&
          floorShapes(i).some((s) => leaves.some((leaf) => overlap(s, leaf, 0.03))),
      );
    };
    for (const o of doors) {
      const blocking = hits(o);
      if (blocking.length === 0) continue;
      const other = {
        swing: o.swing === 'left' ? 'right' : 'left',
        hinge: o.hinge === 'start' ? 'end' : 'start',
      } as const;
      const choices: [string, Partial<Opening>][] = [
        ['Hinge it on the other side', { hinge: other.hinge }],
        ['Open it the other way', { swing: other.swing }],
        ['Turn the door around', other],
      ];
      const way = choices.find(
        ([, c]) => !(o.style === 'double' && c.hinge) && hits({ ...o, ...c }).length === 0,
      );
      this.issues.push({
        id: `door ${o.id}`,
        level: 'problem',
        title: `A door hits the ${nameOf(blocking[0]!)}`,
        text: () =>
          way
            ? 'It cannot open all the way'
            : 'It cannot open all the way. Move the furniture, or use a sliding door',
        items: blocking.map((i) => i.id),
        opening: o.id,
        areas: doorSwings(this.design, o),
        fix: way && { label: way[0], change: (d) => updateOpening(d, o.id, way[1]) },
      });
    }
    doors.forEach((a, n) => {
      for (const b of doors.slice(n + 1)) {
        const [p, q] = [doorSwings(this.design, a), doorSwings(this.design, b)];
        if (!p.some((s) => q.some((t) => overlap(s, t, 0.05)))) continue;
        this.issues.push({
          id: `doors ${a.id} ${b.id}`,
          level: 'advice',
          title: 'Two doors can hit each other',
          text: () => 'Let one of them open the other way',
          items: [],
          opening: b.id,
          areas: [...p, ...q],
        });
      }
    });
  }

  private checkOverlaps() {
    const solid = this.items.filter((i) => !itemType(i.type)!.passable && i.type !== 'stairs');
    solid.forEach((a, n) => {
      for (const b of solid.slice(n + 1)) {
        if (distance(a, b) > Math.hypot(a.width, a.depth) / 2 + Math.hypot(b.width, b.depth) / 2) {
          continue;
        }
        if (!overlap(footprint(a), footprint(b), 0.04)) continue;
        // A lamp belongs under a shelf and a chair under a table, so the parts decide.
        const touch = partsOf(a).some((p) =>
          partsOf(b).some(
            (q) =>
              Math.min(p.top, q.top) - Math.max(p.bottom, q.bottom) > 0.04 &&
              overlap(p.shape, q.shape, 0.04),
          ),
        );
        if (!touch) continue;
        this.issues.push({
          id: `overlap ${a.id} ${b.id}`,
          level: 'problem',
          title: `The ${nameOf(a)} and the ${nameOf(b)} are in the same place`,
          text: () => 'Move one of them, or make it smaller',
          items: [a.id, b.id],
          areas: [footprint(a), footprint(b)],
        });
      }
    });

    const walls = Object.values(this.design.walls).map((w) => {
      const [a, b] = [this.design.points[w.a]!, this.design.points[w.b]!];
      const side = scale(leftOf(unit(sub(b, a))), w.thickness / 2);
      return [add(a, side), add(b, side), sub(b, side), sub(a, side)];
    });
    for (const item of this.items) {
      const type = itemType(item.type)!;
      if (type.passable || type.category === 'Structure' || item.elevation > 2) continue;
      if (!walls.some((w) => overlap(footprint(item), w, 0.05))) continue;
      this.issues.push({
        id: `in-wall ${item.id}`,
        level: 'problem',
        title: `The ${nameOf(item)} reaches into a wall`,
        text: () => 'Move it, or make it smaller',
        items: [item.id],
        areas: [footprint(item)],
      });
    }
  }

  private checkHeights() {
    for (const item of this.items) {
      const type = itemType(item.type)!;
      if (item.type === 'stairs' || type.mount === 'roof' || !this.roomAt(item)) continue;
      const ceiling = headroom(this.design, item);
      const over = item.elevation + item.height - ceiling;
      if (over < 0.01) continue;
      this.issues.push({
        id: `height ${item.id}`,
        level: 'problem',
        title: `The ${nameOf(item)} is too tall for this room`,
        text: (units) =>
          `It is ${formatLength(over, units)} higher than the ceiling, which is at ${formatLength(ceiling, units)}`,
        items: [item.id],
        areas: [footprint(item)],
      });
    }
  }

  /** Roof windows need the sky right above them. */
  private checkRoofWindows() {
    const attic = atticOf(this.design);
    const inRoof = this.items.filter((i) => i.type === ROOF_WINDOW || isDormer(i));
    inRoof.forEach((a, i) => {
      for (const b of inRoof.slice(i + 1)) {
        if (!overlap(footprint(a), footprint(b), 0.02)) continue;
        this.issues.push({
          id: `roof ${a.id} ${b.id}`,
          level: 'problem',
          title: `The ${nameOf(a)} and the ${nameOf(b)} are in the same place`,
          text: () => 'Move one of them along the roof',
          items: [a.id, b.id],
          areas: [footprint(a), footprint(b)],
        });
      }
    });
    for (const item of inRoof) {
      const shape = footprint(item);
      const same = (a: Plane, b: Plane) =>
        distance(a.rise, b.rise) < 1e-6 && Math.abs(a.base - b.base) < 1e-6;
      const inSlope =
        attic !== null &&
        footprint({ ...item, width: item.width - 0.06, depth: item.depth - 0.06 }).every(
          (p) =>
            same(attic.main.over(p), attic.main.over(item)) &&
            this.rooms.some(({ outer }) => contains(outer, p)) &&
            (isDormer(item) || attic.main.height(p) < levelAt(this.design, p)),
        );
      if (attic ? inSlope : this.flat && !isDormer(item)) continue;
      this.issues.push({
        id: `roof-window ${item.id}`,
        level: 'problem',
        title: `The ${nameOf(item)} is not in the slope of the roof`,
        text: () =>
          attic
            ? isDormer(item)
              ? 'Make it lower or narrower, or move it to a larger side of the roof'
              : 'Move it to where the ceiling slopes, so that light can come in'
            : isDormer(item)
              ? 'Turn on sloped ceilings, which it needs'
              : 'Turn on sloped ceilings, or choose a flat roof',
        items: [item.id],
        areas: [shape],
      });
    }
  }

  /** What only goes wrong where the ceiling slopes. */
  private checkSlopes() {
    const attic = atticOf(this.design);
    if (!attic) return;
    for (const o of Object.values(this.design.openings)) {
      const at = frameOf(this.design, o);
      const ends = [-1, 1].map((k) => add(at, rotate({ x: (k * o.width) / 2, y: 0 }, at.rotation)));
      const height = Math.min(...ends.map(attic.height));
      if (o.sill + o.height <= height + 0.005) continue;
      this.issues.push({
        id: `slope ${o.id}`,
        level: 'problem',
        title: `A ${o.kind === 'window' ? 'window' : 'door'} reaches into the sloping ceiling`,
        text: (units) =>
          `The ceiling is at ${formatLength(height, units)} there, and its top at ${formatLength(o.sill + o.height, units)}`,
        items: [],
        opening: o.id,
        areas: [localBox(at, -o.width / 2, -0.3, o.width / 2, 0.3)],
      });
    }
    const upright = new Set(FRONT.filter((r) => !r.ids.includes('desk')).flatMap((r) => r.ids));
    for (const item of this.items) {
      if (!upright.has(item.type) || !this.roomAt(item) || item.type.endsWith('tub')) continue;
      const feet = add(item, rotate({ x: 0, y: item.depth / 2 + 0.3 }, item.rotation));
      const height = ceilingAt(this.design, feet);
      if (height >= 1.9) continue;
      this.issues.push({
        id: `bend ${item.id}`,
        level: 'advice',
        title: `You cannot stand upright at the ${nameOf(item)}`,
        text: (units) =>
          `The ceiling is ${formatLength(height, units)} high in front of it. ${formatLength(UPRIGHT, units)} is comfortable`,
        items: [item.id],
        areas: [footprint(item)],
      });
    }
  }

  private checkWindows() {
    for (const o of Object.values(this.design.openings)) {
      const wall = this.design.walls[o.wall];
      if (o.kind !== 'window' || !wall) continue;
      const depth = wall.thickness / 2 + 0.35;
      const space = localBox(frameOf(this.design, o), -o.width / 2, -depth, o.width / 2, depth);
      const tall = this.standing.filter((i) => {
        const { category } = itemType(i.type)!;
        return (
          category !== 'Plants' &&
          category !== 'Lighting' &&
          i.elevation + i.height > o.sill + o.height * 0.5 &&
          i.width > 0.35 &&
          overlap(footprint(i), space, 0.1)
        );
      });
      if (tall.length === 0) continue;
      this.issues.push({
        id: `window ${o.id}`,
        level: 'advice',
        title: `The ${nameOf(tall[0]!)} covers a window`,
        text: () => 'It takes away light, and the window is hard to open',
        items: tall.map((i) => i.id),
        opening: o.id,
        areas: tall.map(footprint),
      });
    }
  }

  private checkFronts() {
    for (const rule of FRONT) {
      const short = new Map<string, { item: Item; free: number; area: Point[] }[]>();
      for (const item of this.standing) {
        const room = this.roomAt(item);
        if (!rule.ids.includes(item.type) || !room) continue;
        const half = item.width / 2 - 0.02;
        // A corner cabinet opens where its two arms meet.
        const arm = item.type === 'corner-cabinet' ? Math.min(0.6, item.width * 0.63) : null;
        const left = arm === null ? -half : arm - half + 0.08;
        const front = arm === null ? item.depth / 2 : arm - item.depth / 2;
        const strip = (depth: number) => localBox(item, left, front, half, front + depth);
        const free = this.free(
          strip,
          rule.comfort,
          // Chairs are easily moved, and things on the same wall stand beside it.
          (o) => o.item !== item && !(o.item && CHAIRS.has(o.item.type)),
        );
        if (free > rule.comfort - 0.02) continue;
        const list = short.get(room.id) ?? [];
        short.set(room.id, [...list, { item, free, area: strip(rule.comfort) }]);
      }
      for (const [room, list] of short) {
        const worst = list.reduce((a, b) => (b.free < a.free ? b : a));
        this.issues.push({
          id: `front ${rule.ids[0]} ${room}`,
          level: worst.free < rule.least ? 'problem' : 'advice',
          title: rule.title(nameOf(worst.item)),
          text: (units) =>
            `${formatLength(worst.free, units)} free in front of the ${nameOf(worst.item)}. Plan at least ${formatLength(rule.comfort, units)} ${rule.why}`,
          items: list.map((l) => l.item.id),
          areas: list.map((l) => l.area),
        });
      }
    }
  }

  private checkBeds() {
    const wanted = 0.6;
    for (const bed of this.standing.filter((i) => BEDS.has(i.type))) {
      // Beside the pillows is where a nightstand goes.
      const from = -bed.depth / 2 + 0.6;
      const to = Math.min(bed.depth / 2, from + 0.8);
      const sides = [-1, 1].map((k) => {
        const edge = (k * bed.width) / 2;
        const strip = (depth: number) =>
          localBox(
            bed,
            Math.min(edge, edge + k * depth),
            from,
            Math.max(edge, edge + k * depth),
            to,
          );
        return { free: this.free(strip, wanted, (o) => o.item !== bed), area: strip(wanted) };
      });
      const shared = bed.width >= 1.3;
      const tight = sides.filter((s) => s.free < wanted - 0.02);
      if (tight.length < (shared ? 1 : 2)) continue;
      const free = Math.max(0, Math.min(...tight.map((s) => s.free)));
      this.issues.push({
        id: `bed ${bed.id}`,
        level: tight.length === 2 && tight.every((s) => s.free < 0.4) ? 'problem' : 'advice',
        title:
          tight.length === 2
            ? `Hard to get into the ${nameOf(bed)}`
            : `Only one good side to the ${nameOf(bed)}`,
        text: (units) =>
          `${formatLength(free, units)} free beside it. Plan at least ${formatLength(wanted, units)}${shared ? ' on both sides if two people sleep here' : ' on one side'}`,
        items: [bed.id],
        areas: tight.map((s) => s.area),
      });
    }
  }

  private checkTables() {
    const wanted = 0.75;
    for (const table of this.standing.filter((i) => TABLES.has(i.type))) {
      const tight: { chair: Item; free: number; area: Point[] }[] = [];
      for (const chair of this.standing.filter((i) => CHAIRS.has(i.type))) {
        const reach = localBox(chair, -chair.width / 4, 0, chair.width / 4, chair.depth / 2 + 0.35);
        if (!overlap(reach, footprint(table))) continue;
        // How much of the chair sticks out from under the table.
        const edge = Math.min(
          ...footprint(table).map((c) => rotate(sub(c, chair), -chair.rotation).y),
        );
        const back = -chair.depth / 2;
        const strip = (depth: number) =>
          localBox(chair, -chair.width / 2, back - depth, chair.width / 2, back);
        const more = wanted - Math.max(0, Math.min(chair.depth, edge - back));
        const free = this.free(
          strip,
          more,
          (o) => o.item !== chair && o.item !== table && !(o.item && CHAIRS.has(o.item.type)),
        );
        if (free < more - 0.03) {
          tight.push({ chair, free: wanted - more + free, area: strip(more) });
        }
      }
      if (tight.length === 0) continue;
      const free = Math.min(...tight.map((t) => t.free));
      this.issues.push({
        id: `table ${table.id}`,
        level: free < 0.55 ? 'problem' : 'advice',
        title: `Little room to sit down at the ${nameOf(table)}`,
        text: (units) =>
          `${formatLength(free, units)} between the table and what is behind the chair. Plan at least ${formatLength(wanted, units)}`,
        items: tight.map((t) => t.chair.id),
        areas: tight.map((t) => t.area),
      });
    }

    const knees = 0.35;
    for (const sofa of this.standing.filter((i) => SOFAS.has(i.type))) {
      const half = sofa.width / 2;
      const strip = (depth: number) =>
        localBox(sofa, -half, sofa.depth / 2, half, sofa.depth / 2 + depth);
      const free = this.free(strip, knees, (o) => !!o.item && COFFEE_TABLES.has(o.item.type));
      if (free > knees - 0.03) continue;
      this.issues.push({
        id: `sofa ${sofa.id}`,
        level: 'advice',
        title: 'The coffee table is close to the sofa',
        text: (units) =>
          `${formatLength(free, units)} for your legs. Between ${formatLength(knees, units)} and ${formatLength(0.5, units)} is comfortable`,
        items: [sofa.id],
        areas: [strip(knees)],
      });
    }
  }
}

/** The middle of an opening. Local `x` runs along its wall, and negative `y` is its left side. */
function frameOf(design: Design, o: Opening): Point & { rotation: number } {
  const wall = design.walls[o.wall]!;
  const d = sub(design.points[wall.b]!, design.points[wall.a]!);
  return { ...alongWall(design, wall, o.at), rotation: Math.atan2(d.y, d.x) };
}

/** The floor that the leaves of a hinged door sweep over. */
export function doorSwings(design: Design, o: Opening): Point[][] {
  const at = frameOf(design, o);
  const half = o.width / 2;
  const side = o.swing === 'left' ? -1 : 1;
  const surface = (side * design.walls[o.wall]!.thickness) / 2;
  const leaf = (hinge: number, width: number, towards: number) => {
    const arc = [0, 1, 2, 3, 4].map((i) => {
      const angle = (i / 4) * (Math.PI / 2);
      return {
        x: hinge + towards * Math.cos(angle) * width,
        y: surface + side * Math.sin(angle) * width,
      };
    });
    return [{ x: hinge, y: surface }, ...arc].map((p) => add(at, rotate(p, at.rotation)));
  };
  if (o.style === 'double') return [leaf(-half, half, 1), leaf(half, half, -1)];
  return [o.hinge === 'start' ? leaf(-half, o.width, 1) : leaf(half, o.width, -1)];
}

/** What to say when everything is in order. */
export const CHECKS = [
  'Doors open without hitting anything',
  'Every room can be reached',
  'Nothing is in the same place or through a wall',
  'There is room to use beds, tables, kitchens and bathrooms',
  'Windows are free',
];
