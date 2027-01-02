import { useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { PMREMGenerator, type DirectionalLight, type PointLight } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { itemType } from '../catalog/furniture';
import { contains } from '../model/geometry';
import { roomShapes } from '../model/topology';
import type { Design, Item } from '../model/types';
import { useEditor } from '../store/editor';
import type { Daylight } from './daylight';

interface Extent {
  x: number;
  y: number;
  radius: number;
}

interface Props {
  extent: Extent;
  elevation: number;
  light: Daylight;
  /** Inside a closed home only reflected light reaches most surfaces. */
  indoors: boolean;
}

/** Sun, sky and soft reflections, with shadows covering the whole home. */
export function Lighting({ extent, elevation, light, indoors }: Props) {
  const { gl, scene, invalidate } = useThree();
  const sun = useRef<DirectionalLight>(null);

  useEffect(() => {
    const generator = new PMREMGenerator(gl);
    const environment = generator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = environment.texture;
    invalidate();
    return () => {
      scene.environment = null;
      environment.dispose();
      generator.dispose();
    };
  }, [gl, scene, invalidate]);

  const ambient = (0.2 + 0.8 * light.day) * (indoors ? 1.35 : 1);
  useEffect(() => {
    scene.environmentIntensity = 0.5 * ambient;
    invalidate();
  }, [scene, invalidate, ambient]);

  const { x, y, radius } = extent;
  const reach = radius + 3 + elevation;
  const k = (reach * 2) / Math.hypot(...light.direction);
  useLayoutEffect(() => {
    const target = sun.current!;
    target.target.position.set(x, 0, y);
    target.target.updateMatrixWorld();
    target.shadow.camera.updateProjectionMatrix();
  }, [x, y, reach]);

  return (
    <>
      <hemisphereLight args={['#f3f7ff', '#b9ab98']} intensity={0.35 * ambient} />
      <directionalLight
        ref={sun}
        position={[x + light.direction[0] * k, light.direction[1] * k, y + light.direction[2] * k]}
        intensity={light.sunIntensity}
        color={light.sun}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-normalBias={0.03}
        shadow-camera-left={-reach}
        shadow-camera-right={reach}
        shadow-camera-top={reach}
        shadow-camera-bottom={-reach}
        shadow-camera-near={0.1}
        shadow-camera-far={reach * 4}
      />
    </>
  );
}

/** Lamps past this number shine through walls, as their shadows cost too much. */
const SHADOWS = 6;

/** The lamps on a floor, lit when it gets dark or when someone used the switch. */
export function Lamps({ design, light }: { design: Design; light: Daylight }) {
  const switched = useEditor((s) => s.lights);
  const dusk = 1 - light.day;
  const rooms = roomShapes(design);
  const lamps: { key: string; item: Item; on: number }[] = [];
  const spots = new Map<string, Item[]>();
  for (const item of Object.values(design.items)) {
    if (itemType(item.type)?.light === undefined) continue;
    const room = rooms.find(({ outer }) => contains(outer, item))?.room.id ?? '';
    const on = lightIn(switched, room, dusk);
    if (on < 0.05) continue;
    if (item.type === 'downlight') spots.set(room, [...(spots.get(room) ?? []), item]);
    else lamps.push({ key: item.id, item, on });
  }
  // Small lamps in a ceiling together light a room like a large one.
  for (const [room, all] of spots) {
    const mean = (key: 'x' | 'y') => all.reduce((sum, i) => sum + i[key], 0) / all.length;
    const item = { ...all[0]!, x: mean('x'), y: mean('y') };
    const on = lightIn(switched, room, dusk) * Math.min(1.8, 0.5 * Math.sqrt(all.length));
    lamps.unshift({ key: `spots ${room}`, item, on });
  }
  return lamps.map(({ key, item, on }, i) => (
    <Lamp
      key={key}
      design={design}
      position={[item.x, item.elevation + item.height * itemType(item.type)!.light! - 0.02, item.y]}
      intensity={6.5 * on}
      shadow={i < SHADOWS}
    />
  ));
}

/** By day a lamp adds less than it does at night, but it can be seen to be on. */
const lightIn = (switched: Record<string, boolean>, room: string, dusk: number) =>
  switched[room] === undefined ? dusk : switched[room] ? Math.max(0.5, dusk) : 0;

function Lamp(props: {
  design: Design;
  position: [number, number, number];
  intensity: number;
  shadow: boolean;
}) {
  const lamp = useRef<PointLight>(null);
  // Six pictures a lamp are only worth taking again when something moved.
  useLayoutEffect(() => {
    lamp.current!.shadow.autoUpdate = false;
    lamp.current!.shadow.needsUpdate = true;
  }, [props.design, props.shadow]);
  return (
    <pointLight
      ref={lamp}
      position={props.position}
      intensity={props.intensity}
      color="#ffddb3"
      distance={props.shadow ? 9 : 4}
      castShadow={props.shadow}
      shadow-mapSize={[512, 512]}
      shadow-normalBias={0.04}
      shadow-camera-near={0.12}
    />
  );
}
