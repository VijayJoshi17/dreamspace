import { isElectrical } from '../catalog/electrical';
import { itemType } from '../catalog/furniture';
import { finishColor, lighten } from '../catalog/materials';
import { planSymbol } from '../catalog/symbol';
import { CHEEK, eavesOf, isDormer } from '../model/dormer';
import type { Item } from '../model/types';
import { PlanSymbol } from './PlanSymbol';

/** A piece of furniture from above, drawn in metres. */
export function PlanItem({ item, className }: { item: Item; className: string }) {
  const type = itemType(item.type);
  if (!type) return null;
  if (isElectrical(item)) return <PlanSymbol item={item} className={className} />;
  const { width, depth } = item;
  if (type.mount === 'roof') return <PlanRoofWindow item={item} className={className} />;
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

/** Above everything else, so it is only an outline that things below show through. */
function PlanRoofWindow({ item, className }: { item: Item; className: string }) {
  const [w, d] = [item.width, item.depth];
  const outline = `M${-w / 2} ${-d / 2}h${w}v${d}h${-w}Z`;
  const back = item.type === 'dormer' ? d * (eavesOf(true, w, item.height) / item.height) : d;
  const lines = !isDormer(item)
    ? `M${-w / 2} ${-d / 2}L${w / 2} ${d / 2}M${w / 2} ${-d / 2}L${-w / 2} ${d / 2}`
    : // The ridge and valleys of a pointed roof, and the window in front.
      `M${-w / 2} ${d / 2 - CHEEK}h${w}` +
      (item.type === 'dormer'
        ? `M0 ${d / 2}V${-d / 2}L${-w / 2} ${d / 2 - back}M0 ${-d / 2}L${w / 2} ${d / 2 - back}`
        : '');
  return (
    <g
      data-kind="item"
      data-id={item.id}
      className={`plan-item ${className}`}
      transform={`translate(${item.x} ${item.y}) rotate(${(item.rotation * 180) / Math.PI})`}
    >
      <title>{itemType(item.type)?.name}</title>
      <path d={outline} fill="#fff" fillOpacity={0.35} strokeDasharray=".1 .06" />
      <path d={lines} fill="none" strokeDasharray=".1 .06" />
      <path className="footprint" d={outline} />
    </g>
  );
}
