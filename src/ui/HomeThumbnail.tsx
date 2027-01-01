import { finishColor } from '../catalog/materials';
import { bounds } from '../model/geometry';
import { roomShapes, wallPolygon } from '../model/topology';
import type { Home, Point } from '../model/types';

const path = (points: Point[]) => `M${points.map((p) => `${p.x} ${p.y}`).join('L')}Z`;

/** The plan of a home's lowest floor that has walls. */
export function HomeThumbnail({ home }: { home: Home }) {
  const floor = home.floors.find((f) => Object.keys(f.walls).length > 0);
  const box = floor && bounds(Object.values(floor.points));
  if (!floor || !box) return <svg className="home-thumbnail" aria-hidden="true" />;
  const margin = 0.4;
  const size = [box.maxX - box.minX + margin * 2, box.maxY - box.minY + margin * 2];
  return (
    <svg
      className="home-thumbnail"
      viewBox={`${box.minX - margin} ${box.minY - margin} ${size[0]} ${size[1]}`}
      aria-hidden="true"
    >
      {roomShapes(floor).map(({ room, outer, holes }) => (
        <path
          key={room.id}
          d={[outer, ...holes].map(path).join('')}
          fillRule="evenodd"
          fill={finishColor(room.floor)}
          opacity={0.55}
        />
      ))}
      {Object.values(floor.walls).map((w) => (
        <path key={w.id} d={path(wallPolygon(floor, w))} fill="#1b2a33" />
      ))}
    </svg>
  );
}
