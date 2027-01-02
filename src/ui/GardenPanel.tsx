import { Armchair, Trees } from 'lucide-react';
import { AREA_KINDS } from '../catalog/garden';
import { materialOf } from '../catalog/materials';
import { areaSizes } from '../model/garden';
import { formatArea } from '../model/units';
import { addGarden, startArea } from '../store/actions';
import { useDesign } from '../store/design';
import { useEditor } from '../store/editor';
import { swatch } from './swatch';

/** Lawns, terraces, paths and everything else on the ground around the home. */
export function GardenPanel() {
  const { tool, units, selection, select, setPanel, setCategory } = useEditor();
  const ground = useDesign((s) => s.home.floors[0]!);
  const goToFloor = useDesign((s) => s.goToFloor);
  const sizes = areaSizes(ground);
  const areas = Object.values(ground.areas);
  return (
    <div className="garden">
      {areas.length === 0 && Object.keys(ground.rooms).length > 0 && (
        <>
          <button type="button" className="button primary" onClick={addGarden}>
            <Trees size={16} /> Make a garden
          </button>
          <p className="hint">
            Lays a lawn with a hedge, a terrace at the garden door and a path to the front door
          </p>
        </>
      )}
      <p className="hint">Choose one, then draw it on the plan</p>
      <div className="tiles">
        {AREA_KINDS.map(({ id, name, finish }) => {
          const material = materialOf(finish);
          return (
            <button
              key={id}
              type="button"
              className="tile"
              aria-pressed={tool.type === 'area' && tool.kind === id}
              onClick={() => startArea(id)}
            >
              <span
                className="ground-swatch"
                style={{ backgroundImage: swatch(material), backgroundColor: material.color }}
              />
              <span>{name}</span>
            </button>
          );
        })}
      </div>
      <button
        type="button"
        className="button"
        onClick={() => {
          setCategory('Outdoor');
          setPanel('furniture');
        }}
      >
        <Armchair size={16} /> Trees and garden furniture
      </button>
      {areas.length > 0 && (
        <>
          <h3>In this garden</h3>
          <ul className="areas">
            {areas.toReversed().map((a) => (
              <li key={a.id}>
                <button
                  type="button"
                  aria-pressed={selection?.kind === 'area' && selection.id === a.id}
                  onClick={() => {
                    goToFloor(ground.id);
                    select({ kind: 'area', id: a.id });
                  }}
                >
                  <span>{a.name}</span>
                  <span>{formatArea(sizes[a.id]!, units)}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
