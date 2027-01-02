import { add, contains, cross, dot, leftOf, lerp, rotate, scale, sub, unit } from './geometry';
import { CHEEK, dormersOf, dormerWindow } from './dormer';
import { floorElevation } from './home';
import { heightOn, ROOF_WINDOW, roofFaces, roofOf, type RoofFace } from './roof';
import { atticOf } from './attic';
import { roomShapes, topology } from './topology';
import type { Design, Home, Opening, Point, Site, Wall } from './types';

/**
 * Where the sun is, and when it shines into each room. Times are by the sun:
 * it is highest at 12. Clocks differ from that by place and season.
 */

export const DEFAULT_SITE: Site = { north: 0, latitude: 40 };

/** Places to start from, as only the latitude matters. */
export const PLACES: Record<string, number> = {
  Amsterdam: 52.4,
  Athens: 38,
  Auckland: -36.8,
  Bengaluru: 13,
  Berlin: 52.5,
  'Buenos Aires': -34.6,
  Cairo: 30,
  'Cape Town': -33.9,
  Chicago: 41.9,
  Delhi: 28.6,
  Dubai: 25.2,
  Istanbul: 41,
  Kolkata: 22.6,
  Lagos: 6.5,
  London: 51.5,
  'Los Angeles': 34.1,
  Madrid: 40.4,
  'Mexico City': 19.4,
  Mumbai: 19.1,
  Nairobi: -1.3,
  'New York': 40.7,
  Paris: 48.9,
  Rome: 41.9,
  'São Paulo': -23.6,
  Seoul: 37.6,
  Singapore: 1.4,
  Stockholm: 59.3,
  Sydney: -33.9,
  Tokyo: 35.7,
  Toronto: 43.7,
  Vancouver: 49.3,
  Warsaw: 52.2,
};

const RAD = Math.PI / 180;
/** Below this, houses and trees around are in the way almost anywhere. */
const LOWEST = 3 * RAD;
const STEP = 1 / 6;

export interface Sun {
  /** Towards it on the plan, as long as the cosine of its height. */
  x: number;
  y: number;
  /** Above the horizon, in radians. */
  height: number;
}

/** The sun on the 21st of a month, from 0 to 11, when the seasons turn. */
export function sunAt({ north, latitude }: Site, month: number, hour: number): Sun {
  const day = 30.44 * month + 21;
  const tilt = -23.44 * RAD * Math.cos(((day + 10) / 365.24) * 2 * Math.PI);
  const turn = (hour - 12) * 15 * RAD;
  const at = latitude * RAD;
  const up = Math.sin(at) * Math.sin(tilt) + Math.cos(at) * Math.cos(tilt) * Math.cos(turn);
  const east = -Math.cos(tilt) * Math.sin(turn);
  const towardsNorth =
    Math.cos(at) * Math.sin(tilt) - Math.sin(at) * Math.cos(tilt) * Math.cos(turn);
  return {
    ...rotate({ x: east, y: -towardsNorth }, north * RAD),
    height: Math.asin(Math.max(-1, Math.min(1, up))),
  };
}

const GLAZED = new Set(['glazed', 'double', 'sliding']);
const letsLightIn = (o: Opening) => o.kind !== 'door' || GLAZED.has(o.style);

/** Something the sun can shine into a room through. */
interface Pane {
  room: string;
  /** Spots to look at the sun from, just outside, above the ground. */
  eyes: [Point, number][];
  /** Whether the sun is on the outside of it, and not along the wall. */
  faces: (sun: Sun) => boolean;
  /** Where the light falls on the floor, before walls stop it. */
  patch: (sun: Sun) => Point[];
}

/** Walls too low for a ceiling go around a balcony or a terrace. */
const RAILING = 1.8;

