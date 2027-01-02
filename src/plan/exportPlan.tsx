import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import type { ReactNode } from 'react';
import { isElectrical } from '../catalog/electrical';
import { itemType } from '../catalog/furniture';
import { createItem } from '../catalog/placing';
import type { Design, Home } from '../model/types';
import { UPRIGHT } from '../model/attic';
import { formatLength, type Units } from '../model/units';
import { PlanSymbol } from './PlanSymbol';
import { RenovationSheet, worksBounds, type Pair } from './RenovationSheet';
import { WorksLegend, WorksTable } from './WorksTable';
import { isNothing, pairFloors, worksBetween } from '../catalog/renovation';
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

/** What a drawing looks like outside the app. */
function toSvg(drawing: ReactNode): string {
  const holder = document.createElement('div');
  const root = render(drawing, holder);
  const text = new XMLSerializer().serializeToString(holder.firstElementChild!);
  root.unmount();
  return `<?xml version="1.0" encoding="UTF-8"?>\n${text}`;
}

const pixels = (metres: number) => `${Math.round(metres * 100)}`;

/** The work on one floor between two versions, or null if there is nothing to draw. */
export function worksSvg(pair: Pair, units: Units): string | null {
  const box = worksBounds(pair);
  if (!box) return null;
  return toSvg(
    <RenovationSheet
      {...pair}
      units={units}
      width={pixels(box.width)}
      height={pixels(box.height)}
    />,
  );
}

/** One floor as a vector drawing that other programs can open. */
export function planSvg(design: Design, units: Units): string {
  const box = sheetBounds(design, true);
  if (!box) throw new Error('There is nothing on this floor yet.');
  return toSvg(
    <PlanSheet
      garden
      design={design}
      units={units}
      width={pixels(box.width)}
      height={pixels(box.height)}
    />,
  );
}

export async function planPicture(design: Design, units: Units): Promise<Blob> {
  const svg = planSvg(design, units);
  const box = sheetBounds(design, true)!;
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

const LEGEND = [
  'double-socket',
  'light-switch',
  'tv-outlet',
  'cooker-outlet',
  'downlight',
  'smoke-detector',
];

/** What the symbols mean, for those who do not read them every day. */
function Legend() {
  return LEGEND.map((id) => {
    const type = itemType(id)!;
    const item = { ...createItem(type), y: type.mount === 'wall' ? -0.1 : 0 };
    return (
      <span key={id} className="legend">
        <svg viewBox="-.2 -.15 .4 .3">
          <PlanSymbol item={item} className="" />
        </svg>
        {type.name}
      </span>
    );
  });
}

/** Every floor on a page of its own, exactly to scale. */
export function PlanPages({ home, units }: { home: Home; units: Units }) {
  return home.floors.filter(isDrawn).flatMap((floor) => {
    const wired = Object.values(floor.items).some(isElectrical);
    const sheets = [
      '',
      ...(wired ? ['electrical'] : []),
      ...(Object.keys(floor.areas).length > 0 ? ['garden'] : []),
    ];
    return sheets.map((kind) => {
      const electrical = kind === 'electrical';
      const garden = kind === 'garden';
      const box = sheetBounds(floor, garden)!;
      const scale = printScale(box.width, box.height);
      const size = (metres: number) => `${(metres * 1000) / scale}mm`;
      const bar = [1, 2, 5, 10, 20, 50].find((m) => (m * 1000) / scale > 15) ?? 50;
      return (
        <section key={`${floor.id} ${kind}`}>
          <PlanSheet
            design={floor}
            units={units}
            width={size(box.width)}
            height={size(box.height)}
            electrical={electrical}
            garden={garden}
          />
          <footer>
            <strong>{home.name}</strong>
            <span>{kind ? `${floor.name}, ${kind}` : floor.name}</span>
            <span>Scale 1:{scale} on A4</span>
            {floor.slope && <span>Shaded: less than {formatLength(UPRIGHT, units)} high</span>}
            <span className="scale-bar" style={{ width: size(bar) }}>
              {bar} m
            </span>
            {electrical ? <Legend /> : <span>{new Date().toLocaleDateString()}</span>}
          </footer>
        </section>
      );
    });
  });
}

/** The work between two versions: every floor that changes, then the list. */
function WorksPages({ before, after, units }: { before: Home; after: Home; units: Units }) {
  const pairs = pairFloors(before, after).map((pair) => ({
    ...pair,
    works: worksBetween(pair.before, pair.after),
  }));
  return (
    <>
      {pairs.map((pair) => {
        const box = worksBounds(pair);
        if (!box || isNothing(pair.works)) return null;
        const scale = printScale(box.width, box.height);
        const size = (metres: number) => `${(metres * 1000) / scale}mm`;
        return (
          <section key={pair.after.id}>
            <RenovationSheet
              {...pair}
              units={units}
              width={size(box.width)}
              height={size(box.height)}
            />
            <footer>
              <strong>{after.name}</strong>
              <span>{pair.after.name}, building work</span>
              <span>Scale 1:{scale} on A4</span>
              <WorksLegend />
              <span>{new Date().toLocaleDateString()}</span>
            </footer>
          </section>
        );
      })}
      <section className="flow">
        <h2>Building work</h2>
        <WorksTable works={pairs.map((p) => p.works)} units={units} />
      </section>
    </>
  );
}

export const printWorks = (before: Home, after: Home, units: Units) =>
  printPages(<WorksPages before={before} after={after} units={units} />);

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
