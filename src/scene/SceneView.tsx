import { OrbitControls } from '@react-three/drei';
import { Canvas, events, useThree } from '@react-three/fiber';
import { Box, Footprints, House, Scan, Sun } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { NeutralToneMapping, type Object3D, type PerspectiveCamera } from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { footprint } from '../catalog/placing';
import { bounds } from '../model/geometry';
import { areaOutline } from '../model/garden';
import { floorElevation, stairwells } from '../model/home';
import { roofOf } from '../model/roof';
import { DEFAULT_SITE, formatHour } from '../model/sun';
import type { Design } from '../model/types';
import { useDesign } from '../store/design';
import { useEditor } from '../store/editor';
import { enterHome, leaveHome, useWalk } from '../store/walk';
import { CloseUp } from '../ui/CloseUp';
import { MiniMap } from '../ui/MiniMap';
import { MouseLook } from '../ui/MouseLook';
import { WalkPad } from '../ui/WalkPad';
import { daylight, type Daylight } from './daylight';
import { Garden, GROUND } from './Garden';
import { Items, PlacementSurface } from './Items';
import { Lamps, Lighting } from './Lighting';
import { Roof } from './Roof';
import { Rooms } from './Rooms';
import { setStage } from './stage';
import { WalkCamera } from './WalkCamera';
import { SlabEdges, Walls } from './Walls';

function isShown(object: Object3D | null): boolean {
  return object === null || (object.visible && !object.userData.inert && isShown(object.parent));
}

/**
 * Everything up to the current floor; only that one reacts to the pointer.
 * The whole home is shown closed, with its roof.
 */
function Floors({ whole, light }: { whole: boolean; light: Daylight }) {
  const home = useDesign((s) => s.home);
  const design = useDesign((s) => s.design);
  const cut = useEditor((s) => s.cutaway) && !whole;
  const current = home.floors.indexOf(design);
  const roof = roofOf(home);
  const top = home.floors.length - 1;
  return (whole ? home.floors : home.floors.slice(0, current + 1)).map((floor, i) => {
    const above = i < current || whole ? home.floors[i + 1] : undefined;
    return (
      <group
        key={floor.id}
        position-y={floorElevation(home, i)}
        userData={{ inert: i !== current }}
      >
        {i > 0 && <SlabEdges design={floor} />}
        {i === 0 && <Garden design={floor} />}
        <Rooms
          design={floor}
          floorHoles={stairwells(home.floors[i - 1], floor, footprint)}
          closed={whole}
          ceilingHoles={above ? stairwells(floor, above, footprint) : []}
        />
        <Walls design={floor} cutaway={cut && i === current} />
        <Items design={floor} current={i === current} cutaway={cut && i === current} />
        {whole && i === top && roof.type !== 'none' && <Roof design={floor} roof={roof} />}
        {i === current && <PlacementSurface />}
        {i === current && <Lamps design={floor} light={light} />}
      </group>
    );
  });
}

/** The middle of the home and the distance to its furthest corner. */
function useExtent(design: Design, areas?: Design['areas']) {
  return useMemo(() => {
    const around = Object.values(areas ?? {}).flatMap(areaOutline);
    const box = bounds([...Object.values(design.points), ...around]) ?? {
      minX: 0,
      minY: 0,
      maxX: 8,
      maxY: 6,
    };
    return {
      x: (box.minX + box.maxX) / 2,
      y: (box.minY + box.maxY) / 2,
      radius: Math.max(3, Math.hypot(box.maxX - box.minX, box.maxY - box.minY) / 2),
    };
  }, [design.points, areas]);
}

