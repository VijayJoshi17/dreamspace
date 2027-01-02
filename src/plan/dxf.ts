import { isValidElement, type ReactElement, type ReactNode } from 'react';
import type { Point } from '../model/types';

/** A corner, and how much the line to the next one is bent: the tangent of a quarter of its angle. */
export interface Vertex extends Point {
  bulge?: number;
}

export type Shape =
  | { kind: 'line'; points: Vertex[]; closed?: boolean; dashed?: boolean }
  | { kind: 'text'; at: Point; text: string; size: number; angle?: number }
  | { kind: 'block'; name: string; at: Point; angle: number };

export type Drawn = Shape & { layer: string };

export interface Dxf {
  /** Layers with their colour number. */
  layers: Record<string, number>;
  blocks: Map<string, Drawn[]>;
  shapes: Drawn[];
}

/** Files of this age only have Western characters. CAD programs read others by number. */
const plain = (text: string) =>
  [...text.replace(/[\r\n]+/g, ' ')]
    .flatMap((c) => c.split(''))
    .map((c) => {
      const code = c.charCodeAt(0);
      if (code < 32) return ' ';
      return code < 127 || (code >= 160 && code < 256)
        ? c
        : `\\U+${code.toString(16).toUpperCase().padStart(4, '0')}`;
    })
    .join('');

/**
 * Writes a drawing as DXF R12, which every CAD program reads. Coordinates come
 * in metres with y going down, and leave in drawing units with y going up.
 */
