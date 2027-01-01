import { chair, pedestalTable, table } from '../builders';
import {
  type ItemType,
  SIDES,
  ball,
  black,
  box,
  disc,
  fitCount,
  legs,
  rod,
  slot,
  spread,
  tube,
  white,
} from '../parts';

export const DINING: ItemType[] = [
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
  {
    id: 'long-table',
    name: 'Long dining table',
    category: 'Dining',
    keywords: 'eight seats trestle farmhouse',
    size: [2.4, 1, 0.76],
    surface: true,
    build: (w, d, h) => [
      box('top', [0, h - 0.05, 0], [w, 0.05, d], { round: 0.01 }),
      ...SIDES.flatMap((k) => [
        ...SIDES.map((j) =>
          rod(
            'legs',
            [k * w * 0.36, 0.03, j * d * 0.36],
            [k * w * 0.36, h - 0.06, -j * d * 0.3],
            0.07,
          ),
        ),
      ]),
      box('legs', [0, h * 0.46, 0], [w * 0.72, 0.07, 0.05]),
    ],
    slots: { top: slot('Top', 'oak'), legs: slot('Trestles', 'oak') },
  },
  {
    id: 'oval-table',
    name: 'Oval table',
    category: 'Dining',
    keywords: 'tulip marble',
    size: [1.9, 1.1, 0.74],
    surface: true,
    build: pedestalTable,
    slots: { top: slot('Top', 'marble'), legs: slot('Base', 'lacquer', '#f4f4f1') },
  },
  {
    id: 'bistro-table',
    name: 'Bistro table',
    category: 'Dining',
    keywords: 'small cafe',
    size: [0.7, 0.7, 0.75],
    surface: true,
    build: pedestalTable,
    slots: { top: slot('Top', 'marble'), legs: black('Base') },
  },
  {
    id: 'bar-table',
    name: 'Bar table',
    category: 'Dining',
    keywords: 'high counter',
    size: [1.3, 0.6, 1.05],
    surface: true,
    build: (w, d, h) => [
      ...table('top', 'legs', 0.04, 0.045)(w, d, h),
      ...SIDES.map((k) => box('legs', [0, 0.2, k * (d / 2 - 0.06)], [w - 0.14, 0.03, 0.03])),
    ],
    slots: { top: slot('Top', 'walnut'), legs: black('Frame') },
  },
  {
    id: 'upholstered-chair',
    name: 'Upholstered dining chair',
    category: 'Dining',
    keywords: 'padded velvet',
    size: [0.5, 0.56, 0.84],
    build: (w, d, h) => [
      ...legs('legs', w - 0.1, d - 0.12, 0.4, 0.028, true),
      box('fabric', [0, 0.38, 0.02], [w, 0.1, d - 0.06], { round: 0.045 }),
      box('fabric', [0, 0.42, -d / 2 + 0.06], [w - 0.02, h - 0.42, 0.08], {
        round: 0.038,
        turn: [-0.12, 0, 0],
      }),
    ],
    slots: { fabric: slot('Fabric', 'velvet', '#6c8a6f'), legs: slot('Legs', 'brass') },
  },
  {
    id: 'spindle-chair',
    name: 'Spindle chair',
    category: 'Dining',
    keywords: 'windsor wooden',
    size: [0.5, 0.52, 0.86],
    build: (w, d, h) => [
      ...SIDES.flatMap((i) =>
        SIDES.map((j) =>
          rod(
            'frame',
            [i * (w / 2 - 0.02), 0, j * (d / 2 - 0.02)],
            [i * w * 0.33, 0.43, j * d * 0.3],
            0.032,
          ),
        ),
      ),
      box('seat', [0, 0.42, 0.01], [w - 0.04, 0.045, d - 0.06], { round: 0.02 }),
      ...spread(7, w - 0.1).map(({ x }) =>
        rod('frame', [x * 0.85, 0.45, -d * 0.36], [x, h - 0.03, -d / 2 + 0.02], 0.015),
      ),
      rod(
        'frame',
        [-w / 2 + 0.02, h - 0.025, -d / 2 + 0.02],
        [w / 2 - 0.02, h - 0.025, -d / 2 + 0.02],
        0.045,
      ),
    ],
    slots: { seat: slot('Seat', 'oak'), frame: slot('Frame', 'oak') },
  },
  {
    id: 'rattan-chair',
    name: 'Rattan chair',
    category: 'Dining',
    keywords: 'cane cantilever',
    size: [0.48, 0.55, 0.82],
    build: (w, d, h) => [
      ...SIDES.flatMap((k) => {
        const x = k * (w / 2 - 0.015);
        return [
          rod('frame', [x, 0.015, -d / 2 + 0.06], [x, 0.015, d / 2 - 0.02], 0.025),
          rod('frame', [x, 0.015, d / 2 - 0.02], [x, 0.44, d / 2 - 0.03], 0.025),
          rod('frame', [x, 0.44, d / 2 - 0.03], [x, 0.44, -d / 2 + 0.08], 0.025),
          rod('frame', [x, 0.44, -d / 2 + 0.08], [x, h, -d / 2 + 0.015], 0.025),
        ];
      }),
      rod(
        'frame',
        [-w / 2 + 0.015, 0.015, -d / 2 + 0.06],
        [w / 2 - 0.015, 0.015, -d / 2 + 0.06],
        0.025,
      ),
      box('seat', [0, 0.43, 0.02], [w - 0.03, 0.03, d - 0.12], { round: 0.01 }),
      box('seat', [0, h * 0.62, -d / 2 + 0.035], [w - 0.03, h * 0.36, 0.025], {
        round: 0.01,
        turn: [-0.16, 0, 0],
      }),
    ],
    slots: { seat: slot('Seat and back', 'rattan'), frame: slot('Frame', 'steel') },
  },
  {
    id: 'high-chair',
    name: 'High chair',
    category: 'Dining',
    keywords: 'baby child',
    size: [0.5, 0.55, 0.95],
    build: (w, d, h) => [
      ...SIDES.flatMap((i) =>
        SIDES.map((j) =>
          rod(
            'legs',
            [i * (w / 2 - 0.02), 0, j * (d / 2 - 0.02)],
            [i * w * 0.3, h * 0.55, j * d * 0.22],
            0.03,
          ),
        ),
      ),
      box('seat', [0, h * 0.53, 0], [w * 0.72, 0.05, d * 0.6], { round: 0.02 }),
      box('seat', [0, h * 0.55, -d * 0.27], [w * 0.72, h * 0.45, 0.04], { round: 0.018 }),
      ...SIDES.map((k) =>
        box('seat', [k * w * 0.35, h * 0.55, -0.02], [0.03, h * 0.2, d * 0.5], { round: 0.012 }),
      ),
      box('tray', [0, h * 0.75, d * 0.22], [w * 0.9, 0.025, d * 0.42], { round: 0.01 }),
      box('legs', [0, h * 0.26, d * 0.34], [w * 0.74, 0.02, 0.07]),
    ],
    slots: {
      seat: slot('Seat', 'lacquer', '#f4f4f1'),
      tray: slot('Tray', 'lacquer', '#dbe5dc'),
      legs: slot('Legs', 'ash'),
    },
  },
  {
    id: 'bar-cart',
    name: 'Drinks trolley',
    category: 'Dining',
    keywords: 'bar cart',
    size: [0.75, 0.42, 0.85],
    build: (w, d, h) => [
      ...SIDES.flatMap((i) =>
        SIDES.flatMap((j) => [
          tube('frame', [i * (w / 2 - 0.015), 0.07, j * (d / 2 - 0.015)], 0.02, h - 0.07),
          disc('wheels', [i * (w / 2 - 0.015), 0.035, j * (d / 2 - 0.015)], [0.07, 0.02, 0.07], {
            at: [i * (w / 2 - 0.015), 0.035, j * (d / 2 - 0.015)],
            turn: [0, 0, Math.PI / 2],
          }),
        ]),
      ),
      ...[0.2, h * 0.84].flatMap((y) => [
        box('shelves', [0, y, 0], [w - 0.02, 0.012, d - 0.02]),
        ...SIDES.flatMap((k) => [
          rod(
            'frame',
            [-w / 2 + 0.015, y + 0.07, k * (d / 2 - 0.015)],
            [w / 2 - 0.015, y + 0.07, k * (d / 2 - 0.015)],
            0.012,
          ),
          rod(
            'frame',
            [k * (w / 2 - 0.015), y + 0.07, -d / 2 + 0.015],
            [k * (w / 2 - 0.015), y + 0.07, d / 2 - 0.015],
            0.012,
          ),
        ]),
      ]),
      ...[-0.24, -0.14, -0.04].flatMap((x, i) => [
        tube('bottles', [x, h * 0.84 + 0.012, -0.05 + (i % 2) * 0.08], 0.07, 0.17),
        tube('bottles', [x, h * 0.84 + 0.18, -0.05 + (i % 2) * 0.08], 0.028, 0.08),
      ]),
      ...[0.1, 0.2, 0.28].map((x, i) =>
        tube('bottles', [x, h * 0.84 + 0.012, (i % 2) * 0.1 - 0.04], 0.065, 0.09),
      ),
      ...[-0.18, 0, 0.18].flatMap((x) => [
        tube('bottles', [x, 0.212, 0], 0.075, 0.2),
        tube('bottles', [x, 0.41, 0], 0.028, 0.08),
      ]),
    ],
    slots: {
      frame: slot('Frame', 'brass'),
      shelves: slot('Shelves', 'glass'),
      wheels: black('Wheels'),
      bottles: slot('Bottles and glasses', 'lacquer', '#4d6b52'),
    },
  },
  {
    id: 'place-settings',
    name: 'Place settings',
    category: 'Dining',
    keywords: 'plates tableware dinner set',
    size: [1.5, 0.8, 0.14],
    tabletop: true,
    passable: true,
    build: (w, d, h) =>
      spread(fitCount(w, 0.7), w).flatMap(({ x }) =>
        SIDES.flatMap((k) => {
          const z = k * (d / 2 - 0.15);
          return [
            box('mats', [x, 0, z], [Math.min(0.44, w * 0.48), 0.004, 0.3]),
            disc('plates', [x, 0.004, z], [0.26, 0.014, 0.26], { taper: 1.05 }),
            disc('plates', [x, 0.018, z], [0.15, 0.04, 0.15], { taper: 1.25 }),
            ...SIDES.map((s) => box('cutlery', [x + s * 0.16, 0.004, z], [0.014, 0.004, 0.19])),
            tube('glasses', [x + 0.16, 0.004, z - k * 0.12], 0.06, Math.max(0.05, h - 0.01)),
          ];
        }),
      ),
    slots: {
      mats: slot('Mats', 'linen', '#b9b2a5'),
      plates: white('Plates'),
      cutlery: slot('Cutlery', 'steel'),
      glasses: slot('Glasses', 'glass'),
    },
  },
  {
    id: 'fruit-bowl',
    name: 'Fruit bowl',
    category: 'Dining',
    keywords: 'decor kitchen',
    size: [0.32, 0.32, 0.17],
    tabletop: true,
    build: (w, d, h) => [
      disc('bowl', [0, 0, 0], [w * 0.4, h * 0.14, d * 0.4]),
      disc('bowl', [0, h * 0.12, 0], [w * 0.6, h * 0.44, d * 0.6], { taper: 1.66 }),
      ...[0, 1, 2, 3, 4].map((i) =>
        ball(
          i % 2 ? 'fruit' : 'fruit2',
          [Math.sin(i * 1.257) * w * 0.25, h * 0.64, Math.cos(i * 1.257) * d * 0.25],
          [0.085, 0.082, 0.085],
        ),
      ),
      ball('fruit', [0, h * 0.78, 0], [0.085, 0.082, 0.085]),
    ],
    slots: {
      bowl: slot('Bowl', 'walnut'),
      fruit: slot('Oranges', 'lacquer', '#dd8a3c'),
      fruit2: slot('Apples', 'lacquer', '#9fae4b'),
    },
  },
];
