import { useThree, type ThreeEvent } from '@react-three/fiber';
import { memo, useEffect, useMemo } from 'react';
import { Plane, Vector3 } from 'three';
import { itemType, type ItemType } from '../catalog/furniture';
import { materialOf } from '../catalog/materials';
import { sub } from '../model/geometry';
import type { Design, Item } from '../model/types';
import { moveItem, placeGhostItem, previewItem } from '../store/actions';
import { useEditor } from '../store/editor';
import { itemGeometries } from './itemGeometry';
import { materialFor } from './materials';
import { BoxOutline } from './Outline';
import { useDrag } from './useDrag';

/** How near things have to be to snap to each other, in metres. */
const REACH = 0.15;

export function Items({ design, current }: { design: Design; current: boolean }) {
  const ghost = useEditor((s) => (current ? s.ghostItem : null));
  return (
    <>
      {Object.values(design.items).map((item) => {
        const type = itemType(item.type);
        return type && <ItemMesh key={item.id} item={item} type={type} />;
      })}
      {ghost && itemType(ghost.type) && (
        <group position={[ghost.x, ghost.elevation, ghost.y]} rotation-y={-ghost.rotation}>
          <ItemParts item={ghost} type={itemType(ghost.type)!} />
        </group>
      )}
    </>
  );
}

const ItemMesh = memo(function ItemMesh({ item, type }: { item: Item; type: ItemType }) {
  const selected = useEditor((s) => s.selection?.kind === 'item' && s.selection.id === item.id);
  const select = useEditor((s) => s.select);
  const drag = useDrag({
    onStart: () => select({ kind: 'item', id: item.id }),
    plane: (grabbed) => new Plane().setFromNormalAndCoplanarPoint(new Vector3(0, 1, 0), grabbed),
    change: (base, from, to) => moveItem(base, item.id, sub(to, from), REACH),
  });
  return (
    <group
      position={[item.x, item.elevation, item.y]}
      rotation-y={-item.rotation}
      {...drag}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        if (useEditor.getState().tool.type === 'select') e.stopPropagation();
      }}
    >
      <ItemParts item={item} type={type} />
      {selected && (
        <BoxOutline
          position={[0, item.height / 2, 0]}
          size={[item.width + 0.04, item.height + 0.02, item.depth + 0.04]}
        />
      )}
    </group>
  );
});

function ItemParts({ item, type }: { item: Item; type: ItemType }) {
  const { width, depth, height } = item;
  const parts = useMemo(
    () => itemGeometries(type, width, depth, height),
    [type, width, depth, height],
  );
  useEffect(() => () => parts.forEach((p) => p.geometry.dispose()), [parts]);
  return parts.map(({ slot, geometry }) => {
    const finish = item.finishes[slot] ?? type.slots[slot]!.finish;
    const { opacity = 1, glow = 0 } = materialOf(finish);
    return (
      <mesh
        key={slot}
        geometry={geometry}
        material={materialFor(finish)}
        castShadow={opacity === 1 && glow === 0}
        receiveShadow
      />
    );
  });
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
