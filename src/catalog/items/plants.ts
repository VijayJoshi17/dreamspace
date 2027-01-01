import { plant } from '../builders';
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
  rod,
  shift,
  slot,
  spread,
  tube,
} from '../parts';

const potted = (w: number, d: number, pot: number, wide = 0.6): Part[] => [
  disc('pot', [0, 0, 0], [w * wide * 0.8, pot, d * wide * 0.8], { taper: 1.25 }),
  disc('soil', [0, pot - 0.015, 0], [w * wide * 0.92, 0.02, d * wide * 0.92]),
];
const GREEN = {
  leaves: slot('Leaves', 'paint', '#4b7350'),
  pot: slot('Pot', 'paint', '#d8d2c6'),
  soil: slot('Soil', 'paint', '#4a3b30'),
};

/** A rough crown of leaves around a point. */
const crown = (x: number, y: number, z: number, w: number, h: number): Part[] => [
  ball('leaves', [x, y, z], [w * 0.74, h * 0.74, w * 0.74]),
  ...Array.from({ length: 14 }, (_, i) => {
    const a = i * 2.4;
    const t = 1 - ((i + 0.5) / 14) * 2;
    const r = Math.sqrt(1 - t * t);
    return ball(
      'leaves',
      [x + Math.sin(a) * r * w * 0.3, y + t * h * 0.3, z + Math.cos(a) * r * w * 0.3],
      [w * 0.38, h * 0.34, w * 0.38],
    );
  }),
];

/** Long drooping fronds. */
const fronds = (count: number, from: number, h: number, reach: number): Part[] =>
  Array.from({ length: count }, (_, i) => {
    const a = i * 2.4;
    const up = (0.5 + ((i * 3) % 5) * 0.11) * (h - from) * 0.86;
    const [x, z] = [Math.sin(a), Math.cos(a)];
    const mid: [number, number, number] = [x * reach * 0.5, from + up, z * reach * 0.5];
    const end: [number, number, number] = [x * reach * 0.94, from + up * 0.78, z * reach * 0.94];
    const leaf = (p: [number, number, number], q: [number, number, number], wide: number): Part => {
      const r = rod('leaves', p, q, 1);
      return { ...r, shape: 'ball', size: [wide, r.size[1] * 1.15, 0.012] };
    };
    return [leaf([0, from, 0], mid, reach * 0.2), leaf(mid, end, reach * 0.26)];
  }).flat();

