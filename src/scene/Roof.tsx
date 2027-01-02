import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { ShapeUtils, Vector2, Vector3 } from 'three';
import { isDormer } from '../model/dormer';
import { outsideFinish, ROOF_WINDOW, roofFaces } from '../model/roof';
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
  const windows = Object.values(design.items).filter((i) => i.type === ROOF_WINDOW || isDormer(i));
  const geometry = useGeometry(() => {
    const builder = new Builder();
    for (const { kind, corners, normal, uvs, holes = [] } of roofFaces(design, roof)) {
      const points = [...corners, ...holes.flatMap((h) => h.corners)].map((c) => new Vector3(...c));
      const places = [...uvs, ...holes.flatMap((h) => h.uvs)];
      // Texture positions are true to size, so the face is cut up in those.
      const ring = (list: [number, number][]) => list.map(([u, v]) => new Vector2(u, v));
      for (const [i, j, k] of ShapeUtils.triangulateShape(
        ring(uvs),
        holes.map((h) => ring(h.uvs)),
      ) as [number, number, number][]) {
        builder.triangle(
          KINDS.indexOf(kind),
          [points[i]!, points[j]!, points[k]!],
          [places[i]!, places[j]!, places[k]!],
          new Vector3(...normal),
        );
      }
    }
    return builder.build();
  }, [design.points, design.walls, JSON.stringify([roof, design.slope, windows])]);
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
