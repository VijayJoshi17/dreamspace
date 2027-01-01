import { bed, cabinet } from '../builders';
import {
  FACING,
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
  shift,
  slot,
  spread,
  steel,
} from '../parts';

const canopyBed = (w: number, d: number, h: number): Part[] => [
  ...shift(bed(w - 0.1, d - 0.06, 1), 0, 0, 0),
  ...SIDES.flatMap((i) => [
    ...SIDES.map((j) => box('frame', [i * (w / 2 - 0.03), 0, j * (d / 2 - 0.03)], [0.05, h, 0.05])),
    box('frame', [i * (w / 2 - 0.03), h - 0.05, 0], [0.05, 0.05, d]),
    box('frame', [0, h - 0.05, i * (d / 2 - 0.03)], [w, 0.05, 0.05]),
  ]),
];

const dressingTable = (w: number, d: number, h: number): Part[] => {
  const top = Math.min(0.76, h * 0.55);
  return [
    box('top', [0, top - 0.03, 0], [w, 0.03, d], { round: 0.006 }),
    box('top', [0, top - 0.15, -0.01], [w - 0.06, 0.12, d - 0.06]),
    ...spread(2, w - 0.08, 0.01).flatMap(({ x, width }) => [
      box('fronts', [x, top - 0.145, d / 2 - 0.04], [width, 0.11, 0.02]),
      ball('legs', [x, top - 0.09, d / 2 - 0.02], [0.022, 0.022, 0.022]),
    ]),
    ...legs('legs', w - 0.08, d - 0.08, top - 0.15, 0.028, true),
    ...SIDES.map((k) =>
      rod('legs', [k * 0.06, top, -d / 2 + 0.06], [k * 0.06, top + 0.12, -d / 2 + 0.06], 0.014),
    ),
    disc('legs', [0, (top + h) / 2 + 0.02, -d / 2 + 0.06], [h - top - 0.05, 0.02, h - top - 0.05], {
      turn: FACING,
    }),
    disc(
      'glass',
      [0, (top + h) / 2 + 0.02, -d / 2 + 0.072],
      [h - top - 0.08, 0.02, h - top - 0.08],
      { turn: FACING },
    ),
  ];
};

