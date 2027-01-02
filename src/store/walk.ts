import { create } from 'zustand';
import { approach, EYES } from '../catalog/approach';
import { bestView } from '../catalog/views';
import { doorsNear, standAt, startWalk, walk, type Walker } from '../catalog/walking';
import { footprint } from '../catalog/placing';
import { add, contains, distance, dot, labelPoint, rotate, scale, sub } from '../model/geometry';
import { floorElevation } from '../model/home';
import { DEFAULT_SITE, sunAt } from '../model/sun';
import { roomShapes } from '../model/topology';
import type { Point } from '../model/types';
import { useDesign } from './design';
import { useEditor, type View } from './editor';

/** How much is seen from top to bottom, in degrees. */
export const WIDE = 68;
const CLOSEST = 15;

interface WalkStore {
  /** Who is walking through the home, if anyone. */
  walker: Walker | null;
  /** Doors that stand open for them. */
  doors: string[];
  /** The thing they are having a close look at. */
  focus: string | null;
  /** Where they stood before that. */
  origin: Walker | null;
  eyes: number;
  fov: number;
  /** Where they are on their way to without touching a key. */
  goal: Goal | null;
  /** Whether they have found out how to get around. */
  moved: boolean;
  /** The view to return to afterwards. */
  back: View | null;
}

interface Goal {
  from: Walker;
  to: Walker;
  /** From 0 to 1. */
  progress: number;
  seconds: number;
  /** Goes step by step, as on stairs, instead of straight there. */
  climb: boolean;
  /** Where to go after that, one after the other. */
  next?: Point[];
}

const STILL = { focus: null, origin: null, eyes: EYES, fov: WIDE, goal: null };

export const useWalk = create<WalkStore>()(() => ({
  walker: null,
  doors: [],
  moved: false,
  back: null,
  ...STILL,
}));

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

/** Starts a walk, in a certain room or in the largest one. */
export function enterHome(room?: string) {
  const { home, design } = useDesign.getState();
  useEditor.getState().setTool({ type: 'select' });
  held.clear();
  const start = startWalk(home, home.floors.indexOf(design));
  const view = room === undefined ? null : bestView(design, room);
  useWalk.setState(STILL);
  update(view ? standAt(home, { ...start, heading: view.heading, pitch: -0.12 }, view) : start);
}

/** The same with the 3D view in the whole window. */
export function stepInside(room?: string) {
  const { view, setView } = useEditor.getState();
  if (!useWalk.getState().walker) useWalk.setState({ back: view });
  setView('3d');
  if (room !== undefined || !useWalk.getState().walker) enterHome(room);
}

export function leaveHome() {
  held.clear();
  const { back, walker } = useWalk.getState();
  useWalk.setState({ walker: null, doors: [], back: null, ...STILL });
  const { view, setView } = useEditor.getState();
  if (walker && back && view === '3d') setView(back);
}

/** Someone who moves by themselves is done with looking at one thing. */
function standUp() {
  const { focus, goal } = useWalk.getState();
  if (focus || goal) useWalk.setState(STILL);
}

export function look(right: number, up: number) {
  const { walker, goal } = useWalk.getState();
  if (!walker) return;
  const pitch = Math.max(-1.3, Math.min(1.3, walker.pitch + up));
  useWalk.setState({
    walker: { ...walker, heading: walker.heading + right, pitch },
    // Looking somewhere else on the way there is fine, the way goes on.
    goal: goal && {
      ...goal,
      from: { ...goal.from, heading: walker.heading + right, pitch },
      to: { ...goal.to, heading: walker.heading + right, pitch },
    },
  });
}

/** Sees things larger or smaller without moving. */
export function zoom(factor: number) {
  const { walker, fov } = useWalk.getState();
  if (walker) useWalk.setState({ fov: Math.max(CLOSEST, Math.min(WIDE, fov * factor)) });
}

/** Walks relative to where they are looking, in metres. */
export function walkBy(ahead: number, right: number) {
  standUp();
  const { walker } = useWalk.getState();
  if (!walker) return;
  useWalk.setState({ moved: true });
  const [s, c] = [Math.sin(walker.heading), Math.cos(walker.heading)];
  const move = { x: s * ahead + c * right, y: -c * ahead + s * right };
  update(walk(useDesign.getState().home, walker, move));
}

export function teleport(p: Point) {
  standUp();
  const { walker } = useWalk.getState();
  if (walker) update(standAt(useDesign.getState().home, walker, p));
}

function start(to: Walker, climb: boolean, more: Partial<WalkStore> = {}) {
  const from = useWalk.getState().walker!;
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  // The short way round.
  const turn = Math.atan2(Math.sin(to.heading - from.heading), Math.cos(to.heading - from.heading));
  const still = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const seconds = still ? 0 : Math.min(1.8, Math.max(0.5, length / 2.4, Math.abs(turn) / 2.6));
  const goal = { from, to: { ...to, heading: from.heading + turn }, progress: 0, seconds, climb };
  useWalk.setState({ ...STILL, ...more, goal, moved: true });
}

/** With less than this in front of them, people see nothing but a wall. */
const VIEW = 0.9;

/** Stops a little earlier when the way ends at something. */
function keepBack(from: Walker, to: Walker): Walker {
  const length = distance(from, to);
  if (length < 0.01) return to;
  const way = scale(sub(to, from), 1 / length);
  const { home } = useDesign.getState();
  const ahead = walk(home, to, scale(way, VIEW));
  const indoors = (w: Walker) =>
    roomShapes(home.floors[w.floor]!).some(({ outer }) => contains(outer, w));
  // A glass door to the garden is a way out, but not a view.
  const free = indoors(to) && !indoors(ahead) ? 0 : dot(sub(ahead, to), way);
  const back = Math.min(length, VIEW - free);
  return back > 0.05 ? standAt(home, to, sub(to, scale(way, back))) : to;
}

