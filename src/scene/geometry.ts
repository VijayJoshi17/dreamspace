import { useEffect, useMemo, type DependencyList } from 'react';
import { BufferGeometry, Float32BufferAttribute, ShapeUtils, Vector2, Vector3 } from 'three';
import { dot, leftOf, sub, unit } from '../model/geometry';
import { facets, type Attic } from '../model/attic';
import { clip, heightOn } from '../model/roof';
import type { WallOutline } from '../model/topology';
import type { Opening, Point } from '../model/types';

/** Material slots of a wall. */
export const WALL_LEFT = 0;
export const WALL_RIGHT = 1;
export const WALL_RIM = 2;

/** Collects flat faces into a geometry with one group per material. */
export class Builder {
  private groups: { positions: number[]; normals: number[]; uvs: number[] }[] = [];

  triangle(
    material: number,
    corners: Vector3[],
    uvs: [number, number][],
    normal: Vector3,
    /** The direction to light each corner from, for surfaces that look round. */
    smooth?: Vector3[],
  ) {
    const group = (this.groups[material] ??= { positions: [], normals: [], uvs: [] });
    const [a, b, c] = corners as [Vector3, Vector3, Vector3];
    const facing = b.clone().sub(a).cross(c.clone().sub(a)).dot(normal) >= 0;
    for (const i of facing ? [0, 1, 2] : [0, 2, 1]) {
      group.positions.push(...corners[i]!.toArray());
      group.normals.push(...(smooth?.[i] ?? normal).toArray());
      group.uvs.push(...uvs[i]!);
    }
  }

  quad(
    material: number,
    corners: Vector3[],
    uvs: [number, number][],
    normal: Vector3,
    smooth?: Vector3[],
  ) {
    for (const [i, j, k] of [
      [0, 1, 2],
      [0, 2, 3],
    ] as const) {
      this.triangle(
        material,
        [corners[i]!, corners[j]!, corners[k]!],
        [uvs[i]!, uvs[j]!, uvs[k]!],
        normal,
        smooth && [smooth[i]!, smooth[j]!, smooth[k]!],
      );
    }
  }

