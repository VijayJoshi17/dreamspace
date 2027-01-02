import {
  add,
  bounds,
  contains,
  cross,
  distance,
  dot,
  leftOf,
  rotate,
  scale,
  sub,
  unit,
} from './geometry';
import { dormersOf, type Dormer } from './dormer';
import { runOf, type Run } from './curve';
import { floorHeight } from './home';
import { topology } from './topology';
import type { Design, Home, Item, Point, Roof, Slope } from './types';

export const DEFAULT_ROOF: Roof = {
  type: 'gable',
  pitch: 35,
  overhang: 0.4,
  finish: { material: 'roof-tiles' },
};

/** Thickness of the covering, measured straight up. */
const COVER = 0.16;
/** Walls this close to lining up are treated as if they did. */
const ALIGNED = 0.03;

/** Where walls end inside the structure of the roof, out of sight above a sloped ceiling. */
export const LIFT = 0.06;

/** A plane that rises from the outside of a wall. */
interface Rise {
  from: Point;
  inwards: Point;
}

/** A convex area under one simple roof: the lowest of its planes. */
interface Part {
  outline: Point[];
  rises: Rise[];
}

export interface RoofFace {
  kind: 'cover' | 'trim' | 'gable';
  /** Flat and convex. The second number is the height. */
  corners: [number, number, number][];
  normal: [number, number, number];
  /** Texture position of each corner in metres. */
  uvs: [number, number][];
  /** Openings for roof windows. */
  holes?: Pick<RoofFace, 'corners' | 'uvs'>[];
}

/** The walls around the outside, and how thick they are. */
function outside(design: Design) {
  const { sides } = topology(design);
  const walls = Object.values(design.walls).filter(
    ({ id }) => (sides[id]!.left === undefined) !== (sides[id]!.right === undefined),
  );
  return {
    walls,
    edges: [...new Set(walls.map((w) => runOf(design, w.id)!))].flatMap((run) =>
      roofEdges(run, sides[run.walls[0]!.id]!.left === undefined),
    ),
    thickness: Math.max(0, ...walls.map((w) => w.thickness)),
  };
}

/** A roof goes straight over a curve, and reaches over it where that is outside. */
function roofEdges({ a, b, bend }: Run, outsideOnLeft: boolean): (readonly [Point, Point])[] {
  if (bend === 0 || bend > 0 !== outsideOnLeft) return [[a, b]];
  const out = scale(leftOf(unit(sub(b, a))), bend);
  const [p, q] = [add(a, out), add(b, out)];
  return [
    [a, p],
    [p, q],
    [q, b],
  ];
}

/** Divides the home into areas that each get a simple roof, grown by `margin`. */
function roofParts(design: Design, { type, turn = 0 }: Shape, margin: number): Part[] {
  const { edges } = outside(design);
  if (edges.length < 3) return [];
  const [a, b] = edges.reduce((best, e) => (distance(...e) > distance(...best) ? e : best));
  // Whichever wall is the longest, the sides keep their order.
  const quarter = Math.PI / 2;
  const turned = Math.atan2(b.y - a.y, b.x - a.x);
  const angle = turned - Math.round(turned / quarter) * quarter;
  const local = edges.map(([p, q]) => [rotate(p, -angle), rotate(q, -angle)] as const);
  /** The sides of a rectangle, clockwise from the top, as planes that rise from them. */
  const risesOf = ({ minX, minY, maxX, maxY }: Box): Rise[] =>
    [
      { from: { x: minX - margin, y: minY - margin }, inwards: { x: 0, y: 1 } },
      { from: { x: maxX + margin, y: minY - margin }, inwards: { x: -1, y: 0 } },
      { from: { x: maxX + margin, y: maxY + margin }, inwards: { x: 0, y: -1 } },
      { from: { x: minX - margin, y: maxY + margin }, inwards: { x: 1, y: 0 } },
    ].map((r) => ({ from: rotate(r.from, angle), inwards: rotate(r.inwards, angle) }));
  // A single slope goes over the whole home.
  const single = type === 'shed' && [risesOf(bounds(local.flat())!)[turn]!];
  const square = local.every(
    ([p, q]) => Math.min(Math.abs(p.x - q.x), Math.abs(p.y - q.y)) < ALIGNED,
  );
  if (!square) {
    // Anything else gets one roof over the whole of it, sloping on all sides.
    const outline = grow(convexHull(edges.flat()), margin);
    const rises = outline.map((from, i) => {
      const along = unit(sub(outline[(i + 1) % outline.length]!, from));
      return { from, inwards: scale(leftOf(along), -1) };
    });
    return [{ outline, rises: single || rises }];
  }
  return largestRectangles(local).map((box) => {
    const rises = risesOf(box);
    const along = box.maxX - box.minX >= box.maxY - box.minY !== (turn % 2 === 1);
    return {
      outline: rises.map((r) => r.from),
      rises: single || (type === 'hip' ? rises : rises.filter((_, i) => (i % 2 === 0) === along)),
    };
  });
}

