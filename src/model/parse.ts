import { normalise } from './operations';
import { homeSchema, type Design, type Home } from './types';

/** Reads a home from untrusted JSON. Throws a readable error if it is unusable. */
export function parseHome(text: string): Home {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error('This file is not a Dreamspace design.');
  }
  const result = homeSchema.safeParse(json);
  if (!result.success) {
    const version = (json as { version?: unknown } | null)?.version;
    throw new Error(
      typeof version === 'number' && version > 1
        ? 'This design was made with a newer version of Dreamspace.'
        : 'This file is not a Dreamspace design.',
    );
  }
  const home = result.data;
  return { ...home, floors: home.floors.map(checkFloor) };
}

function checkFloor(design: Design): Design {
  for (const table of [
    design.walls,
    design.openings,
    design.rooms,
    design.items,
    design.notes,
    design.areas,
  ]) {
    for (const [key, entry] of Object.entries(table)) {
      if (entry.id !== key) throw new Error('This design file is damaged.');
    }
  }
  for (const wall of Object.values(design.walls)) {
    if (!Object.hasOwn(design.points, wall.a) || !Object.hasOwn(design.points, wall.b)) {
      throw new Error('This design file is damaged.');
    }
  }
  return normalise(design);
}
