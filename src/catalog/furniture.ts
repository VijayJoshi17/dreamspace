import type { Finish } from '../model/types';

/**
 * One primitive of a piece of furniture. Positions are in metres from the
 * middle of its footprint at floor level: x to the right, y up, z to the front.
 */
export interface Part {
  shape: 'box' | 'cylinder' | 'ball';
  slot: string;
  /** Centre. */
  at: [number, number, number];
  size: [number, number, number];
  /** Corner radius of a box. */
  round?: number;
  /** Diameter at the top of a cylinder relative to the bottom. */
  taper?: number;
  /** Rotation around x, y and z. */
  turn?: [number, number, number];
}

export interface Slot {
  label: string;
  finish: Finish;
}

export interface ItemType {
  id: string;
  name: string;
  category: Category;
  /** Extra words people may search for. */
  keywords?: string;
  size: [width: number, depth: number, height: number];
  slots: Record<string, Slot>;
  build: (width: number, depth: number, height: number) => Part[];
  /** Turns its back to a wall when it is near one. */
  againstWall?: boolean;
  /** Hangs on a wall or from the ceiling. */
  mount?: 'wall' | 'ceiling';
  /** Height above the floor when it is placed. */
  elevation?: number;
  /** Other things can stand on top. */
  surface?: boolean;
  /** Stands on a surface when placed over one. */
  tabletop?: boolean;
  /** People can walk over or under it. */
  passable?: boolean;
  /** Position of the bulb, as a fraction of the height. */
  light?: number;
}

export const CATEGORIES = [
  'Living',
  'Bedroom',
  'Dining',
  'Kitchen',
  'Bathroom',
  'Office',
  'Lighting',
  'Decor',
  'Structure',
] as const;
export type Category = (typeof CATEGORIES)[number];

/* ------------------------------------------------------------------- parts */

const box = (
  slot: string,
  [x, y, z]: [number, number, number],
  [w, h, d]: [number, number, number],
  extra: Partial<Part> = {},
): Part => ({ shape: 'box', slot, at: [x, y + h / 2, z], size: [w, h, d], ...extra });

const tube = (
  slot: string,
  [x, y, z]: [number, number, number],
  diameter: number,
  height: number,
  extra: Partial<Part> = {},
): Part => ({
  shape: 'cylinder',
  slot,
  at: [x, y + height / 2, z],
  size: [diameter, height, diameter],
  ...extra,
});

const ball = (
  slot: string,
  at: [number, number, number],
  size: [number, number, number],
  extra: Partial<Part> = {},
): Part => ({ shape: 'ball', slot, at, size, ...extra });

/** `count` evenly spaced positions across `span`, and the width of each. */
function spread(count: number, span: number, gap = 0) {
  const width = (span - gap * (count - 1)) / count;
  return Array.from({ length: count }, (_, i) => ({
    x: -span / 2 + width / 2 + i * (width + gap),
    width,
  }));
}

const fitCount = (span: number, each: number) => Math.max(1, Math.round(span / each));

const SIDES = [-1, 1] as const;

function legs(slot: string, w: number, d: number, h: number, thick = 0.05, round = false): Part[] {
  return SIDES.flatMap((i) =>
    SIDES.map((j) => {
      const at: [number, number, number] = [(i * (w - thick)) / 2, 0, (j * (d - thick)) / 2];
      return round ? tube(slot, at, thick, h) : box(slot, at, [thick, h, thick]);
    }),
  );
}

/* ------------------------------------------------------------ constructions */

function sofa(w: number, d: number, h: number): Part[] {
  const arm = Math.min(0.2, w * 0.14);
  const inner = w - arm * 2;
  const back = 0.2;
  const seats = spread(fitCount(inner, 0.75), inner, 0.01);
  return [
    ...legs('legs', w - 0.1, d - 0.1, 0.12, 0.05),
    box('fabric', [0, 0.12, 0], [w, 0.18, d], { round: 0.03 }),
    box('fabric', [0, 0.12, -(d - back) / 2], [w, h - 0.2, back], { round: 0.06 }),
    ...SIDES.map((k) =>
      box('fabric', [(k * (w - arm)) / 2, 0.12, 0], [arm, h * 0.56, d], { round: 0.06 }),
    ),
    ...seats.flatMap(({ x, width }) => [
      box('fabric', [x, 0.29, back / 2], [width, 0.17, d - back - 0.02], { round: 0.05 }),
      box('fabric', [x, 0.45, -d / 2 + back + 0.09], [width, h - 0.45, 0.17], {
        round: 0.07,
        turn: [-0.14, 0, 0],
      }),
    ]),
  ];
}

function cornerSofa(w: number, d: number, h: number): Part[] {
  const depth = Math.min(0.95, d * 0.6);
  const chaise = Math.min(1, w * 0.4);
  const long = sofa(w, depth, h).map((p) => ({
    ...p,
    at: [p.at[0], p.at[1], p.at[2] - (d - depth) / 2] as Part['at'],
  }));
  const x = (w - chaise) / 2;
  const reach = d - depth;
  return [
    ...long,
    box('fabric', [x, 0.12, d / 2 - reach / 2 - 0.02], [chaise, 0.18, reach], { round: 0.03 }),
    box('fabric', [x, 0.29, d / 2 - reach / 2 - 0.02], [chaise, 0.17, reach], { round: 0.05 }),
    box('legs', [w / 2 - 0.06, 0, d / 2 - 0.08], [0.05, 0.12, 0.05]),
    box('legs', [w / 2 - chaise + 0.06, 0, d / 2 - 0.08], [0.05, 0.12, 0.05]),
  ];
}

const table =
  (slot = 'top', legSlot = 'legs', thickness = 0.035, leg = 0.055) =>
  (w: number, d: number, h: number): Part[] => [
    box(slot, [0, h - thickness, 0], [w, thickness, d], { round: 0.008 }),
    ...legs(legSlot, w - 0.08, d - 0.08, h - thickness, leg),
  ];

const pedestalTable = (w: number, d: number, h: number): Part[] => [
  { ...tube('top', [0, h - 0.035, 0], w, 0.035), size: [w, 0.035, d] },
  tube('legs', [0, 0.03, 0], 0.09, h - 0.065),
  { ...tube('legs', [0, 0, 0], w * 0.5, 0.03), size: [w * 0.5, 0.03, d * 0.5] },
];

const chair = (w: number, d: number, h: number): Part[] => [
  ...legs('frame', w - 0.03, d - 0.03, 0.43, 0.035, true),
  box('seat', [0, 0.43, 0], [w, 0.05, d], { round: 0.02 }),
  ...SIDES.map((k) =>
    tube('frame', [k * (w / 2 - 0.035), 0.44, -d / 2 + 0.03], 0.03, h - 0.5, {
      turn: [-0.08, 0, 0],
    }),
  ),
  box('seat', [0, h - 0.26, -d / 2 + 0.015], [w - 0.02, 0.24, 0.03], {
    round: 0.012,
    turn: [-0.08, 0, 0],
  }),
];

