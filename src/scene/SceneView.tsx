import { OrbitControls } from '@react-three/drei';
import { Canvas, events, useThree } from '@react-three/fiber';
import { Box, Scan } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { NeutralToneMapping, type Object3D, type PerspectiveCamera } from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { bounds } from '../model/geometry';
import type { Design } from '../model/types';
import { useDesign } from '../store/design';
import { useEditor } from '../store/editor';
import { Items, PlacementSurface } from './Items';
import { Lighting } from './Lighting';
import { Rooms } from './Rooms';
import { Walls } from './Walls';

const SKY = '#e6ecee';

function isShown(object: Object3D | null): boolean {
  return object === null || (object.visible && isShown(object.parent));
}

/** The middle of the home and the distance to its furthest corner. */
function useExtent(design: Design) {
  return useMemo(() => {
    const box = bounds(Object.values(design.points)) ?? { minX: 0, minY: 0, maxX: 8, maxY: 6 };
    return {
      x: (box.minX + box.maxX) / 2,
      y: (box.minY + box.maxY) / 2,
      radius: Math.max(3, Math.hypot(box.maxX - box.minX, box.maxY - box.minY) / 2),
    };
  }, [design.points]);
}

export function SceneView() {
  const design = useDesign((s) => s.design);
  const select = useEditor((s) => s.select);
  const cutaway = useEditor((s) => s.cutaway);
  const setCutaway = useEditor((s) => s.setCutaway);
  const [frame, setFrame] = useState(0);
  const extent = useExtent(design);
  const empty = Object.keys(design.walls).length === 0;

  return (
    <div className="scene" role="region" aria-label="3D view">
      <Canvas
        shadows="percentage"
        frameloop="demand"
        dpr={[1, 2]}
        gl={{ toneMapping: NeutralToneMapping }}
        camera={{ fov: 40, near: 0.05, far: 500 }}
        events={(store) => ({
          ...events(store),
          // Walls hidden by the cutaway must not catch clicks.
          filter: (hits) => hits.filter((hit) => isShown(hit.object)),
        })}
        onPointerMissed={(e) => {
          if (e.type === 'click' && useEditor.getState().tool.type === 'select') select(null);
        }}
      >
        <color attach="background" args={[SKY]} />
        <fog attach="fog" args={[SKY, extent.radius * 8, extent.radius * 20]} />
        <Lighting extent={extent} />
        <mesh rotation-x={-Math.PI / 2} position={[extent.x, -0.02, extent.y]} receiveShadow>
          <circleGeometry args={[extent.radius * 20, 48]} />
          <meshStandardMaterial color="#bcc5c4" roughness={1} envMapIntensity={0.5} />
        </mesh>
        <Rooms design={design} />
        <Walls design={design} />
        <Items design={design} />
        <PlacementSurface />
        <Framing extent={extent} request={`${design.id} ${empty} ${frame}`} />
      </Canvas>

      <div className="scene-controls">
        <button
          type="button"
          aria-pressed={cutaway}
          title="Hide outside walls that block the view"
          onClick={() => setCutaway(!cutaway)}
        >
          <Box size={16} />
          Cutaway
        </button>
        <button type="button" title="Show the whole home" onClick={() => setFrame(frame + 1)}>
          <Scan size={16} />
          Reset view
        </button>
      </div>
    </div>
  );
}

/** Orbit controls that show the whole home whenever `request` changes. */
function Framing({ extent, request }: { extent: ReturnType<typeof useExtent>; request: string }) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null;
  const aspect = useThree((s) => s.size.width / s.size.height);

  useEffect(() => {
    if (!controls) return;
    const { x, y, radius } = extent;
    const vertical = Math.tan(((camera.fov / 2) * Math.PI) / 180);
    const halfAngle = Math.atan(vertical * Math.min(1, aspect));
    const away = (0.85 * (Math.hypot(radius, 1.4) + 0.7)) / Math.sin(halfAngle);
    const direction = [0.42, 0.95, 0.85];
    const k = away / Math.hypot(...direction);
    camera.position.set(x + direction[0]! * k, direction[1]! * k, y + direction[2]! * k);
    controls.target.set(x, 0.6, y);
    controls.update();
    // Later changes to the home must not move the camera.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controls, camera, request]);

  return (
    <OrbitControls
      makeDefault
      enableDamping={false}
      minDistance={1}
      maxDistance={extent.radius * 10}
      maxPolarAngle={Math.PI / 2 - 0.03}
    />
  );
}
