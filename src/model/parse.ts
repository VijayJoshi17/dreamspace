import { normalise } from './operations';
import { designSchema, type Design } from './types';

/** Reads a design from untrusted JSON. Throws a readable error if it is unusable. */
export function parseDesign(text: string): Design {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error('This file is not a Dreamspace design.');
  }
  const result = designSchema.safeParse(json);
  if (!result.success) {
    const version = (json as { version?: unknown } | null)?.version;
    throw new Error(
      typeof version === 'number' && version > 1
        ? 'This design was made with a newer version of Dreamspace.'
        : 'This file is not a Dreamspace design.',
    );
  }
  const design = result.data;
  for (const table of [design.walls, design.openings, design.rooms, design.items]) {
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