export const BEDROOM: ItemType[] = [
  {
    id: 'double-bed',
    name: 'Double bed',
    category: 'Bedroom',
    keywords: 'queen',
    size: [1.6, 2.1, 1.1],
    seat: 0.55,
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
    seat: 0.55,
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
    seat: 0.55,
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
  {
    id: 'upholstered-bed',
    name: 'Upholstered bed',
    category: 'Bedroom',
    keywords: 'double queen tall headboard',
    size: [1.7, 2.15, 1.35],
    seat: 0.55,
    againstWall: true,
    build: (w, d, h) => [
      ...bed(w - 0.04, d, h * 0.7),
      ...spread(fitCount(w, 0.28), w, 0.008).map(({ x, width }) =>
        box('headboard', [x, 0.1, -d / 2 + 0.05], [width, h - 0.1, 0.1], { round: 0.04 }),
      ),
    ],
    slots: {
      frame: slot('Frame', 'velvet', '#8c4a55'),
      headboard: slot('Headboard', 'velvet', '#8c4a55'),
      bedding: slot('Bedding', 'linen', '#f0cfcf'),
      mattress: slot('Mattress and pillows', 'linen', '#f4f1ea'),
    },
  },
  {
    id: 'canopy-bed',
    name: 'Four-poster bed',
    category: 'Bedroom',
    keywords: 'canopy double',
    size: [1.75, 2.2, 2.05],
    seat: 0.55,
    againstWall: true,
    build: canopyBed,
    slots: {
      frame: black('Frame'),
      headboard: slot('Headboard', 'linen', '#b9b2a5'),
      bedding: slot('Bedding', 'linen', '#a9bfa8'),
      mattress: slot('Mattress and pillows', 'linen', '#f4f1ea'),
    },
  },
  {
    id: 'low-bed',
    name: 'Low platform bed',
    category: 'Bedroom',
    keywords: 'double japanese futon',
    size: [2, 2.2, 0.7],
    seat: 0.38,
    againstWall: true,
    build: (w, d, h) => [
      box('frame', [0, 0, 0.06], [w - 0.3, 0.08, d - 0.4]),
      box('frame', [0, 0.08, 0], [w, 0.06, d], { round: 0.01 }),
      box('headboard', [0, 0.08, -d / 2 + 0.03], [w, h - 0.08, 0.05], { round: 0.01 }),
      box('mattress', [0, 0.14, 0.02], [w - 0.34, 0.2, d - 0.22], { round: 0.06 }),
      ...spread(2, w - 0.5, 0.06).map(({ x, width }) =>
        box('mattress', [x, 0.32, -d / 2 + 0.36], [width, 0.12, 0.42], {
          round: 0.055,
          turn: [0.12, 0, 0],
        }),
      ),
      box('bedding', [0, 0.18, d * 0.14], [w - 0.32, 0.19, d * 0.66], { round: 0.06 }),
    ],
    slots: {
      frame: slot('Platform', 'oak'),
      headboard: slot('Headboard', 'oak'),
      bedding: slot('Bedding', 'linen', '#8b857b'),
      mattress: slot('Mattress and pillows', 'linen', '#f4f1ea'),
    },
  },
  {
    id: 'dressing-table',
    name: 'Dressing table',
    category: 'Bedroom',
    keywords: 'vanity makeup mirror',
    size: [1, 0.45, 1.35],
    againstWall: true,
    build: dressingTable,
    slots: {
      top: slot('Table', 'walnut'),
      fronts: slot('Drawers', 'walnut'),
      legs: slot('Legs and frame', 'brass'),
      glass: slot('Mirror', 'mirror'),
    },
  },
  {
    id: 'stool',
    name: 'Upholstered stool',
    category: 'Bedroom',
    keywords: 'dressing seat',
    size: [0.42, 0.42, 0.46],
    build: (w, d, h) => [
      disc('fabric', [0, h - 0.14, 0], [w, 0.12, d]),
      ring('fabric', [0, h - 0.04, 0], w, 0.06),
      disc('fabric', [0, h - 0.04, 0], [w - 0.06, 0.035, d - 0.06]),
      ...legs('legs', w * 0.72, d * 0.72, h - 0.14, 0.025, true),
    ],
    slots: { fabric: slot('Fabric', 'velvet', '#c98a8d'), legs: slot('Legs', 'brass') },
  },
  {
    id: 'sliding-wardrobe',
    name: 'Sliding wardrobe',
    category: 'Bedroom',
    keywords: 'closet mirror armoire',
    size: [2, 0.65, 2.25],
    againstWall: true,
    build: (w, d, h) => [
      box('body', [0, 0, -0.03], [w, h, d - 0.06]),
      ...spread(2, w - 0.04, -0.03).flatMap(({ x, width }, i) => [
        box(
          i ? 'glass' : 'fronts',
          [x, 0.05, d / 2 - 0.045 + i * 0.022],
          [width - 0.04, h - 0.1, 0.018],
        ),
        ...SIDES.map((k) =>
          box(
            'handles',
            [x + k * (width / 2 - 0.012), 0.04, d / 2 - 0.043 + i * 0.022],
            [0.024, h - 0.08, 0.024],
          ),
        ),
      ]),
      ...[0, h - 0.04].map((y) => box('handles', [0, y, d / 2 - 0.03], [w, 0.04, 0.055])),
    ],
    slots: {
      body: slot('Carcass', 'paint', '#f2efe9'),
      fronts: slot('Door', 'oak'),
      glass: slot('Mirror door', 'mirror'),
      handles: slot('Frame', 'steel'),
    },
  },
  {
    id: 'clothes-rail',
    name: 'Clothes rail',
    category: 'Bedroom',
    keywords: 'open wardrobe closet garment rack',
    size: [1.2, 0.48, 1.65],
    build: (w, d, h) => [
      ...SIDES.flatMap((k) => [
        rod('frame', [k * (w / 2 - 0.05), 0.02, 0], [k * (w / 2 - 0.05), h - 0.015, 0], 0.028),
        rod(
          'frame',
          [k * (w / 2 - 0.05), 0.03, -d / 2 + 0.02],
          [k * (w / 2 - 0.05), 0.03, d / 2 - 0.02],
          0.028,
        ),
      ]),
      rod('frame', [-w / 2, h - 0.015, 0], [w / 2, h - 0.015, 0], 0.028),
      box('shelf', [0, 0.1, 0], [w - 0.12, 0.02, d - 0.14]),
      ...spread(9, w - 0.34).flatMap(({ x }, i) => {
        const long = h * (0.38 + ((i * 5) % 4) * 0.07);
        return [
          box(
            ['clothes', 'clothes2', 'clothes3'][(i * 2) % 3]!,
            [x, h - 0.1 - long, 0],
            [0.045, long, d * 0.8],
            { round: 0.02 },
          ),
          rod('frame', [x, h - 0.12, 0], [x, h - 0.02, 0], 0.006),
        ];
      }),
    ],
    slots: {
      frame: black('Frame'),
      shelf: slot('Shelf', 'oak'),
      clothes: slot('Clothes', 'linen', '#4f7686'),
      clothes2: slot('More clothes', 'linen', '#e9e5dc'),
      clothes3: slot('Other clothes', 'wool', '#b8653f'),
    },
  },
  {
    id: 'bed-bench',
    name: 'Bedroom bench',
    category: 'Bedroom',
    keywords: 'end of bed seat',
    size: [1.3, 0.42, 0.46],
    surface: true,
    build: (w, d, h) => [
      box('fabric', [0, h - 0.13, 0], [w, 0.13, d], { round: 0.05 }),
      box('legs', [0, h - 0.15, 0], [w - 0.08, 0.025, d - 0.06]),
      ...legs('legs', w - 0.1, d - 0.06, h - 0.14, 0.03),
    ],
    slots: { fabric: slot('Fabric', 'linen', '#dcd3c3'), legs: slot('Legs', 'oak') },
  },
  {
    id: 'tall-chest',
    name: 'Tallboy',
    category: 'Bedroom',
    keywords: 'chest of drawers dresser',
    size: [0.6, 0.45, 1.25],
    againstWall: true,
    surface: true,
    build: cabinet({ rows: 6, each: 1.2, legs: 0.1, handles: 'knob' }),
    slots: {
      body: slot('Carcass', 'walnut'),
      fronts: slot('Fronts', 'walnut'),
      handles: slot('Legs and knobs', 'brass'),
    },
  },
];
