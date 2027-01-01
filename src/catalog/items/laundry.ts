import { cabinet, tap, washer } from '../builders';
import { type ItemType, SIDES, ball, box, disc, ring, rod, shift, slot, white } from '../parts';

export const LAUNDRY: ItemType[] = [
  {
    id: 'washer',
    name: 'Washing machine',
    category: 'Laundry',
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
  {
    id: 'dryer',
    name: 'Tumble dryer',
    category: 'Laundry',
    size: [0.6, 0.62, 0.85],
    againstWall: true,
    surface: true,
    build: washer,
    slots: {
      body: slot('Body', 'lacquer', '#5a6063'),
      metal: slot('Trim', 'steel'),
      glass: slot('Door', 'lacquer', '#1d2022'),
    },
  },
  {
    id: 'laundry-tower',
    name: 'Washer and dryer tower',
    category: 'Laundry',
    keywords: 'stacked washing machine',
    size: [0.6, 0.62, 1.72],
    againstWall: true,
    build: (w, d, h) => [
      ...washer(w, d, h / 2 - 0.005),
      ...shift(washer(w, d, h / 2 - 0.005), 0, h / 2 + 0.005, 0),
    ],
    slots: {
      body: white('Body'),
      metal: slot('Trim', 'steel'),
      glass: slot('Doors', 'lacquer', '#2b3236'),
    },
  },
  {
    id: 'utility-sink',
    name: 'Utility sink',
    category: 'Laundry',
    keywords: 'butler belfast',
    size: [0.8, 0.55, 0.9],
    againstWall: true,
    build: (w, d, h) => [
      ...cabinet({ rows: 1, each: 0.5, plinth: 0.08 })(w, d - 0.02, h - 0.26),
      box('ceramic', [0, h - 0.26, 0.01], [w, 0.26, d], { round: 0.03 }),
      box('inside', [0, h - 0.004, 0.03], [w - 0.1, 0.007, d - 0.16], { round: 0.003 }),
      ...tap(h, -d * 0.4).map((p) => ({ ...p, slot: 'handles' })),
    ],
    slots: {
      fronts: slot('Fronts', 'paint', '#a9bfa8'),
      body: slot('Carcass', 'paint', '#a9bfa8'),
      ceramic: white('Sink'),
      inside: slot('Bowl', 'lacquer', '#d9dedd'),
      handles: slot('Tap and handles', 'brass'),
    },
  },
  {
    id: 'laundry-basket',
    name: 'Laundry basket',
    category: 'Laundry',
    keywords: 'hamper',
    size: [0.42, 0.42, 0.58],
    build: (w, d, h) => [
      disc('basket', [0, 0, 0], [w * 0.82, h - 0.02, d * 0.82], { taper: 1.14 }),
      ring('basket', [0, h - 0.02, 0], w * 0.97, 0.035),
      ball('laundry', [0, h - 0.03, 0], [w * 0.82, 0.16, d * 0.82]),
    ],
    slots: { basket: slot('Basket', 'rattan'), laundry: slot('Laundry', 'linen', '#f2efe9') },
  },
  {
    id: 'drying-rack',
    name: 'Clothes airer',
    category: 'Laundry',
    keywords: 'drying rack',
    size: [1.3, 0.56, 0.95],
    build: (w, d, h) => [
      ...SIDES.flatMap((k) => [
        rod('frame', [k * w * 0.3, 0, -d / 2 + 0.02], [k * w * 0.3, h - 0.02, d / 2 - 0.04], 0.018),
        rod('frame', [k * w * 0.3, 0, d / 2 - 0.02], [k * w * 0.3, h - 0.02, -d / 2 + 0.04], 0.018),
      ]),
      ...[-2, -1, 0, 1, 2].map((i) =>
        rod(
          'frame',
          [-w / 2, h - 0.02, (i * (d - 0.08)) / 4],
          [w / 2, h - 0.02, (i * (d - 0.08)) / 4],
          0.01,
        ),
      ),
      ...SIDES.map((k) =>
        rod(
          'frame',
          [k * w * 0.49, h - 0.02, -d / 2 + 0.04],
          [k * w * 0.49, h - 0.02, d / 2 - 0.04],
          0.018,
        ),
      ),
      box('laundry', [-w * 0.24, h - 0.44, (d - 0.08) / 4], [w * 0.34, 0.43, 0.018], {
        round: 0.006,
      }),
      box('laundry2', [w * 0.2, h - 0.34, -(d - 0.08) / 4], [w * 0.4, 0.33, 0.018], {
        round: 0.006,
      }),
    ],
    slots: {
      frame: slot('Frame', 'lacquer', '#f4f4f1'),
      laundry: slot('Laundry', 'linen', '#8fb0bb'),
      laundry2: slot('More laundry', 'linen', '#f3dcc6'),
    },
  },
  {
    id: 'ironing-board',
    name: 'Ironing board',
    category: 'Laundry',
    keywords: 'iron',
    size: [1.3, 0.36, 0.95],
    build: (w, d, h) => [
      box('cover', [-w * 0.08, h - 0.13, 0], [w * 0.84, 0.03, d], { round: 0.014 }),
      disc('cover', [w * 0.33, h - 0.13, 0], [w * 0.34, 0.03, d]),
      ...SIDES.flatMap((k) => [
        rod('frame', [-w * 0.32, 0.01, k * 0.14], [w * 0.22, h - 0.13, k * 0.05], 0.022),
        rod('frame', [w * 0.3, 0.01, k * 0.14], [-w * 0.24, h - 0.13, k * 0.05], 0.022),
      ]),
      ...SIDES.map((k) =>
        rod('frame', [k * w * 0.31, 0.012, -0.16], [k * w * 0.31, 0.012, 0.16], 0.024),
      ),
      box('iron', [-w * 0.3, h - 0.1, 0], [0.24, 0.045, 0.11], { round: 0.02 }),
      rod('iron', [-w * 0.37, h - 0.01, 0], [-w * 0.25, h - 0.015, 0], 0.03),
      rod('iron', [-w * 0.37, h - 0.06, 0], [-w * 0.37, h - 0.01, 0], 0.024),
    ],
    slots: {
      cover: slot('Cover', 'linen', '#cfe0e4'),
      frame: slot('Frame', 'steel'),
      iron: slot('Iron', 'lacquer', '#4f7686'),
    },
  },
  {
    id: 'vacuum',
    name: 'Cordless vacuum',
    category: 'Laundry',
    keywords: 'hoover cleaner',
    size: [0.26, 0.24, 1.15],
    againstWall: true,
    build: (w, d, h) => [
      box('head', [0, 0, d * 0.2], [w, 0.06, 0.12], { round: 0.02 }),
      rod('tube', [0, 0.05, d * 0.18], [0, h * 0.72, -d * 0.12], 0.035),
      rod('body', [0, h * 0.7, -d * 0.14], [0, h * 0.94, -d * 0.2], 0.11),
      rod('body', [0, h * 0.82, -d * 0.1], [0, h * 0.82, d * 0.24], 0.085),
      rod('head', [0, h * 0.98, -d * 0.2], [0, h * 0.98, d * 0.16], 0.035),
      rod('head', [0, h * 0.98, d * 0.16], [0, h * 0.84, d * 0.2], 0.035),
    ],
    slots: {
      body: slot('Body', 'lacquer', '#5b5374'),
      tube: slot('Tube', 'copper'),
      head: slot('Head and handle', 'lacquer', '#4a4d50'),
    },
  },
];
