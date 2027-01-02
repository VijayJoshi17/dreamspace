import { add, contains, distance, sub } from './geometry';
import { edit, newId, normalise } from './operations';
import { GRID } from './snap';
import { roomShapes, topology } from './topology';
import type { Design, Point } from './types';

/**
 * Moves a room with everything in it. Walls it shares with a neighbour stay
 * there, and the room takes along copies.
 */
export function moveRoom(design: Design, id: string, delta: Point): Design {
  const shape = roomShapes(design).find((r) => r.room.id === id);
  if (!shape || (delta.x === 0 && delta.y === 0)) return design;
  const { faces, sides } = topology(design);
  const index = faces.indexOf(shape.face);
  const inside = (p: Point) => contains(shape.outer, p);

  const own = new Set<string>();
  const shared = new Set<string>();
  for (const wall of Object.values(design.walls)) {
    const around = [sides[wall.id]!.left, sides[wall.id]!.right];
    const middle = add(design.points[wall.a]!, design.points[wall.b]!);
    if (around.includes(index)) {
      // Rooms that stand within this one come along.
      const other = around.find((face) => face !== index);
      const nested =
        other !== undefined &&
        faces[other]!.points.every(
          (p) => inside(design.points[p]!) && !shape.face.points.includes(p),
        );
      (other === undefined || nested ? own : shared).add(wall.id);
    } else if (inside({ x: middle.x / 2, y: middle.y / 2 })) own.add(wall.id);
  }

  const moved = edit(design, (draft) => {
    const stays = new Set(
      Object.values(design.walls)
        .filter((w) => !own.has(w.id))
        .flatMap((w) => [w.a, w.b]),
    );
    const renamed = new Map<string, string>();
    const point = (old: string) => {
      const known = renamed.get(old);
      if (known) return known;
      const name = stays.has(old) ? newId() : old;
      draft.points[name] = add(design.points[old]!, delta);
      renamed.set(old, name);
      return name;
    };
    for (const wallId of own) {
      const wall = draft.walls[wallId]!;
      draft.walls[wallId] = { ...wall, a: point(wall.a), b: point(wall.b) };
    }
    const curves = new Map<string, string>();
    for (const wallId of shared) {
      const wall = draft.walls[wallId]!;
      const copy = { ...wall, id: newId(), a: point(wall.a), b: point(wall.b) };
      if (wall.curve) {
        if (!curves.has(wall.curve)) curves.set(wall.curve, newId());
        copy.curve = curves.get(wall.curve);
      }
      draft.walls[copy.id] = copy;
    }
    for (const room of Object.values(draft.rooms)) {
      const nested =
        room.id !== id && room.points.every((p) => inside(design.points[p]!) && renamed.has(p));
      if (room.id === id || nested) {
        draft.rooms[room.id] = { ...room, points: room.points.map((p) => renamed.get(p) ?? p) };
      }
    }
    for (const item of Object.values(draft.items)) {
      if (inside(item)) draft.items[item.id] = { ...item, ...add(item, delta) };
    }
    for (const note of Object.values(draft.notes)) {
      if (note.kind === 'label' && inside(note)) {
        draft.notes[note.id] = { ...note, ...add(note, delta) };
      } else if (note.kind === 'dimension' && inside(note.a) && inside(note.b)) {
        draft.notes[note.id] = { ...note, a: add(note.a, delta), b: add(note.b, delta) };
      }
    }
  });
  return normalise(moved);
}

/** Lets a moving room settle on the grid, or with a corner on another one. */
export function snapRoomShift(design: Design, id: string, delta: Point, tolerance: number): Point {
  const room = design.rooms[id];
  if (!room) return delta;
  const others = Object.entries(design.points)
    .filter(([p]) => !room.points.includes(p))
    .map(([, p]) => p);
  let best = tolerance;
  let shift = {
    x: Math.round(delta.x / GRID) * GRID,
    y: Math.round(delta.y / GRID) * GRID,
  };
  // Its old place counts too, as neighbours keep their walls.
  const corners = room.points.map((p) => design.points[p]!);
  for (const corner of corners) {
    const target = add(corner, delta);
    for (const other of [...others, ...corners]) {
      const gap = distance(target, other);
      if (gap >= best) continue;
      best = gap;
      shift = sub(other, corner);
    }
  }
  return shift;
}
