import { add, clamp, cross, distance, lerp, project, scale, sub, unit } from './geometry';
import { mostBend, runOf, runs, shapeRun, wholeWalls, type Run } from './curve';
import { roomShapes, topology } from './topology';
import type { Design, Finish, Opening, Point, Room, Side, Wall, Note } from './types';

export const DEFAULT_WALL = { height: 2.7, thickness: 0.15 };
const WALL_FINISH: Finish = { material: 'paint', color: '#f2efe9' };
const FLOOR_FINISH: Finish = { material: 'oak-planks' };
const CEILING_FINISH: Finish = { material: 'paint', color: '#fafaf8' };

/** Points closer than this are the same corner. */
const TOLERANCE = 0.01;

export const newId = () => crypto.randomUUID().slice(0, 13);

export function emptyDesign(name = 'Ground floor'): Design {
  return {
    id: newId(),
    name,
    points: {},
    walls: {},
    openings: {},
    rooms: {},
    items: {},
    notes: {},
    areas: {},
  };
}

const TABLES = ['points', 'walls', 'openings', 'rooms', 'items', 'notes', 'areas'] as const;

/**
 * Runs `change` on a copy whose tables may be written to. Entries themselves
 * are shared with the original and must be replaced, not mutated. Tables that
 * end up unchanged keep their identity, so views can skip work.
 */
export function edit(design: Design, change: (draft: Design) => void): Design {
  const draft: Design = { ...design };
  for (const t of TABLES) Object.assign(draft, { [t]: { ...design[t] } });
  change(draft);
  let changed = draft.name !== design.name || draft.id !== design.id;
  for (const t of TABLES) {
    const before: Record<string, unknown> = design[t];
    const after: Record<string, unknown> = draft[t];
    const keys = Object.keys(after);
    const same =
      keys.length === Object.keys(before).length && keys.every((k) => after[k] === before[k]);
    if (same) Object.assign(draft, { [t]: before });
    else changed = true;
  }
  return changed ? draft : design;
}

export const wallLength = (design: Pick<Design, 'points'>, wall: Wall) =>
  distance(design.points[wall.a]!, design.points[wall.b]!);

/** Position on a wall's centre line, `at` metres from its start. */
export function alongWall(design: Pick<Design, 'points'>, wall: Wall, at: number): Point {
  const a = design.points[wall.a]!;
  const d = unit(sub(design.points[wall.b]!, a));
  return { x: a.x + d.x * at, y: a.y + d.y * at };
}

/* ---------------------------------------------------------------- openings */

/**
 * The position closest to `at` where an opening of this width fits between the
 * wall ends and the other openings, or null when there is no such place.
 */
export function fitOpening(
  design: Pick<Design, 'points' | 'walls' | 'openings'>,
  wall: Wall,
  width: number,
  at: number,
  ignore?: string,
): number | null {
  const margin = wall.thickness / 2 + 0.03;
  const gap = 0.05;
  // Centres are free between these limits, minus a zone around each neighbour.
  let free: [number, number][] = [
    [margin + width / 2, wallLength(design, wall) - margin - width / 2],
  ];
  for (const o of Object.values(design.openings)) {
    if (o.wall !== wall.id || o.id === ignore) continue;
    const reach = (o.width + width) / 2 + gap;
    free = free.flatMap(([from, to]): [number, number][] => [
      [from, Math.min(to, o.at - reach)],
      [Math.max(from, o.at + reach), to],
    ]);
  }
  let best: number | null = null;
  for (const [from, to] of free) {
    if (to < from - 1e-9) continue;
    const candidate = clamp(at, from, Math.max(from, to));
    if (best === null || Math.abs(candidate - at) < Math.abs(best - at)) best = candidate;
  }
  return best;
}