const armchair = (w: number, d: number, h: number): Part[] => [
  ...legs('legs', w - 0.14, d - 0.14, 0.16, 0.035, true),
  box('fabric', [0, 0.16, 0], [w, 0.14, d], { round: 0.05 }),
  box('fabric', [0, 0.28, 0.06], [w - 0.28, 0.16, d - 0.2], { round: 0.05 }),
  box('fabric', [0, 0.2, -d / 2 + 0.1], [w, h - 0.2, 0.18], { round: 0.08, turn: [-0.06, 0, 0] }),
  ...SIDES.map((k) =>
    box('fabric', [k * (w / 2 - 0.07), 0.2, 0.03], [0.14, 0.4, d - 0.1], { round: 0.06 }),
  ),
];

function bed(w: number, d: number, h: number): Part[] {
  const pillows = spread(w > 1.25 ? 2 : 1, w - 0.16, 0.06);
  return [
    ...legs('frame', w - 0.1, d - 0.1, 0.12, 0.06),
    box('frame', [0, 0.12, 0.03], [w, 0.18, d - 0.06], { round: 0.02 }),
    box('headboard', [0, 0.1, -d / 2 + 0.04], [w, h - 0.1, 0.08], { round: 0.03 }),
    box('mattress', [0, 0.3, 0.05], [w - 0.06, 0.22, d - 0.14], { round: 0.06 }),
    ...pillows.map(({ x, width }) =>
      box('mattress', [x, 0.5, -d / 2 + 0.34], [width, 0.13, 0.42], {
        round: 0.06,
        turn: [0.14, 0, 0],
      }),
    ),
    box('bedding', [0, 0.34, d * 0.14 + 0.02], [w + 0.02, 0.21, d * 0.68], { round: 0.06 }),
  ];
}

/** A carcass with rows of fronts, each with a handle. */
function cabinet(options: {
  rows: number;
  each: number;
  plinth?: number;
  legs?: number;
  worktop?: number;
  body?: string;
  handles?: 'bar' | 'knob' | 'none';
}) {
  const { rows, each, plinth = 0, legs: leg = 0, worktop = 0, handles = 'bar' } = options;
  const body = options.body ?? 'body';
  return (w: number, d: number, h: number): Part[] => {
    const base = plinth + leg;
    const top = h - worktop;
    const front = 0.02;
    const rowHeight = (top - base - 0.006) / rows;
    const parts: Part[] = [
      box(body, [0, base, -front / 2], [w, top - base, d - front]),
      ...(plinth ? [box(body, [0, 0, -0.03], [w, plinth, d - 0.08])] : []),
      ...(leg ? legs('handles', w - 0.1, d - 0.08, leg, 0.03) : []),
      ...(worktop ? [box('worktop', [0, top, 0.01], [w, worktop, d + 0.02])] : []),
    ];
    for (let r = 0; r < rows; r++) {
      const y = base + 0.003 + r * rowHeight;
      for (const [i, { x, width }] of spread(fitCount(w, each), w - 0.006, 0.004).entries()) {
        parts.push(
          box('fronts', [x, y + 0.002, (d - front) / 2], [width, rowHeight - 0.004, front]),
        );
        if (handles === 'none') continue;
        const tall = rowHeight > 0.5;
        const z = d / 2 + 0.012;
        if (handles === 'knob')
          parts.push(ball('handles', [x, y + rowHeight / 2, z], [0.028, 0.028, 0.028]));
        else if (tall) {
          const edge = (i % 2 === 0 ? 1 : -1) * (width / 2 - 0.045);
          parts.push(box('handles', [x + edge, y + rowHeight / 2 - 0.09, z], [0.012, 0.18, 0.018]));
        } else {
          parts.push(
            box(
              'handles',
              [x, y + rowHeight - 0.055, z],
              [Math.min(0.2, width * 0.5), 0.012, 0.018],
            ),
          );
        }
      }
    }
    return parts;
  };
}

/** Open shelves with a few books on each. */
function bookcase(w: number, d: number, h: number): Part[] {
  const t = 0.025;
  const shelves = fitCount(h, 0.36);
  const step = (h - t) / shelves;
  const colors = ['books', 'books2', 'books3'];
  const parts: Part[] = [
    ...SIDES.map((k) => box('body', [(k * (w - t)) / 2, 0, 0], [t, h, d])),
    box('body', [0, 0, -d / 2 + 0.006], [w, h, 0.012]),
  ];
  for (let i = 0; i <= shelves; i++) parts.push(box('body', [0, i * step, 0], [w - t * 2, t, d]));
  for (let i = 0; i < shelves; i++) {
    // A fixed pattern, so the same shelf always looks the same.
    let x = -w / 2 + t + 0.01 + (i % 2) * 0.08;
    for (let n = 0; x < w / 2 - 0.2 - ((i * 7) % 4) * 0.06; n++) {
      const width = 0.022 + ((n * 7 + i * 3) % 5) * 0.006;
      const height = Math.min(step - t - 0.03, 0.19 + ((n * 5 + i) % 4) * 0.022);
      parts.push(
        box(
          colors[(n * 2 + i) % 3]!,
          [x + width / 2, i * step + t, -0.02],
          [width, height, d * 0.62],
        ),
      );
      x += width + 0.002;
    }
  }
  return parts;
}

const shelf = (w: number, d: number, h: number): Part[] => [box('body', [0, 0, 0], [w, h, d])];

const rug = (w: number, d: number, h: number): Part[] => [
  box('border', [0, 0, 0], [w, h * 0.8, d]),
  box('pile', [0, 0, 0], [Math.max(0.1, w - 0.16), h, Math.max(0.1, d - 0.16)]),
];

const roundRug = (w: number, d: number, h: number): Part[] => [
  { ...tube('border', [0, 0, 0], w, h * 0.8), size: [w, h * 0.8, d] },
  { ...tube('pile', [0, 0, 0], w, h), size: [w - 0.14, h, d - 0.14] },
];

const tv = (w: number, d: number, h: number): Part[] => [
  box('body', [0, 0, 0], [w * 0.35, 0.015, d]),
  box('body', [0, 0.015, -0.02], [0.06, 0.06, 0.03]),
  box('body', [0, 0.06, 0], [w, h - 0.06, 0.04], { round: 0.008 }),
  box('screen', [0, 0.07, 0.018], [w - 0.02, h - 0.08, 0.008]),
];

