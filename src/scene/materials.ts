import { Color, MeshStandardMaterial } from 'three';
import { finishColor, materialOf } from '../catalog/materials';
import type { Finish } from '../model/types';

const cache = new Map<string, MeshStandardMaterial>();

/** The material for a finish. Shared by everything that uses the same one. */
export function materialFor(finish: Finish): MeshStandardMaterial {
  const color = finishColor(finish);
  const key = `${finish.material} ${color}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const { roughness, metalness = 0, opacity = 1, glow = 0 } = materialOf(finish);
  const material = new MeshStandardMaterial({
    color,
    roughness,
    metalness,
    transparent: opacity < 1,
    opacity,
    depthWrite: opacity === 1,
    emissive: new Color(glow ? color : '#000000'),
    emissiveIntensity: glow,
  });
  cache.set(key, material);
  return material;
}
