import { type Part, SIDES, ball, box, fitCount, legs, spread, tube } from './parts';

export function sofa(w: number, d: number, h: number): Part[] {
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

export function cornerSofa(w: number, d: number, h: number): Part[] {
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

export const table =
  (slot = 'top', legSlot = 'legs', thickness = 0.035, leg = 0.055) =>
  (w: number, d: number, h: number): Part[] => [
    box(slot, [0, h - thickness, 0], [w, thickness, d], { round: 0.008 }),
    ...legs(legSlot, w - 0.08, d - 0.08, h - thickness, leg),
  ];

export const pedestalTable = (w: number, d: number, h: number): Part[] => [
  { ...tube('top', [0, h - 0.035, 0], w, 0.035), size: [w, 0.035, d] },
  tube('legs', [0, 0.03, 0], 0.09, h - 0.065),
  { ...tube('legs', [0, 0, 0], w * 0.5, 0.03), size: [w * 0.5, 0.03, d * 0.5] },
];

export const chair = (w: number, d: number, h: number): Part[] => [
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

export const armchair = (w: number, d: number, h: number): Part[] => [
  ...legs('legs', w - 0.14, d - 0.14, 0.16, 0.035, true),
  box('fabric', [0, 0.16, 0], [w, 0.14, d], { round: 0.05 }),
  box('fabric', [0, 0.28, 0.06], [w - 0.28, 0.16, d - 0.2], { round: 0.05 }),
  box('fabric', [0, 0.2, -d / 2 + 0.1], [w, h - 0.2, 0.18], { round: 0.08, turn: [-0.06, 0, 0] }),
  ...SIDES.map((k) =>
    box('fabric', [k * (w / 2 - 0.07), 0.2, 0.03], [0.14, 0.4, d - 0.1], { round: 0.06 }),
  ),
];

export function bed(w: number, d: number, h: number): Part[] {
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
export function cabinet(options: {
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
export function bookcase(w: number, d: number, h: number): Part[] {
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

export const shelf = (w: number, d: number, h: number): Part[] => [
  box('body', [0, 0, 0], [w, h, d]),
];

export const rug = (w: number, d: number, h: number): Part[] => [
  box('border', [0, 0, 0], [w, h * 0.8, d]),
  box('pile', [0, 0, 0], [Math.max(0.1, w - 0.16), h, Math.max(0.1, d - 0.16)]),
];

export const roundRug = (w: number, d: number, h: number): Part[] => [
  { ...tube('border', [0, 0, 0], w, h * 0.8), size: [w, h * 0.8, d] },
  { ...tube('pile', [0, 0, 0], w, h), size: [w - 0.14, h, d - 0.14] },
];

export const tv = (w: number, d: number, h: number): Part[] => [
  box('body', [0, 0, 0], [w * 0.35, 0.015, d]),
  box('body', [0, 0.015, -0.02], [0.06, 0.06, 0.03]),
  box('body', [0, 0.06, 0], [w, h - 0.06, 0.04], { round: 0.008 }),
  box('screen', [0, 0.07, 0.018], [w - 0.02, h - 0.08, 0.008]),
];

export const fridge = (w: number, d: number, h: number): Part[] => [
  box('body', [0, 0, -0.02], [w, h, d - 0.04], { round: 0.015 }),
  box('body', [0, 0.04, d / 2 - 0.02], [w - 0.006, h * 0.33, 0.04], { round: 0.01 }),
  box('body', [0, h * 0.33 + 0.05, d / 2 - 0.02], [w - 0.006, h * 0.67 - 0.06, 0.04], {
    round: 0.01,
  }),
  box('handles', [-w / 2 + 0.06, h * 0.33 - 0.2, d / 2 + 0.02], [0.02, 0.2, 0.025]),
  box('handles', [-w / 2 + 0.06, h * 0.33 + 0.1, d / 2 + 0.02], [0.02, 0.4, 0.025]),
];

export const cooker = (w: number, d: number, h: number): Part[] => [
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

export const sinkUnit = (w: number, d: number, h: number): Part[] => [
  ...cabinet({ rows: 1, each: 0.5, plinth: 0.1, worktop: 0.04 })(w, d, h),
  box('basin', [0, h - 0.002, 0.02], [Math.min(0.56, w - 0.1), 0.006, d * 0.66], { round: 0.003 }),
  box('inside', [0, h - 0.001, 0.02], [Math.min(0.5, w - 0.16), 0.006, d * 0.56]),
  ...tap(h, -d * 0.36),
];

export const tap = (y: number, z: number): Part[] => [
  tube('basin', [0, y, z], 0.03, 0.22),
  tube('basin', [0, y + 0.11, z + 0.09], 0.022, 0.2, { turn: [Math.PI / 2, 0, 0] }),
];

export const toilet = (w: number, d: number, h: number): Part[] => [
  box('ceramic', [0, 0.36, -d / 2 + 0.09], [w, h - 0.36, 0.18], { round: 0.03 }),
  box('ceramic', [0, 0, -d / 2 + 0.2], [w * 0.62, 0.38, 0.36], { round: 0.04 }),
  { ...tube('ceramic', [0, 0.02, 0.1], w, 0.37, { taper: 1.35 }), size: [w * 0.72, 0.37, d * 0.5] },
  { ...tube('seat', [0, 0.39, 0.09], w, 0.035), size: [w, 0.035, d * 0.68] },
  tube('metal', [0, h, -d / 2 + 0.09], 0.05, 0.008),
];

export const vanity = (w: number, d: number, h: number): Part[] => [
  ...cabinet({ rows: 2, each: 1.2, legs: 0.2 })(w, d, h - 0.12),
  box('ceramic', [0, h - 0.12, 0], [w + 0.01, 0.12, d + 0.01], { round: 0.02 }),
  box('inside', [0, h - 0.004, 0.03], [w * 0.7, 0.006, d * 0.58], { round: 0.003 }),
  ...tap(h, -d * 0.38).map((p) => ({ ...p, slot: 'handles' })),
];

export const bathtub = (w: number, d: number, h: number): Part[] => [
  box('ceramic', [0, 0, 0], [w, h, d], { round: 0.09 }),
  box('water', [0, h - 0.006, 0], [w - 0.18, 0.01, d - 0.18], { round: 0.004 }),
  tube('metal', [-w / 2 + 0.05, h, 0], 0.03, 0.16),
  tube('metal', [-w / 2 + 0.11, h + 0.06, 0], 0.025, 0.16, { turn: [0, 0, Math.PI / 2] }),
];

export const shower = (w: number, d: number, h: number): Part[] => [
  box('ceramic', [0, 0, 0], [w, 0.06, d], { round: 0.01 }),
  box('glass', [w / 2 - 0.006, 0.06, 0], [0.01, h - 0.06, d]),
  box('glass', [0, 0.06, d / 2 - 0.006], [w, h - 0.06, 0.01]),
  box('metal', [w / 2 - 0.01, 0.06, d / 2 - 0.01], [0.025, h - 0.06, 0.025]),
  tube('metal', [0, 0.9, -d / 2 + 0.05], 0.025, h - 0.95),
  tube('metal', [0, h - 0.15, -d / 2 + 0.16], 0.022, 0.24, { turn: [Math.PI / 2, 0, 0] }),
  tube('metal', [0, h - 0.06, -d / 2 + 0.28], 0.22, 0.02),
];

export const washer = (w: number, d: number, h: number): Part[] => [
  box('body', [0, 0, 0], [w, h, d], { round: 0.015 }),
  tube('metal', [0, h * 0.45 - 0.015, d / 2], w * 0.6, 0.03, { turn: [Math.PI / 2, 0, 0] }),
  tube('glass', [0, h * 0.45 - 0.02, d / 2], w * 0.46, 0.05, { turn: [Math.PI / 2, 0, 0] }),
  box('metal', [0, h - 0.12, d / 2], [w * 0.9, 0.08, 0.008]),
];

export const officeChair = (w: number, d: number, h: number): Part[] => [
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

export const desk = (w: number, d: number, h: number): Part[] => [
  box('top', [0, h - 0.03, 0], [w, 0.03, d], { round: 0.006 }),
  ...legs('legs', w - 0.06, d - 0.06, h - 0.03, 0.04),
  box('drawers', [w / 2 - 0.24, h - 0.16, 0], [0.38, 0.13, d - 0.1]),
  box('legs', [w / 2 - 0.24, h - 0.09, d / 2 - 0.045], [0.1, 0.012, 0.015]),
];

export const monitor = (w: number, d: number, h: number): Part[] => [
  box('body', [0, 0, 0], [w * 0.4, 0.012, d]),
  box('body', [0, 0, -d * 0.25], [0.05, h * 0.6, 0.02]),
  box('body', [0, h * 0.28, -d * 0.1], [w, h * 0.72, 0.03], { round: 0.006 }),
  box('screen', [0, h * 0.28 + 0.01, -d * 0.1 + 0.013], [w - 0.02, h * 0.72 - 0.02, 0.006]),
];

export const floorLamp = (w: number, _d: number, h: number): Part[] => [
  tube('metal', [0, 0, 0], w * 0.7, 0.025),
  tube('metal', [0, 0.02, 0], 0.025, h - 0.15),
  tube('shade', [0, h - 0.3, 0], w, 0.3, { taper: 0.72 }),
];

export const arcLamp = (w: number, d: number, h: number): Part[] => {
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

export const tableLamp = (w: number, _d: number, h: number): Part[] => [
  ball('base', [0, h * 0.27, 0], [w * 0.55, h * 0.5, w * 0.55]),
  tube('base', [0, 0, 0], w * 0.4, 0.02),
  tube('base', [0, h * 0.45, 0], 0.02, h * 0.2),
  tube('shade', [0, h * 0.55, 0], w, h * 0.45, { taper: 0.7 }),
];

export const pendant = (w: number, _d: number, h: number): Part[] => [
  tube('metal', [0, h - 0.02, 0], 0.1, 0.02),
  tube('metal', [0, 0.2, 0], 0.01, h - 0.2),
  tube('shade', [0, 0, 0], w, Math.min(0.24, h * 0.4), { taper: 0.3 }),
];

export const chandelier = (w: number, _d: number, h: number): Part[] => [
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

export const ceilingLight = (w: number, d: number, h: number): Part[] => [
  { ...tube('metal', [0, h * 0.6, 0], w, h * 0.4), size: [w, h * 0.4, d] },
  { ...tube('shade', [0, 0, 0], w, h * 0.6, { taper: 1.1 }), size: [w * 0.85, h * 0.6, d * 0.85] },
];

export const wallLight = (w: number, d: number, h: number): Part[] => [
  box('metal', [0, h * 0.3, -d / 2 + 0.01], [0.08, h * 0.4, 0.02]),
  box('metal', [0, h * 0.45, -d / 4], [0.015, 0.015, d / 2]),
  { ...tube('shade', [0, 0, d * 0.1], w, h), size: [w, h, Math.min(w, d * 0.8)] },
];

/** Leaves fanning out of a pot, in a fixed but irregular arrangement. */
export const plant =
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

export const picture = (w: number, d: number, h: number): Part[] => [
  box('frame', [0, 0, 0], [w, h, d], { round: 0.004 }),
  box('mount', [0, 0.025, d / 2 - 0.001], [w - 0.05, h - 0.05, 0.004]),
  box('art', [0, h * 0.18, d / 2], [w * 0.64, h * 0.64, 0.005]),
  ball('art2', [w * 0.08, h * 0.56, d / 2 + 0.002], [w * 0.3, w * 0.3, 0.004]),
];

export const mirror = (w: number, d: number, h: number): Part[] => [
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

export const curtains = (w: number, d: number, h: number): Part[] => [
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

export const vase = (w: number, _d: number, h: number): Part[] => [
  tube('body', [0, 0, 0], w * 0.6, h * 0.35, { taper: 1.6 }),
  tube('body', [0, h * 0.35, 0], w * 0.96, h * 0.35, { taper: 0.45 }),
  tube('body', [0, h * 0.7, 0], w * 0.43, h * 0.3, { taper: 1.25 }),
];

export function stairs(w: number, d: number, h: number): Part[] {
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

export const fireplace = (w: number, d: number, h: number): Part[] => {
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

export const squareColumn = (w: number, d: number, h: number): Part[] => [
  box('body', [0, 0, 0], [w, h, d]),
];
export const roundColumn = (w: number, d: number, h: number): Part[] => [
  { ...tube('body', [0, 0.08, 0], w, h - 0.16), size: [w * 0.84, h - 0.16, d * 0.84] },
  box('body', [0, 0, 0], [w, 0.08, d]),
  box('body', [0, h - 0.08, 0], [w, 0.08, d]),
];
