import { contains } from '../model/geometry';
import { addFloor, emptyHome } from '../model/home';
import { addOpening, addRectangle, edit, patch, setRoomWalls } from '../model/operations';
import { roomShapes } from '../model/topology';
import type { Design, Finish, Home } from '../model/types';
import { itemType } from './furniture';
import { openingAt, openingPreset } from './openings';
import { createItem, placeItem } from './placing';

export interface Template {
  id: string;
  name: string;
  description: string;
  build: () => Home;
}

type Box = [x1: number, y1: number, x2: number, y2: number];

const paint = (color: string): Finish => ({ material: 'paint', color });
const TURN = Math.PI / 2;

/** Builds up a floor step by step, using the same operations as the editor. */
class Draft {
  constructor(public floor: Design) {}

  room([x1, y1, x2, y2]: Box, name: string, floor: string, walls: Finish = paint('#f2efe9')) {
    this.floor = addRectangle(this.floor, { x: x1, y: y1 }, { x: x2, y: y2 });
    this.decorate({ x: (x1 + x2) / 2, y: (y1 + y2) / 2 }, name, { material: floor }, walls);
    return this;
  }

  private decorate(at: { x: number; y: number }, name: string, floor: Finish, walls: Finish) {
    const room = roomShapes(this.floor).find((r) => contains(r.outer, at))!.room;
    this.floor = patch(this.floor, 'rooms', room.id, { name, floor });
    this.floor = setRoomWalls(this.floor, room.id, walls);
  }

  /** A door or window at the nearest wall, opening towards the given position. */
  open(style: string, x: number, y: number, hinge: 'start' | 'end' = 'start') {
    const opening = openingAt(this.floor, openingPreset(style), { x, y }, 0.4);
    if (!opening) throw new Error(`No wall for ${style} at ${x}, ${y}`);
    this.floor = addOpening(this.floor, { ...opening, hinge });
    return this;
  }

  put(type: string, x: number, y: number, quarterTurns = 0, finishes: Record<string, Finish> = {}) {
    const item = { ...createItem(itemType(type)!), rotation: quarterTurns * TURN, finishes };
    const placed = placeItem(this.floor, item, { x, y }, 0.2);
    this.floor = edit(this.floor, (d) => {
      d.items[placed.id] = placed;
    });
    return this;
  }
}

const SAGE = paint('#a9bfa8');
const CLAY = paint('#f3dcc6');
const BLUE = paint('#8fb0bb');
const WHITE_TILE: Finish = { material: 'metro' };

function studio(): Home {
  const home = emptyHome('Studio');
  const d = new Draft(home.floors[0]!)
    .room([0, 0, 7.2, 5], 'Studio', 'oak-planks', paint('#f2efe9'))
    .room([4.8, 0, 7.2, 2.1], 'Bathroom', 'small-tile', WHITE_TILE)
    .open('panel', 5.6, 4.9)
    .open('panel', 5.4, 2.2, 'end')
    .open('sliding', 0.1, 2.9)
    .open('picture', 2, 4.9)
    .put('double-bed', 1.5, 1.05)
    .put('nightstand', 2.6, 0.3)
    .put('table-lamp', 2.6, 0.3)
    .put('wardrobe', 3.9, 0.4)
    .put('round-rug', 2, 3.6)
    .put('loveseat', 2, 4.5)
    .put('round-coffee-table', 2, 3.2)
    .put('plant', 0.5, 4.4)
    .put('base-cabinet', 7, 3)
    .put('cooker', 7, 3.9)
    .put('fridge', 7, 4.55)
    .put('pendant', 4.2, 3.4)
    .put('side-table', 4.2, 3.4)
    .put('dining-chair', 4.2, 2.85, 2)
    .put('dining-chair', 4.2, 3.95)
    .put('shower', 6.6, 0.6)
    .put('toilet', 5.9, 0.4)
    .put('vanity', 5.2, 1.15)
    .put('mirror', 5, 1.15);
  return { ...home, floors: [d.floor] };
}

