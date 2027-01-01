import type { Finish } from '../model/types';

export interface Material {
  id: string;
  name: string;
  /** Used when the finish does not set its own colour. */
  color: string;
  roughness: number;
  metalness?: number;
  /** Gives off light of its own. */
  glow?: number;
  opacity?: number;
}

export const MATERIALS: Material[] = [
  { id: 'paint', name: 'Matt paint', color: '#f2efe9', roughness: 0.9 },
  { id: 'lacquer', name: 'Lacquer', color: '#f4f4f1', roughness: 0.3 },
  { id: 'oak', name: 'Oak', color: '#c69c6d', roughness: 0.65 },
  { id: 'ash', name: 'Ash', color: '#dcc7a4', roughness: 0.65 },
  { id: 'walnut', name: 'Walnut', color: '#76513a', roughness: 0.6 },
  { id: 'wenge', name: 'Wenge', color: '#43332b', roughness: 0.6 },
  { id: 'tile', name: 'Ceramic tile', color: '#e3e6e5', roughness: 0.25 },
  { id: 'marble', name: 'Marble', color: '#ebe9e6', roughness: 0.2 },
  { id: 'slate', name: 'Slate', color: '#596065', roughness: 0.7 },
  { id: 'concrete', name: 'Concrete', color: '#a9aaa7', roughness: 0.85 },
  { id: 'brick', name: 'Brick', color: '#a65f47', roughness: 0.9 },
  { id: 'linen', name: 'Linen', color: '#cfc6b6', roughness: 1 },
  { id: 'wool', name: 'Wool', color: '#7d8b8f', roughness: 1 },
  { id: 'leather', name: 'Leather', color: '#8a5a3c', roughness: 0.45 },
  { id: 'steel', name: 'Brushed steel', color: '#b9bdc0', roughness: 0.35, metalness: 0.9 },
  { id: 'brass', name: 'Brass', color: '#c5a05a', roughness: 0.3, metalness: 0.9 },
  { id: 'glass', name: 'Glass', color: '#cfe4ea', roughness: 0.05, opacity: 0.3 },
  { id: 'mirror', name: 'Mirror', color: '#dfe6e8', roughness: 0.03, metalness: 1 },
  { id: 'glow', name: 'Lit shade', color: '#fff0d2', roughness: 1, glow: 0.9 },
];

const byId = new Map(MATERIALS.map((m) => [m.id, m]));

/** Files may name a material that no longer exists; fall back to paint. */
export const materialOf = (finish: Finish): Material => byId.get(finish.material) ?? MATERIALS[0]!;

export const finishColor = (finish: Finish) => finish.color ?? materialOf(finish).color;
