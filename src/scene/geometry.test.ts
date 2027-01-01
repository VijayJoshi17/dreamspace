import { Mesh, MeshBasicMaterial, Raycaster, Vector3, type BufferGeometry } from 'three';
import { describe, expect, test } from 'vitest';
import { addRectangle, emptyDesign } from '../model/operations';
import { topology } from '../model/topology';
import { surfaceGeometry, WALL_LEFT, WALL_RIGHT, wallGeometry } from './geometry';

/** Total area of the triangles using a material. */
function area(geometry: BufferGeometry, material: number) {
  const position = geometry.getAttribute('position');
  let sum = 0;
  for (const g of geometry.groups.filter((g) => g.materialIndex === material)) {
    for (let i = g.start; i < g.start + g.count; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => new Vector3().fromBufferAttribute(position, i + k));
      sum += b!.sub(a!).cross(c!.sub(a!)).length() / 2;
    }
  }
  return sum;
}

const design = addRectangle(emptyDesign(), { x: 0, y: 0 }, { x: 4, y: 3 });
const { outlines, sides } = topology(design);
const wall = Object.values(design.walls)[0]!;
const [a, b] = [design.points[wall.a]!, design.points[wall.b]!];
const length = Math.hypot(a.x - b.x, a.y - b.y);

describe('walls', () => {
  test('the inner face is shorter than the outer one at mitred corners', () => {
    const g = wallGeometry(a, b, outlines[wall.id]!, 2.5);
    const inner = sides[wall.id]!.left === undefined ? WALL_RIGHT : WALL_LEFT;
    const outer = inner === WALL_LEFT ? WALL_RIGHT : WALL_LEFT;
    expect(area(g, inner)).toBeCloseTo((length - 0.15) * 2.5);
    expect(area(g, outer)).toBeCloseTo((length + 0.15) * 2.5);
  });

  test('openings are see-through, the wall around them is not', () => {
    const openings = [
      { at: 0.8, width: 0.9, height: 2, sill: 0 },
      { at: 2, width: 1, height: 1, sill: 1 },
    ];
    const g = wallGeometry(a, b, outlines[wall.id]!, 2.5, openings);
    const solid = wallGeometry(a, b, outlines[wall.id]!, 2.5);
    expect(area(solid, WALL_LEFT) - area(g, WALL_LEFT)).toBeCloseTo(0.9 * 2 + 1);

    const mesh = new Mesh(g, new MeshBasicMaterial());
    const d = new Vector3(b.x - a.x, 0, b.y - a.y).normalize();
    const normal = new Vector3(d.z, 0, -d.x);
    const blocked = (s: number, y: number) =>
      [1, -1].map((k) => {
        const origin = new Vector3(a.x, y, a.y)
          .addScaledVector(d, s)
          .addScaledVector(normal, k * 3);
        return (
          new Raycaster(origin, normal.clone().multiplyScalar(-k)).intersectObject(mesh).length > 0
        );
      });
    expect(blocked(0.8, 1)).toEqual([false, false]);
    expect(blocked(2, 1.5)).toEqual([false, false]);
    expect(blocked(2, 0.5)).toEqual([true, true]);
    expect(blocked(0.8, 2.2)).toEqual([true, true]);
    expect(blocked(1.4, 1)).toEqual([true, true]);
  });
});

test('floors leave out free-standing blocks', () => {
  const ring = (min: number, max: number) => [
    { x: min, y: min },
    { x: max, y: min },
    { x: max, y: max },
    { x: min, y: max },
  ];
  expect(area(surfaceGeometry([ring(0, 10), ring(4, 6)], 0, true), 0)).toBeCloseTo(96);
});
