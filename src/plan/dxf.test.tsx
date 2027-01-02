import { expect, test } from 'vitest';
import { TEMPLATES } from '../catalog/templates';
import { itemType } from '../catalog/furniture';
import { createItem } from '../catalog/placing';
import { addRectangle, addWalls, emptyDesign } from '../model/operations';
import { distance } from '../model/geometry';
import type { Point } from '../model/types';
import { pathLines, svgShapes, writeDxf } from './dxf';
import { homeDxf, itemLines, wallLines } from './exportDxf';

/** Group codes and values of a file. */
const latin = (bytes: Uint8Array) => new TextDecoder('latin1').decode(bytes);

function read(bytes: Uint8Array): [number, string][] {
  const rows = latin(bytes).trimEnd().split('\r\n');
  expect(rows.length % 2).toBe(0);
  return Array.from({ length: rows.length / 2 }, (_, i) => [Number(rows[i * 2]), rows[i * 2 + 1]!]);
}

test('paths become lines, arcs stay arcs', () => {
  expect(pathLines('M0 0V.07M-.09 .07H.09')).toEqual([
    {
      points: [
        { x: 0, y: 0 },
        { x: 0, y: 0.07 },
      ],
      closed: false,
    },
    {
      points: [
        { x: -0.09, y: 0.07 },
        { x: 0.09, y: 0.07 },
      ],
      closed: false,
    },
  ]);
  const square = pathLines('M1 1h2v2h-2Zm1 1l1 0')[0]!;
  expect(square).toMatchObject({ closed: true });
  expect(square.points).toHaveLength(4);
  const quarter = pathLines('M1 0A1 1 0 0 1 0 1')[0]!.points;
  expect(quarter[0]!.bulge).toBeCloseTo(-Math.tan(Math.PI / 8));
  expect(() => pathLines('M0 0C1 1 2 2 3 3')).toThrow();
});

test('drawings are moved and turned into place', () => {
  const shapes = svgShapes(
    <g transform="translate(5 1) rotate(90)">
      <path d="M0 0H2" />
      <rect className="no" />
    </g>,
    (el) => el.props.className === 'no',
  );
  expect(shapes).toHaveLength(1);
  const [a, b] = (shapes[0] as { points: Point[] }).points as [Point, Point];
  expect([a.x, a.y]).toEqual([5, 1]);
  expect(b.x).toBeCloseTo(5);
  expect(b.y).toBeCloseTo(3);
});

test('walls are outlines without lines where they meet', () => {
  const box = addRectangle(emptyDesign(), { x: 0, y: 0 }, { x: 4, y: 3 });
  const t = Object.values(box.walls)[0]!.thickness;
  const sum = (lines: Point[][]) => lines.reduce((s, [a, b]) => s + distance(a!, b!), 0);
  expect(sum(wallLines(box))).toBeCloseTo(14 * 2);
  // A wall that ends in the room has a line across its end.
  const open = addWalls(box, [
    { x: 2, y: 0 },
    { x: 2, y: 1 },
  ]);
  const inner = Object.values(open.walls).find((w) => open.points[w.b]!.y === 1)!.thickness;
  expect(sum(wallLines(open))).toBeCloseTo(28 - inner + 2 * (1 - t / 2) + inner);
});

test('a tabletop hides the legs below it', () => {
  const table = createItem(itemType('dining-table')!);
  expect(itemLines(table).length).toBeLessThan(
    itemType('dining-table')!.build(table.width, table.depth, table.height).length + 1,
  );
});

test.each(TEMPLATES.map((t) => [t.name, t.build] as const))('%s is a complete file', (_, build) => {
  const home = build();
  const rows = read(homeDxf(home, 'metric'));
  const values = (code: number) => rows.filter(([c]) => c === code).map(([, v]) => v);
  expect(rows.at(-1)).toEqual([0, 'EOF']);
  for (const [code, value] of rows) {
    if (code >= 10 && code < 60) expect(Number.isFinite(Number(value))).toBe(true);
  }
  const kinds = values(0);
  expect(kinds.filter((k) => k === 'POLYLINE')).toHaveLength(
    kinds.filter((k) => k === 'SEQEND').length,
  );
  for (const room of home.floors.flatMap((f) => Object.values(f.rooms))) {
    expect(values(1)).toContain(room.name);
  }
});

test('other alphabets are written by number', () => {
  const bytes = writeDxf(
    {
      layers: {},
      blocks: new Map(),
      shapes: [
        { kind: 'text', layer: '0', at: { x: 1, y: 2 }, text: 'Küche\n5 m² 台所', size: 0.1 },
      ],
    },
    1000,
  );
  const text = latin(bytes);
  expect(text).toContain('Küche 5 m² \\U+53F0\\U+6240');
  expect(text).toContain('\r\n20\r\n-2000\r\n');
});
