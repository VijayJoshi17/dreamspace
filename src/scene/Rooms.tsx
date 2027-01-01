import type { ThreeEvent } from '@react-three/fiber';
import { roomShapes, topology } from '../model/topology';
import type { Design, Point, Room } from '../model/types';
import { useEditor } from '../store/editor';
import { FinishMaterial } from './FinishMaterial';
import { surfaceGeometry, useGeometry } from './geometry';
import { Outline } from './Outline';

export function Rooms({ design }: { design: Design }) {
  const { faces, sides } = topology(design);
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
        height={Math.min(...heights)}
      />
    );
  });
}

function RoomSurfaces({ room, rings, height }: { room: Room; rings: Point[][]; height: number }) {
  const selected = useEditor((s) => s.selection?.kind === 'room' && s.selection.id === room.id);
  const select = useEditor((s) => s.select);
  const shape = JSON.stringify(rings);
  const floor = useGeometry(() => surfaceGeometry(rings, 0, true), [shape]);
  // Ceilings face down, so they are invisible from above.
  const ceiling = useGeometry(() => surfaceGeometry(rings, height, false), [shape, height]);

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 4 || useEditor.getState().tool.type !== 'select') return;
    e.stopPropagation();
    select({ kind: 'room', id: room.id });
  };

  return (
    <>
      <mesh geometry={floor} receiveShadow onClick={onClick}>
        <FinishMaterial finish={room.floor} />
      </mesh>
      <mesh geometry={ceiling} onClick={onClick}>
        <FinishMaterial finish={room.ceiling} />
      </mesh>
      {selected && <Outline points={rings[0]!.map((p) => [p.x, 0.02, p.y])} />}
    </>
  );
}
