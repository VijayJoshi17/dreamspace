import { cabinet, cooker, fridge, sinkUnit } from '../builders';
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
  kitchenSlots,
  legs,
  ring,
  rod,
  shift,
  slot,
  spread,
  steel,
  tube,
  white,
} from '../parts';

const appliance = {
  body: slot('Body', 'steel'),
  glass: slot('Glass', 'lacquer', '#1d2022'),
  handles: steel,
};
const { fronts, body, handles } = kitchenSlots;

export const KITCHEN: ItemType[] = [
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
    id: 'corner-cabinet',
    name: 'Corner cabinet',
    category: 'Kitchen',
    keywords: 'counter worktop l-shape',
    size: [0.95, 0.95, 0.9],
    againstWall: true,
    surface: true,
    build: (w, d, h) => {
      const deep = Math.min(0.6, w * 0.63);
      const arm = cabinet({ rows: 1, each: 0.5, plinth: 0.1, worktop: 0.04 });
      return [
        ...shift(arm(w, deep, h), 0, 0, -(d - deep) / 2),
        box('body', [-(w - deep) / 2 - 0.01, 0.1, deep / 2], [deep - 0.02, h - 0.14, d - deep]),
        box('body', [-(w - deep) / 2 - 0.04, 0, deep / 2], [deep - 0.08, 0.1, d - deep]),
        box(
          'fronts',
          [-w / 2 + deep - 0.01, 0.105, deep / 2 + 0.01],
          [0.02, h - 0.15, d - deep - 0.03],
        ),
        box(
          'worktop',
          [-(w - deep) / 2 + 0.01, h - 0.04, deep / 2 + 0.01],
          [deep + 0.02, 0.04, d - deep],
        ),
      ];
    },
    slots: kitchenSlots,
  },
  {
    id: 'kitchen-filler',
    name: 'Filler panel',
    category: 'Kitchen',
    keywords: 'gap strip worktop',
    size: [0.05, 0.6, 0.9],
    againstWall: true,
    build: (w, d, h) => [
      box('body', [0, 0, -0.03], [w, 0.1, d - 0.08]),
      box('fronts', [0, 0.1, 0], [w, h - 0.14, d]),
      box('worktop', [0, h - 0.04, 0.01], [w, 0.04, d + 0.02]),
    ],
    slots: {
      fronts: kitchenSlots.fronts,
      body: kitchenSlots.body,
      worktop: kitchenSlots.worktop,
    },
  },
  {
    id: 'hob-unit',
    name: 'Hob and oven unit',
    category: 'Kitchen',
    keywords: 'induction cooker stove built-in',
    size: [0.6, 0.6, 0.9],
    againstWall: true,
    build: (w, d, h) => [
      box('body', [0, 0.1, -0.01], [w, h - 0.14, d - 0.02]),
      box('body', [0, 0, -0.04], [w, 0.1, d - 0.08]),
      box('worktop', [0, h - 0.04, 0.01], [w, 0.04, d + 0.02]),
      box('glass', [0, h - 0.001, 0], [w - 0.04, 0.006, d - 0.12], { round: 0.003 }),
      ...SIDES.flatMap((i) =>
        SIDES.map((j) =>
          ring('handles', [i * w * 0.2, h + 0.006, j * d * 0.17], j > 0 ? 0.14 : 0.18, 0.004),
        ),
      ),
      box('glass', [0, 0.14, d / 2 - 0.01], [w - 0.01, h - 0.2, 0.02]),
      box('handles', [0, h - 0.15, d / 2 + 0.025], [w - 0.1, 0.018, 0.025]),
    ],
    slots: { ...appliance, body: kitchenSlots.body, worktop: kitchenSlots.worktop },
  },
  {
    id: 'dishwasher',
    name: 'Dishwasher',
    category: 'Kitchen',
    size: [0.6, 0.6, 0.9],
    againstWall: true,
    surface: true,
    build: (w, d, h) => [
      box('body', [0, 0.1, -0.01], [w, h - 0.14, d - 0.02]),
      box('glass', [0, 0, -0.04], [w - 0.02, 0.1, d - 0.08]),
      box('worktop', [0, h - 0.04, 0.01], [w, 0.04, d + 0.02]),
      box('body', [0, 0.11, d / 2 - 0.01], [w - 0.008, h - 0.24, 0.022], { round: 0.004 }),
      box('glass', [0, h - 0.12, d / 2 - 0.01], [w - 0.008, 0.075, 0.02]),
      box('handles', [0, h - 0.17, d / 2 + 0.02], [w - 0.12, 0.018, 0.025]),
    ],
    slots: { ...appliance, worktop: kitchenSlots.worktop },
  },
  {
    id: 'oven-tower',
    name: 'Oven tower',
    category: 'Kitchen',
    keywords: 'built-in microwave tall cabinet',
    size: [0.6, 0.6, 2.15],
    againstWall: true,
    build: (w, d, h) => [
      box('body', [0, 0, -0.01], [w, h, d - 0.02]),
      box('fronts', [0, 0.1, d / 2 - 0.01], [w - 0.006, h * 0.26, 0.02]),
      box('fronts', [0, h * 0.8, d / 2 - 0.01], [w - 0.006, h * 0.2 - 0.004, 0.02]),
      box('glass', [0, h * 0.32, d / 2 - 0.01], [w - 0.01, h * 0.27, 0.022]),
      box('glass', [0, h * 0.605, d / 2 - 0.01], [w - 0.01, h * 0.18, 0.022]),
      ...[h * 0.565, h * 0.76, h * 0.335]
        .slice(0, 2)
        .map((y) => box('handles', [0, y, d / 2 + 0.025], [w - 0.1, 0.018, 0.025])),
    ],
    slots: { body, fronts, glass: slot('Ovens', 'lacquer', '#1d2022'), handles },
  },
  {
    id: 'double-fridge',
    name: 'American fridge',
    category: 'Kitchen',
    keywords: 'refrigerator double side by side',
    size: [0.92, 0.72, 1.8],
    againstWall: true,
    build: (w, d, h) => [
      box('body', [0, 0.02, -0.03], [w, h - 0.02, d - 0.06], { round: 0.01 }),
      ...spread(2, w, 0.006).flatMap(({ x, width }, i) => [
        box('body', [x, h * 0.34, d / 2 - 0.03], [width, h * 0.66, 0.06], { round: 0.012 }),
        rod(
          'handles',
          [(i ? 1 : -1) * 0.05, h * 0.45, d / 2 + 0.03],
          [(i ? 1 : -1) * 0.05, h * 0.85, d / 2 + 0.03],
          0.02,
        ),
      ]),
      ...[0.03, h * 0.19].map((y) =>
        box('body', [0, y, d / 2 - 0.03], [w, h * 0.15, 0.06], { round: 0.012 }),
      ),
      ...[h * 0.15, h * 0.31].map((y) =>
        rod('handles', [-w * 0.35, y, d / 2 + 0.03], [w * 0.35, y, d / 2 + 0.03], 0.02),
      ),
      box('glass', [-w * 0.27, h * 0.58, d / 2 + 0.001], [w * 0.2, h * 0.17, 0.006]),
    ],
    slots: appliance,
  },
  {
    id: 'retro-fridge',
    name: 'Retro fridge',
    category: 'Kitchen',
    keywords: 'refrigerator vintage',
    size: [0.6, 0.66, 1.5],
    againstWall: true,
    build: (w, d, h) => [
      ...legs('handles', w - 0.1, d - 0.1, 0.06, 0.04, true),
      box('body', [0, 0.05, -0.03], [w, h - 0.05, d - 0.06], { round: 0.09 }),
      box('body', [0, 0.07, d / 2 - 0.06], [w - 0.02, h - 0.09, 0.09], { round: 0.044 }),
      rod(
        'handles',
        [w / 2 - 0.08, h * 0.5, d / 2 + 0.01],
        [w / 2 - 0.08, h * 0.68, d / 2 + 0.01],
        0.024,
      ),
      box('handles', [-w * 0.18, h * 0.82, d / 2 - 0.016], [0.14, 0.02, 0.006]),
    ],
    slots: { body: slot('Body', 'lacquer', '#a9c9c4'), handles: steel },
  },
  {
    id: 'open-shelves',
    name: 'Shelves with tableware',
    category: 'Kitchen',
    keywords: 'wall open plates',
    size: [1.1, 0.26, 0.62],
    mount: 'wall',
    elevation: 1.4,
    build: (w, d, h) =>
      [0, h * 0.58].flatMap((y, r) => [
        box('shelves', [0, y, 0], [w, 0.03, d]),
        ...SIDES.map((k) => box('brackets', [k * w * 0.4, y - 0.02, 0], [0.02, 0.02, d - 0.02])),
        ...spread(fitCount(w, 0.18), w - 0.1).map(({ x }, i) =>
          (i + r) % 3 === 0
            ? disc('ware', [x, y + 0.03, 0], [0.17, 0.09, 0.17], { taper: 1.05 })
            : (i + r) % 3 === 1
              ? tube('ware2', [x, y + 0.03, 0], 0.08, h * 0.3)
              : disc('ware', [x, y + 0.03, 0], [0.11, 0.1, 0.11], { taper: 1.3 }),
        ),
      ]),
    slots: {
      shelves: slot('Shelves', 'oak'),
      brackets: black('Brackets'),
      ware: slot('Plates', 'lacquer', '#f2efe9'),
      ware2: slot('Jars', 'lacquer', '#b8653f'),
    },
  },
  {
    id: 'microwave',
    name: 'Microwave',
    category: 'Kitchen',
    size: [0.48, 0.36, 0.28],
    tabletop: true,
    build: (w, d, h) => [
      box('body', [0, 0.01, 0], [w, h - 0.01, d], { round: 0.008 }),
      box('glass', [-w * 0.11, 0.03, d / 2 - 0.004], [w * 0.7, h - 0.05, 0.012]),
      rod('handles', [w * 0.26, 0.05, d / 2 + 0.02], [w * 0.26, h - 0.04, d / 2 + 0.02], 0.014),
      tube('handles', [w * 0.39, h * 0.34, d / 2], 0.045, 0.02, { turn: FACING }),
    ],
    slots: appliance,
  },
  {
    id: 'coffee-machine',
    name: 'Coffee machine',
    category: 'Kitchen',
    keywords: 'espresso',
    size: [0.3, 0.34, 0.38],
    tabletop: true,
    build: (w, d, h) => [
      box('body', [0, 0, -d * 0.18], [w, h, d * 0.62], { round: 0.02 }),
      box('body', [0, 0, d * 0.28], [w, h * 0.12, d * 0.42], { round: 0.008 }),
      box('body', [0, h * 0.68, d * 0.26], [w, h * 0.32, d * 0.4], { round: 0.02 }),
      tube('metal', [0, h * 0.58, d * 0.28], 0.07, h * 0.12),
      rod('metal', [0, h * 0.61, d * 0.3], [0, h * 0.58, d * 0.55], 0.025),
      tube('cup', [0, h * 0.12, d * 0.28], 0.065, 0.06, { taper: 1.2 }),
    ],
    slots: {
      body: slot('Body', 'lacquer', '#8a3f2d'),
      metal: slot('Metal', 'steel'),
      cup: white('Cup'),
    },
  },
  {
    id: 'kettle',
    name: 'Kettle',
    category: 'Kitchen',
    keywords: 'tea',
    size: [0.24, 0.17, 0.25],
    tabletop: true,
    build: (w, _d, h) => [
      tube('body', [-w * 0.08, 0, 0], w * 0.68, h * 0.72, { taper: 0.72 }),
      ball('body', [-w * 0.08, h * 0.72, 0], [w * 0.49, h * 0.14, w * 0.49]),
      ball('handle', [-w * 0.08, h * 0.83, 0], [0.03, 0.03, 0.03]),
      rod('handle', [w * 0.16, h * 0.68, 0], [w * 0.42, h * 0.66, 0], 0.022),
      rod('handle', [w * 0.42, h * 0.68, 0], [w * 0.38, h * 0.2, 0], 0.022),
      rod('body', [-w * 0.3, h * 0.46, 0], [-w * 0.48, h * 0.66, 0], 0.03),
      tube('handle', [-w * 0.08, h * 0.84, 0], 0.03, h * 0.14),
    ],
    slots: { body: slot('Body', 'copper'), handle: slot('Handle', 'lacquer', '#26292c') },
  },
  {
    id: 'toaster',
    name: 'Toaster',
    category: 'Kitchen',
    size: [0.3, 0.18, 0.2],
    tabletop: true,
    build: (w, d, h) => [
      box('body', [0, 0.01, 0], [w, h - 0.01, d], { round: 0.045 }),
      ...SIDES.map((k) => box('slots', [0, h - 0.008, k * d * 0.17], [w * 0.7, 0.01, 0.028])),
      box('slots', [w / 2, h * 0.5, 0], [0.025, 0.018, 0.04]),
      box('slots', [0, 0, 0], [w - 0.05, 0.02, d - 0.04]),
    ],
    slots: {
      body: slot('Body', 'lacquer', '#dbe5dc'),
      slots: slot('Details', 'lacquer', '#26292c'),
    },
  },
  {
    id: 'mixer',
    name: 'Stand mixer',
    category: 'Kitchen',
    keywords: 'baking',
    size: [0.24, 0.36, 0.36],
    tabletop: true,
    build: (w, d, h) => [
      box('body', [0, 0, 0], [w * 0.85, h * 0.1, d], { round: 0.018 }),
      box('body', [0, h * 0.06, -d * 0.33], [w * 0.45, h * 0.66, d * 0.28], { round: 0.04 }),
      box('body', [0, h * 0.62, 0], [w * 0.55, h * 0.38, d * 0.95], { round: 0.06 }),
      tube('bowl', [0, h * 0.1, d * 0.16], w * 0.6, h * 0.38, { taper: 1.45 }),
      tube('bowl', [0, h * 0.46, d * 0.2], 0.03, h * 0.2),
    ],
    slots: { body: slot('Body', 'lacquer', '#c98a8d'), bowl: slot('Bowl', 'steel') },
  },
  {
    id: 'chopping-board',
    name: 'Knives and boards',
    category: 'Kitchen',
    keywords: 'chopping utensils',
    size: [0.42, 0.2, 0.34],
    tabletop: true,
    build: (w, d, h) => [
      box('boards', [-w * 0.16, 0, -d * 0.28], [w * 0.66, h, 0.02], {
        round: 0.008,
        turn: [-0.14, 0, 0],
      }),
      box('boards', [-w * 0.24, 0, -d * 0.08], [w * 0.44, h * 0.78, 0.02], {
        round: 0.008,
        turn: [-0.14, 0, 0],
      }),
      box('block', [w * 0.32, 0, 0], [w * 0.26, h * 0.58, d * 0.7], {
        round: 0.01,
        turn: [-0.2, 0, 0],
      }),
      ...[-1, 0, 1].flatMap((i) =>
        [0, 1].map((j) =>
          rod(
            'handles',
            [w * 0.32 + i * 0.03, h * 0.56, -d * 0.14 + j * 0.05],
            [w * 0.32 + i * 0.03, h * 0.82, -d * 0.24 + j * 0.05],
            0.018,
          ),
        ),
      ),
    ],
    slots: {
      boards: slot('Boards', 'oak'),
      block: slot('Knife block', 'walnut'),
      handles: slot('Knives', 'lacquer', '#26292c'),
    },
  },
  {
    id: 'bin',
    name: 'Pedal bin',
    category: 'Kitchen',
    keywords: 'trash rubbish waste',
    size: [0.3, 0.32, 0.62],
    build: (w, d, h) => [
      disc('body', [0, 0.02, 0], [w, h - 0.12, d * 0.94]),
      disc('trim', [0, 0, 0], [w * 0.96, 0.025, d * 0.9]),
      disc('trim', [0, h - 0.1, 0], [w, 0.015, d * 0.94]),
      ball('body', [0, h - 0.085, 0], [w, 0.16, d * 0.94]),
      box('trim', [0, 0.02, d / 2 - 0.02], [0.08, 0.012, 0.06]),
    ],
    slots: { body: slot('Body', 'steel'), trim: slot('Trim', 'lacquer', '#26292c') },
  },
  {
    id: 'wine-rack',
    name: 'Wine rack',
    category: 'Kitchen',
    keywords: 'bottles storage',
    size: [0.6, 0.3, 0.9],
    againstWall: true,
    build: (w, d, h) => {
      const rows = Math.max(1, Math.round(h / 0.15));
      return [
        ...SIDES.map((k) => box('frame', [k * (w / 2 - 0.01), 0, 0], [0.02, h, d])),
        ...Array.from({ length: rows + 1 }, (_, r) =>
          box('frame', [0, (r * (h - 0.02)) / rows, 0], [w, 0.02, d]),
        ),
        ...Array.from({ length: rows }, (_, r) =>
          spread(fitCount(w, 0.12), w - 0.06).flatMap(({ x }, i) =>
            (r * 3 + i * 2) % 5 === 0
              ? []
              : [
                  rod(
                    'bottles',
                    [x, (r * (h - 0.02)) / rows + 0.062, -d / 2 + 0.02],
                    [x, (r * (h - 0.02)) / rows + 0.062, d / 2 - 0.09],
                    0.078,
                  ),
                  rod(
                    'bottles',
                    [x, (r * (h - 0.02)) / rows + 0.062, d / 2 - 0.1],
                    [x, (r * (h - 0.02)) / rows + 0.062, d / 2],
                    0.03,
                  ),
                ],
          ),
        ).flat(),
      ];
    },
    slots: { frame: slot('Frame', 'oak'), bottles: slot('Bottles', 'lacquer', '#2f4a36') },
  },
];