function panesOf(home: Home, floor: Design): Pane[] {
  const elevation = floorElevation(home, home.floors.indexOf(floor));
  const { faces, sides } = topology(floor);
  const shapes = roomShapes(floor);
  const open = new Set(
    faces.flatMap((_, i) => {
      const around = Object.values(floor.walls).filter((w) =>
        [sides[w.id]!.left, sides[w.id]!.right].includes(i),
      );
      return around.some((w) => w.height < RAILING) ? [i] : [];
    }),
  );
  const isOut = (face: number | undefined) => face === undefined || open.has(face);
  const roomOf = (face: number | undefined) =>
    shapes.find((s) => faces.indexOf(s.face) === face)?.room.id;

  const panes: Pane[] = [];
  for (const o of Object.values(floor.openings)) {
    const wall = floor.walls[o.wall];
    if (!wall || !letsLightIn(o)) continue;
    const { left, right } = sides[wall.id]!;
    if (isOut(left) === isOut(right)) continue;
    const room = roomOf(isOut(left) ? right : left);
    if (!room) continue;
    const a = floor.points[wall.a]!;
    const along = unit(sub(floor.points[wall.b]!, a));
    const out = scale(leftOf(along), isOut(left) ? 1 : -1);
    const on = (s: number, n: number) => add(a, add(scale(along, o.at + s), scale(out, n)));
    const half = o.width / 2;
    const inner = -wall.thickness / 2;
    panes.push({
      room,
      eyes: [-0.3, 0.3].flatMap((k) =>
        [0.3, 0.7].map((v): [Point, number] => [
          on(k * o.width, wall.thickness / 2 + 0.01),
          elevation + o.sill + v * o.height,
        ]),
      ),
      faces: (sun) => {
        const straight = dot(sun, out);
        // Seen from the side, the wall itself covers the glass.
        return (
          straight > 0 && (wall.thickness * Math.abs(dot(sun, along))) / straight < o.width * 0.8
        );
      },
      patch: (sun) => {
        const reach = (z: number) => scale(sun, -z / Math.sin(sun.height));
        return [
          add(on(-half, inner), reach(o.sill)),
          add(on(half, inner), reach(o.sill)),
          add(on(half, inner), reach(o.sill + o.height)),
          add(on(-half, inner), reach(o.sill + o.height)),
        ];
      },
    });
  }

  for (const { item, front, out, eaves } of dormersOf(floor)) {
    const room = shapes.find(({ outer }) => contains(outer, item))?.room.id;
    if (!room) continue;
    const glass = dormerWindow(item.width, eaves);
    const along = leftOf(out);
    const on = (s: number, n: number) => add(front, add(scale(along, s), scale(out, n)));
    const [low, high] = [item.elevation + glass.sill, item.elevation + glass.sill + glass.height];
    panes.push({
      room,
      eyes: [-0.3, 0.3].flatMap((k) =>
        [0.3, 0.7].map((v): [Point, number] => [
          on(k * glass.width, 0.01),
          elevation + low + v * (high - low),
        ]),
      ),
      faces: (sun) => dot(sun, out) > 0.1 * Math.abs(dot(sun, along)),
      patch: (sun) =>
        [
          [-1, low],
          [1, low],
          [1, high],
          [-1, high],
        ].map(([k, z]) =>
          add(on((k! * glass.width) / 2, -CHEEK), scale(sun, -z! / Math.sin(sun.height))),
        ),
    });
  }

  const attic = atticOf(floor);
  for (const item of Object.values(floor.items)) {
    if (item.type !== ROOF_WINDOW) continue;
    const room = shapes.find(({ outer }) => contains(outer, item))?.room.id;
    const plane = attic?.over(item);
    if (!room || (attic && !plane)) continue;
    const rise = plane?.rise ?? { x: 0, y: 0 };
    const height = (p: Point) => (plane ? heightOn(plane, p) : item.elevation);
    const length = Math.hypot(1, rise.x, rise.y);
    const lean = Math.hypot(1, Math.hypot(rise.x, rise.y));
    const corners = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([x, y]) =>
      add(
        item,
        rotate({ x: (x! * item.width) / 2, y: (y! * item.depth) / 2 / lean }, item.rotation),
      ),
    );
    panes.push({
      room,
      // Well above the covering.
      eyes: [[add(item, scale(rise, -0.5 / length)), elevation + height(item) + 0.5 / length]],
      faces: (sun) => (Math.sin(sun.height) - dot(sun, rise)) / length > 0.1,
      patch: (sun) => corners.map((p) => add(p, scale(sun, -height(p) / Math.sin(sun.height)))),
    });
  }
  return panes;
}

