import { useEffect, useState } from 'react';
import type { ItemType } from '../catalog/furniture';

const images = new Map<string, Promise<string>>();
let queue: Promise<unknown> = Promise.resolve();

/** Renders one picture at a time, leaving the page responsive in between. */
function request(type: ItemType): Promise<string> {
  const existing = images.get(type.id);
  if (existing) return existing;
  const image = queue.then(async () => {
    const { renderThumbnail } = await import('../scene/thumbnails');
    await new Promise((resolve) => setTimeout(resolve));
    return renderThumbnail(type);
  });
  queue = image.catch(() => undefined);
  images.set(type.id, image);
  return image;
}

/** A picture of an item, or null until it is ready. */
export function useThumbnail(type: ItemType): string | null {
  const [image, setImage] = useState<string | null>(null);
  useEffect(() => {
    let current = true;
    request(type).then(
      (url) => current && setImage(url),
      // Without WebGL the catalogue still works by name.
      () => undefined,
    );
    return () => {
      current = false;
    };
  }, [type]);
  return image;
}
