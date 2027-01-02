import { bounds, lerp } from '../model/geometry';
import { wallLength } from '../model/operations';
import { roomShapes, wallPolygon } from '../model/topology';
import type { Design, Point } from '../model/types';
import { isPassage } from '../catalog/walking';
import { useDesign } from '../store/design';
import { goTo, useWalk } from '../store/walk';
import { memo, useRef } from 'react';

const path = (points: Point[]) => `M${points.map((p) => `${p.x} ${p.y}`).join('L')}Z`;

/** Where in the home someone is. A tap on it takes them there. */
export function MiniMap() {
  const design = useDesign((s) => s.design);
  const walker = useWalk((s) => s.walker);
  const svg = useRef<SVGSVGElement>(null);
  const box = bounds(Object.values(design.points));
  if (!box || !walker) return null;
  const size = Math.max(box.maxX - box.minX, (box.maxY - box.minY) * 1.4) / 20;
  return (
    <svg
      ref={svg}
      className="mini-map"
      role="img"
      aria-label="Map of this floor"
      viewBox={`${box.minX - 0.2} ${box.minY - 0.2} ${box.maxX - box.minX + 0.4} ${box.maxY - box.minY + 0.4}`}
      onClick={(e) => {
        const at = new DOMPoint(e.clientX, e.clientY).matrixTransform(
          svg.current!.getScreenCTM()!.inverse(),
        );
        goTo({ x: at.x, y: at.y });
      }}
    >
      <Floor design={design} />
      <g
        className="plan-walker"
        pointerEvents="none"
        transform={`translate(${walker.x} ${walker.y}) rotate(${(walker.heading * 180) / Math.PI}) scale(${size / 9})`}
      >
        <path className="sight" d="M0 0L-26 -38A46 46 0 0 1 26 -38Z" />
        <circle r={7} />
      </g>
    </svg>
  );
}

const Floor = memo(function Floor({ design }: { design: Design }) {
  return (
    <>
      {roomShapes(design).map(({ room, outer }) => (
        <path key={room.id} className="room" d={path(outer)}>
          <title>{room.name}</title>
        </path>
      ))}
      {Object.values(design.walls).map((wall) => (
        <path key={wall.id} className="wall" d={path(wallPolygon(design, wall))} />
      ))}
      {Object.values(design.openings)
        .filter((o) => isPassage(o) && design.walls[o.wall])
        .map((o) => {
          const wall = design.walls[o.wall]!;
          const [a, b] = [design.points[wall.a]!, design.points[wall.b]!];
          const at = (s: number) => lerp(a, b, s / wallLength(design, wall));
          const [p, q] = [at(o.at - o.width / 2), at(o.at + o.width / 2)];
          return (
            <path
              key={o.id}
              className="gap"
              strokeWidth={wall.thickness}
              d={`M${p.x} ${p.y}L${q.x} ${q.y}`}
            />
          );
        })}
    </>
  );
});
