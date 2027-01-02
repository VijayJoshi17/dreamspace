import type { ItemType } from './parts';
import { LIVING } from './items/living';
import { BEDROOM } from './items/bedroom';
import { KIDS } from './items/kids';
import { DINING } from './items/dining';
import { KITCHEN } from './items/kitchen';
import { BATHROOM } from './items/bathroom';
import { LAUNDRY } from './items/laundry';
import { OFFICE } from './items/office';
import { HOBBIES } from './items/hobbies';
import { LIGHTING } from './items/lighting';
import { DECOR } from './items/decor';
import { PLANTS } from './items/plants';
import { TEXTILES } from './items/textiles';
import { OUTDOOR } from './items/outdoor';
import { STRUCTURE } from './items/structure';
import { ELECTRICAL } from './items/electrical';

export { CATEGORIES } from './parts';
export type { Category, ItemType, Part, Slot } from './parts';

export const ITEMS: ItemType[] = [
  ...LIVING,
  ...BEDROOM,
  ...KIDS,
  ...DINING,
  ...KITCHEN,
  ...BATHROOM,
  ...LAUNDRY,
  ...OFFICE,
  ...HOBBIES,
  ...LIGHTING,
  ...DECOR,
  ...PLANTS,
  ...TEXTILES,
  ...OUTDOOR,
  ...STRUCTURE,
  ...ELECTRICAL,
];

const byId = new Map(ITEMS.map((i) => [i.id, i]));
export const itemType = (id: string): ItemType | undefined => byId.get(id);

export function searchItems(query: string): ItemType[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return ITEMS.filter((item) => {
    const text = `${item.name} ${item.category} ${item.keywords ?? ''}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });
}
