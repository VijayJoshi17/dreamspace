import { BringToFront } from 'lucide-react';
import { edgeFinish, EDGES } from '../catalog/garden';
import { areaSizes, raiseArea } from '../model/garden';
import { patch } from '../model/operations';
import type { Area } from '../model/types';
import { formatArea } from '../model/units';
import { useDesign } from '../store/design';
import { useEditor } from '../store/editor';
import { FinishPicker } from './FinishPicker';
import { LengthField } from './NumberField';
import { Panel, Tabs } from './Inspector';

/** Properties of a part of the garden. */
export function AreaInspector({ id }: { id: string }) {
  const design = useDesign((s) => s.design);
  const apply = useDesign((s) => s.apply);
  const units = useEditor((s) => s.units);
  const area = design.areas[id]!;
  const { edge } = area;
  const change = (values: Partial<Area>) => apply((d) => patch(d, 'areas', id, values));
  return (
    <Panel title={area.name} removable>
      <div className="field">
        <label htmlFor="area-name">Name</label>
        <input
          key={id + area.name}
          id="area-name"
          maxLength={80}
          defaultValue={area.name}
          onBlur={(e) => {
            const name = e.target.value.trim();
            if (name && name !== area.name) change({ name });
            else e.target.value = area.name;
          }}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        />
      </div>
      <dl className="facts">
        <dt>Visible area</dt>
        <dd>{formatArea(areaSizes(design)[id]!, units)}</dd>
      </dl>
      {area.width !== undefined && (
        <LengthField
          label="Width"
          value={area.width}
          min={0.2}
          max={20}
          onChange={(width) => change({ width })}
        />
      )}
      <label className="check">
        <input
          type="checkbox"
          checked={area.curved ?? false}
          onChange={(e) => change({ curved: e.target.checked || undefined })}
        />
        Soft curves
      </label>
      {area.width === undefined && (
        <label className="check">
          <input
            type="checkbox"
            checked={area.planted ?? false}
            onChange={(e) => change({ planted: e.target.checked || undefined })}
          />
          Fill with flowers
        </label>
      )}
      <p className="hint">
        Drag a dot on the plan to move a corner, or a small one to add one. Drop a corner on the
        next to remove it.
      </p>
      {Object.keys(design.areas).at(-1) !== id && (
        <button type="button" className="button" onClick={() => apply((d) => raiseArea(d, id))}>
          <BringToFront size={16} /> Put on top
        </button>
      )}
      <Tabs
        label="What to change"
        tabs={{
          Surface: (
            <FinishPicker
              label="Surface"
              use="ground"
              value={area.finish}
              set={(d, finish) => patch(d, 'areas', id, { finish })}
            />
          ),
          Edge: (
            <>
              <div className="segmented" role="group" aria-label="What stands around it">
                <button
                  type="button"
                  aria-pressed={!edge}
                  onClick={() => change({ edge: undefined })}
                >
                  None
                </button>
                {(Object.keys(EDGES) as (keyof typeof EDGES)[]).map((type) => (
                  <button
                    key={type}
                    type="button"
                    aria-pressed={edge?.type === type}
                    onClick={() => change({ edge: { type, height: EDGES[type].height } })}
                  >
                    {EDGES[type].name}
                  </button>
                ))}
              </div>
              {edge && (
                <>
                  <LengthField
                    label="Height"
                    value={edge.height}
                    min={0.2}
                    max={4}
                    onChange={(height) => change({ edge: { ...edge, height } })}
                  />
                  <p className="hint">It opens by itself where a path crosses it</p>
                  <FinishPicker
                    label={EDGES[edge.type].name}
                    use="object"
                    value={edgeFinish(edge)}
                    set={(d, finish) => {
                      const now = d.areas[id]?.edge;
                      return now ? patch(d, 'areas', id, { edge: { ...now, finish } }) : d;
                    }}
                  />
                </>
              )}
            </>
          ),
        }}
      />
    </Panel>
  );
}
