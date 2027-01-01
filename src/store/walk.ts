import { create } from 'zustand';
import { doorsNear, standAt, startWalk, walk, type Walker } from '../catalog/walking';
import type { Point } from '../model/types';
import { useDesign } from './design';
import { useEditor } from './editor';

interface WalkStore {
  /** Who is walking through the home, if anyone. */
  walker: Walker | null;
  /** Doors that stand open for them. */
  doors: string[];
}

export const useWalk = create<WalkStore>()(() => ({ walker: null, doors: [] }));

/** Movements being asked for, by keys or by buttons on the screen. */
export type Movement = 'forward' | 'back' | 'left' | 'right' | 'turnLeft' | 'turnRight';
export const held = new Set<Movement>();

function update(walker: Walker) {
  const { home, design, goToFloor } = useDesign.getState();
  const floor = home.floors[walker.floor]!;
  const near = doorsNear(floor, walker);
  const { doors } = useWalk.getState();
  const same = near.length === doors.length && near.every((id) => doors.includes(id));
  useWalk.setState({ walker, doors: same ? doors : near });
  if (floor.id !== design.id) goToFloor(floor.id);
}

export function enterHome() {
  const { home, design } = useDesign.getState();
  useEditor.getState().setTool({ type: 'select' });
  held.clear();
  update(startWalk(home, home.floors.indexOf(design)));
}

export function leaveHome() {
  held.clear();
  useWalk.setState({ walker: null, doors: [] });
}

export function look(right: number, up: number) {
  const { walker } = useWalk.getState();
  if (!walker) return;
  const pitch = Math.max(-1.3, Math.min(1.3, walker.pitch + up));
  useWalk.setState({ walker: { ...walker, heading: walker.heading + right, pitch } });
}

/** Walks relative to where they are looking, in metres. */
export function walkBy(ahead: number, right: number) {
  const { walker } = useWalk.getState();
  if (!walker) return;
  const [s, c] = [Math.sin(walker.heading), Math.cos(walker.heading)];
  const move = { x: s * ahead + c * right, y: -c * ahead + s * right };
  update(walk(useDesign.getState().home, walker, move));
}

export function teleport(p: Point) {
  const { walker } = useWalk.getState();
  if (walker) update(standAt(useDesign.getState().home, walker, p));
}

// Opening another home or choosing another floor starts again from there.
useDesign.subscribe(({ home, design }, previous) => {
  const { walker } = useWalk.getState();
  if (!walker) return;
  if (home.id !== previous.home.id) return leaveHome();
  const floor = home.floors.indexOf(design);
  if (floor !== walker.floor) update(startWalk(home, floor));
});
