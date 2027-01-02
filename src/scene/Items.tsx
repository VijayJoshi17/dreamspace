import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { memo, useEffect, useMemo, useRef } from 'react';
import { Plane, Vector3, type Group } from 'three';
import { itemType, type ItemType } from '../catalog/furniture';
import { holdsPhoto, photoPart } from '../catalog/photo';
import { slopeAt } from '../catalog/placing';
import { materialOf } from '../catalog/materials';
import { contains, dot, project, rotate, sub } from '../model/geometry';
import { ROOF_WINDOW } from '../model/roof';
import { roomShapes, topology } from '../model/topology';
import type { Design, Item, Point } from '../model/types';
import { dragItem, grabItem, placeGhostItem, previewItem, toggleItem } from '../store/actions';
import { selectedItems, useEditor } from '../store/editor';
import { useWalk } from '../store/walk';
import { itemGeometries } from './itemGeometry';
import { Photo } from './Photo';
import { materialFor } from './materials';
import { BoxOutline } from './Outline';
import { useDrag } from './useDrag';

/** How near things have to be to snap to each other, in metres. */
const REACH = 0.15;

/**
 * For things on an outside wall, a point on that wall. They disappear together
 * with it when the cutaway hides it.
 */
function outerWallBehind(design: Design, item: Item): Point | null {
  const { sides } = topology(design);
  const back = rotate({ x: 0, y: -item.depth / 2 }, item.rotation);
  const p = { x: item.x + back.x, y: item.y + back.y };
  const wall = Object.values(design.walls).find((w) => {
    const hit = project(p, design.points[w.a]!, design.points[w.b]!);
    return hit.distance < w.thickness / 2 + 0.05;
  });
  if (!wall) return null;
  const { left, right } = sides[wall.id]!;
  return (left === undefined) !== (right === undefined) ? p : null;
}

interface Props {
  design: Design;
  current: boolean;
  cutaway: boolean;
}

export function Items({ design, current, cutaway }: Props) {
  const ghost = useEditor((s) => (current ? s.ghostItem : null));
  const lights = useEditor((s) => s.lights);
  // Where the switch was used to turn the lamps off.
  const dark = roomShapes(design).filter(({ room }) => lights[room.id] === false);
  return (
    <>
      {Object.values(design.items).map((item) => {
        const type = itemType(item.type);
        const wall = cutaway && type?.mount === 'wall' ? outerWallBehind(design, item) : null;
        return (
          type && (
            <ItemMesh
              key={item.id}
              item={item}
              type={type}
              wallX={wall?.x}
              wallY={wall?.y}
              tilt={item.type === ROOF_WINDOW ? Math.atan(slopeAt(design, item)) : 0}
              lit={type.light === undefined || !dark.some(({ outer }) => contains(outer, item))}
            />
          )
        );
      })}
      {ghost && itemType(ghost.type) && (
        <group position={[ghost.x, ghost.elevation, ghost.y]} rotation-y={-ghost.rotation}>
          <group rotation-x={ghost.type === ROOF_WINDOW ? Math.atan(slopeAt(design, ghost)) : 0}>
            <ItemParts item={ghost} type={itemType(ghost.type)!} />
          </group>
        </group>
      )}
    </>
  );
}

interface ItemMeshProps {
  item: Item;
  type: ItemType;
  wallX?: number;
  wallY?: number;
  /** How far its front leans down. */
  tilt: number;
  lit: boolean;
}

const ItemMesh = memo(function ItemMesh({ item, type, wallX, wallY, tilt, lit }: ItemMeshProps) {
  const group = useRef<Group>(null);
  const selected = useEditor((s) => selectedItems(s.selection).includes(item.id));
  const walking = useWalk((s) => s.walker !== null);
  const drag = useDrag({
    onStart: (e) => (e.shiftKey ? toggleItem(item.id) : grabItem(item.id)),
    plane: (grabbed) => new Plane().setFromNormalAndCoplanarPoint(new Vector3(0, 1, 0), grabbed),
    change: (base, from, to) => dragItem(base, item.id, sub(to, from), REACH),
  });
  useFrame(({ camera }) => {
    if (!group.current) return;
    const towards = { x: camera.position.x - (wallX ?? 0), y: camera.position.z - (wallY ?? 0) };
    const behind = wallX !== undefined && dot(towards, rotate({ x: 0, y: 1 }, item.rotation)) < 0;
    group.current.visible = selected || !behind;
  });
  return (
    <group
      ref={group}
      position={[item.x, item.elevation, item.y]}
      rotation-y={-item.rotation}
      userData={{ item: item.id }}
      {...drag}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        if (useEditor.getState().tool.type === 'select') e.stopPropagation();
      }}
    >
      <group rotation-x={tilt}>
        <ItemParts item={item} type={type} lit={lit} />
        {selected && !walking && (
          <BoxOutline
            position={[0, item.height / 2, 0]}
            size={[item.width + 0.04, item.height + 0.02, item.depth + 0.04]}
          />
        )}
      </group>
    </group>
  );
});

export function ItemParts({
  item,
  type,
  lit = true,
}: {
  item: Item;
  type: ItemType;
  lit?: boolean;
}) {
  const { width, depth, height } = item;
  const parts = useMemo(
    () => itemGeometries(type, width, depth, height),
    [type, width, depth, height],
  );
  useEffect(() => () => parts.forEach((p) => p.geometry.dispose()), [parts]);
  const framed = item.photo && holdsPhoto(type) ? photoPart(type, item) : undefined;
  return (
    <>
      {parts.map(({ slot, geometry }) => {
        const finish = item.finishes[slot] ?? type.slots[slot]!.finish;
        const { opacity = 1, glow = 0 } = materialOf(finish);
        return (
          <mesh
            key={slot}
            geometry={geometry}
            material={materialFor(finish, lit)}
            castShadow={opacity === 1 && glow === 0}
            receiveShadow
          />
        );
      })}
      {framed && <Photo src={item.photo!} part={framed} />}
    </>
  );
}

/** Follows the pointer across the floor while furniture is being placed. */
export function PlacementSurface() {
  const placing = useEditor((s) => s.tool.type === 'item');
  const setGhostItem = useEditor((s) => s.setGhostItem);
  const gl = useThree((s) => s.gl);

  useEffect(() => {
    if (!placing) return;
    const canvas = gl.domElement;
    const clear = () => setGhostItem(null);
    canvas.addEventListener('pointerleave', clear);
    return () => canvas.removeEventListener('pointerleave', clear);
  }, [placing, gl, setGhostItem]);

  if (!placing) return null;
  return (
    <mesh
      rotation-x={-Math.PI / 2}
      onPointerMove={(e) => previewItem({ x: e.point.x, y: e.point.z }, REACH)}
      onClick={(e) => {
        if (e.delta <= 4) placeGhostItem(e.shiftKey);
      }}
    >
      <planeGeometry args={[2000, 2000]} />
      <meshBasicMaterial colorWrite={false} depthWrite={false} />
    </mesh>
  );
}
