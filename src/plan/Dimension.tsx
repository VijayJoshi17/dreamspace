import { add, distance, leftOf, lerp, scale, sub, unit } from '../model/geometry';
import type { Point } from '../model/types';

export const ends = (p: Point, q: Point) => ({ x1: p.x, y1: p.y, x2: q.x, y2: q.y });

/** A length label beside a line, always reading left to right. */
export function Dimension({
  from,
  to,
  offset,
  text,
  quiet = false,
}: {
  from: Point;
  to: Point;
  offset: number;
  text: string;
  /** Drawn as part of the plan rather than about what is being done. */
  quiet?: boolean;
}) {
  if (distance(from, to) < 24) return null;
  const d = unit(sub(to, from));
  const middle = add(lerp(from, to, 0.5), scale(leftOf(d), offset));
  let angle = (Math.atan2(d.y, d.x) * 180) / Math.PI;
  if (angle > 90 || angle <= -90) angle += 180;
  return (
    <g
      className={`plan-dimension ${quiet ? 'quiet' : ''}`}
      transform={`translate(${middle.x} ${middle.y}) rotate(${angle})`}
    >
      <rect x={-text.length * 3.6 - 5} y={-9} width={text.length * 7.2 + 10} height={18} rx={4} />
      <text>{text}</text>
    </g>
  );
}
