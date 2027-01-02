import { circuits } from '../catalog/electrical';
import { itemType } from '../catalog/furniture';
import type { Design, Item } from '../model/types';

const INK = '#1b2a33';

/** The lines of a symbol as electricians draw it. The wall is at the top. */
const LINES: Record<string, string> = {
  'single-socket': 'M0 0V.07M-.09 .07H.09M-.09 .16A.09 .09 0 0 1 .09 .16',
  'double-socket': 'M0 0V.07M-.09 .07H.09M-.09 .16A.09 .09 0 0 1 .09 .16M-.05 0V.03M.05 0V.03',
  'worktop-socket':
    'M0 0V.07M-.09 .07H.09M-.09 .16A.09 .09 0 0 1 .09 .16M-.05 0V.03M.05 0V.03M-.09 .2H.09',
  'light-switch': 'M0 0V.04M.032 .052L.12 .2L.17 .17',
  'tv-outlet': 'M0 0V.05M-.09 .05H.09V.19H-.09Z',
  'cooker-outlet': 'M0 0V.05M-.09 .05H.09V.23H-.09Z',
  'fuse-box': 'M-.2 0H.2V.14H-.2ZM-.2 .14L.2 0',
  downlight: 'M-.05 -.05L.05 .05M-.05 .05L.05 -.05',
};
const LETTERS: Record<string, { text: string; y: number }> = {
  'tv-outlet': { text: 'TV', y: 0.12 },
  'cooker-outlet': { text: 'C', y: 0.14 },
  'smoke-detector': { text: 'S', y: 0 },
};
const ROUND: Record<string, { y: number; r: number }> = {
  'light-switch': { y: 0.07, r: 0.03 },
  downlight: { y: 0, r: 0.07 },
  'smoke-detector': { y: 0, r: 0.1 },
};

/** Something electrical, larger than it is so that it can be seen and picked up. */
export function PlanSymbol({ item, className }: { item: Item; className: string }) {
  const { type } = item;
  const round = ROUND[type];
  const letters = LETTERS[type];
  const degrees = (item.rotation * 180) / Math.PI;
  const onWall = itemType(type)?.mount === 'wall';
  return (
    <g
      data-kind="item"
      data-id={item.id}
      className={`plan-symbol ${className}`}
      transform={`translate(${item.x} ${item.y}) rotate(${degrees})${onWall ? ` translate(0 ${-item.depth / 2})` : ''}`}
      fill="none"
      stroke={INK}
      strokeWidth={0.018}
    >
      <title>{itemType(type)?.name}</title>
      <circle
        className="spot"
        cy={onWall ? 0.11 : 0}
        r={0.13}
        fill="#fff"
        fillOpacity={0.75}
        stroke="none"
      />
      <path d={LINES[type] ?? ''} />
      {round && <circle cy={round.y} r={round.r} fill="#fff" />}
      {type === 'downlight' && <path d={LINES.downlight} />}
      {letters && (
        <text
          fontSize={letters.text.length > 1 ? 0.09 : 0.12}
          fontWeight={600}
          fill={INK}
          stroke="none"
          textAnchor="middle"
          dominantBaseline="central"
          transform={`translate(0 ${letters.y}) rotate(${-degrees})`}
        >
          {letters.text}
        </text>
      )}
    </g>
  );
}

/** Which switch turns on which lamps. */
export function PlanCircuits({ design }: { design: Design }) {
  return (
    <g
      className="plan-circuits"
      fill="none"
      stroke="#3a6ea5"
      strokeWidth={0.014}
      strokeDasharray=".07 .05"
    >
      {circuits(design).map(({ from, to }, i) => {
        // Bent, so that they are not taken for walls or measures.
        const [dx, dy] = [to.x - from.x, to.y - from.y];
        const [cx, cy] = [(from.x + to.x) / 2 - dy * 0.14, (from.y + to.y) / 2 + dx * 0.14];
        return <path key={i} d={`M${from.x} ${from.y}Q${cx} ${cy} ${to.x} ${to.y}`} />;
      })}
    </g>
  );
}
