import { useId, useMemo } from 'react';
import { DEFAULT_SITE, sunAt, sunPatches } from '../model/sun';
import { roomShapes } from '../model/topology';
import type { Point } from '../model/types';
import { useDesign } from '../store/design';
import { useEditor } from '../store/editor';

const path = (points: Point[]) => `M${points.map((p) => `${p.x} ${p.y}`).join('L')}Z`;

/** Where the sun falls on the floor at the chosen time. */
export function PlanSun() {
  const id = useId().replace(/[^\w-]/g, '');
  const home = useDesign((s) => s.home);
  const design = useDesign((s) => s.design);
  const hour = useEditor((s) => s.hour);
  const month = useEditor((s) => s.month);
  const patches = useMemo(
    () => sunPatches(home, design, sunAt(home.site ?? DEFAULT_SITE, month, hour)),
    [home, design, month, hour],
  );
  return (
    <g pointerEvents="none" className="plan-sun">
      {roomShapes(design).map(({ room, outer, holes }) => {
        const own = patches.filter((p) => p.room === room.id);
        if (own.length === 0) return null;
        return (
          <g key={room.id}>
            <clipPath id={`${id}-${room.id}`}>
              <path d={[outer, ...holes].map(path).join('')} clipRule="evenodd" />
            </clipPath>
            <g clipPath={`url(#${id}-${room.id})`}>
              <path d={own.map((p) => path(p.area)).join('')} />
            </g>
          </g>
        );
      })}
    </g>
  );
}
