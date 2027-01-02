/**
 * Surface patterns, computed rather than loaded. Each one gives a brightness
 * for a position in a tile that repeats seamlessly, so any colour can be
 * applied on top.
 */
export type Pattern = (u: number, v: number) => number;

const mod = (a: number, n: number) => ((a % n) + n) % n;
const smooth = (t: number) => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const step = (edge0: number, edge1: number, x: number) =>
  smooth(Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0))));

/** A fixed random value between 0 and 1 for a pair of integers. */
function hash(x: number, y: number, seed = 0): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/** Smooth noise with `nx` by `ny` cells per tile. */
function noise(u: number, v: number, nx: number, ny: number, seed: number): number {
  const [x, y] = [u * nx, v * ny];
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [fx, fy] = [smooth(x - i), smooth(y - j)];
  const at = (a: number, b: number) => hash(mod(a, nx), mod(b, ny), seed);
  return mix(mix(at(i, j), at(i + 1, j), fx), mix(at(i, j + 1), at(i + 1, j + 1), fx), fy);
}

/** Several layers of noise, each finer and fainter. */
function layered(u: number, v: number, nx: number, ny: number, layers: number, seed: number) {
  let sum = 0;
  let weight = 0;
  for (let i = 0; i < layers; i++) {
    const k = 2 ** i;
    sum += noise(u, v, nx * k, ny * k, seed + i) / k;
    weight += 1 / k;
  }
  return sum / weight;
}

/** Distance to the nearest of some scattered points, and that point's own value. */
function scattered(u: number, v: number, n: number, seed: number) {
  const [x, y] = [u * n, v * n];
  const [i, j] = [Math.floor(x), Math.floor(y)];
  let distance = Infinity;
  let value = 0;
  for (let a = i - 1; a <= i + 1; a++) {
    for (let b = j - 1; b <= j + 1; b++) {
      const [ca, cb] = [mod(a, n), mod(b, n)];
      const d = Math.hypot(a + hash(ca, cb, seed) - x, b + hash(ca, cb, seed + 1) - y);
      if (d < distance) {
        distance = d;
        value = hash(ca, cb, seed + 2);
      }
    }
  }
  return { distance, value };
}

/** Wood grain running along `u`. */
const grain = (u: number, v: number, seed = 0) => {
  const wave = layered(u, v, 2, 5, 2, seed) * 1.6;
  const rings = 0.5 + 0.5 * Math.sin((v * 12 + wave) * Math.PI * 2);
  return 0.84 + 0.09 * layered(u, v, 4, 90, 2, seed + 5) + 0.07 * rings;
};

/** Darkens the edges of a cell; `x` and `y` run from 0 to 1 across it. */
const joint = (x: number, y: number, wx: number, wy: number) =>
  Math.min(step(0, wx, Math.min(x, 1 - x)), step(0, wy, Math.min(y, 1 - y)));

const planks =
  (rows: number, perRow: number): Pattern =>
  (u, v) => {
    const row = Math.floor(v * rows);
    const x = u * perRow + hash(row, 7) * perRow;
    const plank = mod(Math.floor(x), perRow);
    const tone = hash(plank, row, 3);
    const edge = joint(mod(x, 1), mod(v * rows, 1), 0.004, 0.03);
    const wood = grain(u, mod(v + tone, 1), 0);
    return wood * (0.84 + 0.16 * tone) * mix(0.45, 1, edge);
  };

const herringbone: Pattern = (u, v) => {
  const n = 5;
  const cells = n * 2;
  const [x, y] = [u * cells, v * cells];
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const k = mod(i - j, cells);
  // Blocks lie across for the first half of each diagonal step, then along.
  const across = k < n;
  const along = across ? (k + x - i) / n : (cells - 1 - k + y - j) / n;
  const width = across ? y - j : x - i;
  const id = across ? [mod(i - k, cells), j] : [i, mod(j - (cells - 1 - k), cells)];
  const tone = hash(id[0]!, id[1]!, across ? 1 : 2);
  const wood = across ? grain(u, mod(v + tone, 1)) : grain(v, mod(u + tone, 1));
  return wood * (0.82 + 0.18 * tone) * mix(0.5, 1, joint(along, width, 0.008, 0.04));
};

const tiles =
  (n: number, options: { checked?: boolean; gap?: number } = {}): Pattern =>
  (u, v) => {
    const [i, j] = [Math.floor(u * n), Math.floor(v * n)];
    const gap = options.gap ?? 0.012;
    const edge = joint(mod(u * n, 1), mod(v * n, 1), gap, gap);
    const tone = options.checked && (i + j) % 2 === 1 ? 0.3 : 0.96 + 0.04 * hash(i, j);
    return tone * mix(0.72, 1, edge) * (0.97 + 0.03 * layered(u, v, 6, 6, 3, 2));
  };

