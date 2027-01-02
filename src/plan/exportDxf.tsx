import type { ReactNode } from 'react';
import { isElectrical } from '../catalog/electrical';
import { itemType } from '../catalog/furniture';
import { gardenItems } from '../catalog/garden';
import { footprint } from '../catalog/placing';
import { planSymbol } from '../catalog/symbol';
import { wholeWalls } from '../model/curve';
import { areaOutline } from '../model/garden';
import {
  add,
  bounds,
  distance,
  labelPoint,
  leftOf,
  lerp,
  scale,
  sub,
  unit,
} from '../model/geometry';
import { floorArea, roomShapes, wallPolygon } from '../model/topology';
import type { Design, Home, Item, Point } from '../model/types';
import { formatArea, formatLength, type Units } from '../model/units';
import { pathLines, svgShapes, writeDxf, type Drawn, type Dxf, type Shape } from './dxf';
import { PlanItem } from './PlanItem';
import { PlanOpening } from './PlanOpening';
import { PlanCircuits } from './PlanSymbol';

/** Layers with their colour numbers in CAD programs. */
const LAYERS = {
  WALLS: 7,
  DOORS: 30,
  WINDOWS: 5,
  STAIRS: 8,
  FURNITURE: 8,
  KITCHEN: 34,
  SANITARY: 4,
  ELECTRICAL: 1,
  GARDEN: 3,
  ROOMS: 7,
  DIMENSIONS: 9,
  NOTES: 6,
};
type Layer = keyof typeof LAYERS;

/** Space between floors that are drawn next to each other, in metres. */
const APART = 3;

function layerOf(item: Item): Layer {
  const type = itemType(item.type)!;
  if (type.category === 'Bathroom') return 'SANITARY';
  if (type.category === 'Kitchen') return 'KITCHEN';
  if (type.category === 'Outdoor') return 'GARDEN';
  return type.id.includes('stair') ? 'STAIRS' : 'FURNITURE';
}

/** The surfaces of the walls, open where the doors and windows are. */
export function wallLines(design: Design): Point[][] {
  const walls = Object.values(design.walls);
  const lines: Point[][] = [];
  const ends: [Point, Point][] = [];
  for (const wall of walls) {
    const [a, aLeft, bLeft, b, bRight, aRight] = wallPolygon(design, wall) as [
      Point,
      Point,
      Point,
      Point,
      Point,
      Point,
    ];
    ends.push([a, aLeft], [a, aRight], [b, bLeft], [b, bRight]);
    const d = unit(sub(b, a));
    const along = (p: Point) => (p.x - a.x) * d.x + (p.y - a.y) * d.y;
    const gaps = Object.values(design.openings)
      .filter((o) => o.wall === wall.id)
      .map((o) => [o.at - o.width / 2, o.at + o.width / 2] as const)
      .sort((p, q) => p[0] - q[0]);
    for (const [from, to] of [
      [aLeft, bLeft],
      [aRight, bRight],
    ] as const) {
      const at = (s: number) => lerp(from, to, (s - along(from)) / (along(to) - along(from)));
      let start = from;
      for (const [s, e] of gaps) {
        lines.push([start, at(s)]);
        start = at(e);
      }
      lines.push([start, to]);
    }
    const side = scale(leftOf(d), wall.thickness / 2);
    for (const s of gaps.flat()) {
      const p = add(a, scale(d, s));
      lines.push([add(p, side), sub(p, side)]);
    }
  }
  // Where walls meet, the line between them is not there.
  for (const [i, [p, q]] of ends.entries()) {
    const shared = ends.some(
      ([r, s], j) => i !== j && distance(p, r) < 1e-6 && distance(q, s) < 1e-4,
    );
    if (!shared) lines.push([p, q]);
  }
  return lines.filter(([p, q]) => distance(p!, q!) > 1e-4);
}

/** The parts of a line outside a convex outline. */
function outside(p: Point, q: Point, ring: Point[]): [Point, Point][] {
  let [from, to] = [0, 1];
  for (const [i, a] of ring.entries()) {
    const b = ring[(i + 1) % ring.length]!;
    // How far to the inner side of this edge.
    const inner = (r: Point) => (b.x - a.x) * (r.y - a.y) - (b.y - a.y) * (r.x - a.x);
    const [s, e] = [inner(p), inner(q)];
    if (s <= 1e-7 && e <= 1e-7) return [[p, q]];
    if (s < 0) from = Math.max(from, s / (s - e));
    if (e < 0) to = Math.min(to, s / (s - e));
  }
  if (to - from < 1e-6) return [[p, q]];
  const pieces: [Point, Point][] = [];
  if (from > 1e-6) pieces.push([p, lerp(p, q, from)]);
  if (to < 1 - 1e-6) pieces.push([lerp(p, q, to), q]);
  return pieces;
}

/** A piece of furniture from above, without the lines that something higher up hides. */
export function itemLines(item: Item): Shape[] {
  const rings = planSymbol(itemType(item.type)!, item.width, item.depth, item.height).map(
    ({ d }) => pathLines(d)[0]!.points,
  );
  return rings.flatMap((ring, i): Shape[] => {
    const higher = rings.slice(i + 1);
    const edges = ring.map((p, k): [Point, Point] => [p, ring[(k + 1) % ring.length]!]);
    const seen = higher.reduce<[Point, Point][]>(
      (left, other) => left.flatMap(([p, q]) => outside(p, q, other)),
      edges,
    );
    if (seen.length === edges.length && seen.every(([p], k) => p === edges[k]![0])) {
      return [{ kind: 'line', points: ring.map(({ x, y }) => ({ x, y })), closed: true }];
    }
    return seen
      .filter(([p, q]) => distance(p, q) > 1e-3)
      .map((points) => ({ kind: 'line', points }));
  });
}

