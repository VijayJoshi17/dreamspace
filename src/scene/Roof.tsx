import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { Vector3 } from 'three';
import { outsideFinish, roofFaces } from '../model/roof';
import type { Design, Roof as RoofType } from '../model/types';
import { useEditor } from '../store/editor';
import { Builder, useGeometry } from './geometry';
import { materialFor } from './materials';

const KINDS = ['cover', 'trim', 'gable'] as const;
const TRIM = { material: 'paint', color: '#e9e6df' };

/** The roof over the top floor. */
export function Roof({ design, roof }: { design: Design; roof: RoofType }) {
  const select = useEditor((s) => s.select);
  const invalidate = useThree((s) => s.invalidate);
  const geometry = useGeometry(() => {
    const builder = new Builder();
    for (const { kind, corners, normal, uvs } of roofFaces(design, roof)) {
      const points = corners.map((c) => new Vector3(...c));
      for (let i = 2; i < points.length; i++) {
        builder.triangle(
          KINDS.indexOf(kind),
          [points[0]!, points[i - 1]!, points[i]!],
          [uvs[0]!, uvs[i - 1]!, uvs[i]!],
          new Vector3(...normal),
        );
      }
    }
    return builder.build();
  }, [design.points, design.walls, roof.type, roof.pitch, roof.overhang]);
  useEffect(() => invalidate(), [geometry, invalidate]);

  return (
    <mesh
      geometry={geometry}
      material={[
        materialFor(roof.finish),
        materialFor(TRIM),
        materialFor(outsideFinish(design) ?? TRIM),
      ]}
      castShadow
      receiveShadow
      // What is under the roof cannot be picked through it.
      onPointerDown={(e) => e.stopPropagation()}
      onPointerMove={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        if (e.delta <= 4) select(null);
      }}
    />
  );
}
