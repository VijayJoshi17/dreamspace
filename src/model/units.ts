export type Units = 'metric' | 'imperial';

const INCH = 0.0254;

export function formatLength(metres: number, units: Units): string {
  if (units === 'metric') return `${metres.toFixed(2)} m`;
  const total = Math.round((metres / INCH) * 2) / 2;
  const feet = Math.trunc(total / 12);
  const inches = Math.abs(total - feet * 12);
  return feet === 0 ? `${total}″` : `${feet}′ ${inches}″`;
}

export function formatArea(squareMetres: number, units: Units): string {
  return units === 'metric'
    ? `${squareMetres.toFixed(1)} m²`
    : `${Math.round(squareMetres / (12 * INCH) ** 2)} ft²`;
}

/**
 * Reads a length as typed by a person: `3.2`, `320 cm`, `10' 6"`, `10 ft 6`.
 * A bare number is in metres or feet, depending on the units in use.
 */
export function parseLength(text: string, units: Units): number | null {
  const s = text
    .trim()
    .toLowerCase()
    .replace(',', '.')
    .replace(/[′’]/g, "'")
    .replace(/[″”]/g, '"')
    .replace(/''/g, '"');
  const number = String.raw`(\d+(?:\.\d*)?|\.\d+)`;

  const metric = s.match(new RegExp(`^${number}\\s*(mm|cm|m)$`));
  if (metric) return Number(metric[1]) * { mm: 0.001, cm: 0.01, m: 1 }[metric[2] as 'mm'];

  const feet = s.match(new RegExp(`^${number}\\s*(?:'|ft)\\s*(?:${number}\\s*(?:"|in)?)?$`));
  if (feet) return (Number(feet[1]) * 12 + Number(feet[2] ?? 0)) * INCH;

  const inches = s.match(new RegExp(`^${number}\\s*(?:"|in)$`));
  if (inches) return Number(inches[1]) * INCH;

  if (!new RegExp(`^${number}$`).test(s)) return null;
  return units === 'metric' ? Number(s) : Number(s) * 12 * INCH;
}
