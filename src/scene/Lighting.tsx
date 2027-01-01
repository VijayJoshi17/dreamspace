import { useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { PMREMGenerator, type DirectionalLight } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

interface Extent {
  x: number;
  y: number;
  radius: number;
}

/** Sun, sky and soft reflections, with shadows covering the whole home. */
export function Lighting({ extent, elevation }: { extent: Extent; elevation: number }) {
  const { gl, scene, invalidate } = useThree();
  const sun = useRef<DirectionalLight>(null);

  useEffect(() => {
    const generator = new PMREMGenerator(gl);
    const environment = generator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = environment.texture;
    scene.environmentIntensity = 0.5;
    invalidate();
    return () => {
      scene.environment = null;
      environment.dispose();
      generator.dispose();
    };
  }, [gl, scene, invalidate]);

  const { x, y, radius } = extent;
  const reach = radius + 3 + elevation;
  useLayoutEffect(() => {
    const light = sun.current!;
    light.target.position.set(x, 0, y);
    light.target.updateMatrixWorld();
    light.shadow.camera.updateProjectionMatrix();
  }, [x, y, reach]);

  return (
    <>
      <hemisphereLight args={['#f3f7ff', '#b9ab98', 0.35]} />
      <directionalLight
        ref={sun}
        position={[x - reach * 0.75, reach * 1.5, y + reach * 0.6]}
        intensity={1.9}
        color="#fff3e0"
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
