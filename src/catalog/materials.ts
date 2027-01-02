import type { Finish } from '../model/types';
import { PATTERNS, type PatternName } from './textures';

/** Where a material is offered. Any of them works anywhere. */
export type Use = 'wall' | 'floor' | 'object' | 'roof' | 'ground';

export interface Material {
  id: string;
  name: string;
  uses: Use[];
  /** Used when the finish does not set its own colour. */
  color: string;
  roughness: number;
  metalness?: number;
  pattern?: PatternName;
  /** How strongly the pattern stands out as relief. */
  relief?: number;
  /** Gives off light of its own. */
  glow?: number;
  opacity?: number;
}

const all: Use[] = ['wall', 'floor', 'object'];

export const MATERIALS: Material[] = [
  { id: 'paint', name: 'Matt paint', uses: ['wall', 'object'], color: '#f2efe9', roughness: 0.9 },
  { id: 'lacquer', name: 'Lacquer', uses: ['object'], color: '#f4f4f1', roughness: 0.3 },
  {
    id: 'plaster',
    name: 'Textured plaster',
    uses: ['wall'],
    color: '#ece5d8',
    roughness: 0.95,
    pattern: 'plaster',
    relief: 1.5,
  },
  {
    id: 'stripes',
    name: 'Striped wallpaper',
    uses: ['wall'],
    color: '#cfd8d3',
    roughness: 0.9,
    pattern: 'stripes',
  },
  {
    id: 'scallops',
    name: 'Scallop wallpaper',
    uses: ['wall'],
    color: '#c9d3cf',
    roughness: 0.9,
    pattern: 'scallops',
  },

  {
    id: 'oak-planks',
    name: 'Oak boards',
    uses: ['floor', 'wall'],
    color: '#d3ad80',
    roughness: 0.6,
    pattern: 'planks',
    relief: 0.6,
  },
  {
    id: 'ash-planks',
    name: 'Ash boards',
    uses: ['floor', 'wall'],
    color: '#e2d2b7',
    roughness: 0.6,
    pattern: 'planks',
    relief: 0.6,
  },
  {
    id: 'walnut-planks',
    name: 'Walnut boards',
    uses: ['floor', 'wall'],
    color: '#8d6347',
    roughness: 0.55,
    pattern: 'planks',
    relief: 0.6,
  },
  {
    id: 'grey-planks',
    name: 'Grey oak boards',
    uses: ['floor', 'wall'],
    color: '#b3aba0',
    roughness: 0.65,
    pattern: 'planks',
    relief: 0.6,
  },
  {
    id: 'dark-herringbone',
    name: 'Walnut herringbone',
    uses: ['floor'],
    color: '#86603f',
    roughness: 0.5,
    pattern: 'herringbone',
    relief: 0.5,
  },
  {
    id: 'herringbone',
    name: 'Oak herringbone',
    uses: ['floor'],
    color: '#cda678',
    roughness: 0.55,
    pattern: 'herringbone',
    relief: 0.5,
  },
  { id: 'oak', name: 'Oak', uses: ['object'], color: '#cfa679', roughness: 0.6, pattern: 'grain' },
  { id: 'ash', name: 'Ash', uses: ['object'], color: '#e3d0b0', roughness: 0.6, pattern: 'grain' },
  {
    id: 'walnut',
    name: 'Walnut',
    uses: ['object'],
    color: '#845b41',
    roughness: 0.55,
    pattern: 'grain',
  },
  {
    id: 'wenge',
    name: 'Wenge',
    uses: ['object'],
    color: '#4d3b32',
    roughness: 0.55,
    pattern: 'grain',
  },

  {
    id: 'tile',
    name: 'Large tiles',
    uses: ['floor', 'wall'],
    color: '#e3e6e5',
    roughness: 0.25,
    pattern: 'tiles',
    relief: 0.8,
  },
  {
    id: 'terracotta',
    name: 'Terracotta tiles',
    uses: ['floor', 'wall'],
    color: '#c57f5c',
    roughness: 0.75,
    pattern: 'tiles',
    relief: 1.2,
  },
  {
    id: 'small-tile',
    name: 'Small square tiles',
    uses: ['wall', 'floor'],
    color: '#dfe8e6',
    roughness: 0.25,
    pattern: 'smallTiles',
    relief: 0.8,
  },
  {
    id: 'metro',
    name: 'Metro tiles',
    uses: ['wall'],
    color: '#f0f1ee',
    roughness: 0.18,
    pattern: 'metro',
    relief: 1,
  },
  {
    id: 'checked',
    name: 'Checkerboard tiles',
    uses: ['floor'],
    color: '#ecebe6',
    roughness: 0.3,
    pattern: 'checked',
    relief: 0.3,
  },

  { id: 'marble', name: 'Marble', uses: all, color: '#f0eeeb', roughness: 0.18, pattern: 'marble' },
  {
    id: 'slate',
    name: 'Slate',
    uses: all,
    color: '#737c82',
    roughness: 0.7,
    pattern: 'slate',
    relief: 1,
  },
  {
    id: 'terrazzo',
    name: 'Terrazzo',
    uses: all,
    color: '#ebe6df',
    roughness: 0.3,
    pattern: 'terrazzo',
  },
  {
    id: 'concrete',
    name: 'Concrete',
    uses: all,
    color: '#b9bab7',
    roughness: 0.85,
    pattern: 'concrete',
    relief: 0.5,
  },
  {
    id: 'brick',
    name: 'Brick',
    uses: ['wall', 'floor', 'ground'],
    color: '#c98268',
    roughness: 0.95,
    pattern: 'bricks',
    relief: -2,
  },

  {
    id: 'roof-tiles',
    name: 'Clay tiles',
    uses: ['roof'],
    color: '#b5664a',
    roughness: 0.85,
    pattern: 'pantiles',
    relief: 6,
  },
  {
    id: 'roof-slates',
    name: 'Roof slates',
    uses: ['roof'],
    color: '#6d7679',
    roughness: 0.75,
    pattern: 'shingles',
    relief: 3,
  },
  {
    id: 'shingles',
    name: 'Cedar shingles',
    uses: ['roof', 'wall'],
    color: '#a98a68',
    roughness: 0.9,
    pattern: 'shingles',
    relief: 4,
  },
  {
    id: 'standing-seam',
    name: 'Metal sheets',
    uses: ['roof'],
    color: '#59646a',
    roughness: 0.45,
    metalness: 0.5,
    pattern: 'seams',
    relief: 5,
  },
  {
    id: 'sedum',
    name: 'Green roof',
    uses: ['roof'],
    color: '#8a9a62',
    roughness: 1,
    pattern: 'pile',
    relief: 6,
  },

  {
    id: 'grass',
    name: 'Grass',
    uses: ['ground'],
    color: '#8fb35c',
    roughness: 1,
    pattern: 'grass',
    relief: 2,
  },
  {
    id: 'paving',
    name: 'Paving slabs',
    uses: ['ground', 'floor'],
    color: '#cfcac0',
    roughness: 0.9,
    pattern: 'paving',
    relief: 1,
  },
  {
    id: 'cobbles',
    name: 'Cobbles',
    uses: ['ground'],
    color: '#a9a49b',
    roughness: 0.9,
    pattern: 'cobbles',
    relief: 3,
  },
  {
    id: 'gravel',
    name: 'Gravel',
    uses: ['ground'],
    color: '#d8cbb2',
    roughness: 1,
    pattern: 'gravel',
    relief: 3,
  },
  {
    id: 'decking',
    name: 'Decking',
    uses: ['ground', 'floor'],
    color: '#b88d63',
    roughness: 0.75,
    pattern: 'decking',
    relief: 1.5,
  },
  {
    id: 'soil',
    name: 'Soil',
    uses: ['ground'],
    color: '#6b4f3a',
    roughness: 1,
    pattern: 'soil',
    relief: 3,
  },
  {
    id: 'water',
    name: 'Water',
    uses: ['ground'],
    color: '#4f8f9c',
    roughness: 0.08,
    pattern: 'ripples',
    relief: 0.6,
  },
  {
    id: 'carpet',
    name: 'Carpet',
    uses: ['floor'],
    color: '#c3bcb0',
    roughness: 1,
    pattern: 'pile',
    relief: 2,
  },
  {
    id: 'linen',
    name: 'Linen',
    uses: ['object'],
    color: '#dcd3c4',
    roughness: 1,
    pattern: 'weave',
    relief: 1,
  },
  {
    id: 'wool',
    name: 'Wool',
    uses: ['object'],
    color: '#8e9da1',
    roughness: 1,
    pattern: 'pile',
    relief: 1.5,
  },
  {
    id: 'velvet',
    name: 'Velvet',
    uses: ['object'],
    color: '#3f5d4c',
    roughness: 0.7,
    pattern: 'pile',
    relief: 0.5,
  },
  {
    id: 'rattan',
    name: 'Rattan',
    uses: ['object'],
    color: '#c69c66',
    roughness: 0.75,
    pattern: 'weave',
    relief: 4,
  },
  {
    id: 'leather',
    name: 'Leather',
    uses: ['object'],
    color: '#925f40',
    roughness: 0.45,
    pattern: 'leather',
    relief: 0.6,
  },

  {
    id: 'steel',
    name: 'Brushed steel',
    uses: ['object'],
    color: '#c6cacd',
    roughness: 0.35,
    metalness: 0.9,
    pattern: 'brushed',
  },
  {
    id: 'brass',
    name: 'Brass',
    uses: ['object'],
    color: '#c5a05a',
    roughness: 0.3,
    metalness: 0.9,
  },
  {
    id: 'copper',
    name: 'Copper',
    uses: ['object'],
    color: '#c27a55',
    roughness: 0.3,
    metalness: 0.9,
  },
  { id: 'glass', name: 'Glass', uses: ['object'], color: '#cfe4ea', roughness: 0.05, opacity: 0.3 },
  {
    id: 'mirror',
    name: 'Mirror',
    uses: ['object'],
    color: '#dfe6e8',
    roughness: 0.03,
    metalness: 1,
  },
  { id: 'glow', name: 'Lit shade', uses: ['object'], color: '#fff0d2', roughness: 1, glow: 0.9 },
];

