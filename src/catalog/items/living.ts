import {
  armchair,
  bookcase,
  cabinet,
  cornerSofa,
  pedestalTable,
  sofa,
  table,
  tv,
} from '../builders';
import {
  FACING,
  type ItemType,
  type Part,
  SCREEN,
  SIDES,
  ball,
  black,
  box,
  darkWood,
  disc,
  fitCount,
  legs,
  ring,
  rod,
  shift,
  slot,
  spread,
  tube,
} from '../parts';

const chesterfield = (w: number, d: number, h: number): Part[] => {
  const seats = spread(fitCount(w - 0.5, 0.7), w - 0.5, 0.01);
  const buttons = spread(fitCount(w - 0.5, 0.2), w - 0.5);
  return [
    ...legs('legs', w - 0.1, d - 0.1, 0.1, 0.06, true),
    box('fabric', [0, 0.1, 0], [w - 0.04, 0.2, d - 0.04], { round: 0.03 }),
    box('fabric', [0, 0.1, -d / 2 + 0.12], [w - 0.1, h - 0.18, 0.2], { round: 0.05 }),
    rod(
      'fabric',
      [-w / 2 + 0.1, h - 0.1, -d / 2 + 0.11],
      [w / 2 - 0.1, h - 0.1, -d / 2 + 0.11],
      0.2,
    ),
    ...SIDES.flatMap((k) => [
      box('fabric', [k * (w / 2 - 0.13), 0.1, 0], [0.2, h - 0.2, d - 0.06], { round: 0.04 }),
      rod(
        'fabric',
        [k * (w / 2 - 0.11), h - 0.11, -d / 2 + 0.1],
        [k * (w / 2 - 0.11), h - 0.11, d / 2 - 0.02],
        0.21,
      ),
    ]),
    ...seats.map(({ x, width }) =>
      box('fabric', [x, 0.28, 0.1], [width, 0.17, d - 0.28], { round: 0.04 }),
    ),
    ...buttons.flatMap(({ x }, i) =>
      ball('buttons', [x, h - (i % 2 ? 0.3 : 0.22), -d / 2 + 0.222], [0.025, 0.025, 0.012]),
    ),
  ];
};

const wingChair = (w: number, d: number, h: number): Part[] => [
  ...legs('legs', w - 0.14, d - 0.16, 0.18, 0.035, true),
  box('fabric', [0, 0.18, 0.02], [w - 0.06, 0.14, d - 0.08], { round: 0.04 }),
  box('fabric', [0, 0.3, 0.06], [w - 0.24, 0.15, d - 0.2], { round: 0.05 }),
  box('fabric', [0, 0.2, -d / 2 + 0.11], [w - 0.06, h - 0.2, 0.16], {
    round: 0.07,
    turn: [-0.08, 0, 0],
  }),
  ...SIDES.flatMap((k) => [
    box('fabric', [k * (w / 2 - 0.07), 0.2, 0.04], [0.12, 0.4, d - 0.12], { round: 0.05 }),
    box('fabric', [k * (w / 2 - 0.07), 0.58, -d / 2 + 0.2], [0.09, h - 0.66, 0.26], {
      round: 0.04,
    }),
  ]),
];

const lowBookcase = (w: number, d: number, h: number): Part[] => {
  const t = 0.03;
  const columns = spread(fitCount(w, 0.38), w - t, 0);
  const rows = fitCount(h, 0.38);
  const step = (h - t) / rows;
  return [
    box('body', [0, 0, -d / 2 + 0.006], [w, h, 0.012]),
    ...Array.from({ length: rows + 1 }, (_, i) => box('body', [0, i * step, 0], [w, t, d])),
    ...columns.map(({ x, width }) => box('body', [x - width / 2, 0, 0], [t, h, d])),
    box('body', [w / 2 - t / 2, 0, 0], [t, h, d]),
    ...columns.flatMap(({ x, width }, i) =>
      Array.from({ length: rows }, (_, r): Part[] => {
        const y = r * step + t;
        if ((i + r * 2) % 3 === 0) {
          return [
            box('baskets', [x, y, 0.01], [width - t - 0.02, step - t - 0.05, d - 0.06], {
              round: 0.02,
            }),
          ];
        }
        if ((i + r) % 3 === 1) {
          return [0, 1, 2, 3, 4].map((n) =>
            box(
              'books',
              [x - width / 2 + t + 0.04 + n * 0.035, y, -0.01],
              [0.03, step * (0.6 + ((n * 3) % 4) * 0.06), d * 0.6],
            ),
          );
        }
        return [tube('ornaments', [x, y, 0], width * 0.35, step * 0.5, { taper: 0.6 })];
      }).flat(),
    ),
  ];
};

