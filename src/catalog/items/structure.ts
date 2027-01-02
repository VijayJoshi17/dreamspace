import { fireplace, roundColumn, squareColumn, stairs } from '../builders';
import { CHEEK, dormerWindow, eavesOf } from '../../model/dormer';
import {
  type ItemType,
  type Part,
  SIDES,
  ball,
  box,
  disc,
  fitCount,
  legs,
  rod,
  slot,
  spread,
  tube,
  white,
} from '../parts';

/** The walls and the window of a dormer. Its roof belongs to the roof of the home. */
const dormer =
  (pointed: boolean): ItemType['build'] =>
  (w, d, h) => {
    const eaves = eavesOf(pointed, w, h);
    const window = dormerWindow(w, eaves);
    const t = Math.min(CHEEK, w / 6, d / 4);
    const z = (d - t) / 2;
    const top = window.sill + window.height;
    const f = Math.min(0.05, window.width / 6, window.height / 6);
    // The roof it stands on runs in a straight line from the bottom of its
    // front. Just above the ceiling there, so that the two do not flicker.
    const gap = 0.004;
    const reach = (pointed ? eaves : h) - gap;
    const cheek: [number, number][] = [
      [d / 2, gap],
      [d / 2, eaves],
      [d / 2 - (reach * d) / h, reach + gap],
    ];
    /** A piece of the front, cut off below along the slope. */
    const front = (x: number, width: number, high: number): Part => ({
      shape: 'prism',
      slot: 'walls',
      at: [x, 0, 0],
      size: [width, high, t],
      side: [
        [d / 2, gap],
        [d / 2, high],
        [d / 2 - t, high],
        [d / 2 - t, Math.min(high * 0.9, gap + (t * h) / d)],
      ],
    });
    return [
      ...SIDES.map((k) => front((k * (w - window.side)) / 2, window.side, eaves)),
      front(0, window.width, window.sill),
      box('walls', [0, top, z], [window.width, eaves - top, t]),
      ...SIDES.map((k): Part => ({
        shape: 'prism',
        slot: 'walls',
        at: [(k * (w - t)) / 2, 0, 0],
        size: [t, h, d],
        side: cheek,
      })),
      ...(pointed
        ? [
            {
              shape: 'prism',
              slot: 'walls',
              at: [0, 0, z],
              size: [t, h, w],
              turn: [0, Math.PI / 2, 0],
              side: [
                [-w / 2, eaves],
                [w / 2, eaves],
                [0, h],
              ],
            } satisfies Part,
          ]
        : []),
      ...spread(w > 1.1 ? 2 : 1, window.width).flatMap(({ x, width }) => [
        ...SIDES.map((k) =>
          box('frame', [x + (k * (width - f)) / 2, window.sill, z], [f, window.height, 0.06]),
        ),
        ...[window.sill, top - f].map((y) => box('frame', [x, y, z], [width - 2 * f, f, 0.06])),
        box('glass', [x, window.sill + f, z], [width - 2 * f, window.height - 2 * f, 0.02]),
      ]),
    ];
  };

const dormerSlots = {
  walls: slot('Walls', 'paint', '#f2efe9'),
  frame: slot('Frame', 'paint', '#f4f2ec'),
  glass: slot('Pane', 'glass'),
};

