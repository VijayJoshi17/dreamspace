import { floorArea, roomShapes } from '../model/topology';
import type { Home } from '../model/types';
import { checkFloor } from './check';
import { isElectrical } from './electrical';
import { itemType } from './furniture';
import { lineCost, quantities, type Line } from './quantities';

export interface Summary {
  area: number;
  /** Floor that nothing stands on. */
  open: number;
  pieces: number;
  cost: number;
  currency: string;
  /** Things to buy that have no price yet, which the cost leaves out. */
  unpriced: number;
  problems: number;
  suggestions: number;
}

/** What there is to know about a home at a glance. */
export function summarise(home: Home): Summary {
  const { prices, currency } = home.costs ?? { prices: {}, currency: 'USD' };
  const lines = quantities(home);
  const issues = home.floors.flatMap((f) => checkFloor(home, f));
  const problems = issues.filter((i) => i.level === 'problem').length;
  let area = 0;
  let taken = 0;
  for (const floor of home.floors) {
    for (const { face } of roomShapes(floor)) area += floorArea(floor, face);
    for (const item of Object.values(floor.items)) {
      const type = itemType(item.type);
      if (!type || type.passable || type.category === 'Outdoor' || item.elevation > 0.1) continue;
      taken += item.width * item.depth;
    }
  }
  return {
    area,
    open: Math.max(0, area - taken),
    pieces: home.floors.reduce(
      (sum, f) => sum + Object.values(f.items).filter((i) => !isElectrical(i)).length,
      0,
    ),
    cost: lines.reduce((sum, l) => sum + lineCost(l, prices), 0),
    currency,
    unpriced: lines.filter((l) => !l.product?.owned && isUnpriced(l, prices)).length,
    problems,
    suggestions: issues.length - problems,
  };
}

const isUnpriced = (line: Line, prices: Record<string, number>) =>
  line.product?.price === undefined && (line.product?.name || prices[line.priceKey] === undefined);

/** Furniture that one home has more of than another, such as `2 × Armchair`. */
export function extras(home: Home, other: Home): string[] {
  const count = (h: Home) => {
    const counts = new Map<string, number>();
    for (const l of quantities(h)) {
      if (l.items) counts.set(l.name, (counts.get(l.name) ?? 0) + l.quantity);
    }
    return counts;
  };
  const theirs = count(other);
  return [...count(home)].flatMap(([name, n]) => {
    const more = n - (theirs.get(name) ?? 0);
    return more <= 0 ? [] : more === 1 ? name : `${more} × ${name}`;
  });
}
