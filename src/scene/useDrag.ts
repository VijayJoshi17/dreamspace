import { useThree, type ThreeEvent } from '@react-three/fiber';
import { useRef } from 'react';
import { Vector3, type Plane } from 'three';
import type { Design, Point } from '../model/types';
import { useDesign } from '../store/design';
import { useEditor } from '../store/editor';

interface Options {
  onStart: (e: ThreeEvent<PointerEvent>) => void;
  /** The plane the pointer moves on. */
  plane: (grabbed: Vector3) => Plane;
  /** Computes the design from where the drag started and is now, on the plan. */
  change: (base: Design, from: Point, to: Point) => Design;
}

/** Lets an object be dragged in the 3D view, as one undoable step. */
export function useDrag({ onStart, plane, change }: Options) {
  const controls = useThree((s) => s.controls) as { enabled: boolean } | null;
  const drag = useRef<{ plane: Plane; from: Point; x: number; y: number; moved: boolean } | null>(
    null,
  );

  const finish = (e: ThreeEvent<PointerEvent>) => {
    if (!drag.current) return;
    drag.current = null;
    (e.target as Element).releasePointerCapture(e.pointerId);
    if (controls) controls.enabled = true;
    if (e.type === 'pointercancel') useDesign.getState().cancel();
    else useDesign.getState().commit();
  };

  return {
    onPointerDown: (e: ThreeEvent<PointerEvent>) => {
      if (e.button !== 0 || useEditor.getState().tool.type !== 'select') return;
      e.stopPropagation();
      onStart(e);
      const surface = plane(e.point);
      const hit = e.ray.intersectPlane(surface, new Vector3());
      if (!hit) return;
      (e.target as Element).setPointerCapture(e.pointerId);
      if (controls) controls.enabled = false;
      drag.current = {
        plane: surface,
        from: { x: hit.x, y: hit.z },
        x: e.clientX,
        y: e.clientY,
        moved: false,
      };
    },
    onPointerMove: (e: ThreeEvent<PointerEvent>) => {
      const d = drag.current;
      if (!d) return;
      e.stopPropagation();
      if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 4) return;
      d.moved = true;
      const hit = e.ray.intersectPlane(d.plane, new Vector3());
      if (hit) {
        useDesign.getState().preview((base) => change(base, d.from, { x: hit.x, y: hit.z }));
      }
    },
    onPointerUp: finish,
    onPointerCancel: finish,
  };
}
