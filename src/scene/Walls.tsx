import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useRef } from 'react';
import type { Group } from 'three';
import { dot, leftOf, sub } from '../model/geometry';
import { topology, type WallOutline } from '../model/topology';
import type { Design, Opening, Side, Wall } from '../model/types';
import { openingAt, openingPreset } from '../catalog/openings';
import { placeGhost } from '../store/actions';
import { useDesign } from '../store/design';
import { useEditor } from '../store/editor';
import { FinishMaterial } from './FinishMaterial';
import { useGeometry, WALL_LEFT, WALL_RIGHT, wallGeometry } from './geometry';
import { OpeningMesh } from './OpeningMesh';
import { Outline } from './Outline';

const STUB_HEIGHT = 0.06;

export function Walls({ design }: { design: Design }) {
  const { outlines, sides } = topology(design);
  const openings = Object.values(design.openings);
  return Object.values(design.walls).map((wall) => {
    const { left, right } = sides[wall.id]!;
    const outside = left === undefined ? 'left' : 'right';
    return (
      <WallMesh
        key={wall.id}
        design={design}
        wall={wall}
        outline={outlines[wall.id]!}
        openings={openings.filter((o) => o.wall === wall.id)}
        outside={(left === undefined) !== (right === undefined) ? outside : null}
      />
    );
  });
}

interface Props {
  design: Design;
  wall: Wall;
  outline: WallOutline;
  openings: Opening[];
  /** The side facing away from the home, for walls that have one. */
  outside: Side | null;
}

function WallMesh({ design, wall, outline, openings, outside }: Props) {
  const full = useRef<Group>(null);
  const stub = useRef<Group>(null);
  const selection = useEditor((s) => s.selection);
  const select = useEditor((s) => s.select);
  const cutaway = useEditor((s) => s.cutaway);
  const a = design.points[wall.a]!;
  const b = design.points[wall.b]!;

  const geometry = useGeometry(
    () => wallGeometry(a, b, outline, wall.height, openings),
    [a, b, JSON.stringify(outline), wall.height, JSON.stringify(openings)],
  );
  const stubGeometry = useGeometry(
    () => wallGeometry(a, b, outline, STUB_HEIGHT),
    [a, b, JSON.stringify(outline)],
  );

  useFrame(({ camera }) => {
    if (!full.current || !stub.current) return;
    const towards = sub({ x: camera.position.x, y: camera.position.z }, a);
    const onLeft = dot(towards, leftOf(sub(b, a))) > 0;
    const hidden = cutaway && outside !== null && (outside === 'left') === onLeft;
    full.current.visible = !hidden;
    stub.current.visible = hidden;
  });

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    const tool = useEditor.getState().tool.type;
    if (e.delta > 4 || (tool !== 'select' && tool !== 'opening')) return;
    e.stopPropagation();
    if (tool === 'opening') return placeGhost();
    const material = e.face?.materialIndex;
    select({
      kind: 'wall',
      id: wall.id,
      side: material === WALL_LEFT ? 'left' : material === WALL_RIGHT ? 'right' : undefined,
    });
  };

  const onPointerMove = (e: ThreeEvent<PointerEvent>) => {
    const { tool, setGhost } = useEditor.getState();
    if (tool.type !== 'opening') return;
    e.stopPropagation();
    const p = { x: e.point.x, y: e.point.z };
    setGhost(openingAt(useDesign.getState().design, openingPreset(tool.style), p, 0.2));
  };
  const onPointerOut = () => useEditor.getState().setGhost(null);
  const ghost = useEditor((s) => (s.ghost?.wall === wall.id ? s.ghost : null));

  const selected = selection?.kind === 'wall' && selection.id === wall.id;
  const side = selected ? selection.side : undefined;
  return (
    <>
      <group ref={full}>
        <mesh
          geometry={geometry}
          castShadow
          receiveShadow
          onClick={onClick}
          onPointerMove={onPointerMove}
          onPointerOut={onPointerOut}
        >
          <FinishMaterial attach="material-0" finish={wall.left} />
          <FinishMaterial attach="material-1" finish={wall.right} />
          <FinishMaterial attach="material-2" finish={RIM} />
        </mesh>
        {openings.map((o) => (
          <OpeningMesh key={o.id} design={design} wall={wall} opening={o} />
        ))}
        {ghost && (
          <OpeningMesh key="ghost" design={design} wall={wall} opening={ghost} ghost />
        )}
      </group>
      <group ref={stub} visible={false}>
        <mesh geometry={stubGeometry} receiveShadow onClick={onClick}>
          <FinishMaterial attach="material-0" finish={RIM} />
          <FinishMaterial attach="material-1" finish={RIM} />
          <FinishMaterial attach="material-2" finish={RIM} />
        </mesh>
      </group>
      {selected &&
        (['left', 'right'] as const)
          .filter((s) => side === undefined || s === side)
          .map((s) => {
            const [p, q] =
              s === 'left' ? [outline.aLeft, outline.bLeft] : [outline.aRight, outline.bRight];
            return (
              <Outline
                key={s}
                points={[
                  [p.x, 0, p.y],
                  [q.x, 0, q.y],
                  [q.x, wall.height, q.y],
                  [p.x, wall.height, p.y],
                ]}
              />
            );
          })}
    </>
  );
}

const RIM = { material: 'paint', color: '#e4e2dc' };
