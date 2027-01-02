import { Plus, RotateCw } from 'lucide-react';
import { itemType } from '../catalog/furniture';
import { shapeRoof, slopeCeilings } from '../catalog/placing';
import { DEFAULT_ROOF, roofOf } from '../model/roof';
import type { Slope } from '../model/types';
import { addInRoom } from '../store/actions';
import { useDesign } from '../store/design';
import { useEditor } from '../store/editor';
import { LengthField, NumberField } from './NumberField';

const SHAPES: Record<Slope['type'], string> = {
  gable: 'Two',
  hip: 'All',
  shed: 'One',
};

/** Whether the roof comes down into the top floor, and how far. */
export function SlopeFields({ shape = false }: { shape?: boolean }) {
  const roof = roofOf(useDesign((s) => s.home));
  const slope = useDesign((s) => s.home.floors.at(-1)!.slope);
  const applyHome = useDesign((s) => s.applyHome);
  const start = (): Slope => ({
    type: roof.type === 'hip' || roof.type === 'shed' ? roof.type : 'gable',
    pitch: roof.type === 'flat' || roof.type === 'none' ? DEFAULT_ROOF.pitch : roof.pitch,
    turn: roof.turn,
    knee: 1,
  });
  return (
    <>
      <label className="check">
        <input
          type="checkbox"
          checked={slope !== undefined}
          onChange={(e) =>
            applyHome((h) => slopeCeilings(h, e.target.checked ? start() : undefined))
          }
        />
        Sloped ceilings under the roof
      </label>
      {slope && (
        <>
          {shape && (
            <>
              <div className="field">
                <span>Sides that slope</span>
                <div className="segmented" role="group" aria-label="Sides that slope">
                  {(Object.keys(SHAPES) as Slope['type'][]).map((type) => (
                    <button
                      key={type}
                      type="button"
                      aria-pressed={slope.type === type}
                      onClick={() => applyHome((h) => shapeRoof(h, { type }))}
                    >
                      {SHAPES[type]}
                    </button>
                  ))}
                </div>
              </div>
              <PitchFields />
            </>
          )}
          <LengthField
            label="Height at the low side"
            value={slope.knee}
            min={0.3}
            max={3}
            onChange={(knee) => applyHome((h) => slopeCeilings(h, { ...slope, knee }))}
          />
          {shape && (
            <div className="button-row">
              {(['dormer', 'roof-window'] as const).map((id) => (
                <button
                  key={id}
                  type="button"
                  className="button"
                  onClick={(e) =>
                    e.detail === 0 ? addInRoom(id) : useEditor.getState().startPlacing(id)
                  }
                >
                  <Plus size={16} /> {itemType(id)!.name}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}

/** How steep the roof is, and which way it goes. */
export function PitchFields() {
  const roof = roofOf(useDesign((s) => s.home));
  const applyHome = useDesign((s) => s.applyHome);
  return (
    <>
      <NumberField
        label="Pitch"
        unit="°"
        value={roof.pitch}
        min={5}
        max={70}
        onChange={(pitch) => applyHome((h) => shapeRoof(h, { pitch }))}
      />
      {roof.type !== 'hip' && (
        <button
          type="button"
          className="button"
          onClick={() => applyHome((h) => shapeRoof(h, { turn: ((roof.turn ?? 0) + 1) % 4 }))}
        >
          <RotateCw size={16} /> Turn the roof
        </button>
      )}
    </>
  );
}
