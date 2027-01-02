import { areaUnder, atticOf, profile, roomUnder } from '../model/attic';
import { distance, labelPoint } from '../model/geometry';
import { areaSizes, borders } from '../model/garden';
import { edit } from '../model/operations';
import { roofArea, roofOf } from '../model/roof';
import { floorArea, roomShapes, topology } from '../model/topology';
import type { Finish, Home, Item, Point, Product } from '../model/types';
import { EDGES, gardenItems } from './garden';
import { itemType } from './furniture';
import { finishColor, materialOf } from './materials';
import { openingPreset } from './openings';
import { levelAt } from './placing';

export const GROUPS = [
  'Furniture',
  'Electrical',
  'Doors and windows',
  'Floors',
  'Walls and ceilings',
  'Roof',
  'Garden',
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
  unit: 'piece' | 'm²' | 'm';
  /** The pieces of furniture on this line. */
  items?: string[];
  /** Set when these are a certain product rather than any of their kind. */
  product?: Product;
}

/** What a line costs per unit, if that is known. */
export const unitPrice = (line: Line, prices: Record<string, number>): number | undefined =>
  line.product?.price ?? (line.product?.name ? undefined : prices[line.priceKey]);

/** What is still to be spent on a line. */
export const lineCost = (line: Line, prices: Record<string, number>): number =>
  line.product?.owned ? 0 : line.quantity * (unitPrice(line, prices) ?? 0);

/** Square metres that a litre of wall paint covers once. */
const COVERAGE = 10;
const COATS = 2;
/** What is lost to cuts and breakage. */
const WASTE = 0.1;

/** How much of a surface to buy: litres of paint, or square metres with some to spare. */
export function toBuy(line: Line): { amount: number; unit: 'l' | 'm²' } | null {
  // Nobody buys the water of a pond.
  if (line.unit !== 'm²' || line.priceKey.endsWith('/water')) return null;
  return line.priceKey.endsWith('/paint')
    ? { amount: Math.ceil((line.quantity * COATS) / COVERAGE), unit: 'l' }
    : { amount: Math.ceil(line.quantity * (1 + WASTE)), unit: 'm²' };
}

/** Changes what the pieces on a line are in reality, on all floors. */
export function setProduct(home: Home, ids: string[], change: Partial<Product>): Home {
  const all = new Set(ids);
  return {
    ...home,
    floors: home.floors.map((floor) =>
      Object.keys(floor.items).some((id) => all.has(id))
        ? edit(floor, (draft) => {
            for (const id of all) {
              const item = draft.items[id];
              if (item) draft.items[id] = withProduct(item, change);
            }
          })
        : floor,
    ),
  };
}