export const PLANTS: ItemType[] = [
  {
    id: 'plant',
    name: 'Large plant',
    category: 'Plants',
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
    category: 'Plants',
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
    id: 'snake-plant',
    name: 'Snake plant',
    category: 'Plants',
    keywords: 'pot sansevieria',
    size: [0.35, 0.35, 0.85],
    build: (w, d, h) => [
      ...potted(w, d, h * 0.28, 0.94),
      ...Array.from({ length: 11 }, (_, i) => {
        const a = i * 2.4;
        const r = 0.05 + (i % 4) * 0.06;
        const tall = h * 0.74 * (1 - ((i * 3) % 5) * 0.09);
        return ball(
          i % 2 ? 'leaves' : 'leaves2',
          [Math.sin(a) * w * r, h * 0.26 + tall / 2, Math.cos(a) * d * r],
          [0.07, tall, 0.02],
          { turn: [r * 0.5, a, 0] },
        );
      }),
    ],
    slots: { ...GREEN, leaves2: slot('Light leaves', 'paint', '#8ea868') },
  },
  {
    id: 'palm',
    name: 'Indoor palm',
    category: 'Plants',
    keywords: 'pot areca kentia tree',
    size: [1.1, 1.1, 1.8],
    build: (w, d, h) => [
      ...potted(w, d, h * 0.2, 0.34),
      ...[0, 1, 2].map((i) =>
        rod(
          'trunk',
          [0, h * 0.18, 0],
          [Math.sin(i * 2.1) * 0.07, h * 0.45, Math.cos(i * 2.1) * 0.07],
          0.025,
        ),
      ),
      ...fronds(15, h * 0.36, h, w / 2),
    ],
    slots: { ...GREEN, pot: slot('Basket', 'rattan'), trunk: slot('Stems', 'paint', '#8a9a62') },
  },
  {
    id: 'fig-tree',
    name: 'Fiddle-leaf fig',
    category: 'Plants',
    keywords: 'pot ficus tree',
    size: [0.75, 0.75, 1.9],
    build: (w, d, h) => [
      ...potted(w, d, h * 0.18, 0.5),
      rod('trunk', [0, h * 0.16, 0], [0.03, h * 0.86, 0.02], 0.03),
      ...Array.from({ length: 26 }, (_, i) => {
        const a = i * 2.4;
        const t = i / 26;
        const r = (0.3 - t * 0.14) * w;
        return ball(
          'leaves',
          [Math.sin(a) * r, h * (0.42 + t * 0.52), Math.cos(a) * r],
          [0.17, 0.25, 0.014],
          { turn: [1.05 - t * 0.5, a, 0] },
        );
      }),
    ],
    slots: { ...GREEN, trunk: slot('Trunk', 'wenge') },
  },
  {
    id: 'olive-tree',
    name: 'Olive tree',
    category: 'Plants',
    keywords: 'pot mediterranean',
    size: [0.8, 0.8, 1.8],
    build: (w, d, h) => [
      ...potted(w, d, h * 0.2, 0.52),
      rod('trunk', [0, h * 0.18, 0], [0.04, h * 0.45, 0.02], 0.045),
      rod('trunk', [0.04, h * 0.45, 0.02], [-0.03, h * 0.68, 0], 0.035),
      ...crown(0, h * 0.77, 0, w, h * 0.46),
    ],
    slots: {
      ...GREEN,
      leaves: slot('Leaves', 'paint', '#7f9273'),
      pot: slot('Pot', 'paint', '#b8653f'),
      trunk: slot('Trunk', 'wenge', '#6b584a'),
    },
  },
  {
    id: 'bonsai',
    name: 'Bonsai',
    category: 'Plants',
    keywords: 'pot tree japanese',
    size: [0.38, 0.28, 0.36],
    tabletop: true,
    build: (w, d, h) => [
      box('pot', [0, 0, 0], [w * 0.72, h * 0.18, d * 0.72], { round: 0.01 }),
      box('soil', [0, h * 0.17, 0], [w * 0.66, h * 0.03, d * 0.64]),
      rod('trunk', [-w * 0.1, h * 0.18, 0], [w * 0.06, h * 0.42, 0], 0.035),
      rod('trunk', [w * 0.06, h * 0.42, 0], [-w * 0.05, h * 0.72, 0], 0.026),
      rod('trunk', [w * 0.05, h * 0.42, 0], [w * 0.3, h * 0.54, 0], 0.018),
      ball('leaves', [-w * 0.05, h * 0.84, 0], [w * 0.56, h * 0.3, d * 0.7]),
      ball('leaves', [w * 0.3, h * 0.6, 0.01], [w * 0.38, h * 0.2, d * 0.5]),
      ball('leaves', [-w * 0.27, h * 0.62, 0], [w * 0.4, h * 0.2, d * 0.5]),
    ],
    slots: {
      ...GREEN,
      pot: slot('Pot', 'lacquer', '#2d4654'),
      trunk: slot('Trunk', 'wenge', '#6b4a36'),
    },
  },
  {
    id: 'cactus',
    name: 'Cactus',
    category: 'Plants',
    keywords: 'pot succulent desert',
    size: [0.42, 0.42, 1.1],
    build: (w, d, h) => {
      const t = w * 0.28;
      const arm = (k: number, y: number, up: number): Part[] => [
        rod('leaves', [0, y, 0], [k * w * 0.36, y, 0], t * 0.66),
        ball('leaves', [k * w * 0.36, y, 0], [t * 0.68, t * 0.68, t * 0.68]),
        rod('leaves', [k * w * 0.36, y, 0], [k * w * 0.36, y + up, 0], t * 0.66),
        ball('leaves', [k * w * 0.36, y + up, 0], [t * 0.66, t * 0.66, t * 0.66]),
      ];
      return [
        ...potted(w, d, h * 0.22, 0.86),
        tube('leaves', [0, h * 0.2, 0], t, h * 0.74),
        ball('leaves', [0, h * 0.93, 0], [t, t, t]),
        ...arm(1, h * 0.46, h * 0.2),
        ...arm(-1, h * 0.58, h * 0.17),
        ball('flower', [0, h * 0.99, 0], [0.05, 0.04, 0.05]),
      ];
    },
    slots: {
      ...GREEN,
      leaves: slot('Cactus', 'wool', '#5d8463'),
      pot: slot('Pot', 'paint', '#c57f5c'),
      flower: slot('Flower', 'paint', '#e88fa0'),
    },
  },
  {
    id: 'succulents',
    name: 'Succulents',
    category: 'Plants',
    keywords: 'pot small tray',
    size: [0.36, 0.14, 0.15],
    tabletop: true,
    passable: true,
    build: (w, d, h) => [
      box('pot', [0, 0, 0], [w, h * 0.5, d], { round: 0.008 }),
      box('soil', [0, h * 0.48, 0], [w - 0.02, h * 0.06, d - 0.02]),
      ...[-1, 0, 1].flatMap((n) =>
        [6, 4].flatMap((count, r) =>
          Array.from({ length: count }, (_, i) => {
            const a = (i * Math.PI * 2) / count + r * 0.5;
            const lean = 1.1 - r * 0.6;
            return ball(
              n === 0 ? 'leaves2' : 'leaves',
              [n * w * 0.31 + Math.sin(a) * 0.022, h * (0.66 + r * 0.14), Math.cos(a) * 0.022],
              [0.026, 0.055, 0.014],
              { turn: [lean, a, 0] },
            );
          }),
        ),
      ),
    ],
    slots: {
      ...GREEN,
      leaves: slot('Leaves', 'paint', '#7fa08a'),
      leaves2: slot('Other leaves', 'paint', '#b58a9a'),
      pot: slot('Trough', 'concrete'),
    },
  },
  {
    id: 'hanging-plant',
    name: 'Hanging plant',
    category: 'Plants',
    keywords: 'ceiling macrame ivy trailing',
    size: [0.45, 0.45, 1.2],
    mount: 'ceiling',
    passable: true,
    build: (w, _d, h) => {
      const pot = h * 0.42;
      return [
        ...[0, 1, 2].map((i) =>
          rod(
            'rope',
            [Math.sin(i * 2.1) * 0.11, pot + 0.14, Math.cos(i * 2.1) * 0.11],
            [0, h, 0],
            0.007,
          ),
        ),
        tube('pot', [0, pot, 0], 0.18, 0.16, { taper: 1.3 }),
        ...crown(0, pot + 0.19, 0, w * 0.8, 0.2),
        ...Array.from({ length: 9 }, (_, i) => {
          const a = i * 2.4;
          const r = w * (0.27 + (i % 3) * 0.05);
          const drop = pot * (0.55 + ((i * 2) % 4) * 0.13);
          return [0, 1, 2, 3].map((n) =>
            ball(
              'leaves',
              [
                Math.sin(a + n * 0.12) * r,
                pot + 0.14 - (drop * (n + 0.5)) / 4 - 0.02,
                Math.cos(a + n * 0.12) * r,
              ],
              [0.055, drop / 3.2, 0.03],
              { turn: [0.15, a, (n % 2 ? 1 : -1) * 0.25] },
            ),
          );
        }).flat(),
      ];
    },
    slots: {
      leaves: slot('Leaves', 'paint', '#5e8a58'),
      pot: slot('Pot', 'paint', '#f2efe9'),
      rope: slot('Rope', 'linen', '#dcd3c3'),
    },
  },
  {
    id: 'trailing-plant',
    name: 'Trailing plant',
    category: 'Plants',
    keywords: 'pot ivy pothos shelf',
    size: [0.32, 0.3, 0.3],
    tabletop: true,
    passable: true,
    build: (w, d, h) => [
      ...potted(w, d, h * 0.46, 0.5),
      ...crown(0, h * 0.68, 0, w * 0.84, h * 0.6),
      ...[0, 1, 2, 3, 4, 5].flatMap((i) => {
        const a = (i - 2.5) * 0.5;
        return [0, 1].map((n) =>
          ball(
            'leaves',
            [Math.sin(a) * w * 0.27, h * (0.46 - n * 0.2), Math.cos(a) * d * 0.29],
            [0.05, 0.08, 0.02],
            { turn: [0.3, a, n ? 0.3 : -0.3] },
          ),
        );
      }),
    ],
    slots: {
      ...GREEN,
      leaves: slot('Leaves', 'paint', '#6f9a5c'),
      pot: slot('Pot', 'lacquer', '#f2efe9'),
    },
  },
  {
    id: 'plant-stand',
    name: 'Plant on a stand',
    category: 'Plants',
    keywords: 'pot monstera mid-century',
    size: [0.5, 0.5, 1.05],
    build: (w, _d, h) => [
      ...legs('stand', w * 0.62, w * 0.62, h * 0.42, 0.025, true),
      ...SIDES.map((k) =>
        box('stand', [0, h * 0.2, 0], [w * 0.8, 0.022, 0.025], { turn: [0, (k * Math.PI) / 4, 0] }),
      ),
      ...shift(plant(13, 0.28)(w, w, h * 0.78), 0, h * 0.22, 0),
    ],
    slots: { ...GREEN, pot: slot('Pot', 'lacquer', '#f2efe9'), stand: slot('Stand', 'walnut') },
  },
  {
    id: 'herbs',
    name: 'Kitchen herbs',
    category: 'Plants',
    keywords: 'pots basil windowsill',
    size: [0.42, 0.14, 0.24],
    tabletop: true,
    passable: true,
    build: (w, _d, h) =>
      spread(3, w).flatMap(({ x }, i) => [
        tube('pot', [x, 0, 0], 0.085, h * 0.42, { taper: 1.25 }),
        ...shift(crown(0, 0, 0, 0.135, h * 0.52), x, h * 0.7, 0).map((p) => ({
          ...p,
          slot: i === 1 ? 'leaves2' : 'leaves',
        })),
      ]),
    slots: {
      leaves: slot('Basil', 'paint', '#6a9a4f'),
      leaves2: slot('Sage', 'paint', '#9fb08a'),
      pot: slot('Pots', 'paint', '#c57f5c'),
    },
  },
  {
    id: 'planter',
    name: 'Planter box',
    category: 'Plants',
    keywords: 'trough room divider',
    size: [1, 0.32, 0.95],
    build: (w, d, h) => [
      box('pot', [0, 0.06, 0], [w, h * 0.42, d], { round: 0.006 }),
      ...legs('stand', w - 0.06, d - 0.04, 0.07, 0.03),
      box('soil', [0, h * 0.42 + 0.05, 0], [w - 0.03, 0.015, d - 0.03]),
      ...spread(fitCount(w, 0.24), w - 0.1).flatMap(({ x }, n) =>
        Array.from({ length: 7 }, (_, i) => {
          const a = i * 2.4 + n;
          const tall = h * (0.5 - ((i + n) % 4) * 0.05);
          return ball(
            'leaves',
            [x + Math.sin(a) * 0.055, h * 0.42 + 0.05 + tall / 2, Math.cos(a) * 0.04],
            [0.07, tall, 0.016],
            { turn: [0.16, a, 0] },
          );
        }),
      ),
    ],
    slots: { ...GREEN, pot: slot('Box', 'oak'), stand: black('Feet') },
  },
];
