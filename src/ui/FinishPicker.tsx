import { Pipette, RotateCcw } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { finishColor, MATERIALS, PALETTE, type Use } from '../catalog/materials';
import type { Design, Finish, Home } from '../model/types';
import { useDesign } from '../store/design';
import { swatch } from './swatch';

interface Props {
  label: string;
  use: Use;
  value: Finish;
  /** Puts the finish where it belongs in the floor, or else in the home. */
  set?: (design: Design, finish: Finish) => Design;
  setHome?: (home: Home, finish: Finish) => Home;
}

/** Chooses a material and, if wanted, another colour for it. */
export function FinishPicker({ label, use, value, set, setHome }: Props) {
  const { apply, applyHome, preview, previewHome, commit } = useDesign.getState();
  const choose = (finish: Finish, live = false) => {
    if (set) (live ? preview : apply)((d) => set(d, finish));
    else if (setHome) (live ? previewHome : applyHome)((h) => setHome(h, finish));
  };
  const color = finishColor(value);
  const input = useRef<HTMLInputElement>(null);

  // The browser reports every colour passed over, then `change` once at the end.
  useEffect(() => {
    const element = input.current!;
    element.addEventListener('change', commit);
    return () => element.removeEventListener('change', commit);
  }, [commit]);

  return (
    <fieldset className="finish">
      <legend>{label}</legend>
      <div className="swatches">
        {MATERIALS.filter((m) => m.uses.includes(use) || m.id === value.material).map((m) => (
          <button
            key={m.id}
            type="button"
            title={m.name}
            aria-label={m.name}
            aria-pressed={m.id === value.material}
            style={{ backgroundImage: swatch(m), backgroundColor: m.color }}
            onClick={() => choose({ material: m.id })}
          />
        ))}
      </div>
      <div className="colors">
        {PALETTE.map((c) => (
          <button
            key={c}
            type="button"
            title={c}
            aria-label={`Colour ${c}`}
            aria-pressed={c === color.toLowerCase()}
            style={{ backgroundColor: c }}
            onClick={() => choose({ material: value.material, color: c })}
          />
        ))}
      </div>
      <div className="button-row">
        <label className="button color-input">
          <Pipette size={16} aria-hidden="true" />
          Custom colour
          <input
            ref={input}
            type="color"
            value={color}
            onChange={(e) => {
              const picked = e.target.value;
              choose({ material: value.material, color: picked }, true);
            }}
          />
        </label>
        <button
          type="button"
          className="button reset"
          title="Original colour"
          aria-label="Original colour"
          disabled={!value.color}
          onClick={() => choose({ material: value.material })}
        >
          <RotateCcw size={16} />
        </button>
      </div>
    </fieldset>
  );
}
