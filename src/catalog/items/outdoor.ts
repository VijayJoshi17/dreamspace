import {
  type ItemType,
  type Part,
  SIDES,
  ball,
  black,
  box,
  disc,
  fitCount,
  legs,
  ring,
  rod,
  slot,
  spread,
  tube,
  white,
} from '../parts';

const slats = (
  slotName: string,
  [x, y, z]: [number, number, number],
  w: number,
  d: number,
  each = 0.09,
): Part[] =>
  spread(fitCount(d, each), d, 0.012).map(({ x: dz, width }) =>
    box(slotName, [x, y, z + dz], [w, 0.022, width]),
  );

export const OUTDOOR: ItemType[] = [
  {
    id: 'garden-table',
    name: 'Garden table',
    category: 'Outdoor',
    keywords: 'patio terrace slatted',
    size: [1.6, 0.9, 0.74],
    surface: true,
    build: (w, d, h) => [
      ...slats('wood', [0, h - 0.024, 0], w, d),
      ...SIDES.map((k) => box('wood', [k * (w / 2 - 0.2), h - 0.06, 0], [0.06, 0.036, d - 0.06])),
      ...legs('wood', w - 0.12, d - 0.1, h - 0.03, 0.065),
    ],
    slots: { wood: slot('Wood', 'oak', '#b98a5c') },
  },
  {
    id: 'garden-chair',
    name: 'Garden chair',
    category: 'Outdoor',
    keywords: 'patio terrace slatted',
    size: [0.56, 0.58, 0.88],
    build: (w, d, h) => [
      ...legs('wood', w, d - 0.06, 0.62, 0.045),
      ...slats('wood', [0, 0.42, 0], w - 0.09, d - 0.1, 0.08),
      ...SIDES.map((k) => box('wood', [k * (w / 2 - 0.022), 0.61, 0], [0.055, 0.025, d - 0.04])),
      ...[0, 1, 2, 3, 4].map((i) =>
        box(
          'wood',
          [0, 0.48 + (i * (h - 0.5)) / 5, -d / 2 + 0.06 - i * 0.012],
          [w - 0.09, (h - 0.5) / 5 - 0.014, 0.02],
          { turn: [-0.14, 0, 0] },
        ),
      ),
      ...SIDES.map((k) =>
        rod(
          'wood',
          [k * (w / 2 - 0.07), 0.42, -d / 2 + 0.05],
          [k * (w / 2 - 0.07), h, -d / 2 - 0.01],
          0.03,
        ),
      ),
    ],
    slots: { wood: slot('Wood', 'oak', '#b98a5c') },
  },
  {
    id: 'adirondack',
    name: 'Adirondack chair',
    category: 'Outdoor',
    keywords: 'garden lounge deck',
    size: [0.75, 0.9, 0.95],
    build: (w, d, h) => [
      ...SIDES.flatMap((k) => [
        box('wood', [k * (w / 2 - 0.05), 0, d * 0.34], [0.03, 0.54, 0.09]),
        box('wood', [k * (w / 2 - 0.06), 0.54, 0.04], [0.12, 0.022, d * 0.78], { round: 0.008 }),
        rod(
          'wood',
          [k * (w / 2 - 0.1), 0.33, d * 0.36],
          [k * (w / 2 - 0.1), 0.03, -d / 2 + 0.06],
          0.07,
        ),
      ]),
      ...Array.from({ length: 6 }, (_, i) =>
        box('wood', [0, 0.35 - i * 0.032, d * 0.36 - i * 0.085], [w - 0.16, 0.02, 0.075], {
          turn: [-0.32, 0, 0],
        }),
      ),
      ...[-2, -1, 0, 1, 2].map((i) =>
        box('wood', [i * 0.108, 0.2, -d * 0.3], [0.098, h - 0.22 - Math.abs(i) * 0.045, 0.02], {
          turn: [-0.34, 0, 0],
          round: 0.008,
        }),
      ),
    ],
    slots: { wood: slot('Wood', 'paint', '#8fb0bb') },
  },
  {
    id: 'outdoor-sofa',
    name: 'Outdoor sofa',
    category: 'Outdoor',
    keywords: 'garden lounge rattan patio',
    size: [1.9, 0.85, 0.72],
    seat: 0.42,
    build: (w, d, h) => [
      box('frame', [0, 0.05, 0], [w, 0.23, d], { round: 0.02 }),
      box('frame', [0, 0.05, -d / 2 + 0.06], [w, h - 0.12, 0.12], { round: 0.03 }),
      ...SIDES.map((k) =>
        box('frame', [k * (w / 2 - 0.06), 0.05, 0], [0.12, h - 0.24, d], { round: 0.03 }),
      ),
      ...legs('frame', w - 0.1, d - 0.1, 0.06, 0.05),
      ...spread(2, w - 0.26, 0.01).flatMap(({ x, width }) => [
        box('fabric', [x, 0.28, 0.06], [width, 0.14, d - 0.16], { round: 0.045 }),
        box('fabric', [x, 0.41, -d / 2 + 0.2], [width, h - 0.41, 0.15], {
          round: 0.06,
          turn: [-0.16, 0, 0],
        }),
      ]),
    ],
    slots: { frame: slot('Frame', 'rattan'), fabric: slot('Cushions', 'linen', '#f2efe9') },
  },
  {
    id: 'lounger',
    name: 'Sun lounger',
    category: 'Outdoor',
    keywords: 'garden pool deck',
    size: [0.7, 1.95, 0.85],
    build: (w, d, h) => {
      const long = d * 0.62;
      const back = d - long;
      const a = Math.atan2(h - 0.34, back);
      return [
        ...legs('wood', w, d - 0.3, 0.28, 0.05),
        ...SIDES.map((k) => box('wood', [k * (w / 2 - 0.02), 0.25, 0], [0.04, 0.05, d - 0.1])),
        box('fabric', [0, 0.3, d / 2 - long / 2], [w - 0.05, 0.08, long], { round: 0.035 }),
        box('fabric', [0, 0, 0], [w - 0.05, 0.08, Math.hypot(back, h - 0.34) - 0.02], {
          round: 0.035,
          at: [0, (h + 0.34) / 2 - 0.02, -d / 2 + back / 2],
          turn: [a, 0, 0],
        }),
        box('fabric', [0, h - 0.14, -d / 2 + 0.17], [w * 0.66, 0.08, 0.22], {
          round: 0.035,
          turn: [a, 0, 0],
        }),
      ];
    },
    slots: { wood: slot('Frame', 'oak', '#b98a5c'), fabric: slot('Cushion', 'linen', '#cfe0e4') },
  },
  {
    id: 'parasol',
    name: 'Parasol',
    category: 'Outdoor',
    keywords: 'garden umbrella shade',
    size: [2.6, 2.6, 2.45],
    passable: true,
    build: (w, d, h) => [
      disc('base', [0, 0, 0], [0.5, 0.08, 0.5]),
      tube('pole', [0, 0.06, 0], 0.045, h - 0.1),
      disc('fabric', [0, h * 0.8, 0], [w, h * 0.17, d], { taper: 0.05 }),
      disc('fabric', [0, h * 0.775, 0], [w, 0.065, d]),
      ball('pole', [0, h * 0.985, 0], [0.05, 0.07, 0.05]),
    ],
    slots: {
      fabric: slot('Fabric', 'linen', '#e8c96b'),
      pole: slot('Pole', 'oak', '#b98a5c'),
      base: slot('Base', 'concrete'),
    },
  },
  {
    id: 'bbq',
    name: 'Kettle barbecue',
    category: 'Outdoor',
    keywords: 'grill garden charcoal',
    size: [0.62, 0.62, 1.05],
    build: (w, _d, h) => [
      ...[0, 1, 2].map((i) =>
        rod(
          'metal',
          [Math.sin(i * 2.1) * w * 0.4, 0.02, Math.cos(i * 2.1) * w * 0.4],
          [Math.sin(i * 2.1) * w * 0.24, h * 0.66, Math.cos(i * 2.1) * w * 0.24],
          0.024,
        ),
      ),
      disc('metal', [0, h * 0.2, 0], [w * 0.6, 0.012, w * 0.6]),
      ball('body', [0, h * 0.74, 0], [w * 0.94, h * 0.42, w * 0.94]),
      ring('metal', [0, h * 0.745, 0], w * 0.97, 0.018),
      rod('handle', [-0.07, h * 0.985, 0], [0.07, h * 0.985, 0], 0.028),
      ...SIDES.map((k) => rod('metal', [k * 0.06, h * 0.92, 0], [k * 0.06, h * 0.985, 0], 0.012)),
      ...SIDES.map((k) =>
        disc('handle', [0, 0, 0], [0.15, 0.03, 0.15], {
          at: [k * w * 0.2, 0.075, -w * 0.3],
          turn: [0, 0, Math.PI / 2],
        }),
      ),
    ],
    slots: {
      body: slot('Kettle', 'lacquer', '#1f2224'),
      metal: slot('Metal', 'steel'),
      handle: slot('Handle and wheels', 'wenge'),
    },
  },
  {
    id: 'fire-pit',
    name: 'Fire pit',
    category: 'Outdoor',
    keywords: 'garden campfire bowl',
    size: [0.8, 0.8, 0.5],
    light: 0.9,
    build: (w, d, h) => [
      ...[0, 1, 2].map((i) =>
        box(
          'bowl',
          [Math.sin(i * 2.1) * w * 0.28, 0, Math.cos(i * 2.1) * d * 0.28],
          [0.06, h * 0.4, 0.06],
        ),
      ),
      disc('bowl', [0, h * 0.28, 0], [w * 0.5, h * 0.42, d * 0.5], { taper: 1.9 }),
      ring('bowl', [0, h * 0.7, 0], w, 0.035),
      disc('ash', [0, h * 0.68, 0], [w * 0.9, 0.012, d * 0.9]),
      ...[0, 1, 2].map((i) =>
        rod(
          'logs',
          [Math.sin(i * 2.1) * 0.22, h * 0.72, Math.cos(i * 2.1) * 0.22],
          [-Math.sin(i * 2.1) * 0.08, h * 0.95, -Math.cos(i * 2.1) * 0.08],
          0.06,
        ),
      ),
      ...[0, 1, 2, 3].map((i) =>
        ball(
          'fire',
          [Math.sin(i * 1.6) * 0.08, h * (0.9 + (i % 2) * 0.1), Math.cos(i * 1.6) * 0.08],
          [0.1, 0.24, 0.1],
        ),
      ),
    ],
    slots: {
      bowl: slot('Bowl', 'copper', '#8f5f45'),
      ash: slot('Ash', 'concrete', '#5a5855'),
      logs: slot('Logs', 'wenge'),
      fire: slot('Fire', 'glow', '#ff9a3c'),
    },
  },
  {
    id: 'hammock',
    name: 'Hammock',
    category: 'Outdoor',
    keywords: 'garden swing bed',
    size: [3, 1, 1.2],
    build: (w, d, h) => {
      const at = (t: number): [number, number, number] => [
        t * w * 0.38,
        0.38 + t * t * (h - 0.56),
        0,
      ];
      const steps = Array.from({ length: 10 }, (_, i) => -1 + i / 5);
      return [
        ...SIDES.flatMap((k) => [
          rod('frame', [k * w * 0.26, 0.04, 0], [k * (w / 2 - 0.03), h, 0], 0.055),
          rod(
            'frame',
            [k * w * 0.26, 0.04, -d / 2 + 0.03],
            [k * w * 0.26, 0.04, d / 2 - 0.03],
            0.055,
          ),
          rod('ropes', [k * w * 0.38, h - 0.18, 0], [k * (w / 2 - 0.05), h - 0.06, 0], 0.014),
        ]),
        rod('frame', [-w * 0.28, 0.06, 0], [w * 0.28, 0.06, 0], 0.055),
        ...steps.flatMap((t) => {
          const [p, q] = [at(t), at(t + 0.2)];
          const wide = d * (0.82 - Math.abs(t + 0.1) ** 3 * 0.6);
          return [
            box('fabric', [0, 0, 0], [Math.hypot(q[0] - p[0], q[1] - p[1]) + 0.01, 0.022, wide], {
              at: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0],
              turn: [0, 0, Math.atan2(q[1] - p[1], q[0] - p[0])],
            }),
          ];
        }),
      ];
    },
    slots: {
      fabric: slot('Fabric', 'linen', '#e3a77f'),
      frame: slot('Stand', 'oak', '#b98a5c'),
      ropes: slot('Ropes', 'linen', '#f2efe9'),
    },
  },
  {
    id: 'egg-chair',
    name: 'Hanging egg chair',
    category: 'Outdoor',
    keywords: 'garden swing rattan',
    size: [1, 1, 1.95],
    build: (w, d, h) => [
      { ...ring('stand', [0, 0.02, 0], w, 0.045), size: [w, 0.045, d] },
      rod('stand', [0, 0.02, -d / 2 + 0.03], [0, h * 0.9, -d / 2 + 0.06], 0.05),
      rod('stand', [0, h * 0.9, -d / 2 + 0.06], [0, h - 0.02, -d * 0.2], 0.05),
      rod('stand', [0, h - 0.02, -d * 0.2], [0, h - 0.04, 0.02], 0.05),
      rod('stand', [0, h - 0.04, 0.02], [0, h * 0.86, 0.02], 0.014),
      ...[-1.3, -0.9, -0.5, 0, 0.5, 0.9, 1.3].map((a) =>
        ring('weave', [0, h * 0.57, 0.02], h * 0.58, 0.02, {
          size: [w * 0.8 * Math.cos(a * 0.3), 0.02, h * 0.58],
          turn: [Math.PI / 2, a * 0.5, 0],
        }),
      ),
      ball('weave', [0, h * 0.57, -d * 0.2], [w * 0.72, h * 0.56, d * 0.2]),
      ball('weave', [0, h * 0.36, 0.04], [w * 0.7, h * 0.14, d * 0.6]),
      ball('fabric', [0, h * 0.42, 0.06], [w * 0.6, h * 0.11, d * 0.5]),
      ball('fabric', [0, h * 0.58, -d * 0.1], [w * 0.56, h * 0.28, d * 0.16], {
        turn: [-0.15, 0, 0],
      }),
    ],
    slots: {
      weave: slot('Basket', 'rattan'),
      stand: black('Stand'),
      fabric: slot('Cushions', 'linen', '#f2efe9'),
    },
  },
  {
    id: 'garden-bench',
    name: 'Garden bench',
    category: 'Outdoor',
    keywords: 'park seat',
    size: [1.5, 0.6, 0.86],
    build: (w, d, h) => [
      ...SIDES.flatMap((k) => [
        box('metal', [k * (w / 2 - 0.05), 0, d / 2 - 0.05], [0.045, 0.62, 0.045]),
        rod(
          'metal',
          [k * (w / 2 - 0.05), 0, -d / 2 + 0.08],
          [k * (w / 2 - 0.05), h, -d / 2 + 0.01],
          0.045,
        ),
        box('metal', [k * (w / 2 - 0.05), 0.6, 0], [0.05, 0.025, d - 0.06]),
      ]),
      ...slats('wood', [0, 0.42, 0.02], w - 0.02, d - 0.14),
      ...[0, 1, 2].map((i) =>
        box('wood', [0, 0.52 + i * 0.115, -d / 2 + 0.06 - i * 0.008], [w - 0.02, 0.095, 0.022], {
          turn: [-0.08, 0, 0],
        }),
      ),
    ],
    slots: { wood: slot('Slats', 'oak', '#b98a5c'), metal: black('Frame') },
  },
  {
    id: 'raised-bed',
    name: 'Raised vegetable bed',
    category: 'Outdoor',
    keywords: 'garden planter',
    size: [1.6, 0.8, 0.75],
    build: (w, d, h) => {
      const t = h * 0.52;
      return [
        ...[0, 1, 2].flatMap((i) =>
          SIDES.flatMap((k) => [
            box('wood', [0, (i * t) / 3, k * (d / 2 - 0.015)], [w, t / 3 - 0.006, 0.03]),
            box('wood', [k * (w / 2 - 0.015), (i * t) / 3, 0], [0.03, t / 3 - 0.006, d]),
          ]),
        ),
        ...legs('wood', w - 0.06, d - 0.06, t, 0.05),
        box('soil', [0, 0, 0], [w - 0.06, t - 0.04, d - 0.06]),
        ...spread(fitCount(w, 0.26), w - 0.2).flatMap(({ x }, i) =>
          SIDES.flatMap((k) =>
            [0, 1, 2, 3, 4].map((n) => {
              const tall = h * (i % 2 ? 0.48 : 0.36);
              return ball(
                'leaves',
                [
                  x + Math.sin(n * 1.26) * 0.05,
                  t - 0.05 + tall / 2,
                  k * d * 0.2 + Math.cos(n * 1.26) * 0.05,
                ],
                [0.08, tall, 0.02],
                { turn: [0.3, n * 1.26, 0] },
              );
            }),
          ),
        ),
      ];
    },
    slots: {
      wood: slot('Boards', 'oak', '#a98a68'),
      soil: slot('Soil', 'paint', '#4a3b30'),
      leaves: slot('Plants', 'paint', '#6a9a4f'),
    },
  },
  {
    id: 'tree',
    name: 'Garden tree',
    category: 'Outdoor',
    keywords: 'oak maple',
    size: [2.8, 2.8, 4.2],
    build: (w, _d, h) => [
      rod('trunk', [0, 0, 0], [0, h * 0.5, 0], 0.2),
      ...[0, 1, 2].map((i) =>
        rod(
          'trunk',
          [0, h * 0.34, 0],
          [Math.sin(i * 2.1) * w * 0.2, h * 0.58, Math.cos(i * 2.1) * w * 0.2],
          0.09,
        ),
      ),
      ball('leaves', [0, h * 0.66, 0], [w * 0.74, h * 0.48, w * 0.74]),
      ...Array.from({ length: 16 }, (_, i) => {
        const a = i * 2.4;
        const t = 1 - ((i + 0.5) / 16) * 2;
        const r = Math.sqrt(1 - t * t);
        return ball(
          'leaves',
          [Math.sin(a) * r * w * 0.31, h * 0.68 + t * h * 0.19, Math.cos(a) * r * w * 0.31],
          [w * 0.38, h * 0.24, w * 0.38],
        );
      }),
    ],
    slots: { leaves: slot('Leaves', 'wool', '#6c8f5a'), trunk: slot('Trunk', 'wenge', '#6b584a') },
  },
  {
    id: 'conifer',
    name: 'Conifer',
    category: 'Outdoor',
    keywords: 'tree pine christmas garden',
    size: [1.5, 1.5, 3.2],
    build: (w, d, h) => [
      tube('trunk', [0, 0, 0], 0.14, h * 0.2),
      ...[0, 1, 2, 3, 4].map((i) => {
        const k = 1 - i * 0.17;
        return disc('leaves', [0, h * (0.12 + i * 0.155), 0], [w * k, h * 0.26, d * k], {
          taper: 0.12,
        });
      }),
    ],
    slots: { leaves: slot('Needles', 'wool', '#3f6350'), trunk: slot('Trunk', 'wenge') },
  },
  {
    id: 'shrub',
    name: 'Round shrub',
    category: 'Outdoor',
    keywords: 'bush box garden',
    size: [0.8, 0.8, 0.75],
    build: (w, d, h) => [
      ball('leaves', [0, h * 0.5, 0], [w * 0.8, h * 0.84, d * 0.8]),
      ...Array.from({ length: 18 }, (_, i) => {
        const a = i * 2.4;
        const t = 0.95 - (i / 18) * 1.5;
        const r = Math.sqrt(1 - t * t);
        return ball(
          'leaves',
          [Math.sin(a) * r * w * 0.3, h * 0.5 + t * h * 0.32, Math.cos(a) * r * d * 0.3],
          [w * 0.4, h * 0.4, d * 0.4],
        );
      }),
    ],
    slots: { leaves: slot('Leaves', 'wool', '#5c8052') },
  },
  {
    id: 'hedge',
    name: 'Hedge',
    category: 'Outdoor',
    keywords: 'garden fence box',
    size: [2, 0.5, 1.2],
    build: (w, d, h) => [box('leaves', [0, 0, 0], [w, h, d], { round: 0.09 })],
    slots: { leaves: slot('Leaves', 'wool', '#4f7448') },
  },
  {
    id: 'fence',
    name: 'Fence panel',
    category: 'Outdoor',
    keywords: 'garden picket',
    size: [1.8, 0.08, 1.1],
    build: (w, d, h) => [
      ...spread(fitCount(w, 0.13), w, 0.035).map(({ x, width }) =>
        box('wood', [x, 0.05, d * 0.2], [width, h - 0.05, 0.02], { round: 0.008 }),
      ),
      ...[0.25, 0.75].map((y) => box('wood', [0, h * y, -d * 0.1], [w, 0.07, 0.03])),
      ...SIDES.map((k) => box('wood', [k * (w / 2 - 0.035), 0, -d * 0.1], [0.07, h, 0.06])),
    ],
    slots: { wood: slot('Wood', 'paint', '#f2efe9') },
  },
  {
    id: 'garden-wall',
    name: 'Garden wall',
    category: 'Outdoor',
    keywords: 'brick boundary fence',
    size: [2, 0.25, 0.9],
    build: (w, d, h) => [
      box('wall', [0, 0, 0], [w, h - 0.05, d * 0.84]),
      box('top', [0, h - 0.05, 0], [w, 0.05, d]),
    ],
    slots: { wall: slot('Wall', 'brick'), top: slot('Top', 'concrete') },
  },
  {
    id: 'perennials',
    name: 'Perennials',
    category: 'Outdoor',
    keywords: 'garden flowers bed plants border',
    size: [0.5, 0.5, 0.55],
    build: (w, d, h) => [
      ball('leaves', [0, h * 0.34, 0], [w, h * 0.68, d]),
      ...[0, 1, 2, 3, 4, 5, 6].map((i) => {
        const [a, r] = [i * 2.4, i ? 0.17 + 0.12 * (i % 3) : 0];
        const s = Math.min(w, d) * 0.2;
        return ball(
          'blossoms',
          [Math.cos(a) * r * w, h * (0.92 - r * 0.8), Math.sin(a) * r * d],
          [s, h * 0.15, s],
        );
      }),
    ],
    slots: {
      leaves: slot('Leaves', 'wool', '#6a8f58'),
      blossoms: slot('Blossoms', 'paint', '#b487c4'),
    },
  },
  {
    id: 'hot-tub',
    name: 'Hot tub',
    category: 'Outdoor',
    keywords: 'jacuzzi spa garden',
    size: [2, 2, 0.9],
    build: (w, d, h) => [
      box('panels', [0, 0, 0], [w - 0.06, h - 0.06, d - 0.06], { round: 0.1 }),
      box('shell', [0, h - 0.12, 0], [w, 0.12, d], { round: 0.055 }),
      box('water', [0, h - 0.008, 0], [w - 0.4, 0.014, d - 0.4], { round: 0.006 }),
      ...SIDES.flatMap((i) =>
        SIDES.map((j) =>
          box('headrests', [i * (w / 2 - 0.2), h - 0.005, j * d * 0.22], [0.1, 0.035, 0.28], {
            round: 0.016,
          }),
        ),
      ),
    ],
    slots: {
      panels: slot('Panels', 'walnut'),
      shell: white('Shell'),
      water: slot('Water', 'lacquer', '#8fcbd6'),
      headrests: slot('Headrests', 'lacquer', '#5a6063'),
    },
  },
  {
    id: 'pool',
    name: 'Plunge pool',
    category: 'Outdoor',
    keywords: 'swimming garden',
    size: [4, 2.4, 0.12],
    passable: true,
    build: (w, d, h) => [
      ...SIDES.flatMap((k) => [
        box('edge', [0, 0, k * (d / 2 - 0.15)], [w, h, 0.3]),
        box('edge', [k * (w / 2 - 0.15), 0, 0], [0.3, h, d - 0.6]),
      ]),
      box('water', [0, 0, 0], [w - 0.6, h * 0.5, d - 0.6]),
      ...SIDES.map((k) =>
        rod(
          'metal',
          [w / 2 - 0.5 + k * 0.22, h, -d / 2 + 0.12],
          [w / 2 - 0.5 + k * 0.22, h + 0.09, -d / 2 + 0.38],
          0.035,
        ),
      ),
    ],
    slots: {
      edge: slot('Paving', 'concrete', '#d8d4ca'),
      water: slot('Water', 'lacquer', '#6fb9c8'),
      metal: slot('Rails', 'steel'),
    },
  },
];