/** Moves openings that no longer fit their wall, removing those that cannot. */
function settleOpenings(draft: Design) {
  const openings = Object.values(draft.openings);
  draft.openings = {};
  for (const o of openings) {
    const wall = draft.walls[o.wall];
    if (!wall) continue;
    const at = fitOpening(draft, wall, o.width, o.at);
    if (at === null) continue;
    const sill = Math.min(o.sill, Math.max(0, wall.height - 0.3));
    const height = Math.min(o.height, wall.height - sill);
    const same = at === o.at && sill === o.sill && height === o.height;
    draft.openings[o.id] = same ? o : { ...o, at, sill, height };
  }
}

/* ------------------------------------------------------------------- walls */

/**
 * Restores the wall graph after any change: joins coincident corners, splits
 * walls where they touch or cross, drops duplicates, and updates the openings
 * and rooms that depend on them.
 */
function tidy(draft: Design) {
  const used = new Set(Object.values(draft.walls).flatMap((w) => [w.a, w.b]));
  for (const id of Object.keys(draft.points)) if (!used.has(id)) delete draft.points[id];

  // Where walls overlap, the one that was there first wins.
  const age = new Map(Object.keys(draft.walls).map((id, i) => [id, i]));

  const split = (wall: Wall, pointId: string) => {
    const cut = distance(draft.points[wall.a]!, draft.points[pointId]!);
    const rest: Wall = { ...wall, id: newId(), a: pointId };
    age.set(rest.id, age.get(wall.id)!);
    draft.walls[wall.id] = { ...wall, b: pointId };
    draft.walls[rest.id] = rest;
    for (const o of Object.values(draft.openings)) {
      if (o.wall === wall.id && o.at > cut) {
        draft.openings[o.id] = { ...o, wall: rest.id, at: o.at - cut };
      }
    }
  };

  const mergePoints = () => {
    const ids = Object.keys(draft.points);
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const [keep, drop] = [ids[i]!, ids[j]!];
        if (distance(draft.points[keep]!, draft.points[drop]!) > TOLERANCE) continue;
        for (const w of Object.values(draft.walls)) {
          if (w.a !== drop && w.b !== drop) continue;
          draft.walls[w.id] = { ...w, a: w.a === drop ? keep : w.a, b: w.b === drop ? keep : w.b };
        }
        delete draft.points[drop];
        return true;
      }
    }
    return false;
  };

  const dropDuplicates = () => {
    const seen = new Map<string, Wall>();
    const walls = Object.values(draft.walls).sort((v, w) => age.get(v.id)! - age.get(w.id)!);
    for (const w of walls) {
      if (w.a === w.b) {
        delete draft.walls[w.id];
        continue;
      }
      const key = [w.a, w.b].sort().join(' ');
      const kept = seen.get(key);
      if (!kept) {
        seen.set(key, w);
        continue;
      }
      const length = wallLength(draft, w);
      for (const o of Object.values(draft.openings)) {
        if (o.wall !== w.id) continue;
        draft.openings[o.id] =
          kept.a === w.a ? { ...o, wall: kept.id } : { ...turnOpening(o, length), wall: kept.id };
      }
      delete draft.walls[w.id];
    }
  };

  const splitAtPoint = () => {
    for (const w of Object.values(draft.walls)) {
      const a = draft.points[w.a]!;
      const b = draft.points[w.b]!;
      for (const [id, p] of Object.entries(draft.points)) {
        if (id === w.a || id === w.b) continue;
        if (project(p, a, b).distance <= TOLERANCE) {
          split(w, id);
          return true;
        }
      }
    }
    return false;
  };

  const splitAtCrossing = () => {
    const walls = Object.values(draft.walls);
    for (let i = 0; i < walls.length; i++) {
      for (let j = i + 1; j < walls.length; j++) {
        const [v, w] = [walls[i]!, walls[j]!];
        if (v.a === w.a || v.a === w.b || v.b === w.a || v.b === w.b) continue;
        const p = draft.points[v.a]!;
        const q = draft.points[w.a]!;
        const d = sub(draft.points[v.b]!, p);
        const e = sub(draft.points[w.b]!, q);
        const denominator = cross(d, e);
        if (Math.abs(denominator) < 1e-9) continue;
        const t = cross(sub(q, p), e) / denominator;
        const u = cross(sub(q, p), d) / denominator;
        if (t <= 0 || t >= 1 || u <= 0 || u >= 1) continue;
        const id = newId();
        draft.points[id] = lerp(p, draft.points[v.b]!, t);
        split(v, id);
        split(w, id);
        return true;
      }
    }
    return false;
  };

  // Each pass fixes one problem. The cap only guards against a tolerance
  // corner case going back and forth forever.
  for (let i = 0; i < 2_000; i++) {
    if (mergePoints()) continue;
    dropDuplicates();
    if (!splitAtPoint() && !splitAtCrossing()) break;
  }

  // A wall that meets a curve may leave a piece too short for its corners.
  for (const run of wholeWalls(draft)) {
    const chords = run.pieces.map((p) => p.chord);
    const short = Math.min(chords[0]!, chords.at(-1)!);
    if (run.bend === 0 || short >= 0.15 || short > 0.6 * Math.max(...chords)) continue;
    shapeRun(draft, run, run.bend, newId);
  }

  settleOpenings(draft);
  updateRooms(draft);
}

