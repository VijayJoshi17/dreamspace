import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useRef } from 'react';
import type { Group } from 'three';
import { atticOf, profile } from '../model/attic';
import { distance, dot, leftOf, lerp, sub } from '../model/geometry';
import { SLAB } from '../model/home';
import { LIFT } from '../model/roof';
import { topology, type WallOutline } from '../model/topology';
import type { Design, Opening, Point, Side, Wall } from '../model/types';
import { openingAt, openingPreset } from '../catalog/openings';
import { placeGhost } from '../store/actions';
import { useDesign } from '../store/design';
import { useEditor } from '../store/editor';
import { materialFor } from './materials';
import { useGeometry, WALL_LEFT, WALL_RIGHT, wallGeometry } from './geometry';
import { OpeningMesh } from './OpeningMesh';
import { Outline } from './Outline';

const STUB_HEIGHT = 0.06;

export function Walls({ design, cutaway }: { design: Design; cutaway: boolean }) {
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
        cutaway={cutaway}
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
  cutaway: boolean;
  openings: Opening[];
  /** The side facing away from the home, for walls that have one. */
  outside: Side | null;
}

/** The edge of the structure between this floor and the one below. */
export function SlabEdges({ design }: { design: Design }) {
  const { outlines } = topology(design);
  return Object.values(design.walls).map((wall) => (
    <SlabEdge key={wall.id} design={design} wall={wall} outline={outlines[wall.id]!} />
  ));
}

function SlabEdge({ design, wall, outline }: Pick<Props, 'design' | 'wall' | 'outline'>) {
  const a = design.points[wall.a]!;
  const b = design.points[wall.b]!;
  const geometry = useGeometry(
    () => wallGeometry(a, b, outline, SLAB, [], [false, false]),
    [a, b, JSON.stringify(outline)],
  );
  return (
    <mesh
      geometry={geometry}
      material={[materialFor(wall.left), materialFor(wall.right), materialFor(RIM)]}
      position={[0, -SLAB - 0.001, 0]}
      castShadow
      receiveShadow
    />
  );
}

function WallMesh({ design, wall, outline, cutaway, openings, outside }: Props) {
  const full = useRef<Group>(null);
  const stub = useRef<Group>(null);
  const selection = useEditor((s) => s.selection);
  const select = useEditor((s) => s.select);
  const a = design.points[wall.a]!;
  const b = design.points[wall.b]!;

  // Hidden ends would leave a line of shadow where two walls meet.
  const shows = (point: string) => {
    const others = Object.values(design.walls).filter(
      (w) => w !== wall && (w.a === point || w.b === point),
    );
    return others.length === 0 || others.some((w) => w.height < wall.height);
  };
  const [endA, endB] = [shows(wall.a), shows(wall.b)];
  const attic = atticOf(design);
  /** Its upper edge along a line, a little above the ceiling to leave no gap. */
  const cut = attic
    ? (from: Point, to: Point, more = LIFT) =>
        profile(attic, from, to, wall.height - more).map(([s, y]): [number, number] => [
          s,
          y + more,
        ])
    : undefined;
  const geometry = useGeometry(
    () => wallGeometry(a, b, outline, wall.height, openings, [endA, endB], cut),
    [
      a,
      b,
      JSON.stringify(outline),
      wall.height,
      JSON.stringify(openings),
      endA,
      endB,
      attic && JSON.stringify(attic.planes),
    ],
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

  const rim = materialFor(RIM);
  const rims = [rim, rim, rim];
  const selected = selection?.kind === 'wall' && selection.id === wall.id;
  const side = selected ? selection.side : undefined;
  return (
    <>
      <group ref={full}>
        <mesh
          geometry={geometry}
          material={[materialFor(wall.left), materialFor(wall.right), rim]}
          castShadow
          receiveShadow
          onClick={onClick}
          onPointerMove={onPointerMove}
          onPointerOut={onPointerOut}
        />
        {openings.map((o) => (
          <OpeningMesh key={o.id} design={design} wall={wall} opening={o} />
        ))}
        {ghost && <OpeningMesh key="ghost" design={design} wall={wall} opening={ghost} ghost />}
      </group>
      <group ref={stub} visible={false}>
        <mesh geometry={stubGeometry} material={rims} receiveShadow onClick={onClick} />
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
                  ...(
                    cut?.(p, q, 0) ?? [
                      [0, wall.height],
                      [distance(p, q), wall.height],
                    ]
                  )
                    .map(([s, y]): [number, number, number] => {
                      const c = lerp(p, q, s! / Math.max(distance(p, q), 1e-6));
                      return [c.x, y!, c.y];
                    })
                    .reverse(),
                ]}
              />
            );
          })}
    </>
  );
}

const RIM = { material: 'paint', color: '#e4e2dc' };
