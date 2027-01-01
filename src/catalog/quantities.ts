import { distance } from '../model/geometry';
import { roofArea } from '../model/roof';
import { floorArea, roomShapes, topology } from '../model/topology';
import type { Finish, Home } from '../model/types';
import { itemType } from './furniture';
import { finishColor, materialOf } from './materials';
import { openingPreset } from './openings';

export const GROUPS = [
  'Furniture',
  'Doors and windows',
  'Floors',
  'Walls and ceilings',
  'Roof',
] as const;
export type Group = (typeof GROUPS)[number];

export interface Line {
  /** What a price is remembered for. Colours of a material share one. */
  priceKey: string;
  group: Group;
  name: string;
  /** Set for surfaces, where the colour matters. */
  color?: string;
  quantity: number;
  unit: 'piece' | 'm²';
}

/** Everything needed to make a home, from all its floors. */
export function quantities(home: Home): Line[] {
  const lines = new Map<string, Line>();
  const count = (key: string, line: Omit<Line, 'quantity'>, quantity: number) => {
    if (quantity < 0.005) return;
    const known = lines.get(key);
    if (known) known.quantity += quantity;
    else lines.set(key, { ...line, quantity });
  };
  const surface = (group: Group, finish: Finish, area: number) => {
    const { id, name } = materialOf(finish);
    const color = finishColor(finish);
    const priceKey = `${group}/${id}`;
    count(`${priceKey}/${color}`, { priceKey, group, name, color, unit: 'm²' }, area);
  };

  for (const floor of home.floors) {
    for (const item of Object.values(floor.items)) {
      const type = itemType(item.type);
      if (!type) continue;
      const priceKey = `Furniture/${type.id}`;
      count(priceKey, { priceKey, group: 'Furniture', name: type.name, unit: 'piece' }, 1);
    }
    for (const o of Object.values(floor.openings)) {
      // An open passage is not something to buy.
      if (o.kind === 'opening') continue;
      const size = `${Math.round(o.width * 100)} × ${Math.round(o.height * 100)} cm`;
      const name = `${openingPreset(o.style).name}, ${size}`;
      const priceKey = `Doors and windows/${o.style} ${size}`;
      count(priceKey, { priceKey, group: 'Doors and windows', name, unit: 'piece' }, 1);
    }

    const { outlines } = topology(floor);
    for (const wall of Object.values(floor.walls)) {
      const { aLeft, aRight, bLeft, bRight } = outlines[wall.id]!;
      const holes = Object.values(floor.openings)
        .filter((o) => o.wall === wall.id)
        .reduce((sum, o) => sum + o.width * o.height, 0);
      const area = (length: number) => Math.max(0, length * wall.height - holes);
      surface('Walls and ceilings', wall.left, area(distance(aLeft, bLeft)));
      surface('Walls and ceilings', wall.right, area(distance(aRight, bRight)));
    }
    for (const { room, face } of roomShapes(floor)) {
      const area = floorArea(floor, face);
      surface('Floors', room.floor, area);
      surface('Walls and ceilings', room.ceiling, area);
    }
  }

  // A roof that nobody chose is only there for the picture.
  const { roof } = home;
  const top = home.floors.at(-1)!;
  if (roof && roof.type !== 'none') surface('Roof', roof.finish, roofArea(top, roof));

  return [...lines.values()].sort(
    (a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group) || a.name.localeCompare(b.name),
  );
}

/** A spreadsheet file that common programs open with the right characters. */
export function toCsv(lines: Line[], prices: Record<string, number>, currency: string): string {
  const cell = (value: string | number) => {
    const text = String(value);
    return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  const rows = [
    [
      'Group',
      'Name',
      'Colour',
      'Quantity',
      'Unit',
      `Unit price (${currency})`,
      `Total (${currency})`,
    ],
    ...lines.map((l) => {
      const price = prices[l.priceKey];
      const quantity = Math.round(l.quantity * 100) / 100;
      return [
        l.group,
        l.name,
        l.color ?? '',
        quantity,
        l.unit,
        price ?? '',
        price === undefined ? '' : (l.quantity * price).toFixed(2),
      ];
    }),
  ];
  return `\uFEFF${rows.map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`;
}
