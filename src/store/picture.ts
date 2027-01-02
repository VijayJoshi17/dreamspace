export interface Picture {
  src: string;
  /** Width divided by height. */
  aspect: number;
}

/** Reads a picture and makes it small enough to keep in a home. */
export async function readPicture(file: Blob, pixels: number): Promise<Picture> {
  const image = await createImageBitmap(file);
  const k = Math.min(1, pixels / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * k));
  canvas.height = Math.max(1, Math.round(image.height * k));
  const context = canvas.getContext('2d')!;
  // Transparent drawings are usually meant to be on white.
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return { src: canvas.toDataURL('image/jpeg', 0.85), aspect: canvas.width / canvas.height };
}