/** Everything of the home that can be in front of the sun. */
function shadeOf(home: Home) {
  const walls = home.floors.flatMap((floor, i) => {
    const from = floorElevation(home, i);
    return Object.values(floor.walls).map((w: Wall) => ({
      a: floor.points[w.a]!,
      b: floor.points[w.b]!,
      from,
      to: from + w.height,
      attic: atticOf(floor),
    }));
  });
  const roof = roofOf(home);
  const top = floorElevation(home, home.floors.length - 1);
  const covers =
    roof.type === 'none'
      ? []
      : roofFaces(home.floors.at(-1)!, roof).filter((f) => f.kind === 'cover');

  return (eye: Point, height: number, sun: Sun): boolean => {
    const climb = Math.tan(sun.height);
    const d = unit(sun);
    for (const { a, b, from, to, attic } of walls) {
      const e = sub(b, a);
      const across = cross(d, e);
      if (Math.abs(across) < 1e-9) continue;
      const s = cross(sub(a, eye), e) / across;
      const t = cross(sub(a, eye), d) / across;
      if (s < 0.02 || t < 0 || t > 1) continue;
      const z = height + s * climb;
      const edge = attic ? Math.min(to, from + attic.height(lerp(a, b, t))) : to;
      if (z > from && z < edge) return true;
    }
    return covers.some((face) => hits(face, eye, height - top, d, climb));
  };
}

/** Whether a line from `eye` goes through a flat face of the roof. */
function hits({ corners, normal }: RoofFace, eye: Point, height: number, d: Point, climb: number) {
  const [nx, ny, nz] = normal;
  const towards = nx * d.x + ny * climb + nz * d.y;
  if (Math.abs(towards) < 1e-9) return false;
  const [x, y, z] = corners[0]!;
  const s = (nx * (x - eye.x) + ny * (y - height) + nz * (z - eye.y)) / towards;
  if (s < 0.02) return false;
  const p = add(eye, scale(d, s));
  return contains(
    corners.map(([cx, , cz]) => ({ x: cx, y: cz })),
    p,
  );
}

const shines = (pane: Pane, sun: Sun, shaded: ReturnType<typeof shadeOf>) =>
  sun.height > LOWEST &&
  pane.faces(sun) &&
  // At least half of it has to be in the sun.
  pane.eyes.filter(([p, z]) => !shaded(p, z, sun)).length * 2 >= pane.eyes.length;

export interface RoomSun {
  room: string;
  name: string;
  hours: number;
  /** From and to, in hours. */
  spans: [number, number][];
  /** Whether it has any glass to the outside at all. */
  windows: boolean;
}

/** When the sun shines into each room of a floor. */
export function roomSun(home: Home, floor: Design, site: Site, month: number): RoomSun[] {
  const panes = panesOf(home, floor);
  const shaded = shadeOf(home);
  const indoors = new Set(panes.map((p) => p.room));
  const times = Array.from({ length: Math.round(24 / STEP) }, (_, i) => (i + 0.5) * STEP);
  const suns = times
    .map((hour) => ({ hour, sun: sunAt(site, month, hour) }))
    .filter(({ sun }) => sun.height > LOWEST);
  return Object.values(floor.rooms).map(({ id, name }) => {
    const own = panes.filter((p) => p.room === id);
    const spans: [number, number][] = [];
    for (const { hour, sun } of suns) {
      if (!own.some((p) => shines(p, sun, shaded))) continue;
      const last = spans.at(-1);
      if (last && hour - last[1] < STEP) last[1] = hour + STEP / 2;
      else spans.push([hour - STEP / 2, hour + STEP / 2]);
    }
    const hours = spans.reduce((sum, [from, to]) => sum + to - from, 0);
    return { room: id, name, hours, spans, windows: indoors.has(id) };
  });
}

/** Where the sun falls on the floor at a moment, by room. Walls inside still have to cut it off. */
export function sunPatches(home: Home, floor: Design, sun: Sun): { room: string; area: Point[] }[] {
  if (sun.height <= LOWEST) return [];
  const shaded = shadeOf(home);
  return panesOf(home, floor)
    .filter((p) => shines(p, sun, shaded))
    .map((p) => ({ room: p.room, area: p.patch(sun) }));
}

/** When the sun rises and sets, or null when it does not. */
export function dayOf(site: Site, month: number): [number, number] | null {
  const up = (hour: number) => sunAt(site, month, hour).height > 0;
  if (!up(12) || up(0)) return null;
  let [low, high] = [0, 12];
  while (high - low > 1e-3) {
    const middle = (low + high) / 2;
    if (up(middle)) high = middle;
    else low = middle;
  }
  return [high, 24 - high];
}

export function formatHour(hour: number) {
  const minutes = Math.round(hour * 60);
  return new Date(2000, 0, 1, 0, minutes).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}