const ladderShelf = (w: number, d: number, h: number): Part[] => [
  ...SIDES.flatMap((k) => [
    rod(
      'frame',
      [k * (w / 2 - 0.015), 0, d / 2 - 0.02],
      [k * (w / 2 - 0.015), h, -d / 2 + 0.03],
      0.03,
    ),
    rod(
      'frame',
      [k * (w / 2 - 0.015), 0, -d / 2 + 0.02],
      [k * (w / 2 - 0.015), h, -d / 2 + 0.02],
      0.025,
    ),
  ]),
  ...[0.1, 0.32, 0.54, 0.76].map((y) => {
    const deep = (d - 0.04) * (1 - y) + 0.06;
    return box('shelves', [0, h * y, -d / 2 + deep / 2], [w - 0.03, 0.025, deep]);
  }),
];

const displayCabinet = (w: number, d: number, h: number): Part[] => [
  ...legs('handles', w - 0.06, d - 0.06, 0.14, 0.03),
  box('body', [0, 0.14, 0], [w, 0.03, d]),
  box('body', [0, h - 0.03, 0], [w, 0.03, d]),
  box('body', [0, 0.14, -d / 2 + 0.01], [w, h - 0.14, 0.02]),
  ...SIDES.map((k) => box('body', [k * (w / 2 - 0.012), 0.14, 0], [0.024, h - 0.14, d])),
  ...[0.36, 0.58, 0.8].map((y) => box('glass', [0, h * y, 0], [w - 0.05, 0.01, d - 0.05])),
  ...spread(2, w - 0.02, 0.006).flatMap(({ x, width }) => [
    box('glass', [x, 0.17, d / 2 - 0.008], [width - 0.06, h - 0.24, 0.008]),
    ...SIDES.map((k) =>
      box('body', [x + k * (width / 2 - 0.018), 0.17, d / 2 - 0.008], [0.036, h - 0.2, 0.018]),
    ),
  ]),
  ...SIDES.map((k) => tube('handles', [k * 0.035, h * 0.5, d / 2 + 0.01], 0.012, 0.14)),
  ...[0.37, 0.59, 0.81].flatMap((y, r) =>
    spread(4, w - 0.2).map(({ x }, i) =>
      tube(
        'ware',
        [x, h * y + 0.004, 0],
        0.09 + ((i + r) % 2) * 0.05,
        0.07 + ((i * 2 + r) % 3) * 0.04,
        { taper: 1.2 },
      ),
    ),
  ),
];

const speaker = (w: number, d: number, h: number): Part[] => [
  box('body', [0, 0, -0.01], [w, h, d - 0.02], { round: 0.008 }),
  box('front', [0, 0.02, d / 2 - 0.02], [w - 0.02, h - 0.04, 0.02], { round: 0.006 }),
  ...[0.78, 0.5, 0.28].map((y, i) =>
    tube('cones', [0, h * y - 0.01, d / 2 - 0.005], w * (i === 0 ? 0.3 : 0.66), 0.014, {
      turn: FACING,
    }),
  ),
];

const screen = (w: number, d: number, h: number): Part[] =>
  spread(3, w, 0.005).flatMap(({ x, width }, i) => {
    const angle = (i % 2 ? -1 : 1) * Math.asin(Math.min(0.9, (d - 0.03) / width));
    const long = width / Math.cos(angle);
    const turn: Part['turn'] = [0, angle, 0];
    return [
      box('panels', [x, 0.12, 0], [long - 0.05, h - 0.16, 0.012], { turn }),
      box('frame', [x, 0.08, 0], [long, 0.04, 0.025], { turn }),
      box('frame', [x, h - 0.04, 0], [long, 0.04, 0.025], { turn }),
      ...SIDES.map((k) =>
        box(
          'frame',
          [x + (k * (width - 0.03)) / 2, 0, (-k * (d - 0.03) * (i % 2 ? -1 : 1)) / 2],
          [0.03, h, 0.025],
          { turn },
        ),
      ),
    ];
  });

