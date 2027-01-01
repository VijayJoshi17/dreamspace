import { patternSize, type Material } from '../catalog/materials';
import { PATTERNS, type Pattern } from '../catalog/textures';

const PIXELS = 64;
const cache = new Map<string, string>();

/** A small picture of a material, as a CSS background. */
export function swatch(material: Material): string {
  const hit = cache.get(material.id);
  if (hit !== undefined) return hit;
  const image = draw(material);
  cache.set(material.id, image);
  return image;
}

function draw({ pattern: name, color, metalness = 0, glow, opacity }: Material): string {
  if (!name) {
    if (metalness) return 'linear-gradient(135deg, #fff9 10%, #0000 45%, #fff7 60%, #0003)';
    if (glow) return 'radial-gradient(#fff, #0000)';
    return opacity
      ? 'linear-gradient(135deg, #fff 30%, #fff0 31%, #fff0 45%, #fffc 46%, #fff0 60%)'
      : 'none';
  }
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = PIXELS;
  const context = canvas.getContext('2d');
  if (!context) return 'none';
  const { pattern } = PATTERNS[name] as { pattern: Pattern };
  // Fine patterns are shown close up, large ones from further away.
  const [width, height] = patternSize(name);
  const shown = Math.max(0.05, Math.min(0.6, width * 0.6));
  const rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  const image = context.createImageData(PIXELS, PIXELS);
  for (let y = 0; y < PIXELS; y++) {
    for (let x = 0; x < PIXELS; x++) {
      const shade = pattern(
        ((((x + 0.5) / PIXELS) * shown) / width) % 1,
        ((((y + 0.5) / PIXELS) * shown) / height) % 1,
      );
      image.data.set([...rgb.map((c) => c * shade), 255], (y * PIXELS + x) * 4);
    }
  }
  context.putImageData(image, 0, 0);
  return `url(${canvas.toDataURL()})`;
}