const turnOpening = (o: Opening, length: number): Opening => ({
  ...o,
  at: length - o.at,
  hinge: o.hinge === 'start' ? 'end' : 'start',
  swing: o.swing === 'left' ? 'right' : 'left',
});

/** Adds connected walls through the given positions. */
export function addWalls(
  design: Design,
  path: Point[],
  options: Partial<Pick<Wall, 'height' | 'thickness' | 'left' | 'right'>> = {},
): Design {
  return edit(design, (draft) => {
    const ids = path.map((p) => {
      const id = newId();
      draft.points[id] = { x: p.x, y: p.y };
      return id;
    });
    ids.slice(1).forEach((b, i) => {
      const id = newId();
      draft.walls[id] = {
        ...DEFAULT_WALL,
        left: WALL_FINISH,
        right: WALL_FINISH,
        ...options,
        id,
        a: ids[i]!,
        b,
      };
    });
    tidy(draft);
  });
}

export function addRectangle(design: Design, p: Point, q: Point): Design {
  const [x1, x2] = [Math.min(p.x, q.x), Math.max(p.x, q.x)];
  const [y1, y2] = [Math.min(p.y, q.y), Math.max(p.y, q.y)];
  return addWalls(design, [
    { x: x1, y: y1 },
    { x: x1, y: y2 },
    { x: x2, y: y2 },
    { x: x2, y: y1 },
    { x: x1, y: y1 },
  ]);
}

/** Moves corners; openings on the affected walls stay where they are. */
export function movePoints(design: Design, moves: Record<string, Point>): Design {
  return edit(design, (draft) => {
    for (const [id, p] of Object.entries(moves)) {
      if (draft.points[id]) draft.points[id] = { x: p.x, y: p.y };
    }
    for (const run of wholeWalls(design)) {
      const [a, b] = [run.walls[0]!.a, run.walls.at(-1)!.b];
      if (run.walls.length === 1 || !(a in moves || b in moves)) continue;
      const shift = sub(draft.points[a]!, run.a);
      if (distance(shift, sub(draft.points[b]!, run.b)) < 1e-9) {
        for (const w of run.walls.slice(1)) draft.points[w.a] = add(draft.points[w.a]!, shift);
      } else {
        const grown = distance(draft.points[a]!, draft.points[b]!) / distance(run.a, run.b);
        reshape(draft, run, run.bend * grown);
      }
    }
    for (const o of Object.values(draft.openings)) {
      const wall = draft.walls[o.wall];
      if (!wall || wall.curve) continue;
      // Sliding a whole wall carries its openings along.
      if (!(wall.a in moves) || wall.b in moves) continue;
      const world = alongWall(design, wall, o.at);
      const { t } = project(world, draft.points[wall.a]!, draft.points[wall.b]!);
      draft.openings[o.id] = { ...o, at: t * wallLength(draft, wall) };
    }
    tidy(draft);
  });
}