export function SceneView() {
  const design = useDesign((s) => s.design);
  const select = useEditor((s) => s.select);
  const cutaway = useEditor((s) => s.cutaway);
  const setCutaway = useEditor((s) => s.setCutaway);
  const hour = useEditor((s) => s.hour);
  const setHour = useEditor((s) => s.setHour);
  const exterior = useEditor((s) => s.exterior);
  const setExterior = useEditor((s) => s.setExterior);
  const walking = useWalk((s) => s.walker !== null);
  const invalidate = useRef<(() => void) | null>(null);
  const month = useEditor((s) => s.month);
  const site = useDesign((s) => s.home.site ?? DEFAULT_SITE);
  const light = useMemo(() => daylight(hour, month, site), [hour, month, site]);
  const [frame, setFrame] = useState(0);
  // From outside, the garden is part of the picture.
  const areas = useDesign((s) => s.home.floors[0]!.areas);
  const extent = useExtent(design, exterior ? areas : undefined);
  const homeId = useDesign((s) => s.home.id);
  const elevation = useDesign((s) => floorElevation(s.home, s.home.floors.indexOf(s.design)));
  const roofline = useDesign((s) => floorElevation(s.home, s.home.floors.length));
  const empty = Object.keys(design.walls).length === 0;

  useEffect(() => () => setStage(null), []);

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
          // On a walk, dragging looks around instead.
          filter: (hits) =>
            useWalk.getState().walker ? [] : hits.filter((hit) => isShown(hit.object)),
        })}
        onCreated={(state) => {
          invalidate.current = state.invalidate;
          setStage(state);
        }}
        onPointerMissed={(e) => {
          if (useWalk.getState().walker) return;
          if (e.type === 'click' && useEditor.getState().tool.type === 'select') select(null);
        }}
      >
        <color attach="background" args={[light.sky]} />
        <fog attach="fog" args={[light.sky, extent.radius * 8, extent.radius * 20]} />
        <Lighting extent={extent} elevation={elevation} light={light} indoors={walking} />
        <mesh
          rotation-x={-Math.PI / 2}
          position={[extent.x, -0.02, extent.y]}
          receiveShadow
          renderOrder={GROUND}
        >
          <circleGeometry args={[extent.radius * 20, 48]} />
          <meshStandardMaterial
            color="#bcc5c4"
            depthWrite={false}
            roughness={1}
            envMapIntensity={0.5}
          />
        </mesh>
        <group name="home">
          <Floors whole={walking || exterior} light={light} />
        </group>
        {walking ? (
          <WalkCamera />
        ) : (
          <Framing
            extent={exterior ? { ...extent, radius: extent.radius + roofline / 3 } : extent}
            elevation={exterior ? roofline / 3 : elevation}
            request={`${homeId} ${empty && elevation === 0} ${exterior} ${frame}`}
          />
        )}
      </Canvas>

      <div className="scene-controls">
        <button
          type="button"
          aria-pressed={walking}
          disabled={empty}
          title={walking ? 'Back to the view from above' : 'Walk through the home'}
          onClick={walking ? leaveHome : () => enterHome()}
        >
          <Footprints size={16} />
          {walking ? 'Leave' : 'Walk'}
        </button>
        <label className="time" title="Time of day. Set the month and north under Sun.">
          <Sun size={16} />
          <input
            type="range"
            min={0}
            max={24}
            step={0.25}
            value={hour}
            aria-label="Time of day"
            aria-valuetext={formatHour(hour)}
            onChange={(e) => setHour(Number(e.target.value))}
          />
          <output>{formatHour(hour)}</output>
        </label>
        {walking && <MouseLook />}
        {!walking && (
          <>
            <button
              type="button"
              aria-pressed={exterior}
              disabled={empty}
              title="Show the whole home with its roof"
              onClick={() => setExterior(!exterior)}
            >
              <House size={16} />
              Roof
            </button>
            <button
              type="button"
              aria-pressed={cutaway && !exterior}
              disabled={exterior}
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
          </>
        )}
      </div>
      {walking && (
        <>
          <WalkPad onPress={() => invalidate.current?.()} />
          <CloseUp />
          <MiniMap />
        </>
      )}
    </div>
  );
}

/** Orbit controls that show the whole home whenever `request` changes. */
function Framing({
  extent,
  elevation,
  request,
}: {
  extent: ReturnType<typeof useExtent>;
  elevation: number;
  request: string;
}) {
  const height = useRef(elevation);
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null;
  const aspect = useThree((s) => s.size.width / s.size.height);

  useEffect(() => {
    if (!controls) return;
    const { x, y, radius } = extent;
    const vertical = Math.tan(((camera.fov / 2) * Math.PI) / 180);
    const halfAngle = Math.atan(vertical * Math.min(1, aspect));
    const away =
      ((aspect < 1.2 ? 1 : 0.85) * (Math.hypot(radius, 1.4) + 0.7)) / Math.sin(halfAngle);
    const direction = [0.42, 0.95, 0.85];
    const k = away / Math.hypot(...direction);
    camera.position.set(
      x + direction[0]! * k,
      elevation + direction[1]! * k,
      y + direction[2]! * k,
    );
    controls.target.set(x, elevation + 0.6, y);
    controls.update();
    height.current = elevation;
    // Later changes to the home must not move the camera.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controls, camera, request]);

  // Going up or down a floor keeps the same view of it.
  useEffect(() => {
    if (!controls || height.current === elevation) return;
    camera.position.y += elevation - height.current;
    controls.target.y += elevation - height.current;
    controls.update();
    height.current = elevation;
  }, [controls, camera, elevation]);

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
