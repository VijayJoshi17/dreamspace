import { useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { PMREMGenerator, type DirectionalLight, type PointLight } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { itemType } from '../catalog/furniture';
import type { Design } from '../model/types';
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

/** The lamps on a floor, lit when it gets dark. */
export function Lamps({ design, light }: { design: Design; light: Daylight }) {
  const on = 1 - light.day;
  if (on < 0.05) return null;
  return Object.values(design.items)
    .filter((item) => itemType(item.type)?.light !== undefined)
    .map((item, i) => (
      <Lamp
        key={item.id}
        design={design}
        position={[
          item.x,
          item.elevation + item.height * itemType(item.type)!.light! - 0.02,
          item.y,
        ]}
        intensity={6.5 * on}
        shadow={i < SHADOWS}
      />
    ));
}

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
