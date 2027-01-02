import {
  Color,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three';
import { finishColor, materialOf, patternSize } from '../catalog/materials';
import { renderPattern, type PatternName } from '../catalog/textures';
import type { Finish } from '../model/types';

const PIXELS = 512;
/** Enough for a large home; picking a colour passes through many more. */
const LIMIT = 200;

const textures = new Map<string, DataTexture>();
const materials = new Map<string, MeshStandardMaterial>();

/** One tile of a pattern, either as colour or as height. */
function textureFor(name: PatternName, use: 'color' | 'relief'): DataTexture {
  const key = `${name} ${use}`;
  const hit = textures.get(key);
  if (hit) return hit;
  const shade = renderPattern(name, PIXELS);
  const data = new Uint8Array(PIXELS * PIXELS * 4);
  shade.forEach((value, i) => data.set([value, value, value, 255], i * 4));
  const texture = new DataTexture(data, PIXELS, PIXELS);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  // Geometry carries texture coordinates in metres.
  const [width, height] = patternSize(name);
  texture.repeat.set(1 / width, 1 / height);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  if (use === 'color') texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  textures.set(key, texture);
  return texture;
}

/** The material for a finish, shared by everything that uses the same one. */
export function materialFor(finish: Finish, lit = true, ground = false): MeshStandardMaterial {
  const color = finishColor(finish);
  const key = `${finish.material} ${color}${lit ? '' : ' off'}${ground ? ' ground' : ''}`;
  const hit = materials.get(key);
  if (hit) return hit;

  const { roughness, metalness = 0, opacity = 1, glow = 0, pattern, relief } = materialOf(finish);
  const material = new MeshStandardMaterial({
    color,
    roughness,
    metalness,
    transparent: opacity < 1,
    opacity,
    // What lies on the ground is drawn in order instead, as it is all at one height.
    depthWrite: opacity === 1 && !ground,
    emissive: new Color(glow ? color : '#000000'),
    emissiveIntensity: lit ? glow : 0,
    map: pattern ? textureFor(pattern, 'color') : null,
    bumpMap: pattern && relief ? textureFor(pattern, 'relief') : null,
    bumpScale: relief ?? 1,
  });
  if (materials.size >= LIMIT) {
    // Still in use or not, it only costs an upload to bring it back.
    const [oldest, unused] = materials.entries().next().value!;
    unused.dispose();
    materials.delete(oldest);
  }
  materials.set(key, material);
  return material;
}
