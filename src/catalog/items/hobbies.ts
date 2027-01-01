import { cabinet } from '../builders';
import {
  FACING,
  type ItemType,
  type Part,
  SCREEN,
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
} from '../parts';

/** White keys with black ones between them, in groups of two and three. */
const keys = (w: number, y: number, z: number, deep: number): Part[] => {
  const white = spread(fitCount(w, 0.026), w, 0.002);
  return [
    box('ivory', [0, y, z], [w, 0.02, deep]),
    ...white
      .slice(0, -1)
      .flatMap(({ x, width }, i) =>
        i % 7 === 2 || i % 7 === 6
          ? []
          : [box('ebony', [x + width / 2, y + 0.01, z - deep * 0.18], [0.013, 0.022, deep * 0.62])],
      ),
  ];
};
const ivory = slot('White keys', 'lacquer', '#fbfaf7');
const ebony = slot('Black keys', 'lacquer', '#1f2224');

const wheel = (slot: string, x: number, y: number, z: number, size: number): Part[] => [
  ring(slot, [x, y, z], size, 0.035, { turn: [0, 0, Math.PI / 2] }),
  ring('metal', [x, y, z], size - 0.05, 0.014, { turn: [0, 0, Math.PI / 2] }),
  ...[0, 1, 2, 3, 4, 5].map((i) => {
    const a = (i * Math.PI) / 6;
    const r = size / 2 - 0.03;
    return rod(
      'metal',
      [x, y - Math.cos(a) * r, z - Math.sin(a) * r],
      [x, y + Math.cos(a) * r, z + Math.sin(a) * r],
      0.004,
    );
  }),
];

