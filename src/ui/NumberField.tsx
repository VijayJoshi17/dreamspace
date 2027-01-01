import { useId, useState } from 'react';
import { clamp } from '../model/geometry';
import { formatLength, parseLength } from '../model/units';
import { useEditor } from '../store/editor';

interface Props {
  label: string;
  /** In metres. */
  value: number;
  min?: number;
  max?: number;
  onChange: (value: number) => void;
}

/** A length that accepts any unit, and steps with the arrow keys. */
export function LengthField({ label, value, min = 0, max = 100, onChange }: Props) {
  const units = useEditor((s) => s.units);
  const [text, setText] = useState<string | null>(null);
  const id = useId();

  const commit = () => {
    const parsed = text === null ? null : parseLength(text, units);
    setText(null);
    if (parsed !== null) onChange(clamp(parsed, min, max));
  };

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        value={text ?? formatLength(value, units)}
        onFocus={(e) => e.target.select()}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit();
          else if (e.key === 'Escape') setText(null);
          else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            const step = (units === 'metric' ? 0.05 : 0.0254) * (e.key === 'ArrowUp' ? 1 : -1);
            setText(null);
            onChange(clamp(value + step, min, max));
          }
        }}
      />
    </div>
  );
}
