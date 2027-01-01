import { curtains, roundRug, rug } from '../builders';
import {
  type ItemType,
  type Part,
  SIDES,
  ball,
  box,
  disc,
  fitCount,
  rod,
  slot,
  spread,
} from '../parts';

const cushion = (x: number, w: number, h: number, d: number, slotName: string, tilt = 0): Part =>
  box(slotName, [x, 0.01, 0], [w, h - 0.02, d], { round: d * 0.48, turn: [-0.22, 0, tilt] });

export const TEXTILES: ItemType[] = [
  {
    id: 'rug',
    name: 'Rug',
    category: 'Textiles',
    keywords: 'carpet',
    size: [2.4, 1.6, 0.015],
    passable: true,
    build: rug,
    slots: { pile: slot('Pile', 'wool', '#d7cdbb'), border: slot('Border', 'wool', '#8a4b32') },
  },
  {
    id: 'round-rug',
    name: 'Round rug',
    category: 'Textiles',
    keywords: 'carpet',
    size: [1.8, 1.8, 0.015],
    passable: true,
    build: roundRug,
    slots: { pile: slot('Pile', 'wool', '#7f9791'), border: slot('Border', 'wool', '#e1d9c9') },
  },
  {
    id: 'curtains',
    name: 'Curtains',
    category: 'Textiles',
    keywords: 'drapes window',
    size: [2, 0.14, 2.5],
    mount: 'wall',
    elevation: 0.02,
    passable: true,
    build: curtains,
    slots: { fabric: slot('Fabric', 'linen', '#dcd3c3'), rail: slot('Rail', 'steel', '#2c2f31') },
  },
  {
    id: 'runner',
    name: 'Runner rug',
    category: 'Textiles',
    keywords: 'hallway carpet kitchen',
    size: [2.2, 0.75, 0.015],
    passable: true,
    build: (w, d, h) => [
      box('pile', [0, 0, 0], [w, h * 0.8, d]),
      ...SIDES.flatMap((k) => [
        box('border', [0, 0, k * (d / 2 - 0.07)], [w - 0.02, h, 0.03]),
        box('border', [k * (w / 2 - 0.07), 0, 0], [0.03, h, d - 0.11]),
      ]),
      ...spread(fitCount(w, 0.42), w - 0.3).map(({ x }) =>
        box('border', [x, 0, 0], [0.16, h, 0.16], { turn: [0, Math.PI / 4, 0] }),
      ),
    ],
    slots: { pile: slot('Pile', 'wool', '#8a3f2d'), border: slot('Pattern', 'wool', '#e3d0b0') },
  },
  {
    id: 'striped-rug',
    name: 'Striped rug',
    category: 'Textiles',
    keywords: 'carpet',
    size: [2.3, 1.6, 0.015],
    passable: true,
    build: (w, d, h) => [
      box('pile', [0, 0, 0], [w, h * 0.8, d]),
      ...spread(7, w).map(({ x, width }) => box('border', [x, 0, 0], [width * 0.45, h, d])),
      ...SIDES.flatMap((k) =>
        spread(fitCount(d, 0.05), d).map(({ x: z }) =>
          box('pile', [k * (w / 2 + 0.025), 0, z], [0.05, h * 0.5, 0.012]),
        ),
      ),
    ],
    slots: { pile: slot('Ground', 'wool', '#f2efe9'), border: slot('Stripes', 'wool', '#4f7686') },
  },
  {
    id: 'berber-rug',
    name: 'Berber rug',
    category: 'Textiles',
    keywords: 'carpet moroccan diamond',
    size: [2.6, 1.8, 0.025],
    passable: true,
    build: (w, d, h) => {
      const [cell, rows] = [w / 4, 3];
      const step = d / rows;
      const line = Math.hypot(cell, step);
      const a = Math.atan2(step, cell);
      return [
        box('pile', [0, 0, 0], [w, h * 0.9, d], { round: 0.01 }),
        ...Array.from({ length: 4 }, (_, i) =>
          Array.from({ length: rows }, (_, j) =>
            SIDES.map((k) =>
              box(
                'border',
                [-w / 2 + cell * (i + 0.5), 0, -d / 2 + step * (j + 0.5)],
                [line, h, 0.022],
                { turn: [0, k * a, 0] },
              ),
            ),
          ),
        ).flat(2),
      ];
    },
    slots: { pile: slot('Pile', 'wool', '#f2ebdd'), border: slot('Pattern', 'wool', '#4a4744') },
  },
  {
    id: 'sheepskin',
    name: 'Sheepskin',
    category: 'Textiles',
    keywords: 'rug fur throw',
    size: [0.65, 1, 0.04],
    passable: true,
    tabletop: true,
    build: (w, d, h) => [
      ball('fur', [0, h / 2, 0], [w * 0.86, h, d * 0.94]),
      ...SIDES.flatMap((i) =>
        SIDES.map((j) =>
          ball('fur', [i * w * 0.27, h * 0.42, j * d * 0.34], [w * 0.44, h * 0.8, d * 0.3]),
        ),
      ),
      ball('fur', [0, h * 0.4, -d * 0.42], [w * 0.32, h * 0.76, d * 0.16]),
    ],
    slots: { fur: slot('Fur', 'wool', '#f7f2e6') },
  },
  {
    id: 'cushion',
    name: 'Cushion',
    category: 'Textiles',
    keywords: 'pillow sofa throw',
    size: [0.46, 0.18, 0.44],
    tabletop: true,
    passable: true,
    build: (w, d, h) => [cushion(0, w, h, d * 0.8, 'fabric')],
    slots: { fabric: slot('Fabric', 'velvet', '#c79a3b') },
  },
  {
    id: 'cushion-pair',
    name: 'Pair of cushions',
    category: 'Textiles',
    keywords: 'pillow sofa throw',
    size: [0.72, 0.28, 0.45],
    tabletop: true,
    passable: true,
    build: (w, d, h) => [
      { ...cushion(-w * 0.16, w * 0.64, h, 0.15, 'fabric'), at: [-w * 0.16, h / 2, -d * 0.2] },
      {
        ...cushion(w * 0.22, w * 0.54, h * 0.84, 0.14, 'fabric2', -0.06),
        at: [w * 0.22, h * 0.43, d * 0.18],
      },
    ],
    slots: {
      fabric: slot('Back cushion', 'linen', '#dcd3c3'),
      fabric2: slot('Front cushion', 'velvet', '#b8653f'),
    },
  },
  {
    id: 'bolster',
    name: 'Bolster',
    category: 'Textiles',
    keywords: 'pillow bed cushion',
    size: [0.8, 0.2, 0.2],
    tabletop: true,
    passable: true,
    build: (w, _d, h) => [
      rod('fabric', [-w / 2 + 0.01, h / 2, 0], [w / 2 - 0.01, h / 2, 0], h),
      ...SIDES.map((k) => ball('fabric', [k * (w / 2 - 0.01), h / 2, 0], [0.03, h * 0.8, h * 0.8])),
    ],
    slots: { fabric: slot('Fabric', 'velvet', '#4f7686') },
  },
  {
    id: 'throw',
    name: 'Folded throw',
    category: 'Textiles',
    keywords: 'blanket sofa bed',
    size: [0.55, 0.5, 0.09],
    tabletop: true,
    passable: true,
    build: (w, d, h) => [
      ...[0, 1, 2].map((i) =>
        box('fabric', [0, (i * h) / 3, 0], [w - i * 0.008, h / 3 + 0.004, d - i * 0.01], {
          round: 0.013,
        }),
      ),
      ...spread(18, w - 0.04).map(({ x }) =>
        box('fringe', [x, h * 0.02, d / 2 + 0.02], [0.008, 0.01, 0.05]),
      ),
    ],
    slots: {
      fabric: slot('Blanket', 'wool', '#8c4a55'),
      fringe: slot('Fringe', 'wool', '#e1d9c9'),
    },
  },
  {
    id: 'bed-throw',
    name: 'Bed throw',
    category: 'Textiles',
    keywords: 'blanket runner',
    size: [1.65, 0.6, 0.05],
    tabletop: true,
    passable: true,
    build: (w, d, h) => [
      box('fabric', [0, 0, 0], [w, h, d], { round: 0.02 }),
      ...SIDES.map((k) =>
        box('border', [0, h * 0.02, k * (d / 2 - 0.05)], [w + 0.004, h * 0.98, 0.03], {
          round: 0.01,
        }),
      ),
    ],
    slots: {
      fabric: slot('Blanket', 'wool', '#4f7686'),
      border: slot('Stripe', 'wool', '#e1d9c9'),
    },
  },
  {
    id: 'bath-mat',
    name: 'Bath mat',
    category: 'Textiles',
    keywords: 'bathroom rug',
    size: [0.8, 0.5, 0.02],
    passable: true,
    build: (w, d, h) => [
      box('pile', [0, 0, 0], [w, h, d], { round: 0.009 }),
      ...SIDES.map((k) => box('border', [k * (w / 2 - 0.06), 0, 0], [0.025, h + 0.002, d - 0.01])),
    ],
    slots: { pile: slot('Pile', 'wool', '#cfe0e4'), border: slot('Stripe', 'wool', '#fbfaf7') },
  },
  {
    id: 'door-mat',
    name: 'Doormat',
    category: 'Textiles',
    keywords: 'entrance hallway coir',
    size: [0.75, 0.45, 0.02],
    passable: true,
    build: (w, d, h) => [
      box('border', [0, 0, 0], [w, h * 0.9, d]),
      box('pile', [0, 0, 0], [w - 0.05, h, d - 0.05]),
    ],
    slots: { pile: slot('Coir', 'wool', '#b08d57'), border: slot('Edge', 'paint', '#4a3b30') },
  },
  {
    id: 'sheer-curtains',
    name: 'Sheer curtains',
    category: 'Textiles',
    keywords: 'drapes window net voile',
    size: [2, 0.12, 2.5],
    mount: 'wall',
    elevation: 0.02,
    passable: true,
    build: (w, d, h) => [
      rod('rail', [-w / 2, h - 0.03, 0], [w / 2, h - 0.03, 0], 0.022),
      ...spread(fitCount(w, 0.1), w - 0.04).map(({ x, width }, i) =>
        disc('fabric', [x, 0, (i % 2 ? 1 : -1) * d * 0.14], [width * 1.4, h - 0.04, d * 0.42]),
      ),
    ],
    slots: { fabric: slot('Voile', 'glass', '#fbfaf7'), rail: slot('Rail', 'brass') },
  },
  {
    id: 'roller-blind',
    name: 'Roller blind',
    category: 'Textiles',
    keywords: 'window shade',
    size: [1.3, 0.08, 0.9],
    mount: 'wall',
    elevation: 1.35,
    passable: true,
    build: (w, d, h) => [
      rod('fabric', [-w / 2 + 0.02, h - d / 2, 0], [w / 2 - 0.02, h - d / 2, 0], d * 0.8),
      box('fabric', [0, 0.02, -d * 0.1], [w - 0.06, h - d / 2, 0.004]),
      box('rail', [0, 0, -d * 0.1], [w - 0.05, 0.025, 0.018]),
      ...SIDES.map((k) => box('rail', [k * (w / 2 - 0.008), h - d, 0], [0.016, d, d])),
    ],
    slots: { fabric: slot('Fabric', 'linen', '#f2efe9'), rail: slot('Fittings', 'steel') },
  },
  {
    id: 'venetian-blind',
    name: 'Venetian blind',
    category: 'Textiles',
    keywords: 'window slats wooden',
    size: [1.3, 0.07, 1.3],
    mount: 'wall',
    elevation: 0.95,
    passable: true,
    build: (w, d, h) => [
      box('slats', [0, h - 0.05, 0], [w, 0.05, d]),
      ...Array.from({ length: Math.min(40, fitCount(h, 0.05)) }, (_, i) => i).map((i) =>
        box(
          'slats',
          [0, 0.02 + i * ((h - 0.09) / Math.min(40, fitCount(h, 0.05))), 0],
          [w - 0.02, 0.004, d * 0.7],
          { turn: [0.45, 0, 0] },
        ),
      ),
      box('slats', [0, 0, 0], [w - 0.02, 0.018, d * 0.6]),
      ...SIDES.map((k) => box('cord', [k * w * 0.32, 0, d * 0.3], [0.012, h - 0.04, 0.003])),
    ],
    slots: { slats: slot('Slats', 'oak'), cord: slot('Tapes', 'linen', '#f2efe9') },
  },
];
