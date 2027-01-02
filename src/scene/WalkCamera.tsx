import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { Raycaster, Vector2, type Object3D, type PerspectiveCamera } from 'three';
import { eyeLevel } from '../catalog/approach';
import { itemType } from '../catalog/furniture';
import { useDesign } from '../store/design';
import {
  advance,
  flipSwitch,
  takeStairs,
  goTo,
  held,
  inspect,
  leaveHome,
  look,
  stepBack,
  useWalk,
  walkBy,
  WIDE,
  zoom,
  type Movement,
} from '../store/walk';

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
  const scene = useThree((s) => s.scene);
  const invalidate = useThree((s) => s.invalidate);
  const running = useRef(false);
  const eyes = useRef<number | null>(null);

  useEffect(() => {
    const { fov } = camera;
    camera.fov = WIDE;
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
      else if (e.key === 'Escape') (useWalk.getState().focus ? stepBack : leaveHome)();
      else if (e.key === '+' || e.key === '=') zoom(0.85);
      else if (e.key === '-') zoom(1.18);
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
    const pointers = new Map<number, PointerEvent>();
    let travelled = 0;
    const isLocked = () => document.pointerLockElement === canvas;
    /** What is under a place on the screen, from -1 to 1 both ways. */
    const pick = (x: number, y: number) => {
      const ray = new Raycaster();
      ray.setFromCamera(new Vector2(x, y), camera);
      const home = scene.getObjectByName('home');
      const hit = home && ray.intersectObject(home).find((h) => h.object.visible);
      if (!hit) return;
      let item: string | undefined;
      let current = false;
      for (let o: Object3D | null = hit.object; o; o = o.parent) {
        item ??= o.userData.item as string | undefined;
        current ||= o.userData.inert === false;
      }
      const place = { x: hit.point.x, y: hit.point.z };
      const type =
        item === undefined ? null : itemType(useDesign.getState().design.items[item]?.type ?? '');
      if (item !== undefined && takeStairs(item)) return;
      if (current && type?.id === 'light-switch') flipSwitch(item!);
      else if (current && type && !type.passable) {
        inspect(item!, camera.aspect);
      } else if (
        hit.normal &&
        hit.normal.clone().transformDirection(hit.object.matrixWorld).y > 0.5
      )
        goTo(place);
    };
    const gap = () => {
      const [a, b] = [...pointers.values()];
      return a && b ? Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) : 0;
    };
    const down = (e: PointerEvent) => {
      if (isLocked()) return pick(0, 0);
      if (e.button !== 0 || pointers.size > 1) return;
      if (pointers.size === 0) travelled = 0;
      pointers.set(e.pointerId, e);
      canvas.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      const scale = camera.fov / WIDE;
      if (isLocked()) return look(e.movementX * 0.0025 * scale, -e.movementY * 0.0025 * scale);
      const last = pointers.get(e.pointerId);
      if (!last) return;
      const before = gap();
      pointers.set(e.pointerId, e);
      travelled += Math.hypot(e.clientX - last.clientX, e.clientY - last.clientY);
      // Two fingers zoom, one looks around.
      if (before) return zoom(before / Math.max(1, gap()));
      // The view follows the pointer as if the room were being pulled round.
      const k = (2 * scale) / canvas.clientHeight;
      look((last.clientX - e.clientX) * k, (e.clientY - last.clientY) * k);
    };
    const up = (e: PointerEvent) => {
      if (!pointers.delete(e.pointerId) || e.type === 'pointercancel') return;
      if (pointers.size > 0) travelled = Infinity;
      if (travelled > 6) return;
      const box = canvas.getBoundingClientRect();
      pick(
        ((e.clientX - box.left) / box.width) * 2 - 1,
        1 - ((e.clientY - box.top) / box.height) * 2,
      );
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      zoom(Math.exp(Math.sign(e.deltaY) * Math.min(0.12, Math.abs(e.deltaY) * 0.0015)));
    };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', wheel, { passive: false });
    return () => {
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
      canvas.removeEventListener('wheel', wheel);
      if (isLocked()) document.exitPointerLock();
    };
  }, [canvas, camera, scene]);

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
    const more = held.size === 0 && advance(time);
    const { walker, eyes: height, fov } = useWalk.getState();
    if (!walker) return;
    // Steps are taken smoothly; other jumps are not.
    const floor = useDesign.getState().home.floors[walker.floor]!;
    const target = walker.feet + eyeLevel(floor, walker, height);
    const gap = target - (eyes.current ?? target);
    eyes.current =
      Math.abs(gap) > 1.2 || Math.abs(gap) < 0.002 ? target : target - gap * Math.exp(-9 * time);
    const wider = fov - camera.fov;
    if (wider !== 0) {
      camera.fov = Math.abs(wider) < 0.05 ? fov : fov - wider * Math.exp(-9 * time);
      camera.updateProjectionMatrix();
    }
    camera.position.set(walker.x, eyes.current, walker.y);
    camera.rotation.set(walker.pitch, -walker.heading, 0, 'YXZ');
    if (held.size > 0 || more || eyes.current !== target || camera.fov !== fov) invalidate();
  });
  return null;
}
