import {
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  Euler,
  Float32BufferAttribute,
  Matrix4,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ItemType, Part } from '../catalog/furniture';

/** A convex shape in z and y, extruded along x. */
function prism(width: number, side: [number, number][]) {
  const area = side.reduce((sum, [z, y], i) => {
    const [z1, y1] = side[(i + 1) % side.length]!;
    return sum + z * y1 - z1 * y;
  }, 0);
  // Counter-clockwise when seen from the left.
  const ring = area > 0 ? side : [...side].reverse();
  const at = (x: number, [z, y]: [number, number]) => [(x * width) / 2, y, z];
  const positions: number[] = [];
  for (let i = 1; i < ring.length - 1; i++) {
    const [a, b, c] = [ring[0]!, ring[i]!, ring[i + 1]!];
    positions.push(...at(-1, a), ...at(-1, b), ...at(-1, c));
    positions.push(...at(1, a), ...at(1, c), ...at(1, b));
  }
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length]!;
    positions.push(...at(-1, p), ...at(1, p), ...at(1, q));
    positions.push(...at(-1, p), ...at(1, q), ...at(-1, q));
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function partGeometry({ shape, size: [w, h, d], round = 0, taper = 1, at, turn, side }: Part) {
  let geometry: BufferGeometry;
  if (shape === 'box') {
    const radius = Math.min(round, w / 2, h / 2, d / 2);
    geometry =
      radius > 0.002 ? new RoundedBoxGeometry(w, h, d, 3, radius) : new BoxGeometry(w, h, d);
  } else if (shape === 'prism') {
    geometry = prism(w, side ?? []);
  } else if (shape === 'cylinder') {
    geometry = new CylinderGeometry(taper / 2, 0.5, h, Math.max(w, d) > 0.1 ? 32 : 12).scale(
      w,
      1,
      d,
    );
  } else if (shape === 'ring') {
    const tube = Math.min(h, w / 2) / 2;
    geometry = new TorusGeometry(w / 2 - tube, tube, 10, 36)
      .rotateX(Math.PI / 2)
      .scale(1, 1, d / w);
  } else {
    geometry = new SphereGeometry(0.5, 24, 16).scale(w, h, d);
  }
  if (geometry.index) geometry = geometry.toNonIndexed();
  projectTexture(geometry);
  // Matches the rotation order used for the plan symbol.
  const rotation = new Quaternion().setFromEuler(new Euler(...(turn ?? [0, 0, 0]), 'YXZ'));
  geometry.applyMatrix4(new Matrix4().compose(new Vector3(...at), rotation, new Vector3(1, 1, 1)));
  return geometry;
}

/** Lays textures on flat from the side each triangle faces, in metres. */
function projectTexture(geometry: BufferGeometry) {
  const position = geometry.getAttribute('position');
  const uv: number[] = [];
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  for (let i = 0; i < position.count; i += 3) {
    a.fromBufferAttribute(position, i);
    b.fromBufferAttribute(position, i + 1).sub(a);
    c.fromBufferAttribute(position, i + 2).sub(a);
    const n = b.cross(c);
    const [x, y, z] = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)];
    for (let k = i; k < i + 3; k++) {
      const [px, py, pz] = [position.getX(k), position.getY(k), position.getZ(k)];
      if (x >= y && x >= z) uv.push(pz, py);
      else if (y >= z) uv.push(px, pz);
      else uv.push(px, py);
    }
  }
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
}

/** One geometry for each material slot of an item. */
export function itemGeometries(type: ItemType, width: number, depth: number, height: number) {
  const bySlot = new Map<string, BufferGeometry[]>();
  for (const part of type.build(width, depth, height)) {
    const list = bySlot.get(part.slot) ?? [];
    list.push(partGeometry(part));
    bySlot.set(part.slot, list);
  }
  return [...bySlot].map(([slot, parts]) => {
    const geometry = mergeGeometries(parts)!;
    parts.forEach((p) => p.dispose());
    return { slot, geometry };
  });
}
