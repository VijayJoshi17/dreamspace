import { useId } from 'react';
import { tallAreas } from '../model/attic';
import { roomShapes } from '../model/topology';
import type { Design, Point } from '../model/types';

const path = (points: Point[]) => `M${points.map((p) => `${p.x} ${p.y}`).join('L')}Z`;

/** Shades the floor where the ceiling is too low to stand upright. */
export function PlanLow({ design }: { design: Design }) {
  const id = useId().replace(/[^\w-]/g, '');
  if (!design.slope) return null;
  const rooms = roomShapes(design).map(({ outer, holes }) => [outer, ...holes].map(path).join(''));
  return (
    <g pointerEvents="none">
      <mask id={id} maskUnits="userSpaceOnUse" x={-1e4} y={-1e4} width={2e4} height={2e4}>
        {rooms.map((d, i) => (
          <path key={i} d={d} fill="#fff" fillRule="evenodd" />
        ))}
        {tallAreas(design).map((area, i) => (
          <path key={i} d={path(area)} fill="#000" />
        ))}
      </mask>
      <g mask={`url(#${id})`}>
        {rooms.map((d, i) => (
          <path key={i} d={d} fill="#1b2a33" fillOpacity={0.13} fillRule="evenodd" />
        ))}
      </g>
    </g>
  );
}
