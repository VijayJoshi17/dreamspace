import { cabinet, mirror, picture, shelf, vase } from '../builders';
import {
  FACING,
  type ItemType,
  type Part,
  SIDES,
  type Slot,
  ball,
  box,
  disc,
  ring,
  rod,
  slot,
  spread,
  tube,
} from '../parts';

const frame = (
  x: number,
  y: number,
  w: number,
  h: number,
  d: number,
  art: (x: number, y: number, w: number, h: number, z: number) => Part[],
): Part[] => [
  box('frame', [x, y, 0], [w, h, d], { round: 0.003 }),
  box('mount', [x, y + 0.018, d / 2 - 0.001], [w - 0.036, h - 0.036, 0.004]),
  ...art(x, y + h / 2, w - 0.036, h - 0.036, d / 2 + 0.002),
];
const flat = (
  slot: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  extra: Partial<Part> = {},
): Part => ball(slot, [x, y, z], [w, h, 0.004], extra);

/** Prints drawn from a few simple shapes. */
const prints = {
  hills: (x: number, y: number, w: number, h: number, z: number): Part[] => [
    box('art', [x, y - h * 0.38, z], [w * 0.8, h * 0.76, 0.003]),
    disc('art2', [x + w * 0.14, y + h * 0.14, z + 0.002], [w * 0.26, 0.002, w * 0.26], {
      turn: FACING,
      at: [x + w * 0.14, y + h * 0.14, z + 0.002],
    }),
    box('art3', [x, y - h * 0.38, z + 0.003], [w * 0.8, h * 0.24, 0.003]),
    flat('art3', x - w * 0.14, y - h * 0.14, z + 0.003, w * 0.5, h * 0.22),
    flat('art3', x + w * 0.2, y - h * 0.15, z + 0.003, w * 0.38, h * 0.14),
  ],
  leaf: (x: number, y: number, w: number, h: number, z: number): Part[] => [
    box('art3', [x, y - h * 0.34, z], [0.006, h * 0.68, 0.003]),
    ...[-0.2, -0.06, 0.08, 0.2].flatMap((t, i) =>
      SIDES.map((k) =>
        flat('art3', x + k * w * 0.15, y + h * t, z + 0.002, w * (0.34 - i * 0.04), h * 0.1, {
          turn: [0, 0, k * 0.6],
        }),
      ),
    ),
    flat('art3', x, y + h * 0.33, z + 0.002, w * 0.1, h * 0.16),
  ],
  shapes: (x: number, y: number, w: number, h: number, z: number): Part[] => [
    flat('art', x - w * 0.1, y + h * 0.12, z, w * 0.5, h * 0.4),
    flat('art2', x + w * 0.16, y - h * 0.08, z + 0.002, w * 0.38, h * 0.44, { turn: [0, 0, 0.5] }),
    box('art3', [x - w * 0.28, y - h * 0.34, z + 0.002], [w * 0.5, h * 0.12, 0.003]),
  ],
};
const ART: Record<string, Slot> = {
  frame: slot('Frame', 'oak'),
  mount: slot('Mount', 'paint', '#f7f5f0'),
  art: slot('Main colour', 'paint', '#f3dcc6'),
  art2: slot('Second colour', 'paint', '#b8653f'),
  art3: slot('Third colour', 'paint', '#3f5d4c'),
};
const LEAF = { frame: ART.frame!, mount: ART.mount!, art3: slot('Leaf', 'paint', '#3f5d4c') };
const hung = { mount: 'wall', passable: true } as const;

/** A frame with a picture of the user, with a mount around it or not. */
const photo = (w: number, d: number, h: number, edge: number, mount: number): Part[] => {
  // Small frames have narrower edges.
  const e = Math.min(edge, w * 0.12, h * 0.12);
  const m = Math.min(mount, w * 0.15, h * 0.15);
  const inside = (slot: string, by: number, z: number) =>
    box(slot, [0, by, z], [w - by * 2, h - by * 2, 0.002]);
  return [
    box('frame', [0, 0, -0.001], [w, h, d - 0.002], { round: 0.003 }),
    ...(m ? [inside('mount', e, d / 2 - 0.002)] : []),
    inside('photo', e + m, d / 2 - 0.001),
  ];
};
const PHOTO = slot('Picture', 'paint', '#7f9ea3');