const fridge = (w: number, d: number, h: number): Part[] => [
  box('body', [0, 0, -0.02], [w, h, d - 0.04], { round: 0.015 }),
  box('body', [0, 0.04, d / 2 - 0.02], [w - 0.006, h * 0.33, 0.04], { round: 0.01 }),
  box('body', [0, h * 0.33 + 0.05, d / 2 - 0.02], [w - 0.006, h * 0.67 - 0.06, 0.04], {
    round: 0.01,
  }),
  box('handles', [-w / 2 + 0.06, h * 0.33 - 0.2, d / 2 + 0.02], [0.02, 0.2, 0.025]),
  box('handles', [-w / 2 + 0.06, h * 0.33 + 0.1, d / 2 + 0.02], [0.02, 0.4, 0.025]),
];

const cooker = (w: number, d: number, h: number): Part[] => [
  box('body', [0, 0, -0.01], [w, h - 0.02, d - 0.02]),
  box('glass', [0, h - 0.02, 0], [w, 0.02, d]),
  ...SIDES.flatMap((i) =>
    SIDES.map((j) =>
      tube('rings', [i * w * 0.23, h - 0.001, j * d * 0.22], j > 0 ? 0.16 : 0.2, 0.003),
    ),
  ),
  box('glass', [0, 0.16, d / 2 - 0.01], [w - 0.06, h * 0.5, 0.02]),
  box('handles', [0, 0.16 + h * 0.5 + 0.03, d / 2 + 0.03], [w - 0.12, 0.02, 0.025]),
  ...spread(5, w - 0.16).map(({ x }) =>
    tube('handles', [x, h - 0.12, d / 2 - 0.005], 0.035, 0.03, { turn: [Math.PI / 2, 0, 0] }),
  ),
];

const sinkUnit = (w: number, d: number, h: number): Part[] => [
  ...cabinet({ rows: 1, each: 0.5, plinth: 0.1, worktop: 0.04 })(w, d, h),
  box('basin', [0, h - 0.002, 0.02], [Math.min(0.56, w - 0.1), 0.006, d * 0.66], { round: 0.003 }),
  box('inside', [0, h - 0.001, 0.02], [Math.min(0.5, w - 0.16), 0.006, d * 0.56]),
  ...tap(h, -d * 0.36),
];

const tap = (y: number, z: number): Part[] => [
  tube('basin', [0, y, z], 0.03, 0.22),
  tube('basin', [0, y + 0.11, z + 0.09], 0.022, 0.2, { turn: [Math.PI / 2, 0, 0] }),
];

const toilet = (w: number, d: number, h: number): Part[] => [
  box('ceramic', [0, 0.36, -d / 2 + 0.09], [w, h - 0.36, 0.18], { round: 0.03 }),
  box('ceramic', [0, 0, -d / 2 + 0.2], [w * 0.62, 0.38, 0.36], { round: 0.04 }),
  { ...tube('ceramic', [0, 0.02, 0.1], w, 0.37, { taper: 1.35 }), size: [w * 0.72, 0.37, d * 0.5] },
  { ...tube('seat', [0, 0.39, 0.09], w, 0.035), size: [w, 0.035, d * 0.68] },
  tube('metal', [0, h, -d / 2 + 0.09], 0.05, 0.008),
];

const vanity = (w: number, d: number, h: number): Part[] => [
  ...cabinet({ rows: 2, each: 1.2, legs: 0.2 })(w, d, h - 0.12),
  box('ceramic', [0, h - 0.12, 0], [w + 0.01, 0.12, d + 0.01], { round: 0.02 }),
  box('inside', [0, h - 0.004, 0.03], [w * 0.7, 0.006, d * 0.58], { round: 0.003 }),
  ...tap(h, -d * 0.38).map((p) => ({ ...p, slot: 'handles' })),
];

const bathtub = (w: number, d: number, h: number): Part[] => [
  box('ceramic', [0, 0, 0], [w, h, d], { round: 0.09 }),
  box('water', [0, h - 0.006, 0], [w - 0.18, 0.01, d - 0.18], { round: 0.004 }),
  tube('metal', [-w / 2 + 0.05, h, 0], 0.03, 0.16),
  tube('metal', [-w / 2 + 0.11, h + 0.06, 0], 0.025, 0.16, { turn: [0, 0, Math.PI / 2] }),
];

const shower = (w: number, d: number, h: number): Part[] => [
  box('ceramic', [0, 0, 0], [w, 0.06, d], { round: 0.01 }),
  box('glass', [w / 2 - 0.006, 0.06, 0], [0.01, h - 0.06, d]),
  box('glass', [0, 0.06, d / 2 - 0.006], [w, h - 0.06, 0.01]),
  box('metal', [w / 2 - 0.01, 0.06, d / 2 - 0.01], [0.025, h - 0.06, 0.025]),
  tube('metal', [0, 0.9, -d / 2 + 0.05], 0.025, h - 0.95),
  tube('metal', [0, h - 0.15, -d / 2 + 0.16], 0.022, 0.24, { turn: [Math.PI / 2, 0, 0] }),
  tube('metal', [0, h - 0.06, -d / 2 + 0.28], 0.22, 0.02),
];

const washer = (w: number, d: number, h: number): Part[] => [
  box('body', [0, 0, 0], [w, h, d], { round: 0.015 }),
  tube('metal', [0, h * 0.45 - 0.015, d / 2], w * 0.6, 0.03, { turn: [Math.PI / 2, 0, 0] }),
  tube('glass', [0, h * 0.45 - 0.02, d / 2], w * 0.46, 0.05, { turn: [Math.PI / 2, 0, 0] }),
  box('metal', [0, h - 0.12, d / 2], [w * 0.9, 0.08, 0.008]),
];

const officeChair = (w: number, d: number, h: number): Part[] => [
  ...[0, 1, 2, 3, 4].flatMap((i) => {
    const a = (i * Math.PI * 2) / 5;
    const r = Math.min(w, d) * 0.24;
    return [
      box('frame', [Math.sin(a) * r, 0.06, Math.cos(a) * r], [0.04, 0.03, r * 2], {
        turn: [0, a, 0],
      }),
      ball('frame', [Math.sin(a) * r * 1.9, 0.03, Math.cos(a) * r * 1.9], [0.06, 0.06, 0.06]),
    ];
  }),
  tube('frame', [0, 0.08, 0], 0.05, 0.36),
  box('fabric', [0, 0.43, 0.02], [w * 0.8, 0.08, d * 0.76], { round: 0.035 }),
  box('fabric', [0, 0.58, -d * 0.36], [w * 0.74, h - 0.58, 0.07], {
    round: 0.03,
    turn: [-0.1, 0, 0],
  }),
  box('frame', [0, 0.45, -d * 0.38], [0.06, 0.3, 0.025]),
  ...SIDES.map((k) =>
    box('frame', [k * w * 0.44, 0.66, 0], [0.06, 0.025, d * 0.42], { round: 0.01 }),
  ),
  ...SIDES.map((k) => box('frame', [k * w * 0.44, 0.46, 0], [0.03, 0.2, 0.04])),
];

