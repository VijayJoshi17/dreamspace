import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import type { PerspectiveCamera } from 'three';
import { held, leaveHome, look, useWalk, walkBy, type Movement } from '../store/walk';

const EYES = 1.62;
const SPEED = 1.7;
const TURN_SPEED = 1.9;

// By position on the keyboard, so that other layouts work too.
const KEYS: Record<string, Movement> = {
  KeyW: 'forward',
  KeyS: 'back',
  KeyA: 'left',
  KeyD: 'right',
  ArrowUp: 'forward',
  ArrowDown: 'back',
  ArrowLeft: 'turnLeft',
  ArrowRight: 'turnRight',
};

/** Sees the home through the eyes of someone walking in it. */
export function WalkCamera() {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const canvas = useThree((s) => s.gl.domElement);
  const invalidate = useThree((s) => s.invalidate);
  const running = useRef(false);
  const eyes = useRef<number | null>(null);

  useEffect(() => {
    const { fov } = camera;
    camera.fov = 68;
    camera.updateProjectionMatrix();
    return () => {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    };
  }, [camera]);

  useEffect(() => useWalk.subscribe(() => invalidate()), [invalidate]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const field =
        e.target instanceof HTMLElement && e.target.closest('input, textarea, select, dialog');
      // A slider only needs the arrow keys.
      const slider = field instanceof HTMLInputElement && field.type === 'range';
      if (field && !(slider && !e.code.startsWith('Arrow'))) return;
      running.current = e.shiftKey;
      const movement = KEYS[e.code];
      if (e.type === 'keyup') {
        if (movement) held.delete(movement);
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (movement) held.add(movement);
      else if (e.key === 'Escape') leaveHome();
      else return;
      invalidate();
      e.preventDefault();
      e.stopPropagation();
    };
    const stop = () => held.clear();
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('keyup', onKey, true);
    window.addEventListener('blur', stop);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('keyup', onKey, true);
      window.removeEventListener('blur', stop);
    };
  }, [invalidate]);

  useEffect(() => {
    let last: PointerEvent | null = null;
    const down = (e: PointerEvent) => {
      if (last || e.button !== 0) return;
      last = e;
      canvas.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== last?.pointerId) return;
      // The view follows the pointer as if the room were being pulled round.
      const k = 2 / canvas.clientHeight;
      look((last.clientX - e.clientX) * k, (e.clientY - last.clientY) * k);
      last = e;
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId === last?.pointerId) last = null;
    };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    return () => {
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
    };
  }, [canvas]);

  useFrame((_, delta) => {
    // The first frame after a pause covers all of it.
    const time = Math.min(delta, 0.05);
    const way = (plus: Movement, minus: Movement) =>
      Number(held.has(plus)) - Number(held.has(minus));
    const ahead = way('forward', 'back');
    const right = way('right', 'left');
    const turn = way('turnRight', 'turnLeft');
    if (turn) look(turn * TURN_SPEED * time, 0);
    if (ahead || right) {
      const k = (SPEED * (running.current ? 2 : 1) * time) / Math.hypot(ahead, right);
      walkBy(ahead * k, right * k);
    }
    const { walker } = useWalk.getState();
    if (!walker) return;
    // Steps are taken smoothly; other jumps are not.
    const target = walker.feet + EYES;
    const gap = target - (eyes.current ?? target);
    eyes.current =
      Math.abs(gap) > 0.6 || Math.abs(gap) < 0.002 ? target : target - gap * Math.exp(-14 * time);
    camera.position.set(walker.x, eyes.current, walker.y);
    camera.rotation.set(walker.pitch, -walker.heading, 0, 'YXZ');
    if (held.size > 0 || eyes.current !== target) invalidate();
  });
  return null;
}