export function writeDxf(
  { layers, blocks, shapes }: Dxf,
  unitsPerMetre: number,
): Uint8Array<ArrayBuffer> {
  const out: string[] = [];
  const put = (...pairs: (string | number)[]) => out.push(...pairs.map(String));
  const n = (metres: number) => +(metres * unitsPerMetre).toFixed(4) + 0;
  const point = ({ x, y }: Point, offset = 0) =>
    put(10 + offset, n(x), 20 + offset, n(-y), 30 + offset, 0);
  const degrees = (angle = 0) => +((((-angle * 180) / Math.PI) % 360) + 0).toFixed(4);

  const draw = (shape: Drawn) => {
    if (shape.kind === 'block') {
      put(0, 'INSERT', 8, shape.layer, 2, shape.name);
      point(shape.at);
      put(50, degrees(shape.angle));
    } else if (shape.kind === 'text') {
      put(0, 'TEXT', 8, shape.layer);
      point(shape.at);
      put(40, n(shape.size), 1, plain(shape.text), 50, degrees(shape.angle));
      put(7, 'STANDARD', 72, 1);
      point(shape.at, 1);
      put(73, 2);
    } else {
      put(0, 'POLYLINE', 8, shape.layer);
      if (shape.dashed) put(6, 'DASHED');
      put(66, 1);
      point({ x: 0, y: 0 });
      put(70, shape.closed ? 1 : 0);
      for (const vertex of shape.points) {
        put(0, 'VERTEX', 8, shape.layer);
        point(vertex);
        if (vertex.bulge) put(42, +vertex.bulge.toFixed(8));
      }
      put(0, 'SEQEND', 8, shape.layer);
    }
  };
  const table = (name: string, count: number, entries: () => void) => {
    put(0, 'TABLE', 2, name, 70, count);
    entries();
    put(0, 'ENDTAB');
  };

  put(
    0,
    'SECTION',
    2,
    'HEADER',
    9,
    '$ACADVER',
    1,
    'AC1009',
    9,
    '$DWGCODEPAGE',
    3,
    'ANSI_1252',
    0,
    'ENDSEC',
  );
  put(0, 'SECTION', 2, 'TABLES');
  table('LTYPE', 2, () => {
    put(0, 'LTYPE', 2, 'CONTINUOUS', 70, 0, 3, 'Solid', 72, 65, 73, 0, 40, 0);
    put(0, 'LTYPE', 2, 'DASHED', 70, 0, 3, '__ __ __', 72, 65, 73, 2, 40, n(0.12));
    put(49, n(0.07), 49, n(-0.05));
  });
  table('LAYER', Object.keys(layers).length + 1, () => {
    for (const [name, color] of Object.entries({ '0': 7, ...layers })) {
      put(0, 'LAYER', 2, name, 70, 0, 62, color, 6, 'CONTINUOUS');
    }
  });
  table('STYLE', 1, () => {
    put(0, 'STYLE', 2, 'STANDARD', 70, 0, 40, 0, 41, 1, 50, 0, 71, 0, 42, 1, 3, 'arial.ttf', 4, '');
  });
  put(0, 'ENDSEC', 0, 'SECTION', 2, 'BLOCKS');
  for (const [name, content] of blocks) {
    put(0, 'BLOCK', 8, '0', 2, name, 70, 0);
    point({ x: 0, y: 0 });
    put(3, name, 1, '');
    content.forEach(draw);
    put(0, 'ENDBLK', 8, '0');
  }
  put(0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES');
  shapes.forEach(draw);
  put(0, 'ENDSEC', 0, 'EOF');
  // One byte for each character, which `plain` makes sure of.
  return Uint8Array.from(`${out.join('\r\n')}\r\n`, (c) => c.charCodeAt(0));
}

/** The lines of an SVG path. It knows the commands that the symbols of the plan use. */
export function pathLines(d: string): { points: Vertex[]; closed: boolean }[] {
  const tokens = d.match(/[a-z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) ?? [];
  const lines: { points: Vertex[]; closed: boolean }[] = [];
  let at: Point = { x: 0, y: 0 };
  let command = '';
  let i = 0;
  const next = () => Number(tokens[i++]);
  const line = () => lines.at(-1)!.points;
  const to = (p: Point) => line().push((at = p));
  while (i < tokens.length) {
    if (/[a-z]/i.test(tokens[i]!)) command = tokens[i++]!;
    const from = command === command.toLowerCase() ? at : { x: 0, y: 0 };
    switch (command.toUpperCase()) {
      case 'M':
        at = { x: from.x + next(), y: from.y + next() };
        lines.push({ points: [at], closed: false });
        command = command === 'm' ? 'l' : 'L';
        break;
      case 'L':
        to({ x: from.x + next(), y: from.y + next() });
        break;
      case 'H':
        to({ x: from.x + next(), y: at.y });
        break;
      case 'V':
        to({ x: at.x, y: from.y + next() });
        break;
      case 'A': {
        const radius = next();
        i += 2;
        const [large, sweep] = [next(), next()];
        const end = { x: from.x + next(), y: from.y + next() };
        const half = Math.hypot(end.x - at.x, end.y - at.y) / 2;
        const angle = 2 * Math.asin(Math.min(1, half / radius));
        const bulge = Math.tan((large ? Math.PI * 2 - angle : angle) / 4);
        line().at(-1)!.bulge = sweep ? -bulge : bulge;
        to(end);
        break;
      }
      case 'Q': {
        const [a, c] = [at, { x: from.x + next(), y: from.y + next() }];
        const b = { x: from.x + next(), y: from.y + next() };
        for (let k = 1; k <= 12; k++) {
          const t = k / 12;
          const [p, q, r] = [(1 - t) ** 2, 2 * t * (1 - t), t * t];
          to({ x: p * a.x + q * c.x + r * b.x, y: p * a.y + q * c.y + r * b.y });
        }
        break;
      }
      case 'Z':
        lines.at(-1)!.closed = true;
        at = line()[0]!;
        break;
      default:
        throw new Error(`Cannot draw ${command}`);
    }
  }
  return lines;
}

type Drawing = ReactElement<Record<string, unknown> & { children?: ReactNode }>;

/**
 * Everything that some SVG elements draw, in the coordinates around them. It
 * works with components that are plain functions, without hooks.
 */
export function svgShapes(root: ReactNode, skip?: (el: Drawing) => boolean): Shape[] {
  const shapes: Shape[] = [];
  const walk = (node: ReactNode, map: (p: Point) => Point, turned: number, dashed: boolean) => {
    if (Array.isArray(node)) return node.forEach((n) => walk(n as ReactNode, map, turned, dashed));
    if (!isValidElement(node)) return;
    const el = node as Drawing;
    const { type, props } = el;
    if (typeof type === 'function') {
      return walk((type as (p: unknown) => ReactNode)(props), map, turned, dashed);
    }
    if (skip?.(el)) return;
    const steps = [...String(props.transform ?? '').matchAll(/(\w+)\(([^)]*)\)/g)];
    for (const [, name, args] of steps) {
      const [a = 0, b = 0] = args!.split(/[\s,]+/).map(Number);
      const outer = map;
      if (name === 'translate') map = (p) => outer({ x: p.x + a, y: p.y + b });
      else {
        const angle = (a * Math.PI) / 180;
        const [c, s] = [Math.cos(angle), Math.sin(angle)];
        map = (p) => outer({ x: p.x * c - p.y * s, y: p.x * s + p.y * c });
        turned += angle;
      }
    }
    dashed ||= props.strokeDasharray !== undefined || props.className === 'swing';
    const num = (name: string) => Number(props[name] ?? 0);
    const add = (points: Vertex[], closed: boolean) =>
      shapes.push({
        kind: 'line',
        points: points.map((p) => ({ ...p, ...map(p) })),
        closed,
        dashed,
      });
    if (type === 'path') {
      for (const { points, closed } of pathLines(String(props.d))) add(points, closed);
    } else if (type === 'rect') {
      const [x, y, w, h] = [num('x'), num('y'), num('width'), num('height')];
      const corners = [
        { x, y },
        { x: x + w, y },
        { x: x + w, y: y + h },
        { x, y: y + h },
      ];
      add(corners, true);
    } else if (type === 'circle') {
      const [x, y, r] = [num('cx'), num('cy'), num('r')];
      const halves = [
        { x: x - r, y, bulge: 1 },
        { x: x + r, y, bulge: 1 },
      ];
      add(halves, true);
    } else if (type === 'text') {
      shapes.push({
        kind: 'text',
        at: map({ x: num('x'), y: num('y') }),
        text: String(props.children),
        size: num('fontSize') * 0.72,
        angle: turned,
      });
    }
    walk(props.children, map, turned, dashed);
  };
  walk(root, (p) => p, 0, false);
  return shapes;
}
