import { isElectrical } from '../catalog/electrical';
import { itemType } from '../catalog/furniture';
import { finishColor, lighten } from '../catalog/materials';
import { planSymbol } from '../catalog/symbol';
import type { Item } from '../model/types';
import { PlanSymbol } from './PlanSymbol';

/** A piece of furniture from above, drawn in metres. */
export function PlanItem({ item, className }: { item: Item; className: string }) {
  const type = itemType(item.type);
  if (!type) return null;
  if (isElectrical(item)) return <PlanSymbol item={item} className={className} />;
  const { width, depth } = item;
  return (
    <g
      data-kind="item"
      data-id={item.id}
      className={`plan-item ${className}`}
      transform={`translate(${item.x} ${item.y}) rotate(${(item.rotation * 180) / Math.PI})`}
    >
      <title>{type.name}</title>
      {planSymbol(type, width, depth, item.height).map(({ slot, d }, i) => (
        <path
          key={i}
          d={d}
          // Lightened, so that lines and labels stay readable.
          fill={lighten(finishColor(item.finishes[slot] ?? type.slots[slot]!.finish), 0.6)}
        />
      ))}
      <path className="footprint" d={`M${-width / 2} ${-depth / 2}h${width}v${depth}h${-width}Z`} />
    </g>
  );
}
