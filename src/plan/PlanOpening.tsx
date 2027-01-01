import { openingPreset } from '../catalog/openings';
import { alongWall } from '../model/operations';
import type { Design, Opening } from '../model/types';

/**
 * Plan symbol of a door or window, drawn in metres. Local x runs along the
 * wall and negative y is its left side.
 */
export function PlanOpening({
  design,
  opening: o,
  className,
}: {
  design: Design;
  opening: Opening;
  className: string;
}) {
  const wall = design.walls[o.wall];
  if (!wall) return null;
  const a = design.points[wall.a]!;
  const b = design.points[wall.b]!;
  const centre = alongWall(design, wall, o.at);
  const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  const half = o.width / 2;
  const t = wall.thickness;
  const side = o.swing === 'left' ? -1 : 1;
  const hinge = o.hinge === 'start' ? -1 : 1;

  /** A leaf standing open, with the arc its edge follows. */
  const leaf = (from: number, width: number, direction: number) => {
    const y = (side * t) / 2;
    const sweep = direction * side > 0 ? 0 : 1;
    return (
      <g key={from}>
        <path className="leaf" d={`M${from} ${y}v${side * width}`} />
        <path
          className="swing"
          d={`M${from} ${y + side * width}A${width} ${width} 0 0 ${sweep} ${from + direction * width} ${y}`}
        />
      </g>
    );
  };

  return (
    <g
      data-kind="opening"
      data-id={o.id}
      className={`plan-opening ${className}`}
      transform={`translate(${centre.x} ${centre.y}) rotate(${angle})`}
    >
      <rect x={-half} y={-t / 2} width={o.width} height={t} />
      {o.kind === 'window' && <path d={`M${-half} ${-t / 8}H${half}M${-half} ${t / 8}H${half}`} />}
      {o.style === 'sliding' && (
        <path
          className="leaf"
          d={`M${-half} ${-t / 6}H${half * 0.1}M${-half * 0.1} ${t / 6}H${half}`}
        />
      )}
      {openingPreset(o.style).hinged &&
        (o.style === 'double'
          ? [leaf(-half, half, 1), leaf(half, half, -1)]
          : leaf(hinge * half, o.width, -hinge))}
    </g>
  );
}