  polygon(material: number, rings: Point[][], height: number, up: boolean) {
    const flat = rings.flat();
    const [outer, ...holes] = rings.map((r) => r.map((p) => new Vector2(p.x, p.y)));
    const normal = new Vector3(0, up ? 1 : -1, 0);
    for (const face of ShapeUtils.triangulateShape(outer!, holes)) {
      const points = face.map((i) => flat[i]!);
      this.triangle(
        material,
        points.map((p) => new Vector3(p.x, height, p.y)),
        points.map((p) => [p.x, p.y]),
        normal,
      );
    }
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    const groups = Object.entries(this.groups);
    const all = (key: 'positions' | 'normals' | 'uvs') => groups.flatMap(([, g]) => g[key]);
    geometry.setAttribute('position', new Float32BufferAttribute(all('positions'), 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(all('normals'), 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(all('uvs'), 2));
    let start = 0;
    for (const [material, g] of groups) {
      const count = g.positions.length / 3;
      geometry.addGroup(start, count, Number(material));
      start += count;
    }
    return geometry;
  }
}

/** A flat horizontal surface, such as a floor or a ceiling. */
export function surfaceGeometry(rings: Point[][], height: number, up: boolean) {
  const builder = new Builder();
  builder.polygon(0, rings, height, up);
  return builder.build();
}

/** A ceiling that follows the roof where that is lower than `height`. */
export function ceilingGeometry(rings: Point[][], height: number, attic: Attic) {
  const builder = new Builder();
  const flat = rings.flat();
  const [outer, ...holes] = rings.map((r) => r.map((p) => new Vector2(p.x, p.y)));
  for (const face of ShapeUtils.triangulateShape(outer!, holes)) {
    for (const { polygon, plane } of facets(
      attic,
      face.map((i) => flat[i]!),
      height,
    )) {
      const normal = new Vector3(plane.rise.x, -1, plane.rise.y).normalize();
      for (let k = 2; k < polygon.length; k++) {
        const corners = [polygon[0]!, polygon[k - 1]!, polygon[k]!];
        builder.triangle(
          0,
          corners.map((p) => new Vector3(p.x, heightOn(plane, p), p.y)),
          corners.map((p) => [p.x, p.y]),
          normal,
        );
      }
    }
  }
  return builder.build();
}

type Hole = Pick<Opening, 'at' | 'width' | 'height' | 'sill'>;

/** A wall with mitred ends and a hole for each opening. Texture units are metres. */
export function wallGeometry(
  a: Point,
  b: Point,
  outline: WallOutline,
  height: number,
  openings: Hole[] = [],
  /** Whether the ends at `a` and `b` can be seen past the walls they meet. */
  ends: [boolean, boolean] = [true, true],
  /** Where the roof cuts it off: pairs of distance and height along a line. */
  cut?: (from: Point, to: Point) => [number, number][],
  /** For a piece of a curve: how far it turns at each end, and where it starts along it. */
  curve?: { turns: [number, number]; from: number },
): BufferGeometry {
  const builder = new Builder();
  const d = unit(sub(b, a));
  const left = leftOf(d);
  const at = (p: Point, y: number) => new Vector3(p.x, y, p.y);
  const along = (p: Point) => dot(sub(p, a), d);
  const half = dot(sub(outline.aLeft, a), left);
  /** Position `s` metres along the wall and `n` metres to its left. */
  const on = (s: number, n: number): Point => ({
    x: a.x + d.x * s + left.x * n,
    y: a.y + d.y * s + left.y * n,
  });
  const leftNormal = new Vector3(left.x, 0, left.y);
  const rightNormal = leftNormal.clone().negate();
  const forward = new Vector3(d.x, 0, d.y);
  const backward = forward.clone().negate();

  /** The upper edge of both faces, by position along the wall. */
  const edges = ([WALL_LEFT, WALL_RIGHT] as const).map((side) => {
    const n = side === WALL_LEFT ? half : -half;
    const [p, q] =
      side === WALL_LEFT ? [outline.aLeft, outline.bLeft] : [outline.aRight, outline.bRight];
    const [start, end] = [along(p), along(q)];
    if (!cut || end <= start) return [[start, height] as const, [end, height] as const];
    return cut(on(start, n), on(end, n)).map(([s, y]) => [start + s, y] as const);
  });
  const topAt = (side: 0 | 1, s: number) => {
    const line = edges[side]!;
    const i = line.findIndex(([t]) => t >= s);
    if (i <= 0) return (i === 0 ? line[0]! : line.at(-1)!)[1];
    const [[s0, y0], [s1, y1]] = [line[i - 1]!, line[i]!];
    return y0 + ((y1 - y0) * (s - s0)) / (s1 - s0);
  };

  const holes = openings.map((o) => ({
    from: o.at - o.width / 2,
    to: o.at + o.width / 2,
    bottom: o.sill,
    top: Math.min(o.sill + o.height, height),
  }));

  // Each face is a grid of rectangles around the holes.
  const levels = [...new Set([0, height, ...holes.flatMap((h) => [h.bottom, h.top])])].sort(
    (p, q) => p - q,
  );
  for (const [material, n, start, end, normal] of [
    [WALL_LEFT, half, outline.aLeft, outline.bLeft, leftNormal],
    [WALL_RIGHT, -half, outline.aRight, outline.bRight, rightNormal],
  ] as const) {
    const stops = [
      along(start),
      ...holes.flatMap((h) => [h.from, h.to]),
      ...(cut ? edges[material]!.slice(1, -1).map(([s]) => s) : []),
      along(end),
    ].sort((p, q) => p - q);
    const shift = curve?.from ?? 0;
    const [first, final] = [along(start), along(end)];
    const light = (s: number) => {
      const [p, q] = curve!.turns;
      const angle = p + ((q - p) * (s - first)) / Math.max(1e-6, final - first);
      return normal.clone().applyAxisAngle(new Vector3(0, -1, 0), angle);
    };
    const round = curve && (curve.turns[0] !== 0 || curve.turns[1] !== 0);
    for (let i = 1; i < stops.length; i++) {
      for (let j = 1; j < levels.length; j++) {
        const [s0, s1] = [stops[i - 1]!, stops[i]!];
        const [y0, y1] = [levels[j - 1]!, levels[j]!];
        const s = (s0 + s1) / 2;
        const y = (y0 + y1) / 2;
        if (holes.some((h) => s > h.from && s < h.to && y > h.bottom && y < h.top)) continue;
        if (cut) {
          const [t0, t1] = [topAt(material, s0), topAt(material, s1)];
          const face = clip(
            [
              { x: s0, y: y0 },
              { x: s1, y: y0 },
              { x: s1, y: y1 },
              { x: s0, y: y1 },
            ],
            (c) => c.y - (s1 > s0 ? t0 + ((t1 - t0) * (c.x - s0)) / (s1 - s0) : t0),
          );
          for (let k = 2; k < face.length; k++) {
            const corners = [face[0]!, face[k - 1]!, face[k]!];
            builder.triangle(
              material,
              corners.map((c) => at(on(c.x, n), c.y)),
              corners.map((c) => [c.x + shift, c.y]),
              normal,
              round ? corners.map((c) => light(c.x)) : undefined,
            );
          }
          continue;
        }
        builder.quad(
          material,
          [at(on(s0, n), y0), at(on(s1, n), y0), at(on(s1, n), y1), at(on(s0, n), y1)],
          [
            [s0 + shift, y0],
            [s1 + shift, y0],
            [s1 + shift, y1],
            [s0 + shift, y1],
          ],
          normal,
          round ? [light(s0), light(s1), light(s1), light(s0)] : undefined,
        );
      }
    }
  }

  // The inner surfaces of each hole.
  for (const h of holes) {
    for (const [s, normal] of [
      [h.from, forward],
      [h.to, backward],
    ] as const) {
      const top = Math.min(h.top, topAt(0, s), topAt(1, s));
      if (top <= h.bottom) continue;
      builder.quad(
        WALL_RIM,
        [
          at(on(s, half), h.bottom),
          at(on(s, -half), h.bottom),
          at(on(s, -half), top),
          at(on(s, half), top),
        ],
        [
          [0, h.bottom],
          [2 * half, h.bottom],
          [2 * half, top],
          [0, top],
        ],
        normal,
      );
    }
    for (const [y, up] of [
      [Math.max(h.bottom, 0.002), 1],
      [h.top, -1],
    ] as const) {
      if (up === -1 && h.top >= Math.min(height, topAt(0, h.from), topAt(0, h.to))) continue;
      builder.quad(
        WALL_RIM,
        [
          at(on(h.from, half), y),
          at(on(h.to, half), y),
          at(on(h.to, -half), y),
          at(on(h.from, -half), y),
        ],
        [
          [h.from, 0],
          [h.to, 0],
          [h.to, 2 * half],
          [h.from, 2 * half],
        ],
        new Vector3(0, up, 0),
      );
    }
  }

  const { aLeft, aRight, bLeft, bRight } = outline;
  if (cut) {
    const stops = edges.flat().map(([s]) => s);
    stops.sort((p, q) => p - q);
    /** On the edge of a face, which ends sooner or later than the other at a corner. */
    const rim = (side: 0 | 1, s: number) => {
      const t = Math.max(edges[side]![0]![0], Math.min(edges[side]!.at(-1)![0], s));
      return at(on(t, side === WALL_LEFT ? half : -half), topAt(side, t));
    };
    for (let i = 1; i < stops.length; i++) {
      const [s0, s1] = [stops[i - 1]!, stops[i]!];
      builder.quad(
        WALL_RIM,
        [rim(0, s0), rim(0, s1), rim(1, s1), rim(1, s0)],
        [
          [s0, 0],
          [s1, 0],
          [s1, 2 * half],
          [s0, 2 * half],
        ],
        new Vector3(0, 1, 0),
      );
    }
  } else {
    builder.polygon(WALL_RIM, [[a, aLeft, bLeft, b, bRight, aRight]], height, true);
  }
  for (const [p, q, towards] of [
    [aLeft, a, backward],
    [a, aRight, backward],
    [bLeft, b, forward],
    [b, bRight, forward],
  ] as const) {
    if (!ends[towards === backward ? 0 : 1]) continue;
    const edge = unit(sub(q, p));
    const normal = new Vector3(-edge.y, 0, edge.x);
    if (normal.dot(towards) < 0) normal.negate();
    const width = Math.hypot(q.x - p.x, q.y - p.y);
    const [topP, topQ] = [p, q].map((c) => {
      if (!cut) return height;
      if (c !== a && c !== b) return topAt(c === aLeft || c === bLeft ? 0 : 1, along(c));
      return (topAt(0, along(c)) + topAt(1, along(c))) / 2;
    }) as [number, number];
    builder.quad(
      WALL_RIM,
      [at(p, 0), at(q, 0), at(q, topQ), at(p, topP)],
      [
        [0, 0],
        [width, 0],
        [width, topQ],
        [0, topP],
      ],
      normal,
    );
  }
  return builder.build();
}

/** Builds a geometry and frees its GPU memory when it is replaced. */
export function useGeometry(create: () => BufferGeometry, deps: DependencyList) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const geometry = useMemo(create, deps);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return geometry;
}