export function moveWall(design: Design, wallId: string, delta: Point): Design {
  const run = runOf(design, wallId);
  if (!run) return design;
  return movePoints(design, {
    [run.walls[0]!.a]: add(run.a, delta),
    [run.walls.at(-1)!.b]: add(run.b, delta),
  });
}

/** Gives a run another shape, leaving out openings when they no longer fit. */
function reshape(draft: Design, run: Run, bend: number) {
  if (shapeRun(draft, run, bend, newId)) return;
  const ids = new Set(run.walls.map((w) => w.id));
  for (const o of Object.values(draft.openings)) if (ids.has(o.wall)) delete draft.openings[o.id];
  if (!shapeRun(draft, run, bend, newId)) shapeRun(draft, run, 0, newId);
}

/**
 * Bends a wall until its middle is this far from the straight line between its
 * ends, to the left of its direction when positive. At 0 it is straight.
 */
export function bendWall(design: Design, wallId: string, bend: number): Design {
  const run = runOf(design, wallId);
  if (!run || Math.abs(run.bend - clamp(bend, -mostBend(run), mostBend(run))) < 1e-4) return design;
  return edit(design, (draft) => {
    // Doors and windows are not lost to a shape that has no place for them.
    if (shapeRun(draft, run, bend, newId)) tidy(draft);
  });
}

/** Changes a wall's length by moving its end point along its direction. */
export function setWallLength(design: Design, wallId: string, length: number): Design {
  const run = runOf(design, wallId);
  if (!run || length < 0.1) return design;
  const end = add(run.a, scale(unit(sub(run.b, run.a)), length));
  return movePoints(design, { [run.walls.at(-1)!.b]: end });
}

export function updateWall(
  design: Design,
  wallId: string,
  change: Partial<Omit<Wall, 'id' | 'a' | 'b'>>,
): Design {
  return edit(design, (draft) => {
    const run = runOf(design, wallId);
    if (!run) return;
    for (const wall of run.walls) draft.walls[wall.id] = { ...wall, ...change };
    if (run.walls.length > 1 && change.thickness !== undefined) {
      reshape(draft, runOf(draft, wallId)!, run.bend);
      tidy(draft);
    } else settleOpenings(draft);
  });
}

/** Every wall surface facing a room. */
export function roomWalls(design: Design, roomId: string): [Wall, Side][] {
  const face = roomShapes(design).find((r) => r.room.id === roomId)?.face;
  const { faces, sides } = topology(design);
  const index = face ? faces.indexOf(face) : -1;
  if (index < 0) return [];
  return Object.values(design.walls).flatMap((w) =>
    (['left', 'right'] as const)
      .filter((side) => sides[w.id]![side] === index)
      .map((side): [Wall, Side] => [w, side]),
  );
}

export function roomWallFinish(design: Design, roomId: string): Finish {
  const [first] = roomWalls(design, roomId);
  return first ? first[0][first[1]] : WALL_FINISH;
}

export function setRoomWalls(design: Design, roomId: string, finish: Finish): Design {
  return edit(design, (draft) => {
    for (const [{ id }, side] of roomWalls(design, roomId)) {
      draft.walls[id] = { ...draft.walls[id]!, [side]: finish };
    }
  });
}

export function removeWall(design: Design, wallId: string): Design {
  return edit(design, (draft) => {
    const run = runOf(design, wallId);
    if (!run) return;
    for (const wall of run.walls) delete draft.walls[wall.id];
    joinStraight(draft, run.walls[0]!.a);
    joinStraight(draft, run.walls.at(-1)!.b);
    tidy(draft);
  });
}

