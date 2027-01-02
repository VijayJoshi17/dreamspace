import { gardenItems } from '../catalog/garden';
import { finishColor, lighten } from '../catalog/materials';
import { areaOutline } from '../model/garden';
import type { Design, Point } from '../model/types';
import { PlanItem } from './PlanItem';

const path = (points: Point[]) => `M${points.map((p) => `${p.x} ${p.y}`).join('L')}Z`;

/** The ground around the home, below everything else. */
export function PlanGarden({ design, selected }: { design: Design; selected?: string }) {
  return (
    <>
      {Object.values(design.areas).map((area) => (
        <path
          key={area.id}
          data-kind="area"
          data-id={area.id}
          className={`plan-area ${area.id === selected ? 'selected' : ''}`}
          d={path(areaOutline(area))}
          fill={lighten(finishColor(area.finish), 0.45)}
        />
      ))}
      <g pointerEvents="none">
        {gardenItems(design).map(({ item }) => (
          <PlanItem key={item.id} item={item} className="" />
        ))}
      </g>
    </>
  );
}