const desk = (w: number, d: number, h: number): Part[] => [
  box('top', [0, h - 0.03, 0], [w, 0.03, d], { round: 0.006 }),
  ...legs('legs', w - 0.06, d - 0.06, h - 0.03, 0.04),
  box('drawers', [w / 2 - 0.24, h - 0.16, 0], [0.38, 0.13, d - 0.1]),
  box('legs', [w / 2 - 0.24, h - 0.09, d / 2 - 0.045], [0.1, 0.012, 0.015]),
];

const monitor = (w: number, d: number, h: number): Part[] => [
  box('body', [0, 0, 0], [w * 0.4, 0.012, d]),
  box('body', [0, 0, -d * 0.25], [0.05, h * 0.6, 0.02]),
  box('body', [0, h * 0.28, -d * 0.1], [w, h * 0.72, 0.03], { round: 0.006 }),
  box('screen', [0, h * 0.28 + 0.01, -d * 0.1 + 0.013], [w - 0.02, h * 0.72 - 0.02, 0.006]),
];

const floorLamp = (w: number, _d: number, h: number): Part[] => [
  tube('metal', [0, 0, 0], w * 0.7, 0.025),
  tube('metal', [0, 0.02, 0], 0.025, h - 0.15),
  tube('shade', [0, h - 0.3, 0], w, 0.3, { taper: 0.72 }),
];

const arcLamp = (w: number, d: number, h: number): Part[] => {
  const r = (w - 0.31) / 1.18;
  const steps = 10;
  const left = -w / 2 + 0.15;
  // The arm is a quarter ellipse from the top of the post to the shade.
  const at = (t: number) => ({
    x: left + r * (1 - Math.cos(t)),
    y: h * 0.55 + h * 0.45 * Math.sin(t),
  });
  return [
    { ...tube('base', [left, 0, 0], 0.3, 0.06), size: [0.3, 0.06, Math.min(0.3, d)] },
    tube('metal', [left, 0.06, 0], 0.025, h * 0.5),
    ...Array.from({ length: steps }, (_, i): Part => {
      const p = at((i / steps) * 1.75);
      const q = at(((i + 1) / steps) * 1.75);
      const length = Math.hypot(q.x - p.x, q.y - p.y) + 0.01;
      return {
        shape: 'cylinder',
        slot: 'metal',
        at: [(p.x + q.x) / 2, (p.y + q.y) / 2, 0],
        size: [0.022, length, 0.022],
        turn: [0, 0, -Math.atan2(q.x - p.x, q.y - p.y)],
      };
    }),
    { ...tube('shade', [at(1.75).x, at(1.75).y - 0.2, 0], 0.32, 0.2, { taper: 0.45 }) },
  ];
};

const tableLamp = (w: number, _d: number, h: number): Part[] => [
  ball('base', [0, h * 0.27, 0], [w * 0.55, h * 0.5, w * 0.55]),
  tube('base', [0, 0, 0], w * 0.4, 0.02),
  tube('base', [0, h * 0.45, 0], 0.02, h * 0.2),
  tube('shade', [0, h * 0.55, 0], w, h * 0.45, { taper: 0.7 }),
];

const pendant = (w: number, _d: number, h: number): Part[] => [
  tube('metal', [0, h - 0.02, 0], 0.1, 0.02),
  tube('metal', [0, 0.2, 0], 0.01, h - 0.2),
  tube('shade', [0, 0, 0], w, Math.min(0.24, h * 0.4), { taper: 0.3 }),
];

const chandelier = (w: number, _d: number, h: number): Part[] => [
  tube('metal', [0, h - 0.02, 0], 0.12, 0.02),
  tube('metal', [0, 0.1, 0], 0.02, h - 0.1),
  ball('metal', [0, 0.14, 0], [0.09, 0.09, 0.09]),
  ...[0, 1, 2, 3, 4, 5].flatMap((i) => {
    const a = (i * Math.PI) / 3;
    const r = w / 2 - 0.06;
    return [
      box('metal', [(Math.sin(a) * r) / 2, 0.13, (Math.cos(a) * r) / 2], [0.014, 0.014, r], {
        turn: [0, a, 0],
      }),
      ball('shade', [Math.sin(a) * r, 0.18, Math.cos(a) * r], [0.12, 0.12, 0.12]),
    ];
  }),
];

const ceilingLight = (w: number, d: number, h: number): Part[] => [
  { ...tube('metal', [0, h * 0.6, 0], w, h * 0.4), size: [w, h * 0.4, d] },
  { ...tube('shade', [0, 0, 0], w, h * 0.6, { taper: 1.1 }), size: [w * 0.85, h * 0.6, d * 0.85] },
];

const wallLight = (w: number, d: number, h: number): Part[] => [
  box('metal', [0, h * 0.3, -d / 2 + 0.01], [0.08, h * 0.4, 0.02]),
  box('metal', [0, h * 0.45, -d / 4], [0.015, 0.015, d / 2]),
  { ...tube('shade', [0, 0, d * 0.1], w, h), size: [w, h, Math.min(w, d * 0.8)] },
];

/** Leaves fanning out of a pot, in a fixed but irregular arrangement. */
const plant =
  (leaves: number, potShare: number) =>
  (w: number, _d: number, h: number): Part[] => {
    const pot = h * potShare;
    const parts: Part[] = [
      tube('pot', [0, 0, 0], w * 0.42, pot, { taper: 1.25 }),
      tube('soil', [0, pot - 0.015, 0], w * 0.48, 0.02),
    ];
    for (let i = 0; i < leaves; i++) {
      const a = i * 2.399963;
      const t = (i + 0.5) / leaves;
      const lean = 0.25 + (1 - t) * 0.75;
      const reach = Math.min((Math.sin(lean) * (h - pot)) / 3, w * 0.2);
      const length = Math.min(
        (h - pot) * (0.55 + 0.35 * t),
        (w - reach * 2) / Math.sin(lean * 1.05),
      );
      const y =
        pot + (Math.cos(lean) * length) / 2 + (h - pot - Math.cos(lean) * length) * t * 0.95;
      parts.push(
        ball(
          'leaves',
          [Math.sin(a) * reach, y, Math.cos(a) * reach],
          [length * 0.26, length, length * 0.05],
          {
            turn: [lean * 1.05, a, 0],
          },
        ),
        tube(
          'leaves',
          [Math.sin(a) * reach * 0.3, pot, Math.cos(a) * reach * 0.3],
          0.012,
          Math.max(0.02, y - pot),
        ),
      );
    }
    return parts;
  };

const picture = (w: number, d: number, h: number): Part[] => [
  box('frame', [0, 0, 0], [w, h, d], { round: 0.004 }),
  box('mount', [0, 0.025, d / 2 - 0.002], [w - 0.05, h - 0.05, 0.004]),
  box('art', [0, h * 0.18, d / 2], [w * 0.64, h * 0.64, 0.005]),
  ball('art2', [w * 0.08, h * 0.56, d / 2 + 0.002], [w * 0.3, w * 0.3, 0.004]),
];