export const LIVING: ItemType[] = [
  {
    id: 'sofa',
    name: 'Sofa',
    category: 'Living',
    keywords: 'couch settee',
    size: [2.1, 0.92, 0.84],
    seat: 0.46,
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
    seat: 0.46,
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
    seat: 0.46,
    againstWall: true,
    build: cornerSofa,
    slots: { fabric: slot('Fabric', 'linen', '#b9b2a5'), legs: darkWood },
  },
  {
    id: 'armchair',
    name: 'Armchair',
    category: 'Living',
    size: [0.82, 0.84, 0.82],
    seat: 0.44,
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
  {
    id: 'chesterfield',
    name: 'Chesterfield sofa',
    category: 'Living',
    keywords: 'couch leather classic',
    size: [2.1, 0.95, 0.76],
    seat: 0.45,
    againstWall: true,
    build: chesterfield,
    slots: {
      fabric: slot('Leather', 'leather', '#7a4630'),
      legs: darkWood,
      buttons: slot('Buttons', 'leather', '#5a3121'),
    },
  },
  {
    id: 'velvet-sofa',
    name: 'Curved sofa',
    category: 'Living',
    keywords: 'couch velvet round',
    size: [2.2, 1, 0.76],
    seat: 0.43,
    build: (w, d, h) => [
      disc('base', [0, 0, 0], [w * 0.8, 0.08, d * 0.7]),
      box('fabric', [0, 0.08, 0.04], [w - 0.1, 0.35, d - 0.1], { round: 0.17 }),
      box('fabric', [0, 0.2, -d / 2 + 0.16], [w * 0.72, h - 0.2, 0.28], { round: 0.14 }),
      ...SIDES.map((k) =>
        box('fabric', [k * (w / 2 - 0.24), 0.2, -d / 2 + 0.3], [0.5, h - 0.2, 0.28], {
          round: 0.14,
          turn: [0, -k * 0.7, 0],
        }),
      ),
    ],
    slots: { fabric: slot('Fabric', 'velvet', '#a9bfa8'), base: darkWood },
  },
  {
    id: 'chaise',
    name: 'Chaise longue',
    category: 'Living',
    keywords: 'daybed couch',
    size: [1.75, 0.75, 0.82],
    seat: 0.42,
    againstWall: true,
    build: (w, d, h) => [
      ...legs('legs', w - 0.16, d - 0.12, 0.2, 0.03, true),
      box('fabric', [0, 0.2, 0], [w, 0.1, d], { round: 0.04 }),
      box('fabric', [0, 0.28, 0], [w - 0.02, 0.14, d - 0.02], { round: 0.06 }),
      box('fabric', [-w / 2 + 0.12, 0.3, 0], [0.17, h - 0.32, d - 0.04], {
        round: 0.07,
        turn: [0, 0, 0.16],
      }),
      rod('fabric', [-w / 2 + 0.3, 0.5, -d / 2 + 0.08], [-w / 2 + 0.3, 0.5, d / 2 - 0.08], 0.17),
    ],
    slots: { fabric: slot('Fabric', 'linen', '#d9cdb4'), legs: slot('Legs', 'brass') },
  },
  {
    id: 'wing-chair',
    name: 'Wing chair',
    category: 'Living',
    keywords: 'armchair reading',
    size: [0.78, 0.85, 1.08],
    seat: 0.44,
    build: wingChair,
    slots: { fabric: slot('Fabric', 'velvet', '#4f7686'), legs: darkWood },
  },
  {
    id: 'recliner',
    name: 'Recliner',
    category: 'Living',
    keywords: 'armchair tv lounge',
    size: [0.9, 1.15, 1],
    seat: 0.45,
    build: (w, d, h) => [
      box('fabric', [0, 0.05, -0.1], [w, 0.26, d - 0.3], { round: 0.05 }),
      box('fabric', [0, 0.3, 0], [w - 0.36, 0.16, d * 0.56], { round: 0.06 }),
      box('fabric', [0, 0.34, -d / 2 + 0.2], [w - 0.3, h - 0.36, 0.2], {
        round: 0.09,
        turn: [-0.2, 0, 0],
      }),
      box('fabric', [0, 0.28, d / 2 - 0.16], [w - 0.36, 0.1, 0.32], {
        round: 0.045,
        turn: [-0.14, 0, 0],
      }),
      ...SIDES.map((k) =>
        box('fabric', [k * (w / 2 - 0.09), 0.05, -0.08], [0.18, 0.54, d - 0.36], { round: 0.07 }),
      ),
      box('base', [0, 0, -0.1], [w - 0.2, 0.05, d - 0.45]),
    ],
    slots: { fabric: slot('Leather', 'leather', '#3a3431'), base: black('Base') },
  },
  {
    id: 'rocking-chair',
    name: 'Rocking chair',
    category: 'Living',
    keywords: 'nursery',
    size: [0.64, 0.92, 1.05],
    seat: 0.42,
    build: (w, d, h) => [
      ...SIDES.flatMap((k) => {
        const x = k * (w / 2 - 0.03);
        return [
          ...[-2, -1, 0, 1].map((i) =>
            rod(
              'frame',
              [x, 0.02 + i * i * 0.012, (i * d) / 4.2],
              [x, 0.02 + (i + 1) ** 2 * 0.012, ((i + 1) * d) / 4.2],
              0.03,
            ),
          ),
          rod('frame', [x, 0.03, 0.24], [x, 0.6, 0.22], 0.03),
          rod('frame', [x, 0.03, -0.22], [x, h, -d / 2 + 0.08], 0.03),
          box('frame', [x, 0.6, -0.02], [0.05, 0.025, 0.56], { round: 0.01 }),
        ];
      }),
      box('seat', [0, 0.38, 0.02], [w - 0.06, 0.05, 0.5], { round: 0.02 }),
      ...spread(6, w - 0.12).map(({ x }) =>
        rod('frame', [x, 0.42, -0.22], [x, h - 0.06, -d / 2 + 0.1], 0.014),
      ),
      rod(
        'frame',
        [-w / 2 + 0.03, h - 0.05, -d / 2 + 0.09],
        [w / 2 - 0.03, h - 0.05, -d / 2 + 0.09],
        0.05,
      ),
    ],
    slots: { frame: slot('Frame', 'ash'), seat: slot('Seat', 'linen', '#8fb0bb') },
  },
  {
    id: 'pouf',
    name: 'Pouf',
    category: 'Living',
    keywords: 'footstool knitted ottoman',
    size: [0.55, 0.55, 0.38],
    surface: true,
    build: (w, d, h) => [
      disc('fabric', [0, h * 0.18, 0], [w * 0.94, h * 0.64, d * 0.94]),
      ...[0.16, 0.5, 0.84].map((y) => ({
        ...ring('fabric', [0, h * y, 0], w * (y === 0.5 ? 1 : 0.95), h * 0.32),
      })),
      disc('fabric', [0, h * 0.82, 0], [w * 0.7, h * 0.17, d * 0.7]),
    ],
    slots: { fabric: slot('Fabric', 'wool', '#e8c96b') },
  },
  {
    id: 'ottoman',
    name: 'Storage ottoman',
    category: 'Living',
    keywords: 'footstool bench',
    size: [1, 0.55, 0.44],
    surface: true,
    build: (w, d, h) => [
      ...legs('legs', w - 0.1, d - 0.1, 0.1, 0.035, true),
      box('fabric', [0, 0.1, 0], [w, h - 0.22, d], { round: 0.02 }),
      box('fabric', [0, h - 0.12, 0], [w + 0.01, 0.12, d + 0.01], { round: 0.04 }),
    ],
    slots: { fabric: slot('Fabric', 'linen', '#b9b2a5'), legs: darkWood },
  },
  {
    id: 'bean-bag',
    name: 'Bean bag',
    category: 'Living',
    keywords: 'kids lounge',
    size: [0.85, 0.9, 0.75],
    seat: 0.4,
    build: (w, d, h) => [
      ball('fabric', [0, h * 0.32, 0.03], [w, h * 0.64, d * 0.94]),
      ball('fabric', [0, h * 0.6, -d * 0.16], [w * 0.8, h * 0.8, d * 0.6]),
    ],
    slots: { fabric: slot('Fabric', 'linen', '#4f7686') },
  },
  {
    id: 'glass-coffee-table',
    name: 'Glass coffee table',
    category: 'Living',
    size: [1.1, 0.65, 0.4],
    surface: true,
    build: (w, d, h) => [
      box('glass', [0, h - 0.012, 0], [w, 0.012, d], { round: 0.004 }),
      box('shelf', [0, 0.12, 0], [w - 0.06, 0.02, d - 0.06]),
      ...legs('legs', w - 0.02, d - 0.02, h - 0.012, 0.025),
      ...SIDES.flatMap((k) => [
        box('legs', [0, h - 0.034, k * (d / 2 - 0.022)], [w - 0.02, 0.022, 0.025]),
        box('legs', [k * (w / 2 - 0.022), h - 0.034, 0], [0.025, 0.022, d - 0.02]),
      ]),
    ],
    slots: {
      glass: slot('Glass', 'glass'),
      shelf: slot('Shelf', 'walnut'),
      legs: slot('Frame', 'brass'),
    },
  },
  {
    id: 'nesting-tables',
    name: 'Nesting tables',
    category: 'Living',
    keywords: 'coffee side',
    size: [1.05, 0.7, 0.48],
    surface: true,
    build: (w, d, h) => [
      ...shift(pedestalTable(w * 0.64, d * 0.95, h), -w * 0.18, 0, 0),
      ...shift(pedestalTable(w * 0.46, d * 0.68, h * 0.72), w * 0.27, 0, d * 0.14),
    ],
    slots: { top: slot('Top', 'oak'), legs: black('Base') },
  },
  {
    id: 'console-table',
    name: 'Console table',
    category: 'Living',
    keywords: 'hallway entry',
    size: [1.2, 0.35, 0.8],
    againstWall: true,
    surface: true,
    build: (w, d, h) => [
      ...table('top', 'legs', 0.03, 0.025)(w, d, h),
      box('top', [0, 0.16, 0], [w - 0.1, 0.02, d - 0.08]),
    ],
    slots: { top: slot('Top', 'walnut'), legs: slot('Legs', 'brass') },
  },
  {
    id: 'cube-shelf',
    name: 'Cube shelf',
    category: 'Living',
    keywords: 'bookcase storage baskets',
    size: [1.5, 0.38, 1.12],
    againstWall: true,
    surface: true,
    build: lowBookcase,
    slots: {
      body: slot('Frame', 'paint', '#f2efe9'),
      baskets: slot('Baskets', 'rattan'),
      books: slot('Books', 'paint', '#4f7686'),
      ornaments: slot('Ornaments', 'lacquer', '#b8653f'),
    },
  },
  {
    id: 'ladder-shelf',
    name: 'Ladder shelf',
    category: 'Living',
    keywords: 'leaning bookcase',
    size: [0.65, 0.42, 1.85],
    againstWall: true,
    build: ladderShelf,
    slots: { frame: black('Frame'), shelves: slot('Shelves', 'oak') },
  },
  {
    id: 'display-cabinet',
    name: 'Display cabinet',
    category: 'Living',
    keywords: 'vitrine glass china',
    size: [0.95, 0.4, 1.8],
    againstWall: true,
    build: displayCabinet,
    slots: {
      body: slot('Frame', 'walnut'),
      glass: slot('Glass', 'glass'),
      handles: slot('Legs and handles', 'brass'),
      ware: slot('Tableware', 'lacquer', '#dbe5dc'),
    },
  },
  {
    id: 'wall-tv',
    name: 'Wall-mounted TV',
    category: 'Living',
    keywords: 'television screen',
    size: [1.45, 0.06, 0.83],
    mount: 'wall',
    elevation: 0.95,
    passable: true,
    build: (w, d, h) => [
      box('body', [0, 0, 0], [w, h, d], { round: 0.008 }),
      box('screen', [0, 0.012, d / 2], [w - 0.024, h - 0.024, 0.006]),
    ],
    slots: { body: slot('Casing', 'lacquer', '#26292c'), screen: SCREEN },
  },
  {
    id: 'floor-speaker',
    name: 'Floor speaker',
    category: 'Living',
    keywords: 'hi-fi audio music',
    size: [0.24, 0.32, 1],
    build: speaker,
    slots: {
      body: slot('Casing', 'walnut'),
      front: slot('Front', 'lacquer', '#26292c'),
      cones: slot('Cones', 'lacquer', '#4a4d50'),
    },
  },
  {
    id: 'record-player',
    name: 'Record player',
    category: 'Living',
    keywords: 'turntable vinyl music',
    size: [0.45, 0.36, 0.14],
    tabletop: true,
    build: (w, d, h) => [
      box('body', [0, 0, 0], [w, h * 0.6, d], { round: 0.01 }),
      disc('record', [-w * 0.08, h * 0.6, 0], [w * 0.66, 0.012, w * 0.66]),
      disc('label', [-w * 0.08, h * 0.6 + 0.012, 0], [w * 0.2, 0.003, w * 0.2]),
      tube('arm', [w * 0.38, h * 0.6, -d * 0.3], 0.035, h * 0.4),
      rod('arm', [w * 0.38, h * 0.9, -d * 0.3], [w * 0.14, h * 0.8, d * 0.16], 0.012),
    ],
    slots: {
      body: slot('Body', 'walnut'),
      record: slot('Record', 'lacquer', '#1f2224'),
      label: slot('Label', 'paint', '#b8653f'),
      arm: slot('Arm', 'steel'),
    },
  },
  {
    id: 'room-divider',
    name: 'Folding screen',
    category: 'Living',
    keywords: 'room divider partition',
    size: [1.5, 0.3, 1.75],
    build: screen,
    slots: { panels: slot('Panels', 'rattan'), frame: slot('Frame', 'walnut') },
  },
];