function apartment(): Home {
  const home = emptyHome('One-bedroom apartment');
  const d = new Draft(home.floors[0]!)
    .room([0, 0, 5.4, 5], 'Living room', 'herringbone', SAGE)
    .room([5.4, 0, 9, 3.2], 'Kitchen', 'checked')
    .room([5.4, 3.2, 9, 5], 'Hallway', 'oak-planks', CLAY)
    .room([0, 5, 4.6, 8.8], 'Bedroom', 'oak-planks', BLUE)
    .room([4.6, 5, 7.2, 7.6], 'Bathroom', 'tile', WHITE_TILE)
    .open('panel', 8.9, 4.1)
    .open('passage', 5.4, 4.1)
    .open('panel', 7.4, 3.3)
    .open('panel', 4.2, 5.1)
    .open('panel', 6.4, 5.1, 'end')
    .open('picture', 2.3, 0.1)
    .open('sliding', 0.1, 3.2)
    .open('grid', 7.2, 0.1)
    .open('twin', 2.2, 8.7)
    .open('casement', 7.1, 6.3)
    .put('rug', 2.3, 2)
    .put('sofa', 2.3, 0.5)
    .put('coffee-table', 2.3, 1.8)
    .put('armchair', 4.3, 1.7, 1)
    .put('floor-lamp', 0.9, 0.5)
    .put('tv-unit', 2.3, 4.7)
    .put('tv', 2.3, 4.7)
    .put('plant', 0.55, 4.5)
    .put('bookcase', 5.2, 2.7)
    .put('base-cabinet', 6.1, 0.4)
    .put('sink-unit', 7.1, 0.4)
    .put('cooker', 7.85, 0.4)
    .put('fridge', 8.5, 0.4)
    .put('round-table', 6.6, 2.15)
    .put('pendant', 6.6, 2.15)
    .put('dining-chair', 6.6, 1.4, 2)
    .put('dining-chair', 5.8, 2.15, 1)
    .put('chest', 7.1, 4.8)
    .put('mirror', 7.1, 4.8)
    .put('king-bed', 1.9, 6.2)
    .put('wardrobe', 4.2, 7.3)
    .put('bathtub', 6.3, 7.3)
    .put('toilet', 4.95, 6.4)
    .put('vanity', 4.9, 5.6)
    .put('mirror', 4.8, 5.6);
  return { ...home, floors: [d.floor] };
}

function house(): Home {
  const home = emptyHome('Family house');
  const ground = new Draft(home.floors[0]!)
    .room([0, 0, 5.6, 6], 'Living room', 'oak-planks', SAGE)
    .room([5.6, 0, 10.6, 4], 'Kitchen', 'tile')
    .room([5.6, 4, 10.6, 6], 'Hallway', 'oak-planks', CLAY)
    .open('panel', 6.4, 5.9, 'end')
    .open('double', 5.5, 4.9)
    .open('passage', 6.5, 4.1)
    .open('picture', 2.6, 0.1)
    .open('tall', 0.1, 1.6)
    .open('tall', 0.1, 4.4)
    .open('sliding', 10.5, 2)
    .open('twin', 7.6, 0.1)
    .put('rug', 2.6, 2.2)
    .put('corner-sofa', 2.6, 0.9)
    .put('round-coffee-table', 2.1, 2.1)
    .put('armchair', 0.9, 3, 3)
    .put('fireplace', 2.6, 5.8)
    .put('picture', 2.6, 5.85)
    .put('bookcase', 0.8, 5.8)
    .put('floor-lamp', 4.9, 0.5)
    .put('plant', 5.2, 3.3)
    .put('base-cabinet', 6.3, 0.4)
    .put('sink-unit', 7.3, 0.4)
    .put('cooker', 8, 0.4)
    .put('drawer-cabinet', 8.6, 0.4)
    .put('fridge', 9.3, 0.4)
    .put('dining-table', 8.4, 2.4)
    .put('pendant', 8.4, 2.4)
    .put('dining-chair', 7.9, 1.75, 2)
    .put('dining-chair', 8.9, 1.75, 2)
    .put('dining-chair', 7.9, 3.05)
    .put('dining-chair', 8.9, 3.05);
  ground.put('stairs', 8.85, 5.4, 1);

  const upper = new Draft(addFloor({ ...home, floors: [ground.floor] }).floors[1]!)
    .room([0, 0, 5.6, 3.6], 'Main bedroom', 'carpet', BLUE)
    .room([0, 3.6, 3, 6], 'Bathroom', 'small-tile', WHITE_TILE)
    .room([3, 3.6, 5.6, 6], 'Study', 'ash-planks')
    .room([5.6, 0, 10.6, 4], 'Bedroom', 'carpet', CLAY)
    .room([5.6, 4, 10.6, 6], 'Landing', 'oak-planks')
    .open('panel', 5.5, 3.1)
    .open('panel', 0.9, 3.5)
    .open('panel', 5.5, 4.6)
    .open('panel', 6.4, 3.9)
    .open('picture', 2.4, 0.1)
    .open('twin', 8.2, 0.1)
    .open('casement', 0.1, 4.8)
    .open('grid', 4.3, 5.9)
    .put('king-bed', 2.4, 1.1)
    .put('nightstand', 1.1, 0.3)
    .put('nightstand', 3.7, 0.3)
    .put('table-lamp', 1.1, 0.3)
    .put('table-lamp', 3.7, 0.3)
    .put('wardrobe', 3.7, 3.3)
    .put('bathtub', 1, 5.6)
    .put('toilet', 2.7, 4.2)
    .put('vanity', 2.7, 5.2)
    .put('desk', 3.4, 5)
    .put('office-chair', 4.25, 5, 1)
    .put('monitor', 3.3, 5, 3)
    .put('double-bed', 8.2, 1.1)
    .put('chest', 10.3, 2.6)
    .put('rug', 8.2, 2.9);
  return { ...home, floors: [ground.floor, upper.floor] };
}