const mirror = (w: number, d: number, h: number): Part[] => [
  {
    shape: 'cylinder',
    slot: 'frame',
    at: [0, h / 2, 0],
    size: [w, d, h],
    turn: [Math.PI / 2, 0, 0],
  },
  {
    shape: 'cylinder',
    slot: 'glass',
    at: [0, h / 2, 0.003],
    size: [w - 0.04, d, h - 0.04],
    turn: [Math.PI / 2, 0, 0],
  },
];

const curtains = (w: number, d: number, h: number): Part[] => [
  tube('rail', [0, h - 0.03 - w / 2, 0], 0.025, w, { turn: [0, 0, Math.PI / 2] }),
  ...SIDES.flatMap((k) =>
    spread(6, w * 0.24).map(({ x, width }, i) => ({
      ...tube(
        'fabric',
        [k * (w / 2 - w * 0.13) + x, 0, (i % 2 ? 1 : -1) * d * 0.12],
        width * 1.5,
        h - 0.04,
      ),
      size: [width * 1.5, h - 0.04, d * 0.6] as Part['size'],
    })),
  ),
];

const vase = (w: number, _d: number, h: number): Part[] => [
  tube('body', [0, 0, 0], w * 0.6, h * 0.35, { taper: 1.6 }),
  tube('body', [0, h * 0.35, 0], w * 0.96, h * 0.35, { taper: 0.45 }),
  tube('body', [0, h * 0.7, 0], w * 0.43, h * 0.3, { taper: 1.25 }),
];

function stairs(w: number, d: number, h: number): Part[] {
  const count = Math.max(2, Math.round(h / 0.18));
  const rise = h / count;
  const run = d / count;
  // They climb towards the back.
  return [
    ...Array.from({ length: count }, (_, i) => i).flatMap((i) => [
      box('risers', [0, 0, d / 2 - run * (i + 0.5)], [w - 0.02, rise * (i + 1) - 0.03, run]),
      box(
        'treads',
        [0, rise * (i + 1) - 0.03, d / 2 - run * (i + 0.5) + 0.01],
        [w, 0.03, run + 0.02],
      ),
    ]),
  ];
}

const fireplace = (w: number, d: number, h: number): Part[] => {
  const jamb = w * 0.2;
  return [
    ...SIDES.map((k) => box('surround', [(k * (w - jamb)) / 2, 0, 0], [jamb, h - 0.06, d])),
    box('surround', [0, h * 0.68, 0], [w - jamb * 2, h * 0.32 - 0.06, d]),
    box('surround', [0, h - 0.06, 0.02], [w + 0.1, 0.06, d + 0.06], { round: 0.01 }),
    box('hearth', [0, 0, -d / 2 + 0.03], [w - jamb * 2, h * 0.68, 0.06]),
    box('hearth', [0, 0, 0.03], [w - jamb * 2, 0.04, d]),
    ...[-0.1, 0.08].map((x, i) =>
      tube('logs', [x, 0.06 + i * 0.05 - 0.2, 0], 0.09, 0.42, { turn: [0, i * 0.4, Math.PI / 2] }),
    ),
    ...[-0.12, 0, 0.11].map((x, i) =>
      ball('fire', [x, 0.2 + (i % 2) * 0.05, 0], [0.11, 0.26 + (i % 2) * 0.1, 0.1]),
    ),
  ];
};

const squareColumn = (w: number, d: number, h: number): Part[] => [
  box('body', [0, 0, 0], [w, h, d]),
];
const roundColumn = (w: number, d: number, h: number): Part[] => [
  { ...tube('body', [0, 0.08, 0], w, h - 0.16), size: [w * 0.84, h - 0.16, d * 0.84] },
  box('body', [0, 0, 0], [w, 0.08, d]),
  box('body', [0, h - 0.08, 0], [w, 0.08, d]),
];

/* --------------------------------------------------------------- catalogue */

const slot = (label: string, material: string, color?: string): Slot => ({
  label,
  finish: color ? { material, color } : { material },
});

const darkWood = slot('Legs', 'walnut');
const steel = slot('Handles', 'steel');
const SCREEN = slot('Screen', 'lacquer', '#15181b');
const white = (label: string) => slot(label, 'lacquer', '#f6f6f3');
const shade = slot('Shade', 'glow');

const kitchenSlots = {
  fronts: slot('Fronts', 'paint', '#5f7470'),
  body: slot('Carcass', 'paint', '#55686a'),
  worktop: slot('Worktop', 'marble'),
  handles: slot('Handles', 'brass'),
};

