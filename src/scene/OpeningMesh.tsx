import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useRef, type ReactNode } from 'react';
import { Plane, Vector3, type Group } from 'three';
import { openingPreset } from '../catalog/openings';
import { dot, sub, unit } from '../model/geometry';
import { alongWall, updateOpening } from '../model/operations';
import type { Design, Finish, Opening, Wall } from '../model/types';
import { useEditor } from '../store/editor';
import { useWalk } from '../store/walk';
import { materialFor } from './materials';
import { BoxOutline } from './Outline';
import { useDrag } from './useDrag';

const FRAME = 0.06;
const LEAF = 0.045;

type Triple = [number, number, number];

/**
 * A door or window in its wall. Local x runs along the wall, y is up, and
 * negative z is the wall's left side.
 */
export function OpeningMesh({
  design,
  wall,
  opening: o,
  ghost = false,
}: {
  design: Design;
  wall: Wall;
  opening: Opening;
  /** Shows only where it would go. */
  ghost?: boolean;
}) {
  const selected = useEditor((s) => s.selection?.kind === 'opening' && s.selection.id === o.id);
  const select = useEditor((s) => s.select);
  const a = design.points[wall.a]!;
  const b = design.points[wall.b]!;
  const centre = alongWall(design, wall, o.at);
  const angle = Math.atan2(b.y - a.y, b.x - a.x);

  const drag = useDrag({
    onStart: () => select({ kind: 'opening', id: o.id }),
    plane: () =>
      new Plane().setFromNormalAndCoplanarPoint(
        new Vector3(-Math.sin(angle), 0, Math.cos(angle)),
        new Vector3(a.x, 0, a.y),
      ),
    change: (base, from, to) => {
      const shift = dot(sub(to, from), unit(sub(b, a)));
      const start = base.openings[o.id];
      return start ? updateOpening(base, o.id, { at: start.at + shift }) : base;
    },
  });

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (useEditor.getState().tool.type === 'select') e.stopPropagation();
  };

  const outline = (
    <BoxOutline position={[0, o.height / 2, 0]} size={[o.width, o.height, wall.thickness + 0.05]} />
  );
  if (ghost) {
    return (
      <group position={[centre.x, o.sill, centre.y]} rotation-y={-angle}>
        {outline}
      </group>
    );
  }
  return (
    <group position={[centre.x, o.sill, centre.y]} rotation-y={-angle} {...drag} onClick={onClick}>
      <OpeningParts opening={o} thickness={wall.thickness} />
      {selected && outline}
    </group>
  );
}

function Block({ at, size, finish }: { at: Triple; size: Triple; finish: Finish }) {
  return (
    <mesh position={at} material={materialFor(finish)} castShadow receiveShadow>
      <boxGeometry args={size} />
    </mesh>
  );
}

function Glass({ at, size }: { at: Triple; size: Triple }) {
  return (
    <mesh position={at}>
      <boxGeometry args={size} />
      <meshStandardMaterial
        color="#cfe4ea"
        transparent
        opacity={0.22}
        roughness={0.05}
        metalness={0.1}
        depthWrite={false}
      />
    </mesh>
  );
}

/** A glass pane in a frame, optionally divided. Centred on `x`, resting at `y`. */
function Sash(props: {
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  finish: Finish;
  columns?: number;
  rows?: number;
}) {
  const { x, y, z, width, height, finish, columns = 1, rows = 1 } = props;
  const bar = 0.05;
  const middle = y + height / 2;
  return (
    <>
      <Glass at={[x, middle, z]} size={[width - bar, height - bar, 0.012]} />
      {[-1, 1].map((k) => (
        <group key={k}>
          <Block
            at={[x + (k * (width - bar)) / 2, middle, z]}
            size={[bar, height, LEAF]}
            finish={finish}
          />
          <Block
            at={[x, middle + (k * (height - bar)) / 2, z]}
            size={[width - bar * 2, bar, LEAF]}
            finish={finish}
          />
        </group>
      ))}
      {Array.from({ length: columns - 1 }, (_, i) => (
        <Block
          key={`c${i}`}
          at={[x - width / 2 + (width * (i + 1)) / columns, middle, z]}
          size={[0.025, height - bar * 2, 0.03]}
          finish={finish}
        />
      ))}
      {Array.from({ length: rows - 1 }, (_, i) => (
        <Block
          key={`r${i}`}
          at={[x, y + (height * (i + 1)) / rows, z]}
          size={[width - bar * 2, 0.025, 0.03]}
          finish={finish}
        />
      ))}
    </>
  );
}