/** An item with its product changed. Nothing is kept of what is empty. */
export function withProduct(item: Item, change: Partial<Product>): Item {
  const { product, ...rest } = item;
  const known = Object.entries({ ...product, ...change }).filter(
    ([, v]) => v !== undefined && v !== '' && v !== false,
  );
  return known.length ? { ...rest, product: Object.fromEntries(known) } : rest;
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
      const { product } = item;
      // Cabinets of another width have another price.
      const sized = type.category === 'Kitchen' && 'fronts' in type.slots;
      const wide = Math.round(item.width * 1000) / 10;
      const other = sized && Math.abs(item.width - type.size[0]) > 0.0005;
      const priceKey = `Furniture/${type.id}${other ? ` ${wide} cm` : ''}`;
      const key = product
        ? JSON.stringify([priceKey, product.name, product.link, product.price, product.owned])
        : priceKey;
      const name = product?.name ?? (sized ? `${type.name}, ${wide} cm` : type.name);
      count(
        key,
        {
          priceKey,
          group: type.category === 'Electrical' ? 'Electrical' : 'Furniture',
          name,
          unit: 'piece',
          items: [],
          product,
        },
        1,
      );
      lines.get(key)!.items!.push(item.id);
    }
    for (const o of Object.values(floor.openings)) {
      // An open passage is not something to buy.
      if (o.kind === 'opening') continue;
      const size = `${Math.round(o.width * 100)} × ${Math.round(o.height * 100)} cm`;
      const name = `${openingPreset(o.style).name}, ${size}`;
      const priceKey = `Doors and windows/${o.style} ${size}`;
      count(priceKey, { priceKey, group: 'Doors and windows', name, unit: 'piece' }, 1);
    }

    const sizes = areaSizes(floor);
    for (const area of Object.values(floor.areas)) {
      surface('Garden', area.finish, sizes[area.id]!);
    }
    for (const { area, from, to } of borders(floor)) {
      const edge = floor.areas[area]!.edge!;
      const name = `${EDGES[edge.type].name}, ${Math.round(edge.height * 100)} cm`;
      const priceKey = `Garden/${name}`;
      count(priceKey, { priceKey, group: 'Garden', name, unit: 'm' }, distance(from, to));
    }
    const flowers = gardenItems(floor).filter(({ item }) => item.type === 'perennials').length;
    const priceKey = 'Garden/perennials';
    count(priceKey, { priceKey, group: 'Garden', name: 'Perennials', unit: 'piece' }, flowers);

    const attic = atticOf(floor);
    const { outlines } = topology(floor);
    for (const wall of Object.values(floor.walls)) {
      const { aLeft, aRight, bLeft, bRight } = outlines[wall.id]!;
      const holes = Object.values(floor.openings)
        .filter((o) => o.wall === wall.id)
        .reduce((sum, o) => sum + o.width * o.height, 0);
      const area = (from: Point, to: Point) => {
        const whole = attic
          ? areaUnder(profile(attic, from, to, wall.height))
          : distance(from, to) * wall.height;
        return Math.max(0, whole - holes);
      };
      surface('Walls and ceilings', wall.left, area(aLeft, bLeft));
      surface('Walls and ceilings', wall.right, area(aRight, bRight));
    }
    for (const { room, face, outer, holes } of roomShapes(floor)) {
      const area = floorArea(floor, face);
      const under = roomUnder(floor, room.id, levelAt(floor, labelPoint(outer, holes)));
      surface('Floors', room.floor, area);
      surface('Walls and ceilings', room.ceiling, area * (under?.surface ?? 1));
    }
  }

  // A roof that nobody chose is only there for the picture.
  const roof = home.roof && roofOf(home);
  const top = home.floors.at(-1)!;
  if (roof && roof.type !== 'none') surface('Roof', roof.finish, roofArea(top, roof));

  return [...lines.values()].sort(
    (a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group) || a.name.localeCompare(b.name),
  );
}

/** A spreadsheet file that common programs open with the right characters. */
export function toCsv(lines: Line[], prices: Record<string, number>, currency: string): string {
  const cell = (value: string | number) => {
    // A spreadsheet would run what starts like this as a formula.
    const text = typeof value === 'string' ? value.replace(/^[=+\-@\t]/, "'$&") : String(value);
    return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  const rows = [
    [
      'Group',
      'Name',
      'Colour',
      'Quantity',
      'Unit',
      'To buy',
      `Unit price (${currency})`,
      `Total (${currency})`,
      'Link',
    ],
    ...lines.map((l) => {
      const price = unitPrice(l, prices);
      const buy = toBuy(l);
      const quantity = Math.round(l.quantity * 100) / 100;
      return [
        l.group,
        l.name,
        l.color ?? '',
        quantity,
        l.unit,
        l.product?.owned ? 'already owned' : buy ? `${buy.amount} ${buy.unit}` : quantity,
        price ?? '',
        price === undefined ? '' : lineCost(l, prices).toFixed(2),
        l.product?.link ?? '',
      ];
    }),
  ];
  return `\uFEFF${rows.map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`;
}