export const ITEMS: ItemType[] = [
  // Living
  {
    id: 'sofa',
    name: 'Sofa',
    category: 'Living',
    keywords: 'couch settee',
    size: [2.1, 0.92, 0.84],
    againstWall: true,
    build: sofa,
    slots: { fabric: slot('Fabric', 'wool', '#6f8489'), legs: darkWood },
  },
  {
    id: 'loveseat',
    name: 'Two-seat sofa',
    category: 'Living',
    keywords: 'couch loveseat',
    size: [1.6, 0.9, 0.84],
    againstWall: true,
    build: sofa,
    slots: { fabric: slot('Fabric', 'linen'), legs: darkWood },
  },
  {
    id: 'corner-sofa',
    name: 'Corner sofa',
    category: 'Living',
    keywords: 'couch sectional chaise',
    size: [2.7, 1.7, 0.84],
    againstWall: true,
    build: cornerSofa,
    slots: { fabric: slot('Fabric', 'linen', '#b9b2a5'), legs: darkWood },
  },
  {
    id: 'armchair',
    name: 'Armchair',
    category: 'Living',
    size: [0.82, 0.84, 0.82],
    build: armchair,
    slots: { fabric: slot('Fabric', 'wool', '#b8653f'), legs: darkWood },
  },
  {
    id: 'coffee-table',
    name: 'Coffee table',
    category: 'Living',
    size: [1.1, 0.6, 0.4],
    surface: true,
    build: table(),
    slots: { top: slot('Top', 'oak'), legs: slot('Legs', 'steel', '#2c2f31') },
  },
  {
    id: 'round-coffee-table',
    name: 'Round coffee table',
    category: 'Living',
    size: [0.8, 0.8, 0.38],
    surface: true,
    build: pedestalTable,
    slots: { top: slot('Top', 'marble'), legs: slot('Base', 'brass') },
  },
  {
    id: 'side-table',
    name: 'Side table',
    category: 'Living',
    size: [0.45, 0.45, 0.52],
    surface: true,
    build: pedestalTable,
    slots: { top: slot('Top', 'walnut'), legs: slot('Base', 'steel', '#2c2f31') },
  },
  {
    id: 'tv-unit',
    name: 'TV unit',
    category: 'Living',
    keywords: 'media television stand',
    size: [1.8, 0.42, 0.48],
    againstWall: true,
    surface: true,
    build: cabinet({ rows: 1, each: 0.6, legs: 0.14, handles: 'none' }),
    slots: {
      body: slot('Carcass', 'oak'),
      fronts: slot('Fronts', 'oak'),
      handles: slot('Legs', 'steel', '#2c2f31'),
    },
  },
  {
    id: 'tv',
    name: 'Television',
    category: 'Living',
    keywords: 'tv screen',
    size: [1.25, 0.24, 0.78],
    againstWall: true,
    tabletop: true,
    build: tv,
    slots: { body: slot('Casing', 'lacquer', '#26292c'), screen: SCREEN },
  },
  {
    id: 'bookcase',
    name: 'Bookcase',
    category: 'Living',
    keywords: 'shelves library',
    size: [0.9, 0.32, 1.95],
    againstWall: true,
    build: bookcase,
    slots: {
      body: slot('Frame', 'oak'),
      books: slot('Books', 'paint', '#3d5a66'),
      books2: slot('More books', 'paint', '#b65b3a'),
      books3: slot('Other books', 'paint', '#d9cdb4'),
    },
  },
  {
    id: 'sideboard',
    name: 'Sideboard',
    category: 'Living',
    keywords: 'credenza buffet',
    size: [1.6, 0.45, 0.78],
    againstWall: true,
    surface: true,
    build: cabinet({ rows: 1, each: 0.5, legs: 0.16, handles: 'knob' }),
    slots: {
      body: slot('Carcass', 'walnut'),
      fronts: slot('Fronts', 'walnut'),
      handles: slot('Legs and knobs', 'brass'),
    },
  },

  // Bedroom
  {
    id: 'double-bed',
    name: 'Double bed',
    category: 'Bedroom',
    keywords: 'queen',
    size: [1.6, 2.1, 1.1],
    againstWall: true,
    build: bed,
    slots: {
      frame: slot('Frame', 'oak'),
      headboard: slot('Headboard', 'linen', '#a39a8b'),
      bedding: slot('Bedding', 'linen', '#8fa3a0'),
      mattress: slot('Mattress and pillows', 'linen', '#f4f1ea'),
    },
  },
  {
    id: 'king-bed',
    name: 'King bed',
    category: 'Bedroom',
    size: [1.9, 2.15, 1.15],
    againstWall: true,
    build: bed,
    slots: {
      frame: slot('Frame', 'walnut'),
      headboard: slot('Headboard', 'wool', '#4d5f68'),
      bedding: slot('Bedding', 'linen', '#d8cdbd'),
      mattress: slot('Mattress and pillows', 'linen', '#f4f1ea'),
    },
  },
  {
    id: 'single-bed',
    name: 'Single bed',
    category: 'Bedroom',
    size: [0.96, 2.05, 0.95],
    againstWall: true,
    build: bed,
    slots: {
      frame: slot('Frame', 'ash'),
      headboard: slot('Headboard', 'ash'),
      bedding: slot('Bedding', 'linen', '#d08a5a'),
      mattress: slot('Mattress and pillows', 'linen', '#f4f1ea'),
    },
  },
  {
    id: 'nightstand',
    name: 'Nightstand',
    category: 'Bedroom',
    keywords: 'bedside table',
    size: [0.46, 0.4, 0.52],
    againstWall: true,
    surface: true,
    build: cabinet({ rows: 2, each: 1, legs: 0.12, handles: 'knob' }),
    slots: {
      body: slot('Carcass', 'oak'),
      fronts: slot('Fronts', 'oak'),
      handles: slot('Legs and knobs', 'brass'),
    },
  },
  {
    id: 'wardrobe',
    name: 'Wardrobe',
    category: 'Bedroom',
    keywords: 'closet armoire',
    size: [1.5, 0.6, 2.2],
    againstWall: true,
    build: cabinet({ rows: 1, each: 0.5, plinth: 0.07 }),
    slots: {
      body: slot('Carcass', 'paint', '#e9e5dc'),
      fronts: slot('Doors', 'paint', '#e9e5dc'),
      handles: slot('Handles', 'brass'),
    },
  },
  {
    id: 'chest',
    name: 'Chest of drawers',
    category: 'Bedroom',
    keywords: 'dresser',
    size: [1, 0.48, 0.9],
    againstWall: true,
    surface: true,
    build: cabinet({ rows: 4, each: 1.2, legs: 0.1 }),
    slots: { body: slot('Carcass', 'ash'), fronts: slot('Fronts', 'ash'), handles: steel },
  },

  // Dining
  {
    id: 'dining-table',
    name: 'Dining table',
    category: 'Dining',
    size: [1.8, 0.9, 0.75],
    surface: true,
    build: table('top', 'legs', 0.04, 0.07),
    slots: { top: slot('Top', 'oak'), legs: slot('Legs', 'oak') },
  },
  {
    id: 'round-table',
    name: 'Round table',
    category: 'Dining',
    size: [1.2, 1.2, 0.75],
    surface: true,
    build: pedestalTable,
    slots: { top: slot('Top', 'walnut'), legs: slot('Base', 'steel', '#2c2f31') },
  },
  {
    id: 'dining-chair',
    name: 'Dining chair',
    category: 'Dining',
    size: [0.45, 0.5, 0.84],
    build: chair,
    slots: { seat: slot('Seat', 'leather', '#9c6a45'), frame: slot('Frame', 'oak') },
  },
  {
    id: 'bar-stool',
    name: 'Bar stool',
    category: 'Dining',
    size: [0.4, 0.4, 0.68],
    build: (w, d, h) => [
      tube('seat', [0, h - 0.06, 0], w, 0.06),
      ...legs('frame', w - 0.04, d - 0.04, h - 0.06, 0.028, true),
      ...SIDES.map((k) => box('frame', [0, 0.24, (k * (d - 0.07)) / 2], [w - 0.08, 0.02, 0.02])),
    ],
    slots: { seat: slot('Seat', 'leather', '#3a3431'), frame: slot('Frame', 'steel', '#2c2f31') },
  },
  {
    id: 'bench',
    name: 'Bench',
    category: 'Dining',
    size: [1.4, 0.36, 0.45],
    build: table('top', 'legs', 0.04, 0.05),
    slots: { top: slot('Seat', 'oak'), legs: slot('Legs', 'oak') },
  },

  // Kitchen
  {
    id: 'base-cabinet',
    name: 'Base cabinet',
    category: 'Kitchen',
    keywords: 'counter worktop',
    size: [1.2, 0.6, 0.9],
    againstWall: true,
    surface: true,
    build: cabinet({ rows: 1, each: 0.5, plinth: 0.1, worktop: 0.04 }),
    slots: kitchenSlots,
  },
  {
    id: 'drawer-cabinet',
    name: 'Drawer cabinet',
    category: 'Kitchen',
    keywords: 'counter worktop',
    size: [0.6, 0.6, 0.9],
    againstWall: true,
    surface: true,
    build: cabinet({ rows: 3, each: 1, plinth: 0.1, worktop: 0.04 }),
    slots: kitchenSlots,
  },
  {
    id: 'sink-unit',
    name: 'Sink unit',
    category: 'Kitchen',
    size: [0.8, 0.6, 0.9],
    againstWall: true,
    build: sinkUnit,
    slots: {
      ...kitchenSlots,
      basin: slot('Sink and tap', 'steel'),
      inside: slot('Bowl', 'steel', '#7f8486'),
    },
  },
  {
    id: 'wall-cabinet',
    name: 'Wall cabinet',
    category: 'Kitchen',
    keywords: 'upper cupboard',
    size: [1.2, 0.35, 0.7],
    mount: 'wall',
    elevation: 1.45,
    build: cabinet({ rows: 1, each: 0.5 }),
    slots: { fronts: kitchenSlots.fronts, body: kitchenSlots.body, handles: kitchenSlots.handles },
  },
  {
    id: 'tall-cabinet',
    name: 'Tall cabinet',
    category: 'Kitchen',
    keywords: 'pantry larder',
    size: [0.6, 0.6, 2.15],
    againstWall: true,
    build: cabinet({ rows: 2, each: 0.7, plinth: 0.1 }),
    slots: { fronts: kitchenSlots.fronts, body: kitchenSlots.body, handles: kitchenSlots.handles },
  },
  {
    id: 'island',
    name: 'Kitchen island',
    category: 'Kitchen',
    size: [1.8, 0.9, 0.92],
    surface: true,
    build: (w, d, h) => [
      ...cabinet({ rows: 2, each: 0.6, plinth: 0.1 })(w - 0.1, d - 0.25, h - 0.05).map((p) => ({
        ...p,
        at: [p.at[0], p.at[1], p.at[2] + 0.08] as Part['at'],
      })),
      box('worktop', [0, h - 0.05, 0], [w, 0.05, d]),
    ],
    slots: kitchenSlots,
  },
  {
    id: 'cooker',
    name: 'Cooker',
    category: 'Kitchen',
    keywords: 'oven stove hob range',
    size: [0.6, 0.6, 0.9],
    againstWall: true,
    build: cooker,
    slots: {
      body: slot('Body', 'steel'),
      glass: slot('Hob and door', 'lacquer', '#1d2022'),
      rings: slot('Rings', 'paint', '#4a4d50'),
      handles: steel,
    },
  },
  {
    id: 'hood',
    name: 'Extractor hood',
    category: 'Kitchen',
    keywords: 'vent',
    size: [0.6, 0.5, 0.75],
    mount: 'wall',
    elevation: 1.65,
    build: (w, d, h) => [
      box('body', [0, 0, 0], [w, 0.06, d]),
      box('body', [0, 0.06, -d / 2 + 0.13], [0.28, h - 0.06, 0.26]),
    ],
    slots: { body: slot('Body', 'steel') },
  },
  {
    id: 'fridge',
    name: 'Fridge freezer',
    category: 'Kitchen',
    keywords: 'refrigerator',
    size: [0.7, 0.68, 1.85],
    againstWall: true,
    build: fridge,
    slots: { body: slot('Body', 'steel'), handles: slot('Handles', 'steel', '#7b8083') },
  },
  {
    id: 'washer',
    name: 'Washing machine',
    category: 'Kitchen',
    keywords: 'laundry dryer',
    size: [0.6, 0.6, 0.85],
    againstWall: true,
    surface: true,
    build: washer,
    slots: {
      body: white('Body'),
      metal: slot('Trim', 'steel'),
      glass: slot('Door', 'lacquer', '#2b3236'),
    },
  },

  // Bathroom
  {
    id: 'toilet',
    name: 'Toilet',
    category: 'Bathroom',
    keywords: 'wc',
    size: [0.4, 0.68, 0.8],
    againstWall: true,
    build: toilet,
    slots: { ceramic: white('Ceramic'), seat: white('Seat'), metal: slot('Button', 'steel') },
  },
  {
    id: 'vanity',
    name: 'Washbasin',
    category: 'Bathroom',
    keywords: 'vanity sink',
    size: [0.8, 0.48, 0.86],
    againstWall: true,
    build: vanity,
    slots: {
      fronts: slot('Fronts', 'oak'),
      body: slot('Carcass', 'oak'),
      ceramic: white('Basin'),
      inside: slot('Bowl', 'lacquer', '#d9dedd'),
      handles: slot('Metal', 'steel'),
    },
  },
  {
    id: 'bathtub',
    name: 'Bathtub',
    category: 'Bathroom',
    size: [1.7, 0.75, 0.58],
    againstWall: true,
    build: bathtub,
    slots: {
      ceramic: white('Tub'),
      water: slot('Water', 'lacquer', '#bfdde0'),
      metal: slot('Tap', 'steel'),
    },
  },
  {
    id: 'shower',
    name: 'Shower',
    category: 'Bathroom',
    size: [0.9, 0.9, 2.1],
    againstWall: true,
    build: shower,
    slots: { ceramic: white('Tray'), glass: slot('Glass', 'glass'), metal: slot('Metal', 'steel') },
  },

  // Office
  {
    id: 'desk',
    name: 'Desk',
    category: 'Office',
    keywords: 'study',
    size: [1.4, 0.7, 0.74],
    againstWall: true,
    surface: true,
    build: desk,
    slots: {
      top: slot('Top', 'ash'),
      drawers: slot('Drawer', 'ash'),
      legs: slot('Legs', 'steel', '#2c2f31'),
    },
  },
  {
    id: 'office-chair',
    name: 'Office chair',
    category: 'Office',
    size: [0.62, 0.62, 1.05],
    build: officeChair,
    slots: {
      fabric: slot('Fabric', 'wool', '#3f4a50'),
      frame: slot('Frame', 'lacquer', '#25282b'),
    },
  },
  {
    id: 'monitor',
    name: 'Monitor',
    category: 'Office',
    keywords: 'computer screen',
    size: [0.62, 0.2, 0.46],
    tabletop: true,
    build: monitor,
    slots: { body: slot('Casing', 'lacquer', '#26292c'), screen: SCREEN },
  },

  // Lighting
  {
    id: 'floor-lamp',
    name: 'Floor lamp',
    category: 'Lighting',
    size: [0.42, 0.42, 1.6],
    light: 0.9,
    build: floorLamp,
    slots: { shade, metal: slot('Stand', 'brass') },
  },
  {
    id: 'arc-lamp',
    name: 'Arc lamp',
    category: 'Lighting',
    size: [1.3, 0.34, 2],
    light: 0.9,
    build: arcLamp,
    slots: { shade, metal: slot('Arm', 'steel'), base: slot('Base', 'marble') },
  },
  {
    id: 'table-lamp',
    name: 'Table lamp',
    category: 'Lighting',
    size: [0.3, 0.3, 0.48],
    light: 0.8,
    tabletop: true,
    build: tableLamp,
    slots: { shade, base: slot('Base', 'lacquer', '#4f6f6b') },
  },
  {
    id: 'pendant',
    name: 'Pendant light',
    category: 'Lighting',
    keywords: 'hanging ceiling',
    size: [0.42, 0.42, 0.9],
    light: 0.1,
    mount: 'ceiling',
    passable: true,
    build: pendant,
    slots: { shade, metal: slot('Fitting', 'steel', '#2c2f31') },
  },
  {
    id: 'chandelier',
    name: 'Chandelier',
    category: 'Lighting',
    keywords: 'hanging ceiling',
    size: [0.8, 0.8, 0.8],
    light: 0.2,
    mount: 'ceiling',
    passable: true,
    build: chandelier,
    slots: { shade, metal: slot('Frame', 'brass') },
  },
  {
    id: 'ceiling-light',
    name: 'Ceiling light',
    category: 'Lighting',
    size: [0.4, 0.4, 0.1],
    light: 0,
    mount: 'ceiling',
    passable: true,
    build: ceilingLight,
    slots: { shade, metal: slot('Fitting', 'steel') },
  },
  {
    id: 'wall-light',
    name: 'Wall light',
    category: 'Lighting',
    keywords: 'sconce',
    size: [0.16, 0.18, 0.26],
    light: 0.5,
    mount: 'wall',
    elevation: 1.7,
    passable: true,
    build: wallLight,
    slots: { shade, metal: slot('Bracket', 'brass') },
  },

  // Decor
  {
    id: 'rug',
    name: 'Rug',
    category: 'Decor',
    keywords: 'carpet',
    size: [2.4, 1.6, 0.015],
    passable: true,
    build: rug,
    slots: { pile: slot('Pile', 'wool', '#d7cdbb'), border: slot('Border', 'wool', '#8a4b32') },
  },
  {
    id: 'round-rug',
    name: 'Round rug',
    category: 'Decor',
    keywords: 'carpet',
    size: [1.8, 1.8, 0.015],
    passable: true,
    build: roundRug,
    slots: { pile: slot('Pile', 'wool', '#7f9791'), border: slot('Border', 'wool', '#e1d9c9') },
  },
  {
    id: 'plant',
    name: 'Large plant',
    category: 'Decor',
    keywords: 'tree pot',
    size: [0.7, 0.7, 1.5],
    build: plant(16, 0.24),
    slots: {
      leaves: slot('Leaves', 'paint', '#4b7350'),
      pot: slot('Pot', 'paint', '#d8d2c6'),
      soil: slot('Soil', 'paint', '#4a3b30'),
    },
  },
  {
    id: 'small-plant',
    name: 'Small plant',
    category: 'Decor',
    keywords: 'pot',
    size: [0.3, 0.3, 0.42],
    tabletop: true,
    build: plant(11, 0.34),
    slots: {
      leaves: slot('Leaves', 'paint', '#5e8a58'),
      pot: slot('Pot', 'paint', '#b8653f'),
      soil: slot('Soil', 'paint', '#4a3b30'),
    },
  },
  {
    id: 'picture',
    name: 'Picture',
    category: 'Decor',
    keywords: 'art painting frame',
    size: [0.6, 0.03, 0.8],
    mount: 'wall',
    elevation: 1.2,
    passable: true,
    build: picture,
    slots: {
      frame: slot('Frame', 'oak'),
      mount: slot('Mount', 'paint', '#f7f5f0'),
      art: slot('Background', 'paint', '#31505a'),
      art2: slot('Motif', 'paint', '#e08a4f'),
    },
  },
  {
    id: 'mirror',
    name: 'Round mirror',
    category: 'Decor',
    size: [0.7, 0.03, 0.7],
    mount: 'wall',
    elevation: 1.2,
    passable: true,
    build: mirror,
    slots: { frame: slot('Frame', 'brass'), glass: slot('Glass', 'mirror') },
  },
  {
    id: 'curtains',
    name: 'Curtains',
    category: 'Decor',
    keywords: 'drapes window',
    size: [2, 0.14, 2.5],
    mount: 'wall',
    elevation: 0.02,
    passable: true,
    build: curtains,
    slots: { fabric: slot('Fabric', 'linen', '#dcd3c3'), rail: slot('Rail', 'steel', '#2c2f31') },
  },
  {
    id: 'wall-shelf',
    name: 'Wall shelf',
    category: 'Decor',
    size: [0.9, 0.24, 0.035],
    mount: 'wall',
    elevation: 1.5,
    surface: true,
    build: shelf,
    slots: { body: slot('Shelf', 'oak') },
  },
  {
    id: 'vase',
    name: 'Vase',
    category: 'Decor',
    size: [0.2, 0.2, 0.36],
    tabletop: true,
    build: vase,
    slots: { body: slot('Body', 'lacquer', '#c9774e') },
  },

  // Structure
  {
    id: 'stairs',
    name: 'Staircase',
    category: 'Structure',
    keywords: 'steps',
    size: [0.95, 3.2, 2.95],
    build: stairs,
    slots: { treads: slot('Treads', 'oak'), risers: slot('Risers', 'paint', '#efece5') },
  },
  {
    id: 'fireplace',
    name: 'Fireplace',
    category: 'Structure',
    keywords: 'chimney hearth',
    size: [1.5, 0.4, 1.15],
    againstWall: true,
    surface: true,
    light: 0.25,
    build: fireplace,
    slots: {
      surround: slot('Surround', 'marble'),
      hearth: slot('Hearth', 'slate', '#33373a'),
      logs: slot('Logs', 'wenge'),
      fire: slot('Fire', 'glow', '#ff9a3c'),
    },
  },
  {
    id: 'square-column',
    name: 'Square column',
    category: 'Structure',
    keywords: 'pillar post',
    size: [0.35, 0.35, 2.7],
    build: squareColumn,
    slots: { body: slot('Surface', 'paint') },
  },
  {
    id: 'round-column',
    name: 'Round column',
    category: 'Structure',
    keywords: 'pillar',
    size: [0.4, 0.4, 2.7],
    build: roundColumn,
    slots: { body: slot('Surface', 'paint') },
  },
];

const byId = new Map(ITEMS.map((i) => [i.id, i]));
export const itemType = (id: string): ItemType | undefined => byId.get(id);

export function searchItems(query: string): ItemType[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return ITEMS.filter((item) => {
    const text = `${item.name} ${item.category} ${item.keywords ?? ''}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });
}
