import { Fragment } from 'react';
import { isElectrical } from '../catalog/electrical';
import { itemType } from '../catalog/furniture';
import { finishColor, lighten } from '../catalog/materials';
import { footprint } from '../catalog/placing';
import { add, bounds, distance, labelPoint, leftOf, scale, sub, unit } from '../model/geometry';
import { wholeWalls } from '../model/curve';
import { areaOutline } from '../model/garden';
import { floorArea, roomShapes, wallPolygon } from '../model/topology';
import type { Design, Point } from '../model/types';
import { formatArea, formatLength, type Units } from '../model/units';
import { PlanGarden } from './PlanGarden';
import { PlanItem } from './PlanItem';
import { PlanLow } from './PlanLow';
import { PlanCircuits } from './PlanSymbol';
import { PlanOpening } from './PlanOpening';

const INK = '#1b2a33';
const MUTED = '#5a6a73';
/** Space around the home, in metres. */
const MARGIN = 0.7;

// Everything a drawing needs when it leaves the app, with lines in metres.
export const STYLE = `
text { font-family: 'Instrument Sans Variable', 'Instrument Sans', Helvetica, Arial, sans-serif; fill: ${INK}; text-anchor: middle; dominant-baseline: central }
.plan-item { stroke: ${MUTED}; stroke-width: .012 }
.plan-item .footprint { fill: none; stroke: none }
.plan-area { stroke: ${MUTED}; stroke-width: .012 }
.plan-opening { fill: none; stroke: ${INK}; stroke-width: .015 }
.plan-opening rect { fill: #fff }
.plan-opening .leaf { stroke-width: .035 }
.plan-opening .swing { stroke-dasharray: .05 .05 }
.halo { paint-order: stroke; stroke: #fff; stroke-opacity: .85; stroke-width: .05; stroke-linejoin: round }
.dimension text { font-size: .17px; fill: ${MUTED} }
.dimension line { stroke: ${MUTED}; stroke-width: .012 }
`;

const path = (points: Point[]) => `M${points.map((p) => `${p.x} ${p.y}`).join('L')}Z`;

/** The part of the plan that a drawing covers, in metres. */
export function sheetBounds(design: Design, garden = false) {
  const home = bounds(Object.values(design.points));
  const areas = Object.values(design.areas);
  // A garden would leave little room for the home, so it gets a sheet of its own.
  const near = (p: Point) =>
    garden ||
    !home ||
    areas.length === 0 ||
    (p.x > home.minX - 1 && p.x < home.maxX + 1 && p.y > home.minY - 1 && p.y < home.maxY + 1);
  const box = bounds([
    ...Object.values(design.points),
    ...Object.values(design.items).filter(near).flatMap(footprint),
    ...(garden || !home ? areas.flatMap(areaOutline) : []),
    ...Object.values(design.notes).flatMap((n) => (n.kind === 'label' ? [n] : [n.a, n.b])),
  ]);
  if (!box) return null;
  return {
    x: box.minX - MARGIN,
    y: box.minY - MARGIN,
    width: box.maxX - box.minX + MARGIN * 2,
    height: box.maxY - box.minY + MARGIN * 2,
  };
}

interface Props {
  design: Design;
  units: Units;
  /** Size on paper or on screen, such as `120mm`. */
  width: string;
  height: string;
  /** Shows sockets, switches and lights, with everything else in the background. */
  electrical?: boolean;
  /** Shows all of the garden rather than only what is beside the home. */
  garden?: boolean;
}

/** A complete drawing of one floor that does not depend on the app. */
export function PlanSheet({
  design,
  units,
  width,
  height,
  electrical = false,
  garden = false,
}: Props) {
  const box = sheetBounds(design, garden);
  if (!box) return null;
  const items = Object.values(design.items)
    .filter((i) => itemType(i.type) && !isElectrical(i))
    .sort((i, j) => i.elevation + i.height - (j.elevation + j.height));
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={width}
      height={height}
      viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`}
    >
      <style>{STYLE}</style>
      <rect {...box} fill="#fff" />
      <PlanGarden design={design} />
      {roomShapes(design).map(({ room, outer, holes }) => (
        <path
          key={room.id}
          d={[outer, ...holes].map(path).join('')}
          fill={lighten(finishColor(room.floor), 0.22)}
          fillRule="evenodd"
        />
      ))}
      <PlanLow design={design} />
      <g opacity={electrical ? 0.45 : undefined}>
        {items.map((item) => (
          <PlanItem key={item.id} item={item} className="" />
        ))}
      </g>
      {Object.values(design.walls).map((w) => (
        <path
          key={w.id}
          d={path(wallPolygon(design, w))}
          fill={INK}
          stroke={INK}
          strokeWidth={0.01}
        />
      ))}
      {Object.values(design.openings).map((o) => (
        <PlanOpening key={o.id} design={design} opening={o} className="" />
      ))}
      {roomShapes(design).map(({ room, face, outer, holes }) => {
        const p = labelPoint(outer, holes);
        return (
          <g key={room.id} className="halo">
            <text x={p.x} y={p.y - 0.11} fontSize={0.21} fontWeight={600}>
              {room.name}
            </text>
            <text x={p.x} y={p.y + 0.13} fontSize={0.17}>
              {formatArea(floorArea(design, face), units)}
            </text>
          </g>
        );
      })}
      <g className="dimension halo">
        {wholeWalls(design).map(({ walls, a, b, bend, length }) => {
          const w = walls[0]!;
          if (distance(a, b) < 0.6) return null;
          return (
            <Length
              key={w.id}
              a={a}
              b={b}
              gap={w.thickness / 2 + 0.12}
              bend={bend}
              text={formatLength(length, units)}
            />
          );
        })}
      </g>
      {electrical && (
        <>
          <PlanCircuits design={design} />
          {Object.values(design.items)
            .filter(isElectrical)
            .map((item) => (
              <PlanItem key={item.id} item={item} className="" />
            ))}
        </>
      )}
      {Object.values(design.notes).map((note) =>
        note.kind === 'label' ? (
          <text key={note.id} x={note.x} y={note.y} fontSize={note.size} fontWeight={600}>
            {note.text}
          </text>
        ) : (
          <Fragment key={note.id}>
            <g className="dimension">
              <line x1={note.a.x} y1={note.a.y} x2={note.b.x} y2={note.b.y} />
            </g>
            <g className="dimension halo">
              <Length
                a={note.a}
                b={note.b}
                gap={0.12}
                text={formatLength(distance(note.a, note.b), units)}
              />
            </g>
          </Fragment>
        ),
      )}
    </svg>
  );
}

/** A length written along a line, readable from below or from the right. */
export function Length(props: { a: Point; b: Point; gap: number; text: string; bend?: number }) {
  const { gap, text, bend = 0 } = props;
  const out = scale(leftOf(unit(sub(props.b, props.a))), bend);
  const [a, b] = [add(props.a, out), add(props.b, out)];
  let angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  if (angle > 89.9 || angle <= -90.1) angle += 180;
  return (
    <text
      transform={`translate(${(a.x + b.x) / 2} ${(a.y + b.y) / 2}) rotate(${angle}) translate(0 ${-gap})`}
      stroke="none"
    >
      {text}
    </text>
  );
}
