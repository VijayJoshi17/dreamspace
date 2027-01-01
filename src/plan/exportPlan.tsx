import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import type { ReactNode } from 'react';
import type { Design, Home } from '../model/types';
import type { Units } from '../model/units';
import { PlanSheet, sheetBounds } from './PlanSheet';

/** Room for the drawing on a page of A4 in landscape, in millimetres. */
const PAGE = { width: 273, height: 165 };
const SCALES = [20, 25, 50, 75, 100, 150, 200, 250, 500, 1000];
const PIXELS_PER_METRE = 200;
const MAX_PIXELS = 8000;

function render(content: ReactNode, into: HTMLElement) {
  const root = createRoot(into);
  flushSync(() => root.render(content));
  return root;
}

const isDrawn = (floor: Design) => sheetBounds(floor) !== null;

/** One floor as a vector drawing that other programs can open. */
export function planSvg(design: Design, units: Units): string {
  const box = sheetBounds(design);
  if (!box) throw new Error('There is nothing on this floor yet.');
  const holder = document.createElement('div');
  const size = (metres: number) => `${Math.round(metres * 100)}`;
  const root = render(
    <PlanSheet design={design} units={units} width={size(box.width)} height={size(box.height)} />,
    holder,
  );
  const text = new XMLSerializer().serializeToString(holder.firstElementChild!);
  root.unmount();
  return `<?xml version="1.0" encoding="UTF-8"?>\n${text}`;
}

export async function planPicture(design: Design, units: Units): Promise<Blob> {
  const svg = planSvg(design, units);
  const box = sheetBounds(design)!;
  const k = Math.min(PIXELS_PER_METRE, MAX_PIXELS / Math.max(box.width, box.height));
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(box.width * k);
  canvas.height = Math.round(box.height * k);
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The picture failed.')))),
  );
}

/** The largest usual scale at which a drawing fits on the page. */
export function printScale(width: number, height: number): number {
  const needed = Math.max((width * 1000) / PAGE.width, (height * 1000) / PAGE.height);
  return SCALES.find((s) => s >= needed) ?? Math.ceil(needed / 500) * 500;
}

/** Every floor on a page of its own, exactly to scale. */
export function PlanPages({ home, units }: { home: Home; units: Units }) {
  return home.floors.filter(isDrawn).map((floor) => {
    const box = sheetBounds(floor)!;
    const scale = printScale(box.width, box.height);
    const size = (metres: number) => `${(metres * 1000) / scale}mm`;
    const bar = [1, 2, 5, 10, 20, 50].find((m) => (m * 1000) / scale > 15) ?? 50;
    return (
      <section key={floor.id}>
        <PlanSheet design={floor} units={units} width={size(box.width)} height={size(box.height)} />
        <footer>
          <strong>{home.name}</strong>
          <span>{floor.name}</span>
          <span>Scale 1:{scale} on A4</span>
          <span className="scale-bar" style={{ width: size(bar) }}>
            {bar} m
          </span>
          <span>{new Date().toLocaleDateString()}</span>
        </footer>
      </section>
    );
  });
}

export const printPlans = (home: Home, units: Units) =>
  printPages(<PlanPages home={home} units={units} />);

/** Opens the print window of the browser, which can also save a PDF. */
export async function printPages(content: ReactNode) {
  const pages = document.createElement('div');
  pages.className = 'print-pages';
  const root = render(content, pages);
  document.body.append(pages);
  await Promise.all([...pages.querySelectorAll('img')].map((image) => image.decode()));
  window.addEventListener(
    'afterprint',
    () => {
      root.unmount();
      pages.remove();
    },
    { once: true },
  );
  window.print();
}