/** Goes to a place on the floor that was pointed at. */
export function goTo(p: Point) {
  const { walker } = useWalk.getState();
  if (!walker) return;
  const to = keepBack(walker, standAt(useDesign.getState().home, walker, p));
  // Stairs have to be climbed.
  const climb = Math.abs(to.feet - walker.feet) > 0.05;
  start(to, climb);
}

/** Goes up the stairs, or down when they are at the top already. */
export function takeStairs(id: string) {
  const { walker } = useWalk.getState();
  const { home } = useDesign.getState();
  const floor = home.floors.findIndex((f) => f.items[id]);
  const stairs = home.floors[floor]?.items[id];
  if (!walker || stairs?.type !== 'stairs') return false;
  const end = (k: number) =>
    add(stairs, rotate({ x: 0, y: k * (stairs.depth / 2 + 0.35) }, stairs.rotation));
  const [foot, top] = [end(1), end(-1)];
  const up = walker.feet < floorElevation(home, floor) + stairs.elevation + stairs.height / 2;
  const [first, last] = up ? [foot, top] : [top, foot];
  // On the stairs already, they only go on.
  const onStairs = contains(footprint(stairs), walker);
  start({ ...walker, ...(onStairs ? last : first) }, true);
  const goal = useWalk.getState().goal!;
  useWalk.setState({ goal: { ...goal, next: onStairs ? [] : [last] } });
  return true;
}

/** Looks into the room, as stairs often end at a wall. */
function faceRoom(walker: Walker) {
  const { design } = useDesign.getState();
  const room = roomShapes(design).find(({ outer }) => contains(outer, walker));
  if (!room) return;
  const middle = labelPoint(room.outer, room.holes);
  if (distance(middle, walker) < 0.5) return;
  start({ ...walker, heading: headingTo(walker, middle), pitch: -0.08 }, false);
}

const headingTo = (from: Point, to: Point) => Math.atan2(to.x - from.x, from.y - to.y);

/** Goes to something to see it up close. */
export function inspect(id: string, aspect: number) {
  const { walker, origin } = useWalk.getState();
  const close = walker && approach(useDesign.getState().home, walker, id, aspect);
  if (!close) return false;
  start(close.walker, false, {
    focus: id,
    origin: origin ?? walker,
    eyes: close.eyes,
    fov: close.fov,
  });
  return true;
}

/** Turns the lights in a room on or off. */
export function flipSwitch(id: string) {
  const { design } = useDesign.getState();
  const { lights, hour, month, setLight } = useEditor.getState();
  const site = useDesign.getState().home.site ?? DEFAULT_SITE;
  const item = design.items[id];
  const room = item && roomShapes(design).find(({ outer }) => contains(outer, item))?.room.id;
  if (!room) return;
  const dark = sunAt(site, month, hour).height < 0.1;
  setLight(room, !(lights[room] ?? dark));
}

/** Returns to where they were before they looked at something up close. */
export function stepBack() {
  const { walker, origin } = useWalk.getState();
  if (walker) start(origin ?? { ...walker, pitch: -0.08 }, false);
}

/** Moves along towards the goal. Says whether there is more to come. */
export function advance(time: number): boolean {
  const { goal, walker } = useWalk.getState();
  if (!goal || !walker) return false;
  const { home } = useDesign.getState();
  if (goal.climb) {
    const gap = { x: goal.to.x - walker.x, y: goal.to.y - walker.y };
    const left = Math.hypot(gap.x, gap.y);
    const k = Math.min(1, (1.7 * time) / Math.max(left, 1e-6));
    const next = { ...walk(home, walker, { x: gap.x * k, y: gap.y * k }) };
    const moved = Math.hypot(next.x - walker.x, next.y - walker.y);
    if (goal.next && left > 0.2) {
      // People look where they go.
      const turn = headingTo(walker, goal.to) - next.heading;
      next.heading += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, 5 * time);
    }
    update(next);
    // Something in the way ends it as well.
    const blocked = moved < 0.2 * time;
    if (left < 0.05 || blocked) {
      const [then, ...rest] = (left < 0.6 && goal.next) || [];
      useWalk.setState({
        goal: then ? { ...goal, to: { ...goal.to, ...then }, next: rest } : null,
      });
      if (!then && goal.next) faceRoom(next);
    }
    return useWalk.getState().goal !== null;
  }
  const progress = goal.seconds ? Math.min(1, goal.progress + time / goal.seconds) : 1;
  const k = progress * progress * (3 - 2 * progress);
  const mix = (key: 'x' | 'y' | 'feet' | 'heading' | 'pitch') =>
    goal.from[key] + (goal.to[key] - goal.from[key]) * k;
  useWalk.setState({ goal: progress < 1 ? { ...goal, progress } : null });
  update({
    ...goal.to,
    x: mix('x'),
    y: mix('y'),
    feet: mix('feet'),
    heading: mix('heading'),
    pitch: mix('pitch'),
  });
  return progress < 1;
}

// Opening another home or choosing another floor starts again from there.
useDesign.subscribe(({ home, design }, previous) => {
  const { walker, focus } = useWalk.getState();
  if (!walker) return;
  if (home.id !== previous.home.id) return leaveHome();
  const floor = home.floors.indexOf(design);
  if (floor !== walker.floor) {
    useWalk.setState(STILL);
    update(startWalk(home, floor));
  } else if (focus && !design.items[focus]) stepBack();
});

// Without the 3D view there is nothing to walk in.
useEditor.subscribe(({ view }, previous) => {
  if (view === 'plan' && previous.view !== 'plan' && useWalk.getState().walker) leaveHome();
});