const HANDLE: Finish = { material: 'metal', color: '#8d9296' };

/** A door leaf whose hinge is at the origin, extending along `direction`. */
function Leaf(props: {
  width: number;
  height: number;
  direction: number;
  glazed: boolean;
  finish: Finish;
}) {
  const { width, height, direction, glazed, finish } = props;
  const x = (direction * width) / 2;
  return (
    <>
      {glazed ? (
        <Sash x={x} y={0} z={0} width={width} height={height} finish={finish} rows={4} />
      ) : (
        <>
          <Block at={[x, height / 2, 0]} size={[width, height, LEAF]} finish={finish} />
          {[
            [0.3, 0.4],
            [0.75, 0.36],
          ].map(([y, h]) => (
            <Block
              key={y}
              at={[x, height * y!, 0]}
              size={[width * 0.68, height * h!, LEAF + 0.016]}
              finish={finish}
            />
          ))}
        </>
      )}
      <Block
        at={[direction * (width - 0.09), 1, 0]}
        size={[0.11, 0.022, LEAF + 0.1]}
        finish={HANDLE}
      />
    </>
  );
}

/** Something that swings or slides while a door stands open. */
function Moving(props: {
  open: boolean;
  at: Triple;
  turn?: number;
  slide?: number;
  children: ReactNode;
}) {
  const { open, at, turn = 0, slide = 0, children } = props;
  const group = useRef<Group>(null);
  const shown = useRef(0);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => invalidate(), [open, invalidate]);
  useFrame((_, delta) => {
    const target = Number(open);
    if (shown.current === target) return;
    const step = Math.min(delta, 0.05) * 2.2;
    shown.current += Math.max(-step, Math.min(step, target - shown.current));
    const t = shown.current * shown.current * (3 - 2 * shown.current);
    group.current!.rotation.y = turn * t;
    group.current!.position.x = at[0] + slide * t;
    invalidate();
  });
  return (
    <group ref={group} position={at}>
      {children}
    </group>
  );
}

function OpeningParts({ opening: o, thickness }: { opening: Opening; thickness: number }) {
  const { width, height, style, frame } = o;
  const open = useWalk((s) => s.doors.includes(o.id));
  if (o.kind === 'opening') return null;
  const isWindow = o.kind === 'window';
  const depth = thickness + 0.03;
  const inner = width - FRAME * 2;
  const bottom = isWindow ? FRAME : 0;
  const innerHeight = height - FRAME - bottom;
  const side = o.swing === 'left' ? -1 : 1;
  const z = side * (thickness / 2 - LEAF / 2);
  const hinge = o.hinge === 'start' ? -1 : 1;

  let content: ReactNode;
  if (openingPreset(style).hinged) {
    const leaves = style === 'double' ? [-1, 1] : [hinge];
    const leafWidth = inner / leaves.length - 0.004;
    content = leaves.map((h) => (
      <Moving key={h} open={open} at={[(h * inner) / 2, 0, z]} turn={h * side * 1.45}>
        <Leaf
          width={leafWidth}
          height={innerHeight - 0.01}
          direction={-h}
          glazed={style === 'glazed' || style === 'double'}
          finish={frame}
        />
      </Moving>
    ));
  } else if (style === 'sliding' || style === 'twin') {
    const offset = style === 'sliding' ? 0.03 : 0;
    content = [-1, 1].map((k) => (
      <Moving key={k} open={open && k === hinge} at={[0, 0, 0]} slide={(-k * inner) / 2.2}>
        <Sash
          x={(k * inner) / 4}
          y={bottom}
          z={k * offset}
          width={inner / 2 + offset}
          height={innerHeight}
          finish={frame}
        />
      </Moving>
    ));
  } else {
    content = (
      <Sash
        x={0}
        y={bottom}
        z={0}
        width={inner}
        height={innerHeight}
        finish={frame}
        columns={style === 'grid' ? 3 : 1}
        rows={style === 'grid' ? 3 : 1}
      />
    );
  }

  return (
    <>
      {[-1, 1].map((k) => (
        <Block
          key={k}
          at={[(k * (width - FRAME)) / 2, height / 2, 0]}
          size={[FRAME, height, depth]}
          finish={frame}
        />
      ))}
      <Block at={[0, height - FRAME / 2, 0]} size={[inner, FRAME, depth]} finish={frame} />
      {isWindow && (
        <Block
          at={[0, FRAME / 2, 0]}
          size={[width + 0.06, FRAME * 0.7, depth + 0.1]}
          finish={frame}
        />
      )}
      {content}
    </>
  );
}