type Shape = Pick<Roof, 'type' | 'turn'>;
type Box = NonNullable<ReturnType<typeof bounds>>;

/**
 * All rectangles inside an outline with square corners that cannot be made any
 * larger. Together they cover it, and roofs over each of them meet in the right
 * valleys by themselves.
 */
function largestRectangles(edges: (readonly [Point, Point])[]) {
  const stops = (values: number[]) =>
    values.sort((p, q) => p - q).filter((v, i, all) => i === 0 || v - all[i - 1]! > ALIGNED);
  const xs = stops(edges.flat().map((p) => p.x));
  const ys = stops(edges.flat().map((p) => p.y));
  const filled = xs.slice(1).map((x1, i) =>
    ys.slice(1).map((y1, j) => {
      const p = { x: (xs[i]! + x1) / 2, y: (ys[j]! + y1) / 2 };
      const crossings = edges.filter(
        ([a, b]) =>
          a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x,
      );
      return crossings.length % 2 === 1;
    }),
  );
  const found: { i0: number; i1: number; j0: number; j1: number }[] = [];
  // For every range of columns, the unbroken runs of rows they all share.
  for (let i0 = 0; i0 < filled.length; i0++) {
    const shared = ys.slice(1).map(() => true);
    for (let i1 = i0; i1 < filled.length; i1++) {
      shared.forEach((s, j) => (shared[j] = s && filled[i1]![j]!));
      for (let j0 = 0; j0 < shared.length; j0++) {
        if (!shared[j0] || shared[j0 - 1]) continue;
        let j1 = j0;
        while (shared[j1 + 1]) j1++;
        found.push({ i0, i1, j0, j1 });
      }
    }
  }
  return found
    .filter(
      (r) =>
        !found.some((o) => o !== r && o.i0 <= r.i0 && o.i1 >= r.i1 && o.j0 <= r.j0 && o.j1 >= r.j1),
    )
    .map((r) => ({
      minX: xs[r.i0]!,
      maxX: xs[r.i1 + 1]!,
      minY: ys[r.j0]!,
      maxY: ys[r.j1 + 1]!,
    }));
}

/** The corners of the smallest convex outline, clockwise on the plan. */
function convexHull(points: Point[]): Point[] {
  const sorted = [...points].sort((p, q) => p.x - q.x || p.y - q.y);
  const half = (list: Point[]) => {
    const chain: Point[] = [];
    for (const p of list) {
      while (
        chain.length > 1 &&
        cross(sub(chain.at(-1)!, chain.at(-2)!), sub(p, chain.at(-1)!)) <= 1e-9
      ) {
        chain.pop();
      }
      chain.push(p);
    }
    return chain.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.reverse())];
}

/** Moves every edge of a clockwise convex outline outwards. */
function grow(outline: Point[], margin: number): Point[] {
  const n = outline.length;
  return outline.map((p, i) => {
    const before = leftOf(unit(sub(p, outline[(i + n - 1) % n]!)));
    const after = leftOf(unit(sub(outline[(i + 1) % n]!, p)));
    return add(p, scale(add(before, after), margin / (1 + dot(before, after))));
  });
}

