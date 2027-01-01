import type { Point } from '../model/types';
import { teleport, useWalk } from '../store/walk';

interface Props {
  toScreen: (p: Point) => Point;
  toPlan: (x: number, y: number) => Point;
}

/** Where the walker is and what they see. Dragging moves them. */
export function PlanWalker({ toScreen, toPlan }: Props) {
  const walker = useWalk((s) => s.walker);
  if (!walker) return null;
  const { x, y } = toScreen(walker);
  return (
    <g
      className="plan-walker"
      transform={`translate(${x} ${y}) rotate(${(walker.heading * 180) / Math.PI})`}
      onPointerDown={(e) => {
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        e.stopPropagation();
        teleport(toPlan(e.clientX, e.clientY));
      }}
    >
      <path className="sight" d="M0 0L-38 -56A68 68 0 0 1 38 -56Z" />
      <circle r={9} />
      <title>Drag to stand somewhere else</title>
    </g>
  );
}
