import { edit, patch, setRoomWalls } from '../model/operations';
import { contains } from '../model/geometry';
import { roomShapes } from '../model/topology';
import type { Design, Finish, Item } from '../model/types';
import { roomKind } from './furnish';
import { itemType } from './furniture';

export interface Style {
  id: string;
  name: string;
  walls: Finish;
  floor: Finish;
  /** For kitchens and bathrooms. */
  tiles: Finish;
  wetWalls: Finish;
  wood: string;
  metal: string;
  /** Sofas and headboards, then single pieces that stand out, then bedding and rugs. */
  fabric: Finish;
  accent: Finish;
  soft: Finish;
  cabinet: string;
}

const paint = (color: string): Finish => ({ material: 'paint', color });

export const STYLES: Style[] = [
  {
    id: 'nordic',
    name: 'Nordic',
    walls: paint('#f2efe9'),
    floor: { material: 'ash-planks' },
    tiles: { material: 'tile' },
    wetWalls: { material: 'metro' },
    wood: 'ash',
    metal: 'steel',
    fabric: { material: 'wool', color: '#b9b2a5' },
    accent: { material: 'wool', color: '#8fb0bb' },
    soft: { material: 'linen', color: '#f2efe9' },
    cabinet: '#f2efe9',
  },
  {
    id: 'mid-century',
    name: 'Mid-century',
    walls: paint('#dcd3c3'),
    floor: { material: 'walnut-planks' },
    tiles: { material: 'terrazzo' },
    wetWalls: { material: 'small-tile', color: '#dbe5dc' },
    wood: 'walnut',
    metal: 'brass',
    fabric: { material: 'wool', color: '#3f5d4c' },
    accent: { material: 'leather', color: '#b8653f' },
    soft: { material: 'wool', color: '#e8c96b' },
    cabinet: '#3f5d4c',
  },
  {
    id: 'industrial',
    name: 'Industrial',
    walls: { material: 'brick' },
    floor: { material: 'concrete' },
    tiles: { material: 'slate' },
    wetWalls: { material: 'metro', color: '#8b857b' },
    wood: 'oak',
    metal: 'steel',
    fabric: { material: 'leather', color: '#7b5a2e' },
    accent: { material: 'leather', color: '#1f2224' },
    soft: { material: 'linen', color: '#8b857b' },
    cabinet: '#1f2224',
  },
  {
    id: 'coastal',
    name: 'Coastal',
    walls: paint('#cfe0e4'),
    floor: { material: 'oak-planks' },
    tiles: { material: 'small-tile', color: '#fbfaf7' },
    wetWalls: { material: 'small-tile', color: '#8fb0bb' },
    wood: 'oak',
    metal: 'steel',
    fabric: { material: 'linen', color: '#fbfaf7' },
    accent: { material: 'linen', color: '#4f7686' },
    soft: { material: 'linen', color: '#dcd3c3' },
    cabinet: '#4f7686',
  },
  {
    id: 'evening',
    name: 'Evening',
    walls: paint('#2d4654'),
    floor: { material: 'herringbone' },
    tiles: { material: 'checked' },
    wetWalls: { material: 'marble' },
    wood: 'wenge',
    metal: 'brass',
    fabric: { material: 'wool', color: '#8c4a55' },
    accent: { material: 'wool', color: '#c79a3b' },
    soft: { material: 'wool', color: '#b9b2a5' },
    cabinet: '#2d4654',
  },
];

const WOODS = ['oak', 'walnut', 'ash', 'wenge'];
const FABRICS = ['linen', 'wool', 'leather', 'velvet'];
const ACCENTS = [
  'armchair',
  'wing-chair',
  'office-chair',
  'dining-chair',
  'upholstered-chair',
  'bar-stool',
  'stool',
  'cushion',
  'throw',
  'bed-throw',
];
/** Keeps its own colours whatever the style. */
const KEPT = ['mattress', 'fur', 'muzzle', 'mane', 'cloth', 'canvas'];
const METAL_PARTS = ['handles', 'legs', 'metal', 'frame', 'rail'];

function dress(item: Item, style: Style): Item {
  const type = itemType(item.type);
  if (!type || ['Plants', 'Outdoor', 'Electrical'].includes(type.category)) return item;
  const finishes = { ...item.finishes };
  for (const [slot, { finish }] of Object.entries(type.slots)) {
    if (WOODS.includes(finish.material) && slot !== 'logs') {
      finishes[slot] = { material: style.wood };
    } else if (['brass', 'steel'].includes(finish.material) && METAL_PARTS.includes(slot)) {
      finishes[slot] = { material: style.metal };
    } else if (FABRICS.includes(finish.material) && !KEPT.includes(slot)) {
      if (ACCENTS.includes(type.id) || ['border', 'fabric2'].includes(slot))
        finishes[slot] = style.accent;
      else if (type.category === 'Textiles') finishes[slot] = style.soft;
      else if (slot === 'fabric' || slot === 'headboard') finishes[slot] = style.fabric;
      else finishes[slot] = style.soft;
    } else if (type.category === 'Kitchen' && ['fronts', 'body'].includes(slot)) {
      if (finish.material === 'paint') finishes[slot] = paint(style.cabinet);
    }
  }
  return { ...item, finishes };
}

/** Gives a room and everything in it colours and materials that go together. */
export function styleRoom(design: Design, roomId: string, style: Style): Design {
  const shape = roomShapes(design).find((r) => r.room.id === roomId);
  if (!shape) return design;
  const kind = roomKind(shape.room.name);
  const wet = kind === 'bathroom' || kind === 'kitchen';
  let next = patch(design, 'rooms', roomId, { floor: wet ? style.tiles : style.floor });
  next = setRoomWalls(next, roomId, kind === 'bathroom' ? style.wetWalls : style.walls);
  return edit(next, (draft) => {
    for (const item of Object.values(draft.items)) {
      if (contains(shape.outer, item)) draft.items[item.id] = dress(item, style);
    }
  });
}