export const STRUCTURE: ItemType[] = [
  {
    id: 'stairs',
    name: 'Staircase',
    category: 'Structure',
    keywords: 'steps',
    size: [0.95, 3.2, 2.95],
    build: stairs,
    slots: { treads: slot('Treads', 'oak'), risers: slot('Risers', 'paint', '#efece5') },
  },
  {
    id: 'roof-window',
    name: 'Roof window',
    category: 'Structure',
    keywords: 'skylight attic loft velux daylight',
    size: [0.78, 1.18, 0.3],
    mount: 'roof',
    passable: true,
    build: (w, d, h) => {
      const t = Math.min(0.05, w / 5, d / 5);
      return [
        ...[-1, 1].map((k) => box('frame', [(k * (w - t)) / 2, 0, 0], [t, h, d])),
        ...[-1, 1].map((k) => box('frame', [0, 0, (k * (d - t)) / 2], [w - 2 * t, h, t])),
        box('glass', [0, h * 0.86, 0], [w - 2 * t, h * 0.06, d - 2 * t]),
      ];
    },
    slots: { frame: slot('Frame', 'paint', '#f4f2ec'), glass: slot('Pane', 'glass') },
  },
  {
    id: 'dormer',
    name: 'Dormer',
    category: 'Structure',
    keywords: 'attic loft roof window gable',
    size: [1.5, 1.8, 1.5],
    mount: 'roof',
    passable: true,
    build: dormer(true),
    slots: dormerSlots,
  },
  {
    id: 'shed-dormer',
    name: 'Wide dormer',
    category: 'Structure',
    keywords: 'attic loft roof window shed flat',
    size: [2.4, 1.8, 1.5],
    mount: 'roof',
    passable: true,
    build: dormer(false),
    slots: dormerSlots,
  },
  {
    id: 'fireplace',
    name: 'Fireplace',
    category: 'Structure',
    keywords: 'chimney hearth',
    size: [1.5, 0.4, 1.15],
    againstWall: true,
    surface: true,
    light: 0.25,
    build: fireplace,
    slots: {
      surround: slot('Surround', 'marble'),
      hearth: slot('Hearth', 'slate', '#33373a'),
      logs: slot('Logs', 'wenge'),
      fire: slot('Fire', 'glow', '#ff9a3c'),
    },
  },
  {
    id: 'square-column',
    name: 'Square column',
    category: 'Structure',
    keywords: 'pillar post',
    size: [0.35, 0.35, 2.7],
    build: squareColumn,
    slots: { body: slot('Surface', 'paint') },
  },
  {
    id: 'round-column',
    name: 'Round column',
    category: 'Structure',
    keywords: 'pillar',
    size: [0.4, 0.4, 2.7],
    build: roundColumn,
    slots: { body: slot('Surface', 'paint') },
  },
  {
    id: 'wood-stove',
    name: 'Wood stove',
    category: 'Structure',
    keywords: 'fireplace burner heating',
    size: [0.55, 0.48, 2.5],
    againstWall: true,
    light: 0.2,
    build: (w, d, h) => [
      ...legs('body', w - 0.06, d - 0.06, 0.14, 0.04),
      box('body', [0, 0.14, 0], [w, 0.62, d], { round: 0.015 }),
      box('body', [0, 0.76, 0], [w + 0.04, 0.03, d + 0.03], { round: 0.01 }),
      box('glass', [0, 0.3, d / 2], [w - 0.14, 0.34, 0.012]),
      ...[-0.09, 0.02, 0.1].map((x, i) =>
        ball('fire', [x, 0.4 + (i % 2) * 0.03, d / 2 - 0.002], [0.1, 0.17 + (i % 2) * 0.05, 0.025]),
      ),
      rod('handle', [w / 2 - 0.05, 0.4, d / 2 + 0.03], [w / 2 - 0.05, 0.54, d / 2 + 0.03], 0.018),
      tube('body', [0, 0.79, -d * 0.12], 0.15, Math.max(0.05, h - 0.79)),
    ],
    slots: {
      body: slot('Body', 'paint', '#33373a'),
      glass: slot('Door', 'lacquer', '#1d2022'),
      fire: slot('Fire', 'glow', '#ff9a3c'),
      handle: slot('Handle', 'brass'),
    },
  },
  {
    id: 'radiator',
    name: 'Radiator',
    category: 'Structure',
    keywords: 'heating',
    size: [1, 0.12, 0.6],
    mount: 'wall',
    elevation: 0.12,
    passable: true,
    build: (w, d, h) => [
      ...spread(fitCount(w, 0.06), w, 0.01).map(({ x, width }) =>
        box('body', [x, 0, 0], [width, h, d], { round: 0.018 }),
      ),
      ...[0.08, 0.86].map((y) =>
        rod('body', [-w / 2 + 0.02, h * y, 0], [w / 2 - 0.02, h * y, 0], 0.045),
      ),
      tube('valve', [w / 2 + 0.03, h * 0.06, 0], 0.035, 0.08),
    ],
    slots: { body: slot('Radiator', 'lacquer', '#f4f4f1'), valve: slot('Valve', 'steel') },
  },
  {
    id: 'air-conditioner',
    name: 'Air conditioner',
    category: 'Structure',
    keywords: 'ac cooling climate',
    size: [0.85, 0.22, 0.3],
    mount: 'wall',
    elevation: 2.1,
    passable: true,
    build: (w, d, h) => [
      box('body', [0, 0, 0], [w, h, d], { round: 0.04 }),
      box('vent', [0, 0.02, d / 2 - 0.02], [w - 0.1, 0.035, 0.03]),
      box('vent', [w * 0.36, h * 0.44, d / 2], [0.05, 0.02, 0.004]),
    ],
    slots: { body: white('Body'), vent: slot('Vent', 'lacquer', '#5a6063') },
  },
  {
    id: 'ceiling-fan',
    name: 'Ceiling fan',
    category: 'Structure',
    keywords: 'cooling ventilator',
    size: [1.3, 1.3, 0.4],
    mount: 'ceiling',
    passable: true,
    light: 0.05,
    build: (w, _d, h) => [
      tube('metal', [0, h - 0.04, 0], 0.13, 0.04),
      tube('metal', [0, h * 0.3, 0], 0.025, h * 0.7),
      disc('metal', [0, h * 0.22, 0], [0.22, h * 0.26, 0.22]),
      ...[0, 1, 2, 3, 4].map((i) => {
        const a = (i * Math.PI * 2) / 5;
        const r = w * 0.29;
        return box(
          'blades',
          [Math.sin(a) * r, h * 0.34, Math.cos(a) * r],
          [0.13, 0.012, w * 0.42],
          { turn: [0, a, 0.12] },
        );
      }),
      ball('shade', [0, h * 0.2, 0], [0.2, h * 0.38, 0.2]),
    ],
    slots: {
      blades: slot('Blades', 'walnut'),
      metal: slot('Motor', 'brass'),
      shade: slot('Light', 'glow'),
    },
  },
  {
    id: 'half-wall',
    name: 'Half-height wall',
    category: 'Structure',
    keywords: 'partition counter',
    size: [1.5, 0.15, 1.05],
    surface: true,
    build: (w, d, h) => [
      box('body', [0, 0, 0], [w, h - 0.03, d]),
      box('cap', [0, h - 0.03, 0], [w + 0.02, 0.03, d + 0.03]),
    ],
    slots: { body: slot('Surface', 'paint'), cap: slot('Top', 'oak') },
  },
  {
    id: 'slat-partition',
    name: 'Slatted partition',
    category: 'Structure',
    keywords: 'room divider wood screen',
    size: [1.4, 0.1, 2.6],
    build: (w, d, h) => [
      ...[0, h - 0.04].map((y) => box('wood', [0, y, 0], [w, 0.04, d])),
      ...spread(fitCount(w, 0.1), w - 0.02).map(({ x }) =>
        box('wood', [x, 0.04, 0], [0.032, h - 0.08, d * 0.8]),
      ),
    ],
    slots: { wood: slot('Wood', 'oak') },
  },
  {
    id: 'ceiling-beam',
    name: 'Ceiling beam',
    category: 'Structure',
    keywords: 'rafter wooden',
    size: [4, 0.18, 0.2],
    mount: 'ceiling',
    passable: true,
    build: (w, d, h) => [box('body', [0, 0, 0], [w, h, d], { round: 0.008 })],
    slots: { body: slot('Beam', 'walnut') },
  },
];
