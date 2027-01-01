import { useId, useState } from 'react';
import { clamp } from '../model/geometry';
import { formatLength, parseLength } from '../model/units';
import { useEditor } from '../store/editor';

interface Props {
  label: string;
  value: number;
  min?: number;
  max?: number;
  onChange: (value: number) => void;
}

interface FieldProps extends Required<Props> {
  step: number;
  format: (value: number) => string;
  parse: (text: string) => number | null;
}

/** A number that is typed freely and steps with the arrow keys. */
function Field({ label, value, min, max, step, format, parse, onChange }: FieldProps) {
  const [text, setText] = useState<string | null>(null);
  const id = useId();

  const commit = () => {
    const parsed = text === null ? null : parse(text);
    setText(null);
    if (parsed !== null) onChange(clamp(parsed, min, max));
  };

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        value={text ?? format(value)}
        onFocus={(e) => e.target.select()}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit();
          else if (e.key === 'Escape') setText(null);
          else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            setText(null);
            onChange(clamp(value + (e.key === 'ArrowUp' ? step : -step), min, max));
          }
        }}
      />
    </div>
  );
}

/** A length in metres that accepts any unit. */
export function LengthField({ min = 0, max = 100, ...props }: Props) {
  const units = useEditor((s) => s.units);
  return (
    <Field
      {...props}
      min={min}
      max={max}
      step={units === 'metric' ? 0.05 : 0.0254}
      format={(v) => formatLength(v, units)}
      parse={(text) => parseLength(text, units)}
    />
  );
}

export function NumberField({
  min = 0,
  max = 1e9,
  unit = '',
  step = 1,
  ...props
}: Props & { unit?: string; step?: number }) {
  return (
    <Field
      {...props}
      min={min}
      max={max}
      step={step}
      format={(v) => `${Math.round(v * 100) / 100}${unit}`}
      parse={(text) => {
        const number = parseFloat(text.replace(',', '.'));
        return Number.isFinite(number) ? number : null;
      }}
    />
  );
}
