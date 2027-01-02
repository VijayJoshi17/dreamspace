import { atticOf } from '../model/attic';
import { add, contains, distance, rotate, sub } from '../model/geometry';
import { floorElevation } from '../model/home';
import { roomShapes } from '../model/topology';
import type { Design, Home, Point } from '../model/types';
import { itemType } from './furniture';
import { footprint } from './placing';
import { standAt, type Walker } from './walking';

export const EYES = 1.62;

/** People bend down where the ceiling is low. */
export const eyeLevel = (design: Design, p: Point, eyes = EYES) =>
  Math.max(0.4, Math.min(eyes, (atticOf(design)?.height(p) ?? Infinity) - 0.14));

export interface CloseUp {
  walker: Walker;
  /** Height of the eyes above the feet, as people bend down to see low things. */
  eyes: number;
  /** From top to bottom, in degrees, so that the thing fills the view. */
  fov: number;
}

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const between = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/** Where to stand to have a good look at something, or null if nothing is free. */
export function approach(home: Home, walker: Walker, id: string, aspect: number): CloseUp | null {
  const design = home.floors[walker.floor]!;
  const item = design.items[id];
  const type = item && itemType(item.type);
  if (!item || !type) return null;
  const room = roomShapes(design).find(({ outer }) => contains(outer, item));
  // Seen from this far everything fits without standing on top of it.
  const size = Math.max(item.height, Math.min(item.width, 2.4));
  const comfort = clamp(size * 0.75, 0.55, 1.9);
  const oneSided = type.againstWall || type.mount === 'wall';
  const shape = footprint(item);

  let best: { walker: Walker; cost: number } | null = null;
  for (let t = 0; t < 24; t++) {
    const turn = (t / 24) * Math.PI * 2;
    const off = between(turn, 0);
    if (oneSided && off > 1.2) continue;
    // From its edge, which is not equally far on all sides.
    const ahead = { x: Math.sin(turn), y: Math.cos(turn) };
    const edge = Math.min(
      item.width / 2 / Math.max(Math.abs(ahead.x), 1e-6),
      item.depth / 2 / Math.max(Math.abs(ahead.y), 1e-6),
    );
    for (let away = comfort; away < comfort + 1.6; away += 0.15) {
      const wanted = add(
        item,
        rotate({ x: ahead.x * (edge + away), y: ahead.y * (edge + away) }, item.rotation),
      );
      if (room && !contains(room.outer, wanted)) break;
      const at = standAt(home, walker, wanted);
      // Pushed aside means that something else is there.
      if (distance(at, wanted) > 0.06 || Math.abs(at.feet - walker.feet) > 0.45) continue;
      if (!type.passable && contains(shape, at)) continue;
      const cost =
        (away - comfort) * 1.5 + off * (oneSided ? 1 : 0.35) + distance(at, walker) * 0.25;
      if (!best || cost < best.cost) best = { walker: at, cost };
      break;
    }
  }
  if (!best) return null;
  const to = sub(item, best.walker);
  const far = Math.max(0.4, Math.hypot(to.x, to.y));
  const middle = floorElevation(home, walker.floor) + item.elevation + item.height / 2;
  const eyes = Math.min(
    eyeLevel(design, best.walker),
    clamp(middle - best.walker.feet + far * 0.35, 0.9, EYES),
  );
  const pitch = Math.atan2(middle - best.walker.feet - eyes, far);
  const near = Math.max(0.35, Math.hypot(far, middle - best.walker.feet - eyes) - item.depth / 2);
  const tall = Math.max(item.height, Math.max(item.width, item.depth) / aspect) * 1.25;
  return {
    walker: { ...best.walker, heading: Math.atan2(to.x, -to.y), pitch: clamp(pitch, -1.3, 1.3) },
    eyes,
    fov: clamp((Math.atan(tall / 2 / near) * 360) / Math.PI, 22, 68),
  };
}
