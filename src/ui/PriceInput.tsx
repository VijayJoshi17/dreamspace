import { useState } from 'react';

interface Props {
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  id?: string;
  label?: string;
  max?: number;
}

/** An amount of money that may also be left empty. */
export function PriceInput({ value, onChange, id, label, max = 1e9 }: Props) {
  const [text, setText] = useState<string | null>(null);
  const shown = value === undefined ? '' : String(Math.round(value * 100) / 100);
  const commit = () => {
    setText(null);
    if (text === null || text === shown) return;
    const amount = readAmount(text);
    if (text.trim() === '') onChange(undefined);
    else if (amount !== null && amount <= max) onChange(amount);
  };
  return (
    <input
      id={id}
      inputMode="decimal"
      aria-label={label}
      value={text ?? shown}
      placeholder="–"
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
    />
  );
}

/** Reads `1299`, `1,299.00`, `1.299,00` and `€ 1 299`. */
export function readAmount(text: string): number | null {
  const s = text.replace(/[^\d.,]/g, '');
  if (!/\d/.test(s)) return null;
  const last = Math.max(s.lastIndexOf('.'), s.lastIndexOf(','));
  const digits = (part: string) => part.replace(/[.,]/g, '');
  // Three digits after the only kind of mark group thousands.
  const mixed = s.includes('.') && s.includes(',');
  const grouped = last >= 0 && !mixed && /^[1-9]\d{0,2}([.,]\d{3})+$/.test(s);
  if (last < 0 || grouped) return Number(digits(s));
  return Number(`${digits(s.slice(0, last))}.${digits(s.slice(last))}`);
}