export function removePoint(design: Design, pointId: string): Design {
  return edit(design, (draft) => {
    for (const w of Object.values(draft.walls)) {
      if (w.a !== pointId && w.b !== pointId) continue;
      for (const piece of runs(design).get(w.id)!.walls) delete draft.walls[piece.id];
    }
    tidy(draft);
  });
}

/** Turns two walls in a straight line back into one once nothing divides them. */
function joinStraight(draft: Design, pointId: string) {
  const attached = Object.values(draft.walls).filter((w) => w.a === pointId || w.b === pointId);
  if (attached.length !== 2) return;
  const [first, second] = attached as [Wall, Wall];
  if (first.curve || second.curve) return;
  const start = first.a === pointId ? first.b : first.a;
  const end = second.a === pointId ? second.b : second.a;
  const d = unit(sub(draft.points[pointId]!, draft.points[start]!));
  const e = unit(sub(draft.points[end]!, draft.points[pointId]!));
  if (distance(d, e) > 1e-3) return;

  const alike = (f: Finish, g: Finish) => f.material === g.material && f.color === g.color;
  const reversed = (first.a === pointId) !== (second.b === pointId);
  const [left, right] = reversed ? [second.right, second.left] : [second.left, second.right];
  if (
    first.height !== second.height ||
    first.thickness !== second.thickness ||
    !alike(first.left, left) ||
    !alike(first.right, right)
  ) {
    return;
  }

  const firstLength = wallLength(draft, first);
  const secondLength = wallLength(draft, second);
  const forwards = first.b === pointId;
  for (const o of Object.values(draft.openings)) {
    if (o.wall === second.id) {
      const turned = reversed ? turnOpening(o, secondLength) : o;
      const at = forwards ? firstLength + turned.at : turned.at;
      draft.openings[o.id] = { ...turned, wall: first.id, at };
    } else if (o.wall === first.id && !forwards) {
      draft.openings[o.id] = { ...o, at: o.at + secondLength };
    }
  }
  delete draft.walls[second.id];
  draft.walls[first.id] = forwards ? { ...first, b: end } : { ...first, a: end };
}

/* ------------------------------------------------------------------- rooms */

/** Matches enclosed faces to the rooms that were there before. */
function updateRooms(draft: Design) {
  const previous = Object.values(draft.rooms);
  const faces = topology(draft).faces;
  const pairs = faces.flatMap((face, index) =>
    previous.map((room) => {
      const shared = room.points.filter((id) => face.points.includes(id)).length;
      const score = shared / (room.points.length + face.points.length - shared);
      return { index, room, score: shared < 2 ? 0 : score };
    }),
  );
  pairs.sort((p, q) => q.score - p.score);

  const matched = new Map<number, Room>();
  const taken = new Set<string>();
  for (const { index, room, score } of pairs) {
    if (score === 0 || matched.has(index) || taken.has(room.id)) continue;
    matched.set(index, room);
    taken.add(room.id);
  }

  draft.rooms = {};
  const names = new Set([...matched.values()].map((r) => r.name));
  faces.forEach((face, index) => {
    let room = matched.get(index);
    if (!room) {
      // A room that was divided in two passes its finishes on to both halves.
      const source = pairs.find((p) => p.index === index && p.score > 0)?.room;
      let n = 1;
      while (names.has(`Room ${n}`)) n++;
      names.add(`Room ${n}`);
      room = {
        id: newId(),
        name: `Room ${n}`,
        points: face.points,
        floor: source?.floor ?? FLOOR_FINISH,
        ceiling: source?.ceiling ?? CEILING_FINISH,
      };
    }
    const same =
      room.points.length === face.points.length &&
      room.points.every((id, i) => id === face.points[i]);
    draft.rooms[room.id] = same ? room : { ...room, points: face.points };
  });
}

/** Rebuilds everything derived; used on designs that come from outside. */
export const normalise = (design: Design): Design => edit(design, tidy);

