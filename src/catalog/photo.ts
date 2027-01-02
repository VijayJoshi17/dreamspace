import { patch } from '../model/operations';
import type { Design, Item } from '../model/types';
import { itemType, type ItemType, type Part } from './furniture';
import { resizeItem } from './placing';

/** The part of a frame that shows a picture of the user. */
export const PHOTO = 'photo';

export const holdsPhoto = (type: ItemType | undefined) => type?.slots[PHOTO] !== undefined;

export const photoPart = (type: ItemType, { width, depth, height }: Item): Part | undefined =>
  type.build(width, depth, height).find((p) => p.slot === PHOTO);

/**
 * Puts a picture in a frame. The frame keeps its longest side and the place of
 * its middle on the wall, and takes on the proportions of the picture.
 */
export function framePhoto(design: Design, id: string, photo: string, aspect: number): Design {
  const item = design.items[id];
  const type = item && itemType(item.type);
  if (!type || !holdsPhoto(type)) return design;
  const longest = Math.max(item.width, item.height);
  const a = Math.min(4, Math.max(1 / 4, aspect));
  let { width, height } = item;
  // What is around the picture may depend on the size of the frame.
  for (let i = 0; i < 4; i++) {
    const [w, h] = photoPart(type, { ...item, width, height })!.size;
    const [edgeX, edgeY] = [width - w, height - h];
    if (a >= 1) [width, height] = [longest, (longest - edgeX) / a + edgeY];
    else [width, height] = [(longest - edgeY) * a + edgeX, longest];
  }
  const elevation =
    type.mount === 'wall'
      ? Math.max(0, item.elevation + (item.height - height) / 2)
      : item.elevation;
  return patch(resizeItem(design, id, { width, height }), 'items', id, { photo, elevation });
}

/** Which part of a picture fills a frame without distorting it: its size, from 0 to 1. */
export function crop(picture: number, frame: number): [width: number, height: number] {
  return picture > frame ? [frame / picture, 1] : [1, picture / frame];
}
