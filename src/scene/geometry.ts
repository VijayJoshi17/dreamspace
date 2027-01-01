import { useEffect, useMemo, type DependencyList } from 'react';
import { BufferGeometry, Float32BufferAttribute, ShapeUtils, Vector2, Vector3 } from 'three';
import { dot, leftOf, sub, unit } from '../model/geometry';
import type { WallOutline } from '../model/topology';
import type { Opening, Point } from '../model/types';

/** Material slots of a wall. */
export const WALL_LEFT = 0;
export const WALL_RIGHT = 1;
export const WALL_RIM = 2;

/** Collects flat faces into a geometry with one group per material. */
export class Builder {
  private groups: { positions: number[]; normals: number[]; uvs: number[] }[] = [];

  triangle(material: number, corners: Vector3[], uvs: [number, number][], normal: Vector3) {
    const group = (this.groups[material] ??= { positions: [], normals: [], uvs: [] });
    const [a, b, c] = corners as [Vector3, Vector3, Vector3];
    const facing = b.clone().sub(a).cross(c.clone().sub(a)).dot(normal) >= 0;
    for (const i of facing ? [0, 1, 2] : [0, 2, 1]) {
      group.positions.push(...corners[i]!.toArray());
      group.normals.push(...normal.toArray());
      group.uvs.push(...uvs[i]!);
    }
  }

  quad(material: number, corners: Vector3[], uvs: [number, number][], normal: Vector3) {
    for (const [i, j, k] of [
      [0, 1, 2],
      [0, 2, 3],
    ] as const) {
      this.triangle(
        material,
        [corners[i]!, corners[j]!, corners[k]!],
        [uvs[i]!, uvs[j]!, uvs[k]!],
        normal,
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
    const stops = [along(start), ...holes.flatMap((h) => [h.from, h.to]), along(end)].sort(
      (p, q) => p - q,
    );
    for (let i = 1; i < stops.length; i++) {
      for (let j = 1; j < levels.length; j++) {
        const [s0, s1] = [stops[i - 1]!, stops[i]!];
        const [y0, y1] = [levels[j - 1]!, levels[j]!];
        const s = (s0 + s1) / 2;
        const y = (y0 + y1) / 2;
        if (holes.some((h) => s > h.from && s < h.to && y > h.bottom && y < h.top)) continue;
        builder.quad(
          material,
          [at(on(s0, n), y0), at(on(s1, n), y0), at(on(s1, n), y1), at(on(s0, n), y1)],
          [
            [s0, y0],
            [s1, y0],
            [s1, y1],
            [s0, y1],
          ],
          normal,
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
      builder.quad(
        WALL_RIM,
        [
          at(on(s, half), h.bottom),
          at(on(s, -half), h.bottom),
          at(on(s, -half), h.top),
          at(on(s, half), h.top),
        ],
        [
          [0, h.bottom],
          [2 * half, h.bottom],
          [2 * half, h.top],
          [0, h.top],
        ],
        normal,
      );
    }
    for (const [y, up] of [
      [Math.max(h.bottom, 0.002), 1],
      [h.top, -1],
    ] as const) {
      if (up === -1 && h.top >= height) continue;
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
  builder.polygon(WALL_RIM, [[a, aLeft, bLeft, b, bRight, aRight]], height, true);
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
    builder.quad(
      WALL_RIM,
      [at(p, 0), at(q, 0), at(q, height), at(p, height)],
      [
        [0, 0],
        [width, 0],
        [width, height],
        [0, height],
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