function attic(): Home {
  const home = emptyHome('Attic flat');
  const slope = { type: 'gable', pitch: 40, knee: 1 } as const;
  const d = new Draft({ ...home.floors[0]!, slope })
    .room([0, 0, 5.8, 6.6], 'Living room', 'oak-planks', paint('#f2efe9'))
    .room([5.8, 0, 10, 3.9], 'Bedroom', 'oak-planks', SAGE)
    .room([5.8, 3.9, 10, 6.6], 'Bathroom', 'small-tile', paint('#e3e9e8'))
    .open('panel', 0.1, 4.25)
    .open('panel', 5.8, 3.2)
    .open('panel', 5.8, 4.5, 'end')
    .open('casement', 9.9, 2.8)
    .put('base-cabinet', 0.4, 1.5)
    .put('sink-unit', 0.4, 2.3)
    .put('cooker', 0.4, 3.05)
    .put('round-table', 2.5, 2.1)
    .put('dining-chair', 2.5, 1.35, 2)
    .put('dining-chair', 2.5, 2.85)
    .put('rug', 4.1, 4.9)
    .put('sofa', 4.1, 6)
    .put('coffee-table', 4.1, 4.8)
    .put('plant', 0.5, 5.25)
    .put('cube-shelf', 5.5, 1.6)
    .put('roof-window', 1.7, 0.9)
    .put('roof-window', 3.3, 0.9)
    .put('roof-window', 3.3, 5.7)
    .put('roof-window', 4.9, 5.7)
    .put('double-bed', 8.9, 1.6)
    .put('nightstand', 9.7, 2.7)
    .put('table-lamp', 9.7, 2.7)
    .put('chest', 8.4, 3.6)
    .put('roof-window', 8, 1)
    .put('bathtub', 8.9, 6.2)
    .put('toilet', 9.2, 4.2)
    .put('vanity', 7.9, 4.2)
    .put('mirror', 7.9, 4)
    .put('roof-window', 8, 5.6);
  return { ...home, floors: [d.floor] };
}

export const TEMPLATES: Template[] = [
  { id: 'studio', name: 'Studio', description: 'One room with a bathroom', build: studio },
  {
    id: 'apartment',
    name: 'Apartment',
    description: 'One bedroom, living room, kitchen',
    build: apartment,
  },
  { id: 'house', name: 'Family house', description: 'Two floors with a staircase', build: house },
  {
    id: 'attic',
    name: 'Attic flat',
    description: 'Sloped ceilings and roof windows',
    build: attic,
  },
];