/* ------------------------------------------------------------ simple edits */

/** Replaces part of an entry, leaving the design untouched if it is gone. */
export function patch<T extends 'rooms' | 'items' | 'areas'>(
  design: Design,
  table: T,
  id: string,
  change: Partial<Omit<Design[T][string], 'id'>>,
): Design {
  if (!design[table][id]) return design;
  return edit(design, (draft) => {
    Object.assign(draft[table], { [id]: { ...draft[table][id], ...change } });
  });
}

/** Changes an opening, keeping it inside its wall and clear of others. */
export function updateOpening(
  design: Design,
  id: string,
  change: Partial<Omit<Opening, 'id'>>,
): Design {
  const current = design.openings[id];
  if (!current) return design;
  const next = { ...current, ...change };
  const wall = design.walls[next.wall];
  if (!wall) return design;
  next.sill = clamp(next.sill, 0, wall.height - 0.3);
  next.height = clamp(next.height, 0.3, wall.height - next.sill);
  const from = design.walls[current.wall];
  if (wall.curve || from?.curve) return placeInCurve(design, next);
  const at = fitOpening(design, wall, next.width, next.at, id);
  if (at === null) return design;
  return edit(design, (draft) => {
    draft.openings[id] = { ...next, at };
  });
}

/** Divides curves again so that an opening gets a flat piece of its own. */
function placeInCurve(design: Design, opening: Opening): Design {
  const before = design.openings[opening.id];
  const run = runOf(design, opening.wall)!;
  const left = before && runOf(design, before.wall);
  let fits = true;
  const next = edit(design, (draft) => {
    draft.openings[opening.id] = opening;
    if (left && left !== run && left.walls.length > 1) shapeRun(draft, left, left.bend, newId);
    if (run.walls.length > 1) fits = shapeRun(draft, run, run.bend, newId, opening.id);
    else {
      const wall = run.walls[0]!;
      const at = fitOpening(draft, wall, opening.width, opening.at, opening.id);
      fits = at !== null;
      if (at !== null) draft.openings[opening.id] = { ...opening, at };
    }
    if (fits) tidy(draft);
  });
  return fits ? next : design;
}

export function addOpening(design: Design, opening: Opening): Design {
  const wall = design.walls[opening.wall];
  if (!wall) return design;
  if (wall.curve) {
    const sill = Math.min(opening.sill, wall.height - 0.3);
    const height = Math.min(opening.height, wall.height - sill);
    return placeInCurve(design, { ...opening, sill, height });
  }
  const at = fitOpening(design, wall, opening.width, opening.at);
  if (at === null) return design;
  const sill = Math.min(opening.sill, wall.height - 0.3);
  return edit(design, (draft) => {
    draft.openings[opening.id] = {
      ...opening,
      at,
      sill,
      height: Math.min(opening.height, wall.height - sill),
    };
  });
}

export function remove(
  design: Design,
  table: 'openings' | 'items' | 'notes' | 'areas',
  id: string,
): Design {
  return edit(design, (draft) => {
    const wall = table === 'openings' ? design.openings[id]?.wall : undefined;
    delete draft[table][id];
    const run = wall && design.walls[wall]?.curve ? runOf(design, wall) : undefined;
    if (!run || run.walls.length === 1) return;
    // The flat piece it was in becomes round again.
    shapeRun(draft, run, run.bend, newId);
    tidy(draft);
  });
}

export function setNote(design: Design, note: Note): Design {
  return edit(design, (draft) => {
    draft.notes[note.id] = note;
  });
}

export function moveNote(design: Design, id: string, delta: Point): Design {
  const note = design.notes[id];
  if (!note) return design;
  return setNote(
    design,
    note.kind === 'label'
      ? { ...note, ...add(note, delta) }
      : { ...note, a: add(note.a, delta), b: add(note.b, delta) },
  );
}
