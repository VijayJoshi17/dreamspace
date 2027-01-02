import { contains } from './geometry';
import { edit, emptyDesign, newId, normalise } from './operations';
import { roomShapes, topology } from './topology';
import type { Design, Home, Point } from './types';

/** Thickness of the structure between two floors. */
export const SLAB = 0.25;

export const emptyHome = (name = 'Untitled home'): Home => ({
  version: 1,
  id: newId(),
  name,
  floors: [emptyDesign()],
});

/** From a floor's surface to the underside of the next one. */
export const floorHeight = (floor: Design) =>
  Math.max(0, ...Object.values(floor.walls).map((w) => w.height)) || 2.7;

/** Height of a floor's surface above the ground. */
export const floorElevation = (home: Home, index: number) =>
  home.floors.slice(0, index).reduce((sum, f) => sum + floorHeight(f) + SLAB, 0);

const ORDINALS = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth'];

/** Adds a floor on top, starting from the outside walls of the one below. */
export function addFloor(home: Home): Home {
  const below = home.floors.at(-1)!;
  const { sides } = topology(below);
  const names = new Set(home.floors.map((f) => f.name));
  const name = ORDINALS.map((o) => `${o} floor`).find((n) => !names.has(n));
  const floor = edit(emptyDesign(name ?? `Floor ${home.floors.length + 1}`), (draft) => {
    for (const wall of Object.values(below.walls)) {
      const { left, right } = sides[wall.id]!;
      if ((left === undefined) === (right === undefined)) continue;
      draft.walls[wall.id] = wall;
      draft.points[wall.a] = below.points[wall.a]!;
      draft.points[wall.b] = below.points[wall.b]!;
    }
  });
  // The roof moves up, and the ceilings below it become level.
  const floors = home.floors.map((f) => (f === below && f.slope ? { ...f, slope: undefined } : f));
  return { ...home, floors: [...floors, normalise(floor)] };
}

export function removeFloor(home: Home, id: string): Home {
  if (home.floors.length === 1) return home;
  return { ...home, floors: home.floors.filter((f) => f.id !== id) };
}

/**
 * Openings that stairs cut in the floor above. Only those well inside a single
 * room count, so that the floor around them stays in one piece.
 */
export function stairwells(below: Design | undefined, above: Design, footprint: Footprint) {
  if (!below) return [];
  const rooms = roomShapes(above);
  return Object.values(below.items)
    .filter((item) => item.type === 'stairs')
    .map((item) => footprint({ ...item, width: item.width - 0.02, depth: item.depth - 0.02 }))
    .filter((corners) =>
      rooms.some(
        ({ outer, holes }) =>
          corners.every((c) => contains(outer, c)) &&
          !holes.some((h) => corners.some((c) => contains(h, c))),
      ),
    );
}
type Footprint = (item: Design['items'][string]) => Point[];