export const DECOR: ItemType[] = [
  {
    id: 'photo-wall',
    name: 'Your picture, framed',
    category: 'Decor',
    keywords: 'photo own art gallery family print',
    size: [0.5, 0.025, 0.4],
    ...hung,
    elevation: 1.4,
    build: (w, d, h) => photo(w, d, h, 0.015, 0.05),
    slots: {
      frame: slot('Frame', 'steel', '#2c2f31'),
      mount: slot('Mount', 'paint', '#f7f5f0'),
      photo: PHOTO,
    },
  },
  {
    id: 'photo-poster',
    name: 'Your picture, poster',
    category: 'Decor',
    keywords: 'photo own art print',
    size: [0.7, 0.02, 1],
    ...hung,
    elevation: 1,
    build: (w, d, h) => photo(w, d, h, 0.012, 0),
    slots: { frame: slot('Frame', 'oak'), photo: PHOTO },
  },
  {
    id: 'photo-canvas',
    name: 'Your picture, canvas',
    category: 'Decor',
    keywords: 'photo own art painting print',
    size: [1.2, 0.035, 0.8],
    ...hung,
    elevation: 1.2,
    build: (w, d, h) => [
      box('edge', [0, 0, -0.001], [w, h, d - 0.002]),
      box('photo', [0, 0, d / 2 - 0.001], [w, h, 0.002]),
    ],
    slots: { edge: slot('Edge', 'paint', '#f2f0ea'), photo: PHOTO },
  },
  {
    id: 'picture',
    name: 'Picture',
    category: 'Decor',
    keywords: 'art painting frame',
    size: [0.6, 0.03, 0.8],
    mount: 'wall',
    elevation: 1.2,
    passable: true,
    build: picture,
    slots: {
      frame: slot('Frame', 'oak'),
      mount: slot('Mount', 'paint', '#f7f5f0'),
      art: slot('Background', 'paint', '#31505a'),
      art2: slot('Motif', 'paint', '#e08a4f'),
    },
  },
  {
    id: 'mirror',
    name: 'Round mirror',
    category: 'Decor',
    size: [0.7, 0.03, 0.7],
    mount: 'wall',
    elevation: 1.2,
    passable: true,
    build: mirror,
    slots: { frame: slot('Frame', 'brass'), glass: slot('Glass', 'mirror') },
  },
  {
    id: 'wall-shelf',
    name: 'Wall shelf',
    category: 'Decor',
    size: [0.9, 0.24, 0.035],
    mount: 'wall',
    elevation: 1.5,
    surface: true,
    build: shelf,
    slots: { body: slot('Shelf', 'oak') },
  },
  {
    id: 'vase',
    name: 'Vase',
    category: 'Decor',
    size: [0.2, 0.2, 0.36],
    tabletop: true,
    build: vase,
    slots: { body: slot('Body', 'lacquer', '#c9774e') },
  },
  {
    id: 'landscape',
    name: 'Landscape print',
    category: 'Decor',
    keywords: 'picture art painting frame hills',
    size: [1, 0.03, 0.7],
    ...hung,
    elevation: 1.25,
    build: (w, d, h) => frame(0, 0, w, h, d, prints.hills),
    slots: ART,
  },
  {
    id: 'botanical',
    name: 'Botanical print',
    category: 'Decor',
    keywords: 'picture art frame leaf plant',
    size: [0.5, 0.03, 0.7],
    ...hung,
    elevation: 1.25,
    build: (w, d, h) => frame(0, 0, w, h, d, prints.leaf),
    slots: LEAF,
  },
  {
    id: 'abstract',
    name: 'Abstract print',
    category: 'Decor',
    keywords: 'picture art frame modern',
    size: [0.7, 0.03, 0.9],
    ...hung,
    elevation: 1.15,
    build: (w, d, h) => frame(0, 0, w, h, d, prints.shapes),
    slots: {
      ...ART,
      frame: slot('Frame', 'lacquer', '#26292c'),
      art: slot('Main colour', 'paint', '#8fb0bb'),
      art2: slot('Second colour', 'paint', '#e8c96b'),
      art3: slot('Third colour', 'paint', '#2d4654'),
    },
  },
  {
    id: 'triptych',
    name: 'Set of three prints',
    category: 'Decor',
    keywords: 'picture art frame triptych',
    size: [1.6, 0.03, 0.7],
    ...hung,
    elevation: 1.25,
    build: (w, d, h) =>
      spread(3, w, 0.08).flatMap(({ x, width }, i) =>
        frame(x, 0, width, h, d, [prints.leaf, prints.hills, prints.shapes][i]!),
      ),
    slots: ART,
  },
  {
    id: 'gallery-wall',
    name: 'Gallery wall',
    category: 'Decor',
    keywords: 'pictures art frames photos collage',
    size: [1.8, 0.03, 1.2],
    ...hung,
    elevation: 1.05,
    build: (w, d, h) =>
      (
        [
          [-0.5, 0.42, 0.3, 0.58, 'shapes'],
          [-0.17, 0.62, 0.3, 0.38, 'hills'],
          [0.16, 0.5, 0.2, 0.5, 'leaf'],
          [-0.5, 0, 0.3, 0.38, 'hills'],
          [-0.17, 0, 0.2, 0.58, 'leaf'],
          [0.06, 0, 0.3, 0.46, 'shapes'],
          [0.39, 0.16, 0.11, 0.3, 'leaf'],
          [0.39, 0.5, 0.11, 0.3, 'shapes'],
        ] as const
      ).flatMap(([x, y, a, b, art]) => frame((x + a / 2) * w, y * h, a * w, b * h, d, prints[art])),
    slots: ART,
  },
  {
    id: 'photo-frame',
    name: 'Your picture, for a table',
    category: 'Decor',
    keywords: 'photo frame standing own family',
    size: [0.18, 0.1, 0.23],
    tabletop: true,
    passable: true,
    build: (w, d, h) => {
      const turn: Part['turn'] = [-0.2, 0, 0];
      return [
        box('frame', [0, 0, 0.01], [w, h, 0.014], { turn }),
        box('photo', [0, 0.022, 0.018], [w - 0.04, h - 0.044, 0.004], { turn }),
        box('frame', [0, 0, -d * 0.3], [0.03, h * 0.7, 0.008], { turn: [0.2, 0, 0] }),
      ];
    },
    slots: { frame: slot('Frame', 'brass'), photo: slot('Photo', 'paint', '#b9b2a5') },
  },
  {
    id: 'wall-clock',
    name: 'Wall clock',
    category: 'Decor',
    keywords: 'time',
    size: [0.4, 0.05, 0.4],
    ...hung,
    elevation: 1.75,
    build: (w, d, h) => {
      const c: [number, number, number] = [0, h / 2, 0];
      return [
        disc('frame', c, [w, d * 0.8, h], { at: [0, h / 2, -d * 0.1], turn: FACING }),
        disc('face', c, [w - 0.03, 0.008, h - 0.03], { at: [0, h / 2, d * 0.3], turn: FACING }),
        ...Array.from({ length: 12 }, (_, i) => {
          const a = (i * Math.PI) / 6;
          return box(
            'hands',
            [Math.sin(a) * w * 0.4, h / 2 + Math.cos(a) * h * 0.4 - 0.012, d * 0.38],
            [0.007, i % 3 ? 0.018 : 0.032, 0.003],
            { turn: [0, 0, -a] },
          );
        }),
        rod('hands', [0, h / 2, d * 0.42], [-w * 0.18, h / 2 + h * 0.12, d * 0.42], 0.011),
        rod('hands', [0, h / 2, d * 0.42], [w * 0.19, h / 2 + h * 0.25, d * 0.42], 0.008),
        ball('hands', [0, h / 2, d * 0.42], [0.02, 0.02, 0.01]),
      ];
    },
    slots: {
      frame: slot('Frame', 'walnut'),
      face: slot('Face', 'paint', '#fbfaf7'),
      hands: slot('Hands', 'lacquer', '#1f2224'),
    },
  },
  {
    id: 'arched-mirror',
    name: 'Arched mirror',
    category: 'Decor',
    keywords: 'wall',
    size: [0.6, 0.04, 1.1],
    ...hung,
    elevation: 0.95,
    build: (w, d, h) =>
      [
        ['frame', 0, 0],
        ['glass', 0.02, 0.004],
      ].flatMap(([s, inset, z]) => {
        const i = inset as number;
        const r = w - i * 2;
        return [
          box(s as string, [0, i, z as number], [r, h - w / 2 - i, d]),
          disc(s as string, [0, 0, 0], [r, d, r], {
            at: [0, h - w / 2, z as number],
            turn: FACING,
          }),
        ];
      }),
    slots: { frame: slot('Frame', 'brass'), glass: slot('Glass', 'mirror') },
  },
  {
    id: 'floor-mirror',
    name: 'Full-length mirror',
    category: 'Decor',
    keywords: 'standing leaning dressing',
    size: [0.65, 0.3, 1.75],
    againstWall: true,
    build: (w, d, h) => {
      const a = Math.atan2(d - 0.06, h);
      const turn: Part['turn'] = [-a, 0, 0];
      const long = h / Math.cos(a) - 0.01;
      return [
        box('frame', [0, (h - long) / 2, 0], [w, long, 0.035], { turn, round: 0.01 }),
        box('glass', [0, (h - long) / 2 + 0.04, 0.004], [w - 0.07, long - 0.08, 0.035], { turn }),
      ];
    },
    slots: { frame: slot('Frame', 'oak'), glass: slot('Glass', 'mirror') },
  },
  {
    id: 'sunburst-mirror',
    name: 'Sunburst mirror',
    category: 'Decor',
    keywords: 'wall gold star',
    size: [0.8, 0.03, 0.8],
    ...hung,
    elevation: 1.3,
    build: (w, d, h) => [
      ...Array.from({ length: 24 }, (_, i) => {
        const a = (i * Math.PI) / 12;
        const r = i % 2 ? 0.4 : 0.49;
        return rod(
          'frame',
          [Math.sin(a) * w * 0.2, h / 2 + Math.cos(a) * h * 0.2, 0],
          [Math.sin(a) * w * r, h / 2 + Math.cos(a) * h * r, 0],
          0.012,
        );
      }),
      disc('frame', [0, 0, 0], [w * 0.5, d, h * 0.5], { at: [0, h / 2, 0], turn: FACING }),
      disc('glass', [0, 0, 0], [w * 0.44, d, h * 0.44], { at: [0, h / 2, 0.004], turn: FACING }),
    ],
    slots: { frame: slot('Rays', 'brass'), glass: slot('Glass', 'mirror') },
  },
  {
    id: 'macrame',
    name: 'Macramé hanging',
    category: 'Decor',
    keywords: 'wall textile boho',
    size: [0.6, 0.04, 0.95],
    ...hung,
    elevation: 1.05,
    build: (w, _d, h) => [
      rod('rod', [-w / 2, h * 0.94, 0], [w / 2, h * 0.94, 0], 0.022),
      ...SIDES.map((k) => rod('cotton', [k * w * 0.42, h * 0.94, 0], [0, h, 0], 0.006)),
      ...spread(17, w * 0.84).map(({ x }, i) => {
        const deep = 0.38 + (1 - Math.abs(i - 8) / 8) * 0.48;
        return rod('cotton', [x, h * 0.94, 0], [x, h * (0.94 - deep), 0], w * 0.034);
      }),
      ...[0, 1, 2].flatMap((r) =>
        spread(4 - r, w * 0.6 * (1 - r * 0.25), 0).map(({ x }) =>
          ball('cotton', [x, h * (0.76 - r * 0.12), 0.012], [w * 0.1, h * 0.06, 0.022]),
        ),
      ),
    ],
    slots: { cotton: slot('Cotton', 'linen', '#efe6d4'), rod: slot('Rod', 'oak') },
  },
  {
    id: 'wreath',
    name: 'Wreath',
    category: 'Decor',
    keywords: 'wall door christmas leaves',
    size: [0.42, 0.09, 0.42],
    ...hung,
    elevation: 1.45,
    build: (w, d, h) => [
      ring('leaves', [0, h / 2, 0], w * 0.84, d * 0.5, { turn: FACING }),
      ...Array.from({ length: 26 }, (_, i) => {
        const a = (i * Math.PI) / 13;
        const r = i % 2 ? 0.4 : 0.34;
        return ball(
          'leaves',
          [Math.sin(a) * w * r, h / 2 + Math.cos(a) * h * r, (i % 3) * 0.012],
          [0.035, 0.09, 0.02],
          { turn: [0.2, 0, -a + (i % 2 ? 0.9 : -0.9)] },
        );
      }),
      ...[0, 1, 2, 3, 4, 5, 6].map((i) => {
        const a = i * 0.9 + 0.3;
        return ball(
          'berries',
          [Math.sin(a) * w * 0.37, h / 2 + Math.cos(a) * h * 0.37, d * 0.38],
          [0.022, 0.022, 0.022],
        );
      }),
    ],
    slots: {
      leaves: slot('Leaves', 'paint', '#5c7a5e'),
      berries: slot('Berries', 'lacquer', '#a33c30'),
    },
  },
  {
    id: 'flowers',
    name: 'Vase of flowers',
    category: 'Decor',
    keywords: 'bouquet tulips',
    size: [0.28, 0.28, 0.45],
    tabletop: true,
    build: (w, d, h) => [
      disc('vase', [0, 0, 0], [w * 0.34, h * 0.36, d * 0.34], { taper: 0.8 }),
      ring('vase', [0, h * 0.36, 0], w * 0.3, 0.014),
      ...Array.from({ length: 9 }, (_, i) => {
        const a = i * 2.4;
        const r = 0.1 + (i % 3) * 0.14;
        const y = h * (0.9 - (i % 3) * 0.09);
        const p: [number, number, number] = [Math.sin(a) * w * r, y, Math.cos(a) * d * r];
        return [
          rod('stems', [0, h * 0.3, 0], p, 0.006),
          ball(i % 2 ? 'petals' : 'petals2', p, [0.055, 0.065, 0.055]),
          ball('stems', [p[0] * 0.7, h * 0.52, p[2] * 0.7], [0.03, 0.14, 0.008], {
            turn: [r, a, 0],
          }),
        ];
      }).flat(),
    ],
    slots: {
      vase: slot('Vase', 'lacquer', '#dbe5dc'),
      stems: slot('Stems', 'paint', '#5e8a58'),
      petals: slot('Flowers', 'paint', '#e3a77f'),
      petals2: slot('Other flowers', 'paint', '#f0cfcf'),
    },
  },
  {
    id: 'dried-grass',
    name: 'Pampas grass',
    category: 'Decor',
    keywords: 'dried flowers floor vase boho',
    size: [0.5, 0.5, 1.3],
    build: (w, d, h) => [
      disc('vase', [0, 0, 0], [w * 0.36, h * 0.2, d * 0.36], { taper: 1.45 }),
      disc('vase', [0, h * 0.2, 0], [w * 0.52, h * 0.18, d * 0.52], { taper: 0.42 }),
      ...Array.from({ length: 9 }, (_, i) => {
        const a = i * 2.4;
        const r = 0.1 + (i % 3) * 0.09;
        const top: [number, number, number] = [
          Math.sin(a) * w * r,
          h * (0.8 - (i % 3) * 0.05),
          Math.cos(a) * d * r,
        ];
        return [
          rod('stems', [0, h * 0.34, 0], top, 0.006),
          ball('plumes', top, [0.075, h * 0.27, 0.075], { turn: [r * 0.9, a, 0] }),
        ];
      }).flat(),
    ],
    slots: {
      vase: slot('Vase', 'paint', '#dcd3c3'),
      stems: slot('Stems', 'paint', '#b79e6e'),
      plumes: slot('Plumes', 'wool', '#e4d3b4'),
    },
  },
  {
    id: 'candles',
    name: 'Candles',
    category: 'Decor',
    keywords: 'candle light',
    size: [0.26, 0.2, 0.2],
    tabletop: true,
    passable: true,
    light: 1,
    build: (w, d, h) => [
      disc('tray', [0, 0, 0], [w, 0.012, d]),
      ...(
        [
          [-0.24, 0.05, 0.78],
          [0.12, -0.18, 0.55],
          [0.2, 0.2, 0.36],
        ] as const
      ).flatMap(([x, z, t]) => [
        tube('wax', [x * w, 0.012, z * d], 0.062, h * t),
        ball('flame', [x * w, h * t + 0.034, z * d], [0.014, 0.04, 0.014]),
      ]),
    ],
    slots: {
      tray: slot('Tray', 'brass'),
      wax: slot('Wax', 'paint', '#fbf3e0'),
      flame: slot('Flames', 'glow', '#ffb347'),
    },
  },
  {
    id: 'candlesticks',
    name: 'Candlesticks',
    category: 'Decor',
    keywords: 'candle dinner',
    size: [0.28, 0.1, 0.36],
    tabletop: true,
    passable: true,
    build: (w, _d, h) =>
      (
        [
          [-0.36, 0.62],
          [0, 0.45],
          [0.36, 0.3],
        ] as const
      ).flatMap(([x, t]) => [
        tube('metal', [x * w, 0, 0], 0.075, 0.012),
        tube('metal', [x * w, 0, 0], 0.014, h * t),
        tube('metal', [x * w, h * t, 0], 0.03, 0.02),
        tube('wax', [x * w, h * t + 0.01, 0], 0.02, h * 0.36),
      ]),
    slots: { metal: slot('Metal', 'brass'), wax: slot('Candles', 'paint', '#3f5d4c') },
  },
  {
    id: 'book-stack',
    name: 'Stack of books',
    category: 'Decor',
    keywords: 'coffee table',
    size: [0.3, 0.23, 0.13],
    tabletop: true,
    passable: true,
    build: (w, d, h) =>
      ['books', 'books2', 'books3'].flatMap((s, i) => {
        const y = (i * h) / 3;
        const k = 1 - i * 0.07;
        const turn: Part['turn'] = [0, [0, 0.12, -0.08][i]!, 0];
        return [
          box(s, [0, y, 0], [w * k * 0.97, h / 3, d * k * 0.97], { turn }),
          box(
            'pages',
            [0.004, y + h * 0.05, 0.003],
            [w * k * 0.97, h / 3 - h * 0.1, d * k * 0.97],
            { turn },
          ),
        ];
      }),
    slots: {
      books: slot('Bottom book', 'paint', '#2d4654'),
      books2: slot('Middle book', 'paint', '#dcd3c3'),
      books3: slot('Top book', 'paint', '#b8653f'),
      pages: slot('Pages', 'paint', '#fbfaf7'),
    },
  },
  {
    id: 'book-row',
    name: 'Row of books',
    category: 'Decor',
    keywords: 'shelf bookends',
    size: [0.45, 0.17, 0.26],
    tabletop: true,
    passable: true,
    build: (w, d, h) => [
      ...SIDES.map((k) => box('ends', [k * (w / 2 - 0.012), 0, 0], [0.024, h * 0.6, d * 0.8])),
      ...spread(11, w - 0.07, 0.001).map(({ x, width }, i) =>
        box(
          ['books', 'books2', 'books3'][(i * 2) % 3]!,
          [x, 0, 0],
          [width, h * (0.78 + ((i * 5) % 4) * 0.073), d],
        ),
      ),
    ],
    slots: {
      ends: slot('Bookends', 'marble'),
      books: slot('Books', 'paint', '#3d5a66'),
      books2: slot('More books', 'paint', '#b65b3a'),
      books3: slot('Other books', 'paint', '#d9cdb4'),
    },
  },
  {
    id: 'tray',
    name: 'Tray with cups',
    category: 'Decor',
    keywords: 'tea coffee',
    size: [0.42, 0.3, 0.16],
    tabletop: true,
    passable: true,
    build: (w, d, h) => [
      box('tray', [0, 0, 0], [w, 0.012, d], { round: 0.005 }),
      ...SIDES.flatMap((k) => [
        box('tray', [0, 0, k * (d / 2 - 0.006)], [w, 0.035, 0.012]),
        box('tray', [k * (w / 2 - 0.006), 0, 0], [0.012, 0.035, d]),
      ]),
      disc('ware', [-w * 0.2, 0.012, 0], [0.12, h * 0.68, 0.12], { taper: 0.75 }),
      ball('ware', [-w * 0.2, h * 0.79, 0], [0.095, 0.03, 0.095]),
      ball('ware', [-w * 0.2, h * 0.92, 0], [0.022, 0.022, 0.022]),
      rod('ware', [-w * 0.1, h * 0.3, 0], [-w * 0.01, h * 0.64, 0], 0.022),
      ...SIDES.map((k) =>
        disc('ware', [w * 0.24, 0.012, k * d * 0.2], [0.06, 0.06, 0.06], { taper: 1.25 }),
      ),
    ],
    slots: { tray: slot('Tray', 'walnut'), ware: slot('Teapot and cups', 'lacquer', '#f2efe9') },
  },
  {
    id: 'sculpture',
    name: 'Sculpture',
    category: 'Decor',
    keywords: 'art object modern',
    size: [0.3, 0.14, 0.42],
    tabletop: true,
    build: (w, d, h) => [
      box('base', [0, 0, 0], [w * 0.6, h * 0.12, d], { round: 0.004 }),
      ring('body', [-w * 0.08, h * 0.42, 0], h * 0.62, d * 0.42, { turn: FACING }),
      ring('body', [w * 0.14, h * 0.74, 0], h * 0.5, d * 0.36, { turn: [Math.PI / 2, 0.7, 0] }),
    ],
    slots: { body: slot('Body', 'plaster'), base: slot('Base', 'marble') },
  },
  {
    id: 'bust',
    name: 'Bust',
    category: 'Decor',
    keywords: 'sculpture statue head',
    size: [0.3, 0.24, 0.5],
    tabletop: true,
    build: (w, d, h) => [
      box('base', [0, 0, 0], [w * 0.5, h * 0.12, d * 0.7]),
      ball('body', [0, h * 0.3, 0], [w, h * 0.36, d * 0.78]),
      tube('body', [0, h * 0.36, 0], w * 0.36, h * 0.28),
      ball('body', [0, h * 0.77, d * 0.04], [w * 0.5, h * 0.44, d * 0.76]),
      ball('body', [0, h * 0.84, -d * 0.06], [w * 0.57, h * 0.34, d * 0.74]),
      ball('body', [0, h * 0.74, d * 0.42], [0.03, 0.07, 0.04]),
    ],
    slots: { body: slot('Stone', 'plaster', '#ece7dd'), base: slot('Base', 'slate') },
  },
  {
    id: 'globe',
    name: 'Globe',
    category: 'Decor',
    keywords: 'world map office',
    size: [0.32, 0.32, 0.44],
    tabletop: true,
    build: (w, _d, h) => [
      disc('stand', [0, 0, 0], [w * 0.6, 0.025, w * 0.6]),
      tube('stand', [0, 0.02, 0], 0.025, h * 0.2),
      ball('sea', [0, h * 0.58, 0], [w * 0.86, w * 0.86, w * 0.86]),
      ring('stand', [0, h * 0.58, 0], w, 0.014, { turn: [Math.PI / 2, 0, 0] }),
      ...[
        [0.4, 0.5, 0.34, 0.2],
        [0.3, 2.2, 0.26, 0.3],
        [-0.3, 1, 0.2, 0.28],
        [-0.2, 3.6, 0.3, 0.2],
        [0.5, 4.8, 0.36, 0.22],
      ].map(([t, a, x, y]) => {
        const r = w * 0.43 * 0.94;
        return ball(
          'land',
          [
            Math.cos(t!) * Math.sin(a!) * r,
            h * 0.58 + Math.sin(t!) * r,
            Math.cos(t!) * Math.cos(a!) * r,
          ],
          [x! * w, y! * w, 0.03],
          { turn: [-t!, a!, 0] },
        );
      }),
    ],
    slots: {
      sea: slot('Sea', 'lacquer', '#4f7686'),
      land: slot('Land', 'paint', '#d9cdb4'),
      stand: slot('Stand', 'brass'),
    },
  },
  {
    id: 'basket',
    name: 'Woven basket',
    category: 'Decor',
    keywords: 'storage blanket wicker',
    size: [0.45, 0.45, 0.4],
    build: (w, d, h) => [
      disc('basket', [0, 0, 0], [w * 0.78, h * 0.88, d * 0.78], { taper: 1.18 }),
      ring('basket', [0, h * 0.88, 0], w * 0.96, 0.03),
      ...SIDES.map((k) =>
        ring('basket', [k * w * 0.46, h * 0.92, 0], 0.13, 0.018, { turn: [0, 0, Math.PI / 2] }),
      ),
      ball('blanket', [0, h * 0.86, 0], [w * 0.8, h * 0.28, d * 0.8]),
    ],
    slots: { basket: slot('Basket', 'rattan'), blanket: slot('Blanket', 'wool', '#dbe5dc') },
  },
  {
    id: 'coat-rack',
    name: 'Coat stand',
    category: 'Decor',
    keywords: 'hallway entry hooks hat',
    size: [0.5, 0.5, 1.75],
    build: (w, _d, h) => [
      tube('frame', [0, 0, 0], 0.04, h),
      ...[0, 1, 2, 3]
        .map((i) => {
          const a = (i * Math.PI) / 2 + 0.4;
          const [x, z] = [Math.sin(a), Math.cos(a)];
          return [
            rod('frame', [0, h * 0.2, 0], [x * w * 0.46, 0.01, z * w * 0.46], 0.028),
            rod('frame', [0, h * 0.86, 0], [x * w * 0.38, h * 0.95, z * w * 0.38], 0.022),
            ball('frame', [x * w * 0.38, h * 0.95, z * w * 0.38], [0.035, 0.035, 0.035]),
          ];
        })
        .flat(),
      disc('coat', [w * 0.17, h * 0.34, w * 0.14], [w * 0.66, h * 0.55, 0.17], {
        taper: 0.55,
        turn: [0, 0.7, 0],
      }),
      ball('hat', [-w * 0.2, h * 0.96, -w * 0.2], [0.2, 0.13, 0.22]),
      disc('hat', [-w * 0.2, h * 0.93, -w * 0.2], [0.3, 0.012, 0.32]),
    ],
    slots: {
      frame: slot('Stand', 'walnut'),
      coat: slot('Coat', 'wool', '#c79a3b'),
      hat: slot('Hat', 'wool', '#4a4744'),
    },
  },
  {
    id: 'wall-hooks',
    name: 'Coat hooks',
    category: 'Decor',
    keywords: 'hallway entry rail',
    size: [0.9, 0.22, 0.75],
    mount: 'wall',
    elevation: 1.0,
    passable: true,
    build: (w, d, h) => [
      box('board', [0, h * 0.82, -d / 2 + 0.01], [w, h * 0.13, 0.02]),
      ...spread(5, w - 0.1).flatMap(({ x }) => [
        rod('hooks', [x, h * 0.89, -d / 2 + 0.02], [x, h * 0.87, -d / 2 + 0.09], 0.014),
        ball('hooks', [x, h * 0.875, -d / 2 + 0.095], [0.025, 0.025, 0.025]),
      ]),
      disc('coat', [-w * 0.35, 0, -0.01], [w * 0.3, h * 0.87, 0.16], { taper: 0.5 }),
      box('bag', [w * 0.18, h * 0.24, 0], [w * 0.3, h * 0.32, 0.08], { round: 0.02 }),
      ring('bag', [w * 0.18, h * 0.7, -0.01], w * 0.22, 0.012, {
        size: [w * 0.22, 0.012, h * 0.4],
        turn: FACING,
      }),
    ],
    slots: {
      board: slot('Board', 'oak'),
      hooks: slot('Hooks', 'brass'),
      coat: slot('Coat', 'wool', '#4f7686'),
      bag: slot('Bag', 'leather'),
    },
  },
  {
    id: 'shoe-cabinet',
    name: 'Shoe cabinet',
    category: 'Decor',
    keywords: 'hallway entry storage slim',
    size: [0.9, 0.24, 1.05],
    againstWall: true,
    surface: true,
    build: cabinet({ rows: 2, each: 0.9, legs: 0.12 }),
    slots: {
      body: slot('Carcass', 'paint', '#dcd3c3'),
      fronts: slot('Fronts', 'paint', '#dcd3c3'),
      handles: slot('Legs and handles', 'brass'),
    },
  },
  {
    id: 'umbrella-stand',
    name: 'Umbrella stand',
    category: 'Decor',
    keywords: 'hallway entry',
    size: [0.26, 0.26, 0.85],
    build: (w, d, h) => [
      disc('stand', [0, 0, 0], [w * 0.94, h * 0.56, d * 0.94]),
      ring('stand', [0, h * 0.56, 0], w, 0.02),
      ...[
        [-0.14, 0.1],
        [0.14, -0.06],
      ].flatMap(([x, z], i) => [
        rod(i ? 'umbrella2' : 'umbrella', [0, 0.04, 0], [x! * w * 1.2, h * 0.8, z! * d], 0.05),
        rod('handles', [x! * w * 1.2, h * 0.78, z! * d], [x! * w * 1.5, h * 0.98, z! * d], 0.02),
      ]),
    ],
    slots: {
      stand: slot('Stand', 'brass'),
      umbrella: slot('Umbrella', 'linen', '#2d4654'),
      umbrella2: slot('Second umbrella', 'linen', '#8a3f2d'),
      handles: slot('Handles', 'walnut'),
    },
  },
  {
    id: 'cube-shelves',
    name: 'Floating cube shelves',
    category: 'Decor',
    keywords: 'wall storage box',
    size: [1.1, 0.22, 0.75],
    mount: 'wall',
    elevation: 1.2,
    passable: true,
    build: (w, d, h) => {
      const s = Math.min(w * 0.33, h * 0.48);
      const cube = (x: number, y: number): Part[] => [
        box('body', [x, y, 0], [s, 0.018, d]),
        box('body', [x, y + s - 0.018, 0], [s, 0.018, d]),
        ...SIDES.map((k) => box('body', [x + k * (s / 2 - 0.009), y, 0], [0.018, s, d])),
        box('body', [x, y, -d / 2 + 0.005], [s, s, 0.01]),
      ];
      return [
        ...cube(-w / 2 + s / 2, h - s),
        ...cube(0, 0),
        ...cube(w / 2 - s / 2, h - s),
        ...[0, 1, 2, 3].map((i) =>
          box(
            'books',
            [-w / 2 + 0.045 + i * 0.034, h - s + 0.018, 0],
            [0.03, s * (0.6 + (i % 3) * 0.07), d * 0.7],
          ),
        ),
        tube('ornament', [0, 0.018, 0], s * 0.36, s * 0.5, { taper: 0.55 }),
        ball('ornament', [w / 2 - s / 2, h - s + 0.018 + s * 0.2, 0], [s * 0.4, s * 0.4, s * 0.4]),
      ];
    },
    slots: {
      body: slot('Shelves', 'walnut'),
      books: slot('Books', 'paint', '#dcd3c3'),
      ornament: slot('Ornaments', 'lacquer', '#b8653f'),
    },
  },
];
