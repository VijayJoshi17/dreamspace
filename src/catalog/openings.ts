import { leftOf, dot, project, sub } from '../model/geometry';
import { addOpening, fitOpening, newId, wallLength } from '../model/operations';
import type { Design, Opening, Point } from '../model/types';

export interface OpeningPreset {
  style: string;
  name: string;
  kind: Opening['kind'];
  width: number;
  height: number;
  sill: number;
  /** Has leaves that turn on hinges. */
  hinged?: boolean;
}

export const OPENINGS: OpeningPreset[] = [
  {
    style: 'panel',
    name: 'Panel door',
    kind: 'door',
    width: 0.9,
    height: 2.1,
    sill: 0,
    hinged: true,
  },
  {
    style: 'glazed',
    name: 'Glazed door',
    kind: 'door',
    width: 0.9,
    height: 2.1,
    sill: 0,
    hinged: true,
  },
  {
    style: 'double',
    name: 'Double door',
    kind: 'door',
    width: 1.6,
    height: 2.1,
    sill: 0,
    hinged: true,
  },
  { style: 'sliding', name: 'Sliding glass door', kind: 'door', width: 2.4, height: 2.2, sill: 0 },
  { style: 'passage', name: 'Open passage', kind: 'opening', width: 1.2, height: 2.3, sill: 0 },
  {
    style: 'casement',
    name: 'Casement window',
    kind: 'window',
    width: 0.8,
    height: 1.2,
    sill: 0.9,
  },
  { style: 'twin', name: 'Twin window', kind: 'window', width: 1.5, height: 1.2, sill: 0.9 },
  { style: 'picture', name: 'Picture window', kind: 'window', width: 2.2, height: 1.5, sill: 0.6 },
  { style: 'grid', name: 'Grid window', kind: 'window', width: 1.2, height: 1.4, sill: 0.8 },
  { style: 'tall', name: 'Full-height window', kind: 'window', width: 1, height: 2.3, sill: 0.1 },
];

export const openingPreset = (style: string) =>
  OPENINGS.find((o) => o.style === style) ?? OPENINGS[0]!;

/** The wall nearest to a position, if it is within reach of the wall's surface. */
export function wallNear(design: Pick<Design, 'points' | 'walls'>, p: Point, reach: number) {
  let best: { wall: Design['walls'][string]; at: number; distance: number } | null = null;
  for (const wall of Object.values(design.walls)) {
    const hit = project(p, design.points[wall.a]!, design.points[wall.b]!);
    const distance = Math.max(0, hit.distance - wall.thickness / 2);
    if (distance <= reach && (!best || distance < best.distance)) {
      best = { wall, at: hit.t * wallLength(design, wall), distance };
    }
  }
  return best;
}

/** What placing a door or window at a position would add, if anything fits. */
export function openingAt(
  design: Design,
  preset: OpeningPreset,
  p: Point,
  reach: number,
): Opening | null {
  const near = wallNear(design, p, reach);
  if (!near) return null;
  const { wall } = near;
  const at = wall.curve ? near.at : fitOpening(design, wall, preset.width, near.at);
  if (at === null) return null;
  const a = design.points[wall.a]!;
  const onLeft = dot(sub(p, a), leftOf(sub(design.points[wall.b]!, a))) > 0;
  const opening: Opening = {
    id: newId(),
    wall: wall.id,
    kind: preset.kind,
    style: preset.style,
    at,
    width: preset.width,
    height: preset.height,
    sill: preset.sill,
    hinge: 'start',
    swing: onLeft ? 'left' : 'right',
    frame: { material: 'paint', color: '#fbfaf7' },
  };
  // The curve would get a flat piece for it, if there is room for one.
  return wall.curve && addOpening(design, opening) === design ? null : opening;
}
