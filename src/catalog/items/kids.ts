import { cabinet, chair, table } from '../builders';
import {
  FACING,
  type ItemType,
  type Part,
  SIDES,
  ball,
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

const railings = (slot: string, w: number, h: number, y: number, z: number): Part[] =>
  spread(fitCount(w, 0.09), w - 0.04).map(({ x }) => rod(slot, [x, y, z], [x, y + h, z], 0.014));

const sideRailings = (slot: string, d: number, h: number, y: number, x: number): Part[] =>
  spread(fitCount(d, 0.09), d - 0.04).map(({ x: z }) => rod(slot, [x, y, z], [x, y + h, z], 0.014));

export const KIDS: ItemType[] = [
  {
    id: 'cot',
    name: 'Cot',
    category: 'Kids',
    keywords: 'crib baby nursery bed',
    size: [1.25, 0.66, 0.9],
    againstWall: true,
    build: (w, d, h) => [
      ...legs('frame', w, d, h, 0.04),
      ...SIDES.flatMap((k) => [
        box('frame', [0, h - 0.04, k * (d / 2 - 0.02)], [w, 0.04, 0.035]),
        box('frame', [0, 0.24, k * (d / 2 - 0.02)], [w, 0.04, 0.03]),
        box('frame', [k * (w / 2 - 0.02), h - 0.04, 0], [0.035, 0.04, d]),
        box('frame', [k * (w / 2 - 0.02), 0.24, 0], [0.03, 0.04, d]),
        ...railings('frame', w - 0.06, h - 0.3, 0.26, k * (d / 2 - 0.02)),
        ...sideRailings('frame', d - 0.06, h - 0.3, 0.26, k * (w / 2 - 0.02)),
      ]),
      box('mattress', [0, 0.28, 0], [w - 0.06, 0.12, d - 0.06], { round: 0.03 }),
      box('bedding', [w * 0.12, 0.3, 0], [w * 0.62, 0.125, d - 0.05], { round: 0.03 }),
    ],
    slots: {
      frame: slot('Frame', 'ash'),
      mattress: slot('Mattress', 'linen', '#fbfaf7'),
      bedding: slot('Blanket', 'wool', '#e8c96b'),
    },
  },
  {
    id: 'bunk-bed',
    name: 'Bunk bed',
    category: 'Kids',
    keywords: 'double children',
    size: [1.02, 2.1, 1.7],
    againstWall: true,
    build: (w, d, h) => [
      ...legs('frame', w, d, h, 0.06),
      ...[0.28, h * 0.66].flatMap((y) => [
        box('frame', [0, y, 0], [w - 0.02, 0.1, d - 0.04]),
        box('mattress', [0, y + 0.08, 0], [w - 0.1, 0.13, d - 0.14], { round: 0.05 }),
        box('mattress', [0, y + 0.2, -d / 2 + 0.32], [w - 0.24, 0.1, 0.36], { round: 0.045 }),
        box('bedding', [0, y + 0.1, d * 0.14], [w - 0.08, 0.13, d * 0.62], { round: 0.05 }),
      ]),
      ...[0.9, 0.985].flatMap((k) => [
        ...SIDES.map((s) =>
          box(
            'frame',
            [s * (w / 2 - 0.02), h * k - 0.05, -0.1 * (s + 1)],
            [0.03, 0.06, d - 0.2 * (s + 1)],
          ),
        ),
        ...SIDES.map((s) => box('frame', [0, h * k - 0.05, s * (d / 2 - 0.02)], [w, 0.06, 0.03])),
      ]),
      ...SIDES.map((k) =>
        rod(
          'frame',
          [w / 2 + 0.02, 0, d / 2 - 0.26 + k * 0.17],
          [w / 2 + 0.02, h * 0.95, d / 2 - 0.26 + k * 0.17],
          0.035,
        ),
      ),
      ...[0.15, 0.32, 0.49, 0.66].map((y) =>
        rod(
          'frame',
          [w / 2 + 0.02, h * y, d / 2 - 0.43],
          [w / 2 + 0.02, h * y, d / 2 - 0.09],
          0.03,
        ),
      ),
    ],
    slots: {
      frame: slot('Frame', 'ash'),
      mattress: slot('Mattresses and pillows', 'linen', '#f4f1ea'),
      bedding: slot('Bedding', 'linen', '#8fb0bb'),
    },
  },
  {
    id: 'changing-table',
    name: 'Changing table',
    category: 'Kids',
    keywords: 'baby nursery',
    size: [0.9, 0.55, 1],
    againstWall: true,
    build: (w, d, h) => [
      ...cabinet({ rows: 3, each: 1.2, legs: 0.1, handles: 'knob' })(w, d, h - 0.12),
      ...SIDES.map((k) => box('body', [k * (w / 2 - 0.01), h - 0.12, 0], [0.02, 0.12, d])),
      box('body', [0, h - 0.12, -d / 2 + 0.01], [w, 0.12, 0.02]),
      box('mat', [0, h - 0.12, 0.01], [w - 0.06, 0.07, d - 0.06], { round: 0.03 }),
    ],
    slots: {
      body: slot('Carcass', 'paint', '#f2efe9'),
      fronts: slot('Fronts', 'paint', '#a9bfa8'),
      handles: slot('Legs and knobs', 'ash'),
      mat: slot('Mat', 'linen', '#f3dcc6'),
    },
  },
  {
    id: 'toy-chest',
    name: 'Toy chest',
    category: 'Kids',
    keywords: 'storage box',
    size: [0.85, 0.42, 0.46],
    againstWall: true,
    surface: true,
    build: (w, d, h) => [
      box('body', [0, 0.03, 0], [w, h - 0.09, d], { round: 0.01 }),
      box('lid', [0, h - 0.055, 0.005], [w + 0.02, 0.055, d + 0.03], { round: 0.02 }),
      ...legs('body', w - 0.04, d - 0.04, 0.04, 0.06),
      ...SIDES.map((k) =>
        disc('lid', [k * w * 0.2, h * 0.5, d / 2], [0.1, 0.01, 0.1], { turn: FACING }),
      ),
      disc('lid', [0, h * 0.5, d / 2], [0.1, 0.01, 0.1], { turn: FACING }),
    ],
    slots: { body: slot('Box', 'paint', '#8fb0bb'), lid: slot('Lid and dots', 'paint', '#fbfaf7') },
  },
  {
    id: 'play-table',
    name: 'Play table and chairs',
    category: 'Kids',
    keywords: 'children drawing',
    size: [1.5, 0.6, 0.55],
    build: (w, d, h) => [
      ...table('top', 'legs', 0.03, 0.04)(w * 0.5, d, h * 0.9),
      ...SIDES.flatMap((k) =>
        shift(
          chair(w * 0.19, w * 0.19, h * 1.08).map((p) => ({
            ...p,
            slot: p.slot === 'seat' ? 'seat' : 'legs',
            size: [p.size[0], p.size[1] * 0.6, p.size[2]] as Part['size'],
            at: [-k * p.at[2], p.at[1] * 0.62 + 0.0, p.at[0]] as Part['at'],
            turn: [0, 0, 0] as Part['turn'],
          })),
          k * w * 0.385,
          0,
          0,
        ),
      ),
      ...[0, 1, 2].map((i) =>
        box('seat', [-0.12 + i * 0.11, h * 0.9, 0.05 - (i % 2) * 0.1], [0.06, 0.06, 0.06]),
      ),
    ],
    slots: {
      top: slot('Table', 'ash'),
      legs: slot('Legs', 'ash'),
      seat: slot('Seats and blocks', 'paint', '#e8c96b'),
    },
  },
  {
    id: 'teepee',
    name: 'Play tent',
    category: 'Kids',
    keywords: 'tipi teepee den',
    size: [1.2, 1.2, 1.6],
    build: (w, d, h) => [
      ...SIDES.flatMap((i) =>
        SIDES.map((j) =>
          rod('poles', [i * w * 0.36, 0, j * d * 0.36], [-i * w * 0.06, h, -j * d * 0.06], 0.025),
        ),
      ),
      ...SIDES.map((k) =>
        box('fabric', [k * w * 0.27, 0.0, 0], [0.01, h * 0.96, d * 0.06], {
          turn: [0, 0, k * 0.32],
        }),
      ),
      {
        shape: 'cylinder',
        slot: 'fabric',
        at: [0, h * 0.43, -0.02],
        size: [w, h * 0.86, d],
        taper: 0.08,
      },
      {
        shape: 'cylinder',
        slot: 'opening',
        at: [0, h * 0.28, d * 0.18],
        size: [w * 0.5, h * 0.56, d * 0.62],
        taper: 0.06,
      },
      disc('mat', [0, 0, 0], [w * 1.02, 0.03, d * 1.02]),
    ],
    slots: {
      fabric: slot('Canvas', 'linen', '#f2efe9'),
      opening: slot('Entrance', 'linen', '#b9b2a5'),
      poles: slot('Poles', 'ash'),
      mat: slot('Mat', 'wool', '#c98a8d'),
    },
  },
  {
    id: 'rocking-horse',
    name: 'Rocking horse',
    category: 'Kids',
    keywords: 'toy',
    size: [0.32, 0.85, 0.7],
    build: (w, d, h) => [
      ...SIDES.flatMap((k) => {
        const x = k * (w / 2 - 0.03);
        return [
          ...[-2, -1, 0, 1].map((i) =>
            rod(
              'rockers',
              [x, 0.02 + i * i * 0.012, (i * d) / 4.2],
              [x, 0.02 + (i + 1) ** 2 * 0.012, ((i + 1) * d) / 4.2],
              0.03,
            ),
          ),
          ...SIDES.map((j) =>
            rod('body', [x, 0.03, j * d * 0.2], [k * 0.05, h * 0.5, j * d * 0.15], 0.045),
          ),
        ];
      }),
      box('body', [0, h * 0.46, 0], [w * 0.5, h * 0.24, d * 0.5], { round: 0.07 }),
      box('body', [0, h * 0.58, d * 0.24], [w * 0.26, h * 0.34, d * 0.16], {
        round: 0.04,
        turn: [0.45, 0, 0],
      }),
      box('body', [0, h * 0.84, d * 0.38], [w * 0.28, h * 0.15, d * 0.27], {
        round: 0.045,
        turn: [0.3, 0, 0],
      }),
      ball('mane', [0, h * 0.8, d * 0.24], [0.04, h * 0.36, d * 0.12], { turn: [0.45, 0, 0] }),
      ball('mane', [0, h * 0.52, -d * 0.3], [0.05, h * 0.34, 0.07], { turn: [0.4, 0, 0] }),
      box('seat', [0, h * 0.68, -0.02], [w * 0.54, 0.035, d * 0.24], { round: 0.015 }),
      rod(
        'rockers',
        [-w / 2 + 0.02, h * 0.78, d * 0.24],
        [w / 2 - 0.02, h * 0.78, d * 0.24],
        0.022,
      ),
    ],
    slots: {
      body: slot('Body', 'ash'),
      rockers: slot('Rockers', 'walnut'),
      mane: slot('Mane and tail', 'wool', '#4d3b32'),
      seat: slot('Saddle', 'leather', '#8a3f2d'),
    },
  },
  {
    id: 'dollhouse',
    name: "Doll's house",
    category: 'Kids',
    keywords: 'toy',
    size: [0.7, 0.35, 0.85],
    tabletop: true,
    build: (w, d, h) => {
      const wall = h * 0.68;
      return [
        box('walls', [0, 0, -d / 2 + 0.01], [w - 0.04, wall, 0.02]),
        ...SIDES.map((k) => box('walls', [k * (w / 2 - 0.03), 0, 0], [0.02, wall, d])),
        ...[0, 0.5, 0.97].map((y) => box('floors', [0, wall * y, 0], [w - 0.04, 0.018, d])),
        box('walls', [w * 0.08, 0, 0], [0.015, wall, d - 0.02]),
        ...SIDES.map((k) =>
          box(
            'roof',
            [k * w * 0.245, wall + (h - wall) * 0.5 - 0.01, 0],
            [Math.hypot(w / 2, h - wall), 0.022, d + 0.02],
            { turn: [0, 0, -k * Math.atan2(h - wall, w / 2)] },
          ),
        ),
        box('toys', [-w * 0.2, 0.018, 0], [0.16, 0.07, 0.1], { round: 0.02 }),
        box('toys', [w * 0.27, wall / 2 + 0.018, 0], [0.1, 0.06, 0.16], { round: 0.02 }),
        tube('toys', [-w * 0.2, wall / 2 + 0.018, 0], 0.1, 0.07),
      ];
    },
    slots: {
      walls: slot('Walls', 'paint', '#f0cfcf'),
      floors: slot('Floors', 'ash'),
      roof: slot('Roof', 'paint', '#8c4a55'),
      toys: slot('Furniture', 'paint', '#4f7686'),
    },
  },
  {
    id: 'teddy',
    name: 'Teddy bear',
    category: 'Kids',
    keywords: 'toy soft',
    size: [0.28, 0.26, 0.38],
    tabletop: true,
    passable: true,
    build: (w, d, h) => [
      ball('fur', [0, h * 0.34, 0], [w * 0.62, h * 0.56, d * 0.66]),
      ball('fur', [0, h * 0.74, 0.01], [w * 0.56, h * 0.42, d * 0.6]),
      ...SIDES.flatMap((k) => [
        ball('fur', [k * w * 0.2, h * 0.93, 0], [w * 0.2, h * 0.15, d * 0.14]),
        ball('fur', [k * w * 0.33, h * 0.42, d * 0.12], [w * 0.2, h * 0.34, d * 0.24], {
          turn: [-0.5, 0, k * 0.4],
        }),
        ball('fur', [k * w * 0.24, h * 0.12, d * 0.24], [w * 0.26, h * 0.22, d * 0.5]),
        ball('face', [k * w * 0.11, h * 0.8, d * 0.28], [0.014, 0.014, 0.014]),
      ]),
      ball('muzzle', [0, h * 0.69, d * 0.26], [w * 0.24, h * 0.14, d * 0.22]),
      ball('face', [0, h * 0.72, d * 0.37], [0.026, 0.018, 0.016]),
    ],
    slots: {
      fur: slot('Fur', 'wool', '#a97b4f'),
      muzzle: slot('Muzzle', 'wool', '#e3d0b0'),
      face: slot('Eyes and nose', 'lacquer', '#1f2224'),
    },
  },
  {
    id: 'kids-chalkboard',
    name: 'Chalkboard easel',
    category: 'Kids',
    keywords: 'drawing art',
    size: [0.6, 0.5, 1.15],
    build: (w, d, h) => [
      ...SIDES.flatMap((k) => [
        rod('frame', [k * (w / 2 - 0.02), 0, d / 2 - 0.02], [k * (w / 2 - 0.02), h, 0], 0.03),
        rod('frame', [k * (w / 2 - 0.02), 0, -d / 2 + 0.02], [k * (w / 2 - 0.02), h, 0], 0.03),
      ]),
      box('board', [0, h * 0.42, d * 0.14], [w - 0.06, h * 0.5, 0.015], {
        turn: [-Math.atan2(d / 2, h), 0, 0],
      }),
      box('frame', [0, h * 0.37, d * 0.19 + 0.03], [w - 0.04, 0.025, 0.09]),
      rod('frame', [-w / 2 + 0.02, h * 0.97, 0], [w / 2 - 0.02, h * 0.97, 0], 0.03),
    ],
    slots: { frame: slot('Frame', 'ash'), board: slot('Board', 'paint', '#2f4a42') },
  },
];
