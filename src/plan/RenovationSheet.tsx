import { partPolygon, worksBetween, type Hole, type Part } from '../catalog/renovation';
import { bounds, labelPoint } from '../model/geometry';
import { floorArea, roomShapes, wallPolygon } from '../model/topology';
import type { Design, Point } from '../model/types';
import { formatArea, formatLength, type Units } from '../model/units';
import { PlanOpening } from './PlanOpening';
import { Length, STYLE } from './PlanSheet';

// What drawings for builders use: yellow comes down, red is new.
export const DOWN = '#f4c430';
export const NEW = '#d9412b';
const KEPT = '#77848b';
const MARGIN = 0.8;

const path = (points: Point[]) => `M${points.map((p) => `${p.x} ${p.y}`).join('L')}Z`;

export interface Pair {
  before: Design;
  after: Design;
}

export function worksBounds({ before, after }: Pair) {
  const box = bounds([...Object.values(before.points), ...Object.values(after.points)]);
  if (!box) return null;
  return {
    x: box.minX - MARGIN,
    y: box.minY - MARGIN,
    width: box.maxX - box.minX + MARGIN * 2,
    height: box.maxY - box.minY + MARGIN * 2,
  };
}

/** One floor with what comes down, what stays and what is built. */
export function RenovationSheet(props: Pair & { units: Units; width: string; height: string }) {
  const { before, after, units, width, height } = props;
  const box = worksBounds({ before, after });
  if (!box) return null;
  const works = worksBetween(before, after);
  const shape = (design: Design, part: Part) =>
    path(part.whole ? wallPolygon(design, design.walls[part.wall]!) : partPolygon(part));
  const length = (part: Part, i: number) => (
    <Length
      key={i}
      a={part.from}
      b={part.to}
      gap={part.thickness / 2 + 0.12}
      text={formatLength(part.length, units)}
    />
  );
  /** A frame around an opening in a wall that stays. */
  const around = (hole: Hole) => path(partPolygon({ ...hole, thickness: hole.thickness + 0.1 }));
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={width}
      height={height}
      viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`}
    >
      <style>{STYLE}</style>
      <rect {...box} fill="#fff" />
      {roomShapes(after).map(({ room, outer, holes }) => (
        <path
          key={room.id}
          d={[outer, ...holes].map(path).join('')}
          fill="#f5f6f5"
          fillRule="evenodd"
        />
      ))}
      {Object.values(after.walls).map((w) => (
        <path key={w.id} d={path(wallPolygon(after, w))} fill={KEPT} />
      ))}
      {works.remove.map((part, i) => (
        <path
          key={i}
          className="down"
          d={shape(before, part)}
          fill={DOWN}
          fillOpacity={0.75}
          stroke="#1b2a33"
          strokeWidth={0.015}
          strokeDasharray=".09 .06"
        />
      ))}
      {works.build.map((part, i) => (
        <path key={i} className="new" d={shape(after, part)} fill={NEW} />
      ))}
      {works.close.map((hole, i) => (
        <path key={i} d={path(partPolygon(hole))} fill={NEW} />
      ))}
      {Object.values(after.openings).map((o) => (
        <PlanOpening key={o.id} design={after} opening={o} className="" />
      ))}
      {works.cut.map((hole, i) => (
        <path
          key={i}
          d={around(hole)}
          fill="none"
          stroke={DOWN}
          strokeWidth={0.05}
          strokeDasharray=".12 .06"
        />
      ))}
      {roomShapes(after).map(({ room, face, outer, holes }) => {
        const p = labelPoint(outer, holes);
        return (
          <g key={room.id} className="halo">
            <text x={p.x} y={p.y - 0.11} fontSize={0.21} fontWeight={600}>
              {room.name}
            </text>
            <text x={p.x} y={p.y + 0.13} fontSize={0.17}>
              {formatArea(floorArea(after, face), units)}
            </text>
          </g>
        );
      })}
      <g className="dimension halo">
        {works.remove.map(length)}
        {works.build.map(length)}
      </g>
    </svg>
  );
}