const byId = new Map(MATERIALS.map((m) => [m.id, m]));

/** Files may name a material that no longer exists; fall back to paint. */
export const materialOf = (finish: Finish): Material => byId.get(finish.material) ?? MATERIALS[0]!;

export const finishColor = (finish: Finish) => finish.color ?? materialOf(finish).color;

/** A colour mixed with white, keeping this much of it. */
export function lighten(color: string, amount: number): string {
  const channels = [1, 3, 5].map((i) => {
    const value = parseInt(color.slice(i, i + 2), 16);
    return Math.round(255 + (value - 255) * amount)
      .toString(16)
      .padStart(2, '0');
  });
  return `#${channels.join('')}`;
}

export const patternSize = (name: PatternName): [number, number] => PATTERNS[name].size;

/** Starting points for recolouring, chosen to sit well together. */
export const PALETTE = [
  '#fbfaf7',
  '#f2efe9',
  '#dcd3c3',
  '#b9b2a5',
  '#8b857b',
  '#4a4744',
  '#1f2224',
  '#f3dcc6',
  '#e3a77f',
  '#b8653f',
  '#8a3f2d',
  '#e8c96b',
  '#c79a3b',
  '#7b5a2e',
  '#dbe5dc',
  '#a9bfa8',
  '#6c8a6f',
  '#3f5d4c',
  '#cfe0e4',
  '#8fb0bb',
  '#4f7686',
  '#2d4654',
  '#d9d3e3',
  '#9a8fb0',
  '#5b5374',
  '#f0cfcf',
  '#c98a8d',
  '#8c4a55',
];
