import type { ThreeEvent } from '@react-three/fiber';
import { atticOf, type Attic } from '../model/attic';
import { contains } from '../model/geometry';
import { ROOF_WINDOW, windowHole } from '../model/roof';
import { slopeAt } from '../catalog/placing';
import { roomShapes, topology } from '../model/topology';
import type { Design, Point, Room } from '../model/types';
import { useEditor } from '../store/editor';
import { materialFor } from './materials';
import { ceilingGeometry, surfaceGeometry, useGeometry } from './geometry';
import { Outline } from './Outline';

interface Props {
  design: Design;
  /** Openings for stairs, in the floor and in the ceiling. */
  floorHoles: Point[][];
  ceilingHoles: Point[][];
  /** Whether ceilings keep the sun out. */
  closed: boolean;
}

export function Rooms({ design, floorHoles, ceilingHoles, closed }: Props) {
  const { faces, sides } = topology(design);
  const attic = atticOf(design);
  const windows = Object.values(design.items)
    .filter((i) => i.type === ROOF_WINDOW)
    .map((i) => windowHole(i, slopeAt(design, i)));
  return roomShapes(design).map(({ room, face, outer, holes }) => {
    const index = faces.indexOf(face);
    const heights = Object.values(design.walls)
      .filter((w) => sides[w.id]!.left === index || sides[w.id]!.right === index)
      .map((w) => w.height);
    return (
      <RoomSurfaces
        key={room.id}
        room={room}
        rings={[outer, ...holes]}
        floorHoles={floorHoles.filter((h) => contains(outer, h[0]!))}
        ceilingHoles={[...ceilingHoles, ...windows].filter((h) =>
          h.every((p) => contains(outer, p)),
        )}
        closed={closed}
        height={Math.min(...heights)}
        attic={attic}
      />
    );
  });
}

function RoomSurfaces({
  room,
  rings,
  floorHoles,
  ceilingHoles,
  closed,
  height,
  attic,
}: Omit<Props, 'design'> & {
  room: Room;
  rings: Point[][];
  height: number;
  attic: Attic | null;
}) {
  const selected = useEditor((s) => s.selection?.kind === 'room' && s.selection.id === room.id);
  const select = useEditor((s) => s.select);
  const shape = JSON.stringify(rings);
  const floor = useGeometry(
    () => surfaceGeometry([...rings, ...floorHoles], 0, true),
    [shape, JSON.stringify(floorHoles)],
  );
  // Ceilings face down, so they are invisible from above.
  const ceiling = useGeometry(
    () =>
      attic
        ? ceilingGeometry([...rings, ...ceilingHoles], height, attic)
        : surfaceGeometry([...rings, ...ceilingHoles], height, false),
    [shape, height, JSON.stringify(ceilingHoles), attic && JSON.stringify(attic.planes)],
  );

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 4 || useEditor.getState().tool.type !== 'select') return;
    e.stopPropagation();
    select({ kind: 'room', id: room.id });
  };

  return (
    <>
      <mesh geometry={floor} material={materialFor(room.floor)} receiveShadow onClick={onClick} />
      <mesh
        geometry={ceiling}
        material={materialFor(room.ceiling)}
        castShadow={closed}
        onClick={onClick}
      />
      {selected && <Outline points={rings[0]!.map((p) => [p.x, 0.02, p.y])} />}
    </>
  );
}