const bricks =
  (
    rows: number,
    perRow: number,
    options: { gap: number; rough: number; mortar: number },
  ): Pattern =>
  (u, v) => {
    const row = Math.floor(v * rows);
    const x = u * perRow + (row % 2) / 2;
    const tone = hash(mod(Math.floor(x), perRow), row, 4);
    const edge = joint(
      mod(x, 1),
      mod(v * rows, 1),
      options.gap * (perRow / rows) * 1.5,
      options.gap,
    );
    const face = 1 - options.rough * (0.55 * tone + 0.45 * layered(u, v, 24, 24, 3, 9));
    return mix(options.mortar, face, edge);
  };

const marble: Pattern = (u, v) => {
  const wu = u + 0.14 * (layered(u, v, 3, 3, 4, 11) - 0.5);
  const wv = v + 0.14 * (layered(u, v, 3, 3, 4, 23) - 0.5);
  const vein = (seed: number, n: number, sharp: number) =>
    (1 - Math.abs(2 * layered(wu, wv, n, n, 3, seed) - 1)) ** sharp;
  return 1 - 0.3 * vein(31, 2, 22) - 0.14 * vein(47, 4, 14) - 0.05 * layered(u, v, 3, 3, 3, 5);
};

const slate: Pattern = (u, v) =>
  0.72 + 0.28 * layered(u, v, 4, 9, 5, 3) - 0.1 * layered(u, v, 30, 60, 2, 8);

const concrete: Pattern = (u, v) => {
  const pore = scattered(u, v, 26, 4);
  const hole = pore.value > 0.8 ? step(0.02, 0.09, pore.distance) : 1;
  return (0.86 + 0.14 * layered(u, v, 4, 4, 5, 6)) * mix(0.75, 1, hole);
};

const terrazzo: Pattern = (u, v) => {
  for (const [n, seed] of [
    [14, 1],
    [26, 7],
  ] as const) {
    const { distance, value } = scattered(u, v, n, seed);
    if (distance < 0.16 + value * 0.22) return 0.45 + 0.5 * hash(Math.floor(value * 1e6), seed);
  }
  return 0.97;
};

const weave: Pattern = (u, v) => {
  const n = 48;
  const [x, y] = [u * n, v * n];
  const over = (Math.floor(x) + Math.floor(y)) % 2 === 0;
  const thread = Math.sin(Math.PI * mod(over ? y : x, 1));
  return 0.74 + 0.16 * thread + 0.1 * layered(u, v, 12, 12, 3, 3);
};

const pile: Pattern = (u, v) =>
  0.72 + 0.2 * noise(u, v, 90, 90, 2) + 0.08 * layered(u, v, 6, 6, 3, 9);

const leather: Pattern = (u, v) =>
  0.86 + 0.1 * step(0.1, 0.55, scattered(u, v, 40, 3).distance) + 0.04 * layered(u, v, 4, 4, 3, 1);

const brushed: Pattern = (u, v) => 0.88 + 0.12 * layered(u, v, 3, 160, 2, 4);

const plaster: Pattern = (u, v) => 0.9 + 0.1 * step(0.35, 0.65, layered(u, v, 9, 9, 4, 14));

const stripes: Pattern = (u) => mix(0.84, 1, step(0.24, 0.26, Math.abs(mod(u, 1) - 0.5)));

const scallops: Pattern = (u, v) => {
  const n = 4;
  // Rows of overlapping fans; the lowest row that covers a position wins.
  for (let r = Math.floor(v * n * 2) + 2; r >= Math.floor(v * n * 2) - 1; r--) {
    const x = mod(u * n + (mod(r, 2) ? 0.5 : 0), 1) - 0.5;
    const d = Math.hypot(x, v * n - r / 2);
    if (v * n > r / 2 || d > 0.5) continue;
    return mix(0.76, 1, step(0.012, 0.03, Math.abs(mod(d * 5 + 0.5, 1) - 0.5) / 5 + 0.006));
  }
  return 1;
};

/** Rows of curved tiles, each row casting a shadow on the one below. */
const pantiles: Pattern = (u, v) => {
  const row = mod(v * 4, 1);
  const across = mod(u * 5, 1);
  const curve = 0.5 + 0.5 * Math.sin(across * 2 * Math.PI);
  const tone = 0.92 + 0.08 * hash(mod(Math.floor(u * 5), 5), mod(Math.floor(v * 4), 4), 7);
  return tone * (0.55 + 0.45 * curve ** 0.6) * mix(0.55, 1, step(0, 0.1, row));
};

/** Flat overlapping pieces of slightly different tones. */
const shingles: Pattern = (u, v) => {
  const row = Math.floor(v * 6);
  const x = u * 6 + (row % 2) / 2;
  const tone = 0.74 + 0.26 * hash(mod(Math.floor(x), 6), mod(row, 6), 9);
  const gap = step(0, 0.03, Math.min(mod(x, 1), 1 - mod(x, 1)));
  return tone * mix(0.55, 1, gap) * mix(0.5, 1, step(0, 0.09, mod(v * 6, 1)));
};

const seams: Pattern = (u) => {
  const d = Math.abs(mod(u, 1) - 0.5);
  return d < 0.03 ? 1 : 0.72 + 0.16 * step(0.03, 0.06, d);
};

