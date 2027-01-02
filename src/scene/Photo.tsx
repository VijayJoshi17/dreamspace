import { invalidate } from '@react-three/fiber';
import { useEffect, useMemo, useState } from 'react';
import {
  Euler,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  Texture,
  type BufferAttribute,
} from 'three';
import type { Part } from '../catalog/furniture';
import { crop } from '../catalog/photo';

interface Loaded {
  material: MeshStandardMaterial;
  aspect: number;
}

/** More than hang in most homes. Others are loaded again when they are needed. */
const LIMIT = 60;
const photos = new Map<string, Promise<Loaded>>();

function load(src: string): Promise<Loaded> {
  const hit = photos.get(src);
  if (hit) return hit;
  const loading = (async () => {
    const image = new Image();
    image.src = src;
    await image.decode();
    const map = new Texture(image);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 8;
    map.needsUpdate = true;
    return {
      material: new MeshStandardMaterial({ map, roughness: 0.55 }),
      aspect: image.width / image.height,
    };
  })();
  if (photos.size >= LIMIT) {
    const [oldest, unused] = photos.entries().next().value!;
    photos.delete(oldest);
    // If it is still in use, this only costs an upload to bring it back.
    void unused.then(
      ({ material }) => {
        material.map?.dispose();
        material.dispose();
      },
      () => {},
    );
  }
  photos.set(src, loading);
  return loading;
}

/** A picture of the user on the front of a part. */
export function Photo({ src, part }: { src: string; part: Part }) {
  const [photo, setPhoto] = useState<(Loaded & { src: string }) | null>(null);
  useEffect(() => {
    let wanted = true;
    load(src).then(
      (loaded) => {
        if (!wanted) return;
        setPhoto({ ...loaded, src });
        invalidate();
      },
      () => {},
    );
    return () => void (wanted = false);
  }, [src]);

  const [width, height, depth] = part.size;
  const aspect = photo?.aspect ?? 1;
  const geometry = useMemo(() => {
    const plane = new PlaneGeometry(width, height).translate(0, 0, depth / 2 + 0.0008);
    const uv = plane.getAttribute('uv') as BufferAttribute;
    const [u, v] = crop(aspect, width / height);
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, 0.5 + (uv.getX(i) - 0.5) * u, 0.5 + (uv.getY(i) - 0.5) * v);
    }
    return plane;
  }, [width, height, depth, aspect]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  if (photo?.src !== src) return null;
  return (
    <mesh
      geometry={geometry}
      material={photo.material}
      position={part.at}
      rotation={new Euler(...(part.turn ?? [0, 0, 0]), 'YXZ')}
      receiveShadow
    />
  );
}