/** All floors of a home next to each other, for the programs of architects and builders. */
export function homeDxf(home: Home, units: Units): Uint8Array<ArrayBuffer> {
  const dxf: Dxf = { layers: LAYERS, blocks: new Map(), shapes: [] };
  const names = new Map<string, string>();

  /** One block for all pieces of the same kind and size. */
  const blockOf = (item: Item) => {
    const key = [item.type, item.width, item.depth, item.height].join();
    let name = names.get(key);
    if (!name) {
      const base = item.type
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '_')
        .slice(0, 24);
      name = `${base}_${names.size + 1}`;
      names.set(key, name);
      dxf.blocks.set(
        name,
        itemLines(item).map((s) => ({ ...s, layer: '0' })),
      );
    }
    return name;
  };

  let right = 0;
  for (const [i, floor] of home.floors.entries()) {
    const garden = gardenItems(floor).map(({ item }) => item);
    const items = [...garden, ...Object.values(floor.items)].filter((it) => itemType(it.type));
    const box = bounds([
      ...Object.values(floor.points),
      ...items.flatMap(footprint),
      ...Object.values(floor.areas).flatMap(areaOutline),
    ]);
    if (!box) continue;
    const shift = { x: i === 0 ? 0 : right + APART - box.minX, y: 0 };
    right = box.maxX + shift.x;

    const draw = (layer: Layer, ...shapes: Shape[]) => {
      for (const shape of shapes) {
        const moved: Shape =
          shape.kind === 'line'
            ? { ...shape, points: shape.points.map((p) => ({ ...p, ...add(p, shift) })) }
            : { ...shape, at: add(shape.at, shift) };
        dxf.shapes.push({ ...moved, layer } as Drawn);
      }
    };
    const line = (points: Point[], closed = false): Shape => ({ kind: 'line', points, closed });
    const text = (at: Point, value: string, size: number, angle = 0): Shape => ({
      kind: 'text',
      at,
      text: value,
      size,
      angle,
    });
    /** Draws something the way the plan does. */
    const copy = (layer: Layer, drawing: ReactNode, leaveOut?: string) =>
      draw(
        layer,
        ...svgShapes(drawing, ({ type, props }) =>
          Boolean(leaveOut && (type === leaveOut || props.className === leaveOut)),
        ),
      );

    for (const area of Object.values(floor.areas)) draw('GARDEN', line(areaOutline(area), true));
    for (const points of wallLines(floor)) draw('WALLS', line(points));
    for (const o of Object.values(floor.openings)) {
      const window = o.kind === 'window';
      copy(
        window ? 'WINDOWS' : 'DOORS',
        <PlanOpening design={floor} opening={o} className="" />,
        window ? undefined : 'rect',
      );
    }
    for (const item of items) {
      if (isElectrical(item)) copy('ELECTRICAL', <PlanItem item={item} className="" />, 'spot');
      else if (itemType(item.type)!.mount === 'roof') {
        copy('WINDOWS', <PlanItem item={item} className="" />, 'footprint');
      } else {
        draw(layerOf(item), { kind: 'block', name: blockOf(item), at: item, angle: item.rotation });
      }
    }
    copy('ELECTRICAL', <PlanCircuits design={floor} />);

    for (const { room, face, outer, holes } of roomShapes(floor)) {
      const p = labelPoint(outer, holes);
      draw('ROOMS', text({ x: p.x, y: p.y - 0.11 }, room.name, 0.15));
      draw(
        'ROOMS',
        text({ x: p.x, y: p.y + 0.13 }, formatArea(floorArea(floor, face), units), 0.12),
      );
    }
    for (const { walls, a, b, bend, length } of wholeWalls(floor)) {
      if (distance(a, b) < 0.6) continue;
      let angle = Math.atan2(b.y - a.y, b.x - a.x);
      const flip = angle > Math.PI / 2 - 0.01 || angle < -Math.PI / 2 - 0.01;
      if (flip) angle += Math.PI;
      const left = leftOf(unit(sub(b, a)));
      const out = bend + (walls[0]!.thickness / 2 + 0.14) * (flip ? -1 : 1);
      const at = add(lerp(a, b, 0.5), scale(left, out));
      draw('DIMENSIONS', text(at, formatLength(length, units), 0.12, angle));
    }
    for (const note of Object.values(floor.notes)) {
      if (note.kind === 'label') draw('NOTES', text(note, note.text, note.size * 0.72));
      else {
        draw('NOTES', line([note.a, note.b]));
        const middle = add(lerp(note.a, note.b, 0.5), { x: 0, y: -0.12 });
        draw('NOTES', text(middle, formatLength(distance(note.a, note.b), units), 0.12));
      }
    }
    const title = { x: (box.minX + box.maxX) / 2, y: box.maxY + 1 };
    draw('NOTES', text(title, floor.name, 0.3));
  }
  return writeDxf(dxf, units === 'imperial' ? 1000 / 25.4 : 1000);
}