/** The part of a convex polygon where `value` is not positive. `value` must be linear. */
export function clip(polygon: Point[], value: (p: Point) => number): Point[] {
  return polygon.flatMap((p, i) => {
    const q = polygon[(i + 1) % polygon.length]!;
    const [v, w] = [value(p), value(q)];
    const kept = v <= 1e-9 ? [p] : [];
    if ((v < -1e-9 && w > 1e-9) || (v > 1e-9 && w < -1e-9)) {
      kept.push(add(p, scale(sub(q, p), v / (v - w))));
    }
    return kept;
  });
}

/** The roof of a home, which has the shape of the ceilings where those slope. */
export function roofOf(home: Home): Roof {
  const roof = home.roof ?? DEFAULT_ROOF;
  const slope = home.floors.at(-1)?.slope;
  return slope ? { ...roof, type: slope.type, pitch: slope.pitch, turn: slope.turn } : roof;
}

/** A height that changes evenly across the plan. */
export interface Plane {
  /** Uphill, as steep as it is. */
  rise: Point;
  /** Height at the origin of the plan. */
  base: number;
}
export const heightOn = ({ rise, base }: Plane, p: Point) => base + dot(rise, p);

/** The lower surfaces of a roof, by the area they are over. */
export function roofPlanes(design: Design, slope: Slope): { outline: Point[]; planes: Plane[] }[] {
  const { thickness } = outside(design);
  const steep = Math.tan((slope.pitch * Math.PI) / 180);
  return roofParts(design, slope, thickness / 2).map(({ outline, rises }) => ({
    outline,
    planes: rises.map(({ from, inwards }) => ({
      rise: scale(inwards, steep),
      // It has to be as high as the ceiling on the inside of the wall.
      base: slope.knee - steep * thickness - steep * dot(from, inwards),
    })),
  }));
}