export const HOBBIES: ItemType[] = [
  {
    id: 'piano',
    name: 'Upright piano',
    category: 'Hobbies',
    keywords: 'music instrument',
    size: [1.5, 0.62, 1.22],
    againstWall: true,
    surface: true,
    build: (w, d, h) => [
      box('body', [0, 0, -d * 0.2], [w, h, d * 0.6], { round: 0.012 }),
      box('body', [0, h * 0.5, d * 0.24], [w, 0.09, d * 0.48], { round: 0.01 }),
      ...SIDES.flatMap((k) => [
        box('body', [k * (w / 2 - 0.035), h * 0.5, d * 0.24], [0.07, 0.16, d * 0.48], {
          round: 0.02,
        }),
        box('body', [k * (w / 2 - 0.05), 0, d * 0.4], [0.07, h * 0.5, 0.07]),
      ]),
      ...keys(w - 0.16, h * 0.5 + 0.09, d * 0.3, 0.15),
      box('body', [0, h * 0.72, d * 0.12], [w * 0.5, 0.22, 0.015], { turn: [-0.2, 0, 0] }),
      ...[-1, 0, 1].map((i) => box('pedals', [i * 0.08, 0.04, d * 0.16], [0.03, 0.012, 0.14])),
    ],
    slots: {
      body: slot('Body', 'lacquer', '#26221f'),
      ivory,
      ebony,
      pedals: slot('Pedals', 'brass'),
    },
  },
  {
    id: 'grand-piano',
    name: 'Grand piano',
    category: 'Hobbies',
    keywords: 'music instrument',
    size: [1.5, 1.8, 1.5],
    build: (w, d, h) => {
      const top = h * 0.66;
      const open = Math.asin(Math.min(0.9, (h - top - 0.03) / w));
      const wide = (t: number) => w * (t < 0.45 ? 1 : 1 - ((t - 0.45) / 0.55) ** 1.5 * 0.56);
      return [
        ...Array.from({ length: 9 }, (_, i) => i / 9).map((t) => {
          const x = wide(t + 0.05);
          return box(
            'body',
            [-(w - x) / 2, top - 0.3, d / 2 - 0.3 - t * (d - 0.3) - (d - 0.3) / 18],
            [x, 0.3, (d - 0.3) / 9 + 0.004],
          );
        }),
        ...Array.from({ length: 9 }, (_, i) => i / 9).map((t) => {
          const x = wide(t + 0.05);
          return box(
            'body',
            [
              -w / 2 + (x * Math.cos(open)) / 2,
              top + (x * Math.sin(open)) / 2,
              d / 2 - 0.34 - t * (d - 0.36) - (d - 0.36) / 18,
            ],
            [x, 0.02, (d - 0.36) / 9 + 0.004],
            { turn: [0, 0, open] },
          );
        }),
        rod('body', [w * 0.3, top, -0.1], [w * 0.17, top + w * 0.66 * Math.sin(open), -0.1], 0.02),
        box('body', [0, top - 0.3, d / 2 - 0.15], [w, 0.14, 0.3], { round: 0.01 }),
        ...SIDES.map((k) =>
          box('body', [k * (w / 2 - 0.04), top - 0.3, d / 2 - 0.15], [0.08, 0.24, 0.3], {
            round: 0.02,
          }),
        ),
        ...keys(w - 0.18, top - 0.16, d / 2 - 0.13, 0.15),
        box('body', [0, top, d / 2 - 0.42], [w * 0.5, 0.2, 0.015], { turn: [-0.25, 0, 0] }),
        ...[
          [-0.42, 0.34],
          [0.42, 0.34],
          [-0.2, -0.36],
        ].map(([x, z]) => tube('body', [x! * w, 0, z! * d], 0.09, top - 0.28, { taper: 1.4 })),
        box('body', [0, 0.08, d * 0.3], [0.1, top - 0.36, 0.04]),
        ...[-1, 0, 1].map((i) => box('pedals', [i * 0.06, 0.05, d * 0.34], [0.025, 0.012, 0.14])),
      ];
    },
    slots: {
      body: slot('Body', 'lacquer', '#1f2224'),
      ivory,
      ebony,
      pedals: slot('Pedals', 'brass'),
    },
  },
  {
    id: 'piano-stool',
    name: 'Piano stool',
    category: 'Hobbies',
    keywords: 'music bench',
    size: [0.6, 0.35, 0.48],
    build: (w, d, h) => [
      box('seat', [0, h - 0.09, 0], [w, 0.09, d], { round: 0.03 }),
      box('legs', [0, h - 0.14, 0], [w - 0.03, 0.06, d - 0.03]),
      ...legs('legs', w - 0.03, d - 0.03, h - 0.12, 0.045),
    ],
    slots: { seat: slot('Seat', 'leather', '#1f2224'), legs: slot('Legs', 'lacquer', '#26221f') },
  },
  {
    id: 'guitar',
    name: 'Guitar on a stand',
    category: 'Hobbies',
    keywords: 'music instrument acoustic',
    size: [0.42, 0.34, 1.05],
    build: (w, d, h) => {
      const turn: Part['turn'] = [Math.PI / 2 - 0.16, 0, 0];
      return [
        disc('body', [0, h * 0.24, 0.05], [w * 0.95, 0.09, h * 0.37], {
          at: [0, h * 0.26, 0.05],
          turn,
        }),
        disc('body', [0, 0, 0], [w * 0.7, 0.09, h * 0.28], { at: [0, h * 0.45, 0.015], turn }),
        disc('hole', [0, 0, 0], [0.1, 0.004, 0.1], { at: [0, h * 0.4, 0.07], turn }),
        box('hole', [0, h * 0.19, 0.105], [0.14, 0.02, 0.014], { turn: [-0.16, 0, 0] }),
        rod('neck', [0, h * 0.44, 0.065], [0, h * 0.9, -0.018], 0.046),
        box('neck', [0, h * 0.88, -0.03], [0.07, h * 0.12, 0.02], { turn: [-0.2, 0, 0] }),
        ...SIDES.map((k) =>
          rod('stand', [k * w * 0.4, 0, d / 2 - 0.01], [0, h * 0.44, -0.05], 0.018),
        ),
        rod('stand', [0, 0, -d / 2 + 0.01], [0, h * 0.5, -0.05], 0.018),
        rod('stand', [-0.1, h * 0.07, 0.12], [0.1, h * 0.07, 0.12], 0.02),
      ];
    },
    slots: {
      body: slot('Body', 'oak', '#cf9452'),
      neck: slot('Neck', 'wenge'),
      hole: slot('Sound hole', 'lacquer', '#2b211b'),
      stand: black('Stand'),
    },
  },
  {
    id: 'drum-kit',
    name: 'Drum kit',
    category: 'Hobbies',
    keywords: 'music instrument drums',
    size: [1.7, 1.4, 1.2],
    build: (w, d, h) => {
      const drum = (x: number, y: number, z: number, size: number, tall: number): Part[] => [
        tube('shells', [x, y, z], size, tall),
        tube('skins', [x, y + tall, z], size - 0.02, 0.006),
        ring('metal', [x, y + tall, z], size + 0.015, 0.018),
        ring('metal', [x, y + 0.01, z], size + 0.015, 0.018),
      ];
      const cymbal = (x: number, y: number, z: number, size: number): Part[] => [
        tube('metal', [x, 0, z], 0.022, y),
        disc('cymbals', [x, y, z], [size, 0.02, size], { taper: 0.2 }),
        ...[0, 1, 2].map((i) =>
          rod(
            'metal',
            [x, 0.2, z],
            [x + Math.sin(i * 2.1) * 0.2, 0.01, z + Math.cos(i * 2.1) * 0.2],
            0.016,
          ),
        ),
      ];
      return [
        rod('shells', [0, h * 0.24, -d * 0.02], [0, h * 0.24, d * 0.32], h * 0.46),
        rod('skins', [0, h * 0.24, d * 0.32], [0, h * 0.24, d * 0.326], h * 0.44),
        ...SIDES.flatMap((k) => drum(k * 0.19, h * 0.55, d * 0.12, 0.3, 0.2)),
        ...drum(w * 0.3, 0.2, -d * 0.1, 0.4, 0.36),
        ...drum(-w * 0.26, h * 0.36, -d * 0.16, 0.36, 0.15),
        ...[w * 0.3, -w * 0.26].flatMap((x, i) =>
          [0, 1, 2].map((n) =>
            rod(
              'metal',
              [x + Math.sin(n * 2.1) * 0.17, 0, -d * 0.13 + Math.cos(n * 2.1) * 0.17],
              [
                x + Math.sin(n * 2.1) * 0.14,
                i ? h * 0.38 : 0.3,
                -d * 0.13 + Math.cos(n * 2.1) * 0.14,
              ],
              0.016,
            ),
          ),
        ),
        ...SIDES.map((k) => tube('metal', [k * 0.1, h * 0.4, d * 0.1], 0.02, h * 0.26)),
        ...cymbal(-w * 0.36, h * 0.72, 0.02, 0.36),
        ...cymbal(w * 0.34, h * 0.96, d * 0.24, 0.46),
        ...cymbal(-w * 0.3, h * 0.97, d * 0.28, 0.4),
        tube('metal', [0.05, 0, -d * 0.38], 0.05, 0.42),
        disc('seat', [0.05, 0.42, -d * 0.38], [0.32, 0.08, 0.32]),
        disc('metal', [0.05, 0, -d * 0.38], [0.3, 0.02, 0.3]),
      ];
    },
    slots: {
      shells: slot('Shells', 'lacquer', '#8a3f2d'),
      skins: slot('Skins', 'lacquer', '#f2efe9'),
      cymbals: slot('Cymbals', 'brass'),
      metal: slot('Stands', 'steel'),
      seat: slot('Stool', 'leather', '#1f2224'),
    },
  },
  {
    id: 'treadmill',
    name: 'Treadmill',
    category: 'Hobbies',
    keywords: 'gym fitness running exercise',
    size: [0.8, 1.75, 1.35],
    build: (w, d, h) => [
      box('body', [0, 0.04, 0.05], [w, 0.14, d - 0.12], { round: 0.02 }),
      box('belt', [0, 0.18, 0.1], [w * 0.66, 0.006, d - 0.34]),
      box('body', [0, 0.06, -d / 2 + 0.22], [w * 0.84, 0.22, 0.34], { round: 0.05 }),
      ...SIDES.flatMap((k) => [
        rod(
          'metal',
          [k * (w / 2 - 0.04), 0.1, -d * 0.3],
          [k * (w / 2 - 0.06), h * 0.86, -d * 0.4],
          0.06,
        ),
        rod(
          'metal',
          [k * (w / 2 - 0.06), h * 0.72, -d * 0.4],
          [k * (w / 2 - 0.06), h * 0.7, -d * 0.1],
          0.045,
        ),
      ]),
      box('body', [0, h * 0.74, -d * 0.4], [w - 0.06, 0.1, 0.18], { round: 0.03 }),
      box('screen', [0, h * 0.8, -d * 0.42], [w * 0.55, h * 0.2, 0.03], {
        turn: [-0.3, 0, 0],
        round: 0.01,
      }),
      ...legs('belt', w - 0.06, d - 0.3, 0.05, 0.06),
    ],
    slots: {
      body: slot('Body', 'lacquer', '#3a3d40'),
      belt: slot('Belt', 'paint', '#1f2224'),
      metal: slot('Frame', 'steel'),
      screen: SCREEN,
    },
  },
  {
    id: 'exercise-bike',
    name: 'Exercise bike',
    category: 'Hobbies',
    keywords: 'gym fitness spinning cycling',
    size: [0.52, 1.1, 1.15],
    build: (w, d, h) => [
      ...SIDES.map((k) =>
        rod('frame', [-w / 2, 0.03, k * (d / 2 - 0.05)], [w / 2, 0.03, k * (d / 2 - 0.05)], 0.055),
      ),
      rod('frame', [0, 0.05, -d / 2 + 0.05], [0, h * 0.34, -0.02], 0.055),
      rod('frame', [0, 0.05, d / 2 - 0.05], [0, h * 0.34, -0.02], 0.055),
      disc('wheel', [0, 0, 0], [h * 0.4, 0.045, h * 0.4], {
        at: [0, h * 0.27, d * 0.26],
        turn: [0, 0, Math.PI / 2],
      }),
      ring('frame', [0, h * 0.27, d * 0.26], h * 0.4, 0.05, { turn: [0, 0, Math.PI / 2] }),
      rod('frame', [0, h * 0.3, -0.04], [0, h * 0.78, -d * 0.27], 0.045),
      box('seat', [0, h * 0.77, -d * 0.27], [0.2, 0.06, 0.27], { round: 0.028 }),
      rod('frame', [0, h * 0.34, d * 0.1], [0, h * 0.86, d * 0.24], 0.045),
      rod('seat', [-w * 0.42, h * 0.9, d * 0.26], [w * 0.42, h * 0.9, d * 0.26], 0.032),
      ...SIDES.map((k) =>
        rod('seat', [k * w * 0.42, h * 0.9, d * 0.26], [k * w * 0.42, h * 0.95, d * 0.4], 0.032),
      ),
      box('screen', [0, h * 0.9, d * 0.25], [0.24, h * 0.1, 0.02], { turn: [-0.3, 0, 0] }),
      ...SIDES.flatMap((k) => [
        rod('wheel', [k * 0.06, h * 0.3, -0.02], [k * 0.1, h * 0.3 - k * 0.12, 0.06 * k], 0.025),
        box('seat', [k * 0.16, h * 0.29 - k * 0.12, 0.06 * k], [0.1, 0.02, 0.07]),
      ]),
    ],
    slots: {
      frame: slot('Frame', 'lacquer', '#2c2f31'),
      wheel: slot('Flywheel', 'steel'),
      seat: slot('Saddle and grips', 'lacquer', '#1f2224'),
      screen: slot('Screen', 'glow', '#a9c6d2'),
    },
  },
  {
    id: 'dumbbell-rack',
    name: 'Dumbbell rack',
    category: 'Hobbies',
    keywords: 'gym fitness weights',
    size: [1.1, 0.5, 0.8],
    againstWall: true,
    build: (w, d, h) => [
      ...SIDES.flatMap((k) => [
        box('frame', [k * (w / 2 - 0.025), 0, 0], [0.05, 0.05, d]),
        rod(
          'frame',
          [k * (w / 2 - 0.025), 0.03, d * 0.3],
          [k * (w / 2 - 0.025), h, -d * 0.36],
          0.05,
        ),
      ]),
      ...[
        [0.3, 0.12],
        [0.62, -0.06],
        [0.93, -0.24],
      ].flatMap(([y, z], r) => [
        ...SIDES.map((k) =>
          rod(
            'frame',
            [-w / 2 + 0.03, h * y! - 0.05, z! * d + k * 0.06],
            [w / 2 - 0.03, h * y! - 0.05, z! * d + k * 0.06],
            0.025,
          ),
        ),
        ...spread(5, w - 0.12).flatMap(({ x }) => {
          const s = 0.15 - r * 0.02;
          return [
            rod('metal', [x, h * y! + 0.02, z! * d - 0.1], [x, h * y! + 0.02, z! * d + 0.1], 0.028),
            ...SIDES.map((k) =>
              rod(
                'weights',
                [x, h * y! + 0.02, z! * d + k * 0.05],
                [x, h * y! + 0.02, z! * d + k * 0.13],
                s,
              ),
            ),
          ];
        }),
      ]),
    ],
    slots: {
      frame: black('Rack'),
      weights: slot('Weights', 'paint', '#33373a'),
      metal: slot('Grips', 'steel'),
    },
  },
  {
    id: 'yoga-mat',
    name: 'Yoga mat',
    category: 'Hobbies',
    keywords: 'gym fitness exercise',
    size: [1.8, 0.65, 0.07],
    passable: true,
    build: (w, d, h) => [
      box('mat', [0.03, 0, 0], [w - 0.06, 0.008, d]),
      rod('mat', [-w / 2 + h / 2, h / 2, -d / 2], [-w / 2 + h / 2, h / 2, d / 2], h),
    ],
    slots: { mat: slot('Mat', 'paint', '#9a8fb0') },
  },
  {
    id: 'pool-table',
    name: 'Pool table',
    category: 'Hobbies',
    keywords: 'billiards snooker games',
    size: [2.4, 1.35, 0.82],
    build: (w, d, h) => [
      ...SIDES.flatMap((i) =>
        SIDES.map((j) =>
          tube('body', [i * (w / 2 - 0.2), 0, j * (d / 2 - 0.2)], 0.13, h - 0.22, { taper: 1.3 }),
        ),
      ),
      box('body', [0, h - 0.24, 0], [w - 0.06, 0.18, d - 0.06], { round: 0.02 }),
      box('cloth', [0, h - 0.06, 0], [w - 0.16, 0.02, d - 0.16]),
      ...SIDES.flatMap((k) => [
        box('body', [0, h - 0.07, k * (d / 2 - 0.06)], [w, 0.07, 0.12], { round: 0.02 }),
        box('body', [k * (w / 2 - 0.06), h - 0.07, 0], [0.12, 0.07, d], { round: 0.02 }),
        box('cloth', [0, h - 0.045, k * (d / 2 - 0.14)], [w - 0.28, 0.035, 0.05], { round: 0.01 }),
        box('cloth', [k * (w / 2 - 0.14), h - 0.045, 0], [0.05, 0.035, d - 0.28], { round: 0.01 }),
      ]),
      ...[-1, 0, 1].flatMap((i) =>
        SIDES.map((j) =>
          disc('pockets', [i * (w / 2 - 0.12), h - 0.038, j * (d / 2 - 0.12)], [0.11, 0.041, 0.11]),
        ),
      ),
      ...[0, 1, 2, 3].flatMap((r) =>
        Array.from({ length: r + 1 }, (_, i) =>
          ball(
            (r + i) % 2 ? 'balls' : 'balls2',
            [w * 0.2 + r * 0.052, h - 0.012, (i - r / 2) * 0.06],
            [0.057, 0.057, 0.057],
          ),
        ),
      ),
      ball('white', [-w * 0.24, h - 0.012, 0], [0.057, 0.057, 0.057]),
      rod('cue', [-w * 0.32, h - 0.005, 0.1], [w * 0.22, h + 0.01, 0.42 * d * 0.5], 0.018),
    ],
    slots: {
      body: slot('Frame', 'walnut'),
      cloth: slot('Cloth', 'wool', '#3f6b52'),
      pockets: slot('Pockets', 'lacquer', '#1f2224'),
      balls: slot('Balls', 'lacquer', '#b23a2e'),
      balls2: slot('Other balls', 'lacquer', '#e0b13c'),
      white: slot('Cue ball', 'lacquer', '#fbfaf7'),
      cue: slot('Cue', 'ash'),
    },
  },
  {
    id: 'table-tennis',
    name: 'Table tennis table',
    category: 'Hobbies',
    keywords: 'ping pong games',
    size: [2.74, 1.52, 0.91],
    build: (w, d, h) => {
      const top = h * 0.835;
      return [
        ...spread(2, w, 0.01).flatMap(({ x, width }) => [
          box('top', [x, top - 0.025, 0], [width, 0.025, d]),
          ...SIDES.map((k) => box('lines', [x, top, k * (d / 2 - 0.01)], [width, 0.002, 0.02])),
          box('lines', [x, top, 0], [width, 0.002, 0.006]),
          ...legs('frame', width * 0.7, d * 0.8, top - 0.02, 0.045).map((p) => ({
            ...p,
            at: [p.at[0] + x, p.at[1], p.at[2]] as Part['at'],
          })),
        ]),
        ...SIDES.map((k) => box('lines', [k * (w / 2 - 0.01), top, 0], [0.02, 0.002, d])),
        box('net', [0, top, 0], [0.006, h - top, d * 1.04]),
        ...SIDES.map((k) =>
          box('frame', [0, top - 0.04, k * d * 0.52], [0.02, h - top + 0.04, 0.02]),
        ),
        ...SIDES.flatMap((k) => [
          disc('bats', [k * w * 0.36, top + 0.003, k * d * 0.16], [0.15, 0.014, 0.16]),
          box('lines', [k * w * 0.36 + k * 0.1, top + 0.003, k * d * 0.16], [0.1, 0.018, 0.026]),
        ]),
      ];
    },
    slots: {
      top: slot('Top', 'paint', '#2f5570'),
      lines: slot('Lines', 'paint', '#f2efe9'),
      frame: slot('Frame', 'steel'),
      net: slot('Net', 'linen', '#4a4744'),
      bats: slot('Bats', 'paint', '#a33c30'),
    },
  },
  {
    id: 'easel',
    name: "Painter's easel",
    category: 'Hobbies',
    keywords: 'art painting studio',
    size: [0.7, 0.7, 1.75],
    build: (w, d, h) => {
      const lean: Part['turn'] = [-0.18, 0, 0];
      /** A point on the front of the canvas, from its middle. */
      const on = (x: number, y: number): [number, number, number] => [
        x,
        h * 0.61 + y,
        d * 0.16 + 0.015 - y * 0.18,
      ];
      return [
        ...SIDES.map((k) =>
          rod(
            'frame',
            [k * (w / 2 - 0.02), 0, d / 2 - 0.04],
            [k * 0.04, h * 0.98, -d * 0.06],
            0.035,
          ),
        ),
        rod('frame', [0, 0, -d / 2 + 0.02], [0, h * 0.94, -d * 0.06], 0.035),
        rod('frame', [0, h * 0.2, d * 0.36], [0, h, -d * 0.02], 0.04),
        box('frame', [0, h * 0.38, d * 0.3], [w * 0.8, 0.035, 0.07]),
        box('canvas', [0, h * 0.4, d * 0.16], [w * 0.92, h * 0.42, 0.025], { turn: lean }),
        box('paint', [0, 0, 0], [w * 0.8, h * 0.13, 0.004], { turn: lean, at: on(0, -h * 0.12) }),
        ball('paint2', on(w * 0.14, h * 0.07), [w * 0.22, w * 0.22, 0.006], { turn: lean }),
      ];
    },
    slots: {
      frame: slot('Easel', 'ash'),
      canvas: slot('Canvas', 'linen', '#fbfaf7'),
      paint: slot('Sea', 'paint', '#4f7686'),
      paint2: slot('Sun', 'paint', '#e3a77f'),
    },
  },
  {
    id: 'bicycle',
    name: 'Bicycle',
    category: 'Hobbies',
    keywords: 'bike cycling',
    size: [0.48, 1.7, 1.05],
    build: (w, d, h) => {
      const r = 0.66 * Math.min(1, h / 1.05);
      const back = -d / 2 + r / 2;
      const front = d / 2 - r / 2;
      const y = r / 2;
      return [
        ...wheel('tyres', 0, y, back, r),
        ...wheel('tyres', 0, y, front, r),
        rod('frame', [0, y, back], [0, y - 0.02, -0.06], 0.02),
        rod('frame', [0, y, back], [0, h * 0.72, -d * 0.16], 0.02),
        rod('frame', [0, y - 0.02, -0.06], [0, h * 0.84, -d * 0.19], 0.034),
        rod('frame', [0, y - 0.02, -0.06], [0, h * 0.68, front - 0.17], 0.04),
        rod('frame', [0, h * 0.74, -d * 0.16], [0, h * 0.76, front - 0.2], 0.034),
        rod('frame', [0, h * 0.84, front - 0.2], [0, y, front], 0.032),
        box('leather', [0, h * 0.84, -d * 0.2], [0.14, 0.05, 0.26], { round: 0.024 }),
        rod('metal', [0, h * 0.82, front - 0.2], [0, h * 0.94, front - 0.22], 0.028),
        rod(
          'metal',
          [-w / 2 + 0.02, h * 0.96, front - 0.26],
          [w / 2 - 0.02, h * 0.96, front - 0.26],
          0.024,
        ),
        ...SIDES.map((k) =>
          rod(
            'leather',
            [k * (w / 2 - 0.02), h * 0.96, front - 0.26],
            [k * (w / 2 - 0.05), h * 0.95, front - 0.38],
            0.032,
          ),
        ),
        disc('metal', [0, 0, 0], [0.18, 0.012, 0.18], {
          at: [0.05, y - 0.02, -0.06],
          turn: [0, 0, Math.PI / 2],
        }),
        ...SIDES.flatMap((k) => [
          rod(
            'metal',
            [k * 0.06, y - 0.02, -0.06],
            [k * 0.08, y - 0.02 - k * 0.14, -0.06 + k * 0.08],
            0.018,
          ),
          box('leather', [k * 0.13, y - 0.03 - k * 0.14, -0.06 + k * 0.08], [0.1, 0.02, 0.07]),
        ]),
      ];
    },
    slots: {
      frame: slot('Frame', 'lacquer', '#4f7686'),
      tyres: slot('Tyres', 'paint', '#26292c'),
      metal: slot('Metal', 'steel'),
      leather: slot('Saddle and grips', 'leather'),
    },
  },
  {
    id: 'aquarium',
    name: 'Aquarium',
    category: 'Hobbies',
    keywords: 'fish tank pet',
    size: [1, 0.42, 1.25],
    againstWall: true,
    build: (w, d, h) => {
      const base = h * 0.58;
      return [
        ...cabinet({ rows: 1, each: 0.5, handles: 'none' })(w, d, base),
        box('sand', [0, base, 0], [w - 0.03, 0.05, d - 0.03]),
        box('water', [0, base + 0.05, 0], [w - 0.03, h - base - 0.13, d - 0.03]),
        box('glass', [0, base, 0], [w, h - base - 0.03, d]),
        box('body', [0, h - 0.03, 0], [w, 0.03, d]),
        ...[-0.36, -0.28, 0.3, 0.38].map((x, i) =>
          ball(
            'weed',
            [x * w, base + 0.16, -0.05 + (i % 2) * 0.08],
            [0.04, 0.24 + (i % 2) * 0.06, 0.03],
          ),
        ),
        ball('sand', [0.05, base + 0.07, 0], [0.24, 0.14, 0.16]),
        ...[
          [-0.12, 0.28, 0.08],
          [0.16, 0.2, 0.05],
          [0.04, 0.36, -0.05],
          [-0.26, 0.4, 0.02],
        ].flatMap(([x, y, z], i) => [
          ball('fish', [x! * w, base + y! * (h - base) * 1.4, z!], [0.085, 0.045, 0.022]),
          box(
            'fish',
            [x! * w - (i % 2 ? 1 : -1) * 0.05, base + y! * (h - base) * 1.4 - 0.018, z!],
            [0.03, 0.036, 0.006],
          ),
        ]),
      ];
    },
    slots: {
      body: slot('Cabinet', 'walnut'),
      fronts: slot('Doors', 'walnut'),
      glass: slot('Glass', 'glass'),
      water: slot('Water', 'glass', '#7cc0cf'),
      sand: slot('Sand', 'concrete', '#dcc9a3'),
      weed: slot('Plants', 'paint', '#5e8a58'),
      fish: slot('Fish', 'lacquer', '#e07b39'),
    },
  },
  {
    id: 'dog-bed',
    name: 'Dog bed',
    category: 'Hobbies',
    keywords: 'pet cat basket',
    size: [0.85, 0.65, 0.22],
    build: (w, d, h) => [
      { ...ring('fabric', [0, h * 0.5, 0], w, h), size: [w, h, d] },
      disc('cushion', [0, 0.01, 0], [w * 0.8, h * 0.4, d * 0.8]),
      ball('cushion', [0, h * 0.38, 0], [w * 0.66, h * 0.36, d * 0.62]),
      box('bone', [w * 0.1, h * 0.52, d * 0.06], [0.14, 0.028, 0.03], {
        round: 0.012,
        turn: [0, 0.5, 0],
      }),
    ],
    slots: {
      fabric: slot('Edge', 'wool', '#8b857b'),
      cushion: slot('Cushion', 'wool', '#dcd3c3'),
      bone: slot('Toy', 'lacquer', '#f2efe9'),
    },
  },
  {
    id: 'cat-tree',
    name: 'Cat tree',
    category: 'Hobbies',
    keywords: 'pet scratching post',
    size: [0.6, 0.5, 1.45],
    build: (w, d, h) => [
      box('plush', [0, 0, 0], [w, 0.05, d], { round: 0.015 }),
      tube('rope', [-w * 0.28, 0.05, -d * 0.2], 0.09, h * 0.92 - 0.05),
      tube('rope', [w * 0.28, 0.05, d * 0.15], 0.09, h * 0.5 - 0.05),
      box('plush', [w * 0.12, h * 0.5, d * 0.08], [w * 0.7, 0.05, d * 0.76], { round: 0.02 }),
      box('plush', [w * 0.14, h * 0.5 + 0.05, -d * 0.04], [w * 0.52, h * 0.2, d * 0.56], {
        round: 0.03,
      }),
      disc('hole', [w * 0.14, h * 0.63, d * 0.24], [0.15, 0.012, 0.15], { turn: FACING }),
      disc('plush', [-w * 0.2, h * 0.92, -d * 0.16], [w * 0.58, 0.04, d * 0.66]),
      ring('plush', [-w * 0.2, h * 0.965, -d * 0.16], w * 0.58, 0.07),
      ball('hole', [-w * 0.06, h * 0.8, d * 0.1], [0.05, 0.05, 0.05]),
    ],
    slots: {
      plush: slot('Plush', 'wool', '#dcd3c3'),
      rope: slot('Posts', 'rattan'),
      hole: slot('Hole and ball', 'paint', '#4a4744'),
    },
  },
];
