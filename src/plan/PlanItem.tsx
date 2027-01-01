import { itemType } from '../catalog/furniture';
import { finishColor } from '../catalog/materials';
import { planSymbol } from '../catalog/symbol';
import type { Item } from '../model/types';

/** A piece of furniture from above, drawn in metres. */
export function PlanItem({ item, className }: { item: Item; className: string }) {
  const type = itemType(item.type);
  if (!type) return null;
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
          fill={`color-mix(in srgb, ${finishColor(item.finishes[slot] ?? type.slots[slot]!.finish)} 60%, white)`}
        />
      ))}
      <path className="footprint" d={`M${-width / 2} ${-depth / 2}h${width}v${depth}h${-width}Z`} />
    </g>
  );
}