/** Everything to draw for a roof on top of a floor, from the floor's surface up. */
export function roofFaces(design: Design, roof: Roof): RoofFace[] {
  const { thickness } = outside(design);
  const top = floorHeight(design);
  const margin = thickness / 2 + roof.overhang;
  const flat = roof.type === 'flat';
  const slope = flat ? 0 : Math.tan((roof.pitch * Math.PI) / 180);
  const eaves = design.slope ? design.slope.knee - slope * thickness + LIFT : top;
  const windows = Object.values(design.items).filter((i) => i.type === ROOF_WINDOW);
  const dormers = dormersOf(design);
  const faces: RoofFace[] = [];
  const curved = outside(design).walls.some((w) => w.curve);

  for (const { outline, rises } of roofParts(design, roof, margin)) {
    const lines = outline.map((from, i) => {
      const along = unit(sub(outline[(i + 1) % outline.length]!, from));
      const inwards = scale(leftOf(along), -1);
      return { from, along, inwards, depth: (p: Point) => dot(sub(p, from), inwards) };
    });
    const sloping = rises.map(({ from, inwards }) => ({
      from,
      inwards,
      along: leftOf(inwards),
      depth: (p: Point) => dot(sub(p, from), inwards),
    }));
    const lowest = (p: Point) => Math.min(...sloping.map((l) => l.depth(p)));
    const under = (p: Point) => eaves + slope * (lowest(p) - roof.overhang);

    for (const line of flat ? sloping.slice(0, 1) : sloping) {
      const area = flat
        ? outline
        : sloping.reduce(
            (rest, other) =>
              other === line ? rest : clip(rest, (p) => line.depth(p) - other.depth(p)),
            outline,
          );
      if (area.length < 3) continue;
      const height = (p: Point) => eaves + slope * (line.depth(p) - roof.overhang);
      const stretch = Math.hypot(1, slope);
      const uv = (p: Point): [number, number] => [
        dot(sub(p, line.from), line.along),
        line.depth(p) * stretch,
      ];
      const surface = (points: Point[], up: number) => ({
        corners: points.map((p): [number, number, number] => [p.x, height(p) + up, p.y]),
        uvs: points.map(uv),
      });
      /** Where windows go through the surface this far above the ceiling. */
      const opened = dormers
        .filter((d) => contains(area, d.item))
        // The roof is open up to where the dormer's own roof meets it.
        .map((d) =>
          d.planes.reduce(
            (rest, plane) => clip(rest, (p) => height(p) - heightOn(plane, p)),
            d.outline,
          ),
        );
      const holes = (up: number) => [
        ...opened
          .filter((hole) => hole.length > 2 && hole.every((p) => contains(area, p)))
          .map((hole) => surface(hole, up)),
        ...windows
          .map((w) => windowHole(w, slope, design.slope ? up + LIFT : up))
          .filter((hole) => hole.every((p) => contains(area, p)))
          .map((hole) => surface(hole, up)),
      ];
      const normal: RoofFace['normal'] = [
        (-line.inwards.x * slope) / stretch,
        1 / stretch,
        (-line.inwards.y * slope) / stretch,
      ];
      faces.push(
        { kind: 'cover', ...surface(area, COVER), normal, holes: holes(COVER) },
        {
          kind: 'trim',
          ...surface(area, 0),
          normal: [-normal[0], -normal[1], -normal[2]],
          holes: holes(0),
        },
      );
      for (const d of dormers) {
        if (contains(area, d.item)) faces.push(...dormerRoof(d, (p) => height(p) + COVER));
      }
      area.forEach((p, i) => {
        const q = area[(i + 1) % area.length]!;
        const edge = lines.find((l) => Math.max(Math.abs(l.depth(p)), Math.abs(l.depth(q))) < 1e-6);
        if (!edge) return;
        const width = distance(p, q);
        faces.push({
          kind: 'trim',
          corners: [
            [p.x, height(p), p.y],
            [q.x, height(q), q.y],
            [q.x, height(q) + COVER, q.y],
            [p.x, height(p) + COVER, p.y],
          ],
          normal: [-edge.inwards.x, 0, -edge.inwards.y],
          uvs: [
            [0, 0],
            [width, 0],
            [width, COVER],
            [0, COVER],
          ],
        });
      });
    }
    if (flat) continue;

    if (curved) {
      // The roof goes past the walls of a curve, which would show its inside.
      const inner = lines.reduce(
        (rest, l) => clip(rest, (p) => roof.overhang - l.depth(p)),
        outline,
      );
      const under = sloping.reduce(
        (rest, l) => clip(rest, (p) => top - eaves - slope * (l.depth(p) - roof.overhang)),
        inner,
      );
      if (under.length > 2) {
        faces.push({
          kind: 'trim',
          corners: under.map((p) => [p.x, top + 0.005, p.y]),
          normal: [0, -1, 0],
          uvs: under.map((p) => [p.x, p.y]),
        });
      }
    }

    // Where the roof is higher than the walls, gables continue them, in line
    // with their outer surface.
    lines.forEach((line, i) => {
      const width = distance(line.from, outline[(i + 1) % outline.length]!) - 2 * roof.overhang;
      const at = (s: number) =>
        add(
          line.from,
          add(scale(line.along, roof.overhang + s), scale(line.inwards, roof.overhang)),
        );
      // A tall sheet, cut off by the roof and by the top of the wall.
      const high = top + slope * width + 100;
      const gable = sloping.reduce(
        (rest, l) => clip(rest, (c) => c.y - (eaves + slope * (l.depth(at(c.x)) - roof.overhang))),
        [
          { x: 0, y: top },
          { x: width, y: top },
          { x: width, y: high },
          { x: 0, y: high },
        ],
      );
      if (gable.length < 3 || under(at(width / 2)) < top + 0.001) return;
      faces.push({
        kind: 'gable',
        corners: gable.map(({ x, y }) => [at(x).x, y, at(x).y]),
        normal: [-line.inwards.x, 0, -line.inwards.y],
        uvs: gable.map(({ x, y }) => [x, y - top]),
      });
    });
  }
  return faces;
}

