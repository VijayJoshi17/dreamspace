import type { ThreeEvent } from '@react-three/fiber';
import { gardenItems } from '../catalog/garden';
import { itemType } from '../catalog/furniture';
import { areaOutline } from '../model/garden';
import type { Area, Design } from '../model/types';
import { useEditor } from '../store/editor';
import { surfaceGeometry, useGeometry } from './geometry';
import { ItemParts } from './Items';
import { materialFor } from './materials';
import { Outline } from './Outline';

/** The ground itself is drawn before all areas, and everything else after them. */
export const GROUND = -1000;

const pick = (id: string) => (e: ThreeEvent<MouseEvent>) => {
  if (e.delta > 4 || useEditor.getState().tool.type !== 'select') return;
  e.stopPropagation();
  useEditor.getState().select({ kind: 'area', id });
};

/** Lawns, terraces and paths, and what stands around them. */
export function Garden({ design }: { design: Design }) {
  return (
    <>
      {Object.values(design.areas).map((area, i) => (
        <Ground key={area.id} area={area} order={i} />
      ))}
      {gardenItems(design).map(({ area, item }) => (
        <group
          key={item.id}
          position={[item.x, 0, item.y]}
          rotation-y={-item.rotation}
          onClick={pick(area)}
        >
          <ItemParts item={item} type={itemType(item.type)!} />
        </group>
      ))}
    </>
  );
}

function Ground({ area, order }: { area: Area; order: number }) {
  const selected = useEditor((s) => s.selection?.kind === 'area' && s.selection.id === area.id);
  const outline = areaOutline(area);
  // Apart by next to nothing, for programs that do not know the order.
  const height = -0.015 + Math.min(0.014, order * 0.0005);
  const geometry = useGeometry(() => surfaceGeometry([outline], height, true), [outline, height]);
  return (
    <>
      <mesh
        geometry={geometry}
        material={materialFor(area.finish, true, true)}
        renderOrder={GROUND + 1 + order}
        receiveShadow
        onClick={pick(area.id)}
      />
      {selected && <Outline points={outline.map((p) => [p.x, 0.02, p.y])} />}
    </>
  );
}