/** Blades in all directions, with lighter and darker patches. */
const grass: Pattern = (u, v) =>
  0.56 +
  0.3 * noise(u, v, 150, 110, 5) +
  0.1 * noise(u, v, 60, 60, 8) +
  0.06 * layered(u, v, 3, 3, 3, 2);

const gravel: Pattern = (u, v) => {
  const { distance, value } = scattered(u, v, 34, 6);
  return (0.62 + 0.38 * value) * mix(1, 0.55, step(0.25, 0.75, distance));
};

const cobbles: Pattern = (u, v) => {
  const row = mod(Math.floor(v * 8), 8);
  const x = u * 8 + (row % 2) / 2;
  const [a, b] = [mod(x, 1) - 0.5, mod(v * 8, 1) - 0.5];
  const tone = 0.76 + 0.24 * hash(mod(Math.floor(x), 8), row, 12);
  // Nearly square, with round corners and a raised middle.
  const edge = (a ** 4 + b ** 4) ** 0.25;
  return tone * mix(1, 0.45, step(0.36, 0.48, edge)) * (0.94 + 0.06 * noise(u, v, 90, 90, 3));
};

const decking: Pattern = (u, v) => {
  const row = mod(Math.floor(v * 7), 7);
  const wood = grain(u, mod(v + hash(row, 2), 1));
  return wood * (0.88 + 0.12 * hash(row, 5)) * mix(0.25, 1, joint(0.5, mod(v * 7, 1), 0, 0.05));
};

const soil: Pattern = (u, v) =>
  0.55 + 0.3 * layered(u, v, 12, 12, 4, 7) + 0.15 * noise(u, v, 110, 110, 3);

const ripples: Pattern = (u, v) => {
  const shift = layered(u, v, 3, 3, 3, 6);
  return 0.86 + 0.14 * noise(mod(u + shift * 0.1, 1), v, 7, 12, 4);
};

/** Patterns by name, with the size in metres of the area one tile covers. */
export const PATTERNS = {
  grain: { pattern: (u, v) => grain(u, v), size: [1.4, 0.7] },
  planks: { pattern: planks(8, 2), size: [2.8, 1.12] },
  herringbone: { pattern: herringbone, size: [0.9, 0.9] },
  tiles: { pattern: tiles(2), size: [0.9, 0.9] },
  smallTiles: { pattern: tiles(4, { gap: 0.03 }), size: [0.4, 0.4] },
  checked: { pattern: tiles(2, { checked: true }), size: [0.8, 0.8] },
  metro: { pattern: bricks(8, 3, { gap: 0.05, rough: 0.04, mortar: 0.74 }), size: [0.6, 0.6] },
  bricks: { pattern: bricks(8, 3, { gap: 0.1, rough: 0.45, mortar: 1 }), size: [0.72, 0.6] },
  marble: { pattern: marble, size: [2.2, 2.2] },
  slate: { pattern: slate, size: [1.5, 1.5] },
  concrete: { pattern: concrete, size: [2, 2] },
  terrazzo: { pattern: terrazzo, size: [0.6, 0.6] },
  weave: { pattern: weave, size: [0.16, 0.16] },
  pile: { pattern: pile, size: [0.35, 0.35] },
  leather: { pattern: leather, size: [0.3, 0.3] },
  brushed: { pattern: brushed, size: [0.5, 0.5] },
  plaster: { pattern: plaster, size: [1.2, 1.2] },
  stripes: { pattern: stripes, size: [0.3, 0.3] },
  pantiles: { pattern: pantiles, size: [1.1, 1.4] },
  shingles: { pattern: shingles, size: [1.2, 1.2] },
  grass: { pattern: grass, size: [1.6, 1.6] },
  gravel: { pattern: gravel, size: [0.9, 0.9] },
  cobbles: { pattern: cobbles, size: [0.96, 0.96] },
  paving: { pattern: tiles(2, { gap: 0.014 }), size: [1.2, 1.2] },
  decking: { pattern: decking, size: [2.4, 1.05] },
  soil: { pattern: soil, size: [1.5, 1.5] },
  ripples: { pattern: ripples, size: [3, 3] },
  seams: { pattern: seams, size: [0.5, 0.5] },
  scallops: { pattern: scallops, size: [0.6, 0.6] },
} satisfies Record<string, { pattern: Pattern; size: [number, number] }>;

export type PatternName = keyof typeof PATTERNS;

/** Brightness of each pixel of a square image of one tile, from the bottom up. */
export function renderPattern(name: PatternName, pixels: number): Uint8ClampedArray {
  const { pattern } = PATTERNS[name] as { pattern: Pattern };
  const data = new Uint8ClampedArray(pixels * pixels);
  for (let y = 0; y < pixels; y++) {
    for (let x = 0; x < pixels; x++) {
      data[y * pixels + x] = pattern((x + 0.5) / pixels, (y + 0.5) / pixels) * 255;
    }
  }
  return data;
}