/** The roof of a dormer, as far as it is above the roof it stands on. */
function dormerRoof({ cover, planes }: Dormer, roof: (p: Point) => number): RoofFace[] {
  return planes.flatMap((plane) => {
    const height = (p: Point) => heightOn(plane, p);
    const area = planes.reduce(
      (rest, other) => (other === plane ? rest : clip(rest, (p) => height(p) - heightOn(other, p))),
      clip(cover, (p) => roof(p) - height(p) - COVER),
    );
    if (area.length < 3) return [];
    const steep = Math.hypot(plane.rise.x, plane.rise.y);
    const uphill = unit(plane.rise);
    const along = leftOf(uphill);
    const length = Math.hypot(1, steep);
    const surface = (up: number) => ({
      corners: area.map((p): [number, number, number] => [p.x, height(p) + up, p.y]),
      uvs: area.map((p): [number, number] => [dot(p, along), dot(p, uphill) * length]),
    });
    const normal: RoofFace['normal'] = [-plane.rise.x / length, 1 / length, -plane.rise.y / length];
    const faces: RoofFace[] = [
      { kind: 'cover', ...surface(COVER), normal },
      { kind: 'trim', ...surface(0.004), normal: [-normal[0], -normal[1], -normal[2]] },
    ];
    cover.forEach((a, i) => {
      const d = unit(sub(cover[(i + 1) % cover.length]!, a));
      const out = leftOf(d);
      const on = (p: Point) => Math.abs(dot(sub(p, a), out)) < 1e-6;
      area.forEach((p, k) => {
        const q = area[(k + 1) % area.length]!;
        if (!on(p) || !on(q)) return;
        const width = distance(p, q);
        faces.push({
          kind: 'trim',
          corners: [
            [p.x, height(p), p.y],
            [q.x, height(q), q.y],
            [q.x, height(q) + COVER, q.y],
            [p.x, height(p) + COVER, p.y],
          ],
          normal: [out.x, 0, out.y],
          uvs: [
            [0, 0],
            [width, 0],
            [width, COVER],
            [0, COVER],
          ],
        });
      });
    });
    return faces;
  });
}

/** The type of item that makes an opening in the roof. */
export const ROOF_WINDOW = 'roof-window';

/**
 * The opening for a roof window on the plan, in a surface this far straight
 * above the ceiling. Windows lie in the slope with their front downhill.
 */
export function windowHole(window: Item, slope: number, up = 0): Point[] {
  const angle = Math.atan(slope);
  const [w, d] = [window.width / 2 - 0.03, (window.depth / 2 - 0.03) * Math.cos(angle)];
  // The window leans, so higher up it is further downhill.
  const shift = up * Math.cos(angle) * Math.sin(angle);
  return [
    { x: -w, y: -d + shift },
    { x: w, y: -d + shift },
    { x: w, y: d + shift },
    { x: -w, y: d + shift },
  ].map((p) => add(window, rotate(p, window.rotation)));
}

/** The surface to be covered, in square metres. */
export function roofArea(design: Design, roof: Roof): number {
  const parts = roofParts(design, roof, outside(design).thickness / 2 + roof.overhang);
  const box = bounds(parts.flatMap((p) => p.outline));
  if (!box) return 0;
  // Parts overlap, so count slices that are in any of them.
  const slices = 400;
  const step = (box.maxY - box.minY) / slices;
  let plan = 0;
  for (let i = 0; i < slices; i++) {
    const y = box.minY + step * (i + 0.5);
    const spans = parts
      .flatMap(({ outline }) => {
        const xs = outline.flatMap((p, k) => {
          const q = outline[(k + 1) % outline.length]!;
          return p.y > y === q.y > y ? [] : [p.x + ((q.x - p.x) * (y - p.y)) / (q.y - p.y)];
        });
        return xs.length < 2 ? [] : [[Math.min(...xs), Math.max(...xs)] as const];
      })
      .sort((p, q) => p[0] - q[0]);
    let reached = -Infinity;
    for (const [from, to] of spans) {
      plan += Math.max(0, to - Math.max(from, reached)) * step;
      reached = Math.max(reached, to);
    }
  }
  return roof.type === 'flat' ? plan : plan / Math.cos((roof.pitch * Math.PI) / 180);
}

/** What the outside of the home is finished with, for the gables. */
export function outsideFinish(design: Design) {
  const { sides } = topology(design);
  const [longest] = outside(design).walls.sort(
    (v, w) =>
      distance(design.points[w.a]!, design.points[w.b]!) -
      distance(design.points[v.a]!, design.points[v.b]!),
  );
  return longest && (sides[longest.id]!.left === undefined ? longest.left : longest.right);
}
