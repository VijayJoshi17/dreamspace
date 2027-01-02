import { FACING, type ItemType, type Part, box, disc, slot, spread, tube, white } from '../parts';

const plate = white('Plate');
const inner = slot('Inserts', 'lacquer', '#dcdcd6');

/** A frame on the wall with something round in every part of it. */
const outlets =
  (count: number) =>
  (w: number, d: number, h: number): Part[] => [
    box('plate', [0, 0, -d * 0.1], [w, h, d * 0.8], { round: Math.min(0.006, d * 0.3) }),
    ...spread(count, w).map(({ x, width }) =>
      tube('inner', [x, h / 2, d * 0.3], Math.min(width, h) * 0.68, d * 0.35, { turn: FACING }),
    ),
  ];

const wall = {
  category: 'Electrical',
  mount: 'wall',
  passable: true,
  slots: { plate, inner },
} as const;

export const ELECTRICAL: ItemType[] = [
  {
    ...wall,
    id: 'double-socket',
    name: 'Double socket',
    keywords: 'outlet plug power',
    size: [0.15, 0.02, 0.085],
    elevation: 0.3,
    build: outlets(2),
  },
  {
    ...wall,
    id: 'single-socket',
    name: 'Single socket',
    keywords: 'outlet plug power appliance',
    size: [0.085, 0.02, 0.085],
    elevation: 0.3,
    build: outlets(1),
  },
  {
    ...wall,
    id: 'worktop-socket',
    name: 'Worktop socket',
    keywords: 'outlet plug power kitchen counter',
    size: [0.15, 0.02, 0.085],
    elevation: 1.12,
    build: outlets(2),
  },
  {
    ...wall,
    id: 'light-switch',
    name: 'Light switch',
    keywords: 'dimmer',
    size: [0.085, 0.02, 0.085],
    elevation: 1.05,
    build: (w, d, h) => [
      box('plate', [0, 0, -d * 0.1], [w, h, d * 0.8], { round: Math.min(0.006, d * 0.3) }),
      box('inner', [0, h * 0.14, d * 0.35], [w * 0.72, h * 0.72, d * 0.3]),
    ],
  },
  {
    ...wall,
    id: 'tv-outlet',
    name: 'TV and network outlet',
    keywords: 'internet ethernet lan antenna data',
    size: [0.085, 0.02, 0.085],
    elevation: 0.3,
    build: (w, d, h) => [
      box('plate', [0, 0, -d * 0.1], [w, h, d * 0.8], { round: Math.min(0.006, d * 0.3) }),
      ...[-1, 1].map((k) =>
        box('inner', [k * w * 0.2, h * 0.34, d * 0.3], [w * 0.26, h * 0.32, d * 0.35]),
      ),
    ],
  },
  {
    ...wall,
    id: 'cooker-outlet',
    name: 'Cooker connection',
    keywords: 'oven hob stove high power',
    size: [0.1, 0.03, 0.1],
    elevation: 0.3,
    build: outlets(1),
  },
  {
    ...wall,
    id: 'fuse-box',
    name: 'Fuse box',
    keywords: 'consumer unit distribution board breaker panel',
    size: [0.4, 0.1, 0.55],
    elevation: 1.3,
    build: (w, d, h) => [
      box('plate', [0, 0, -d * 0.06], [w, h, d * 0.88], { round: 0.008 }),
      box('inner', [0, h * 0.06, d * 0.42], [w * 0.88, h * 0.88, d * 0.14]),
    ],
  },
  {
    id: 'downlight',
    name: 'Downlight',
    category: 'Electrical',
    keywords: 'recessed spot ceiling lamp light',
    size: [0.09, 0.09, 0.03],
    mount: 'ceiling',
    passable: true,
    light: 0,
    build: (w, d, h) => [
      disc('plate', [0, h * 0.3, 0], [w, h * 0.7, d]),
      disc('glow', [0, 0, 0], [w * 0.72, h * 0.34, d * 0.72]),
    ],
    slots: { plate, glow: slot('Light', 'glow') },
  },
  {
    id: 'smoke-detector',
    name: 'Smoke detector',
    category: 'Electrical',
    keywords: 'alarm fire safety',
    size: [0.11, 0.11, 0.04],
    mount: 'ceiling',
    passable: true,
    build: (w, d, h) => [
      disc('plate', [0, h * 0.3, 0], [w, h * 0.7, d]),
      disc('inner', [0, 0, 0], [w * 0.6, h * 0.34, d * 0.6]),
    ],
    slots: { plate, inner },
  },
];
