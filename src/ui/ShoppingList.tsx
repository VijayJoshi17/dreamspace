import { Download } from 'lucide-react';
import { Fragment, useMemo, useState } from 'react';
import { GROUPS, quantities, toCsv, type Line } from '../catalog/quantities';
import type { Costs } from '../model/types';
import { useDesign } from '../store/design';
import { useEditor } from '../store/editor';
import { Dialog } from './Dialog';
import { download } from './download';

const CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'AUD', 'CAD', 'CHF', 'JPY', 'SEK', 'AED'];
const NO_COSTS: Costs = { currency: 'USD', prices: {} };
const SQUARE_FOOT = 0.3048 ** 2;

export function ShoppingList() {
  const open = useEditor((s) => s.dialog === 'list');
  const setDialog = useEditor((s) => s.setDialog);
  return (
    <Dialog open={open} title="Shopping list" onClose={() => setDialog(null)}>
      <List />
    </Dialog>
  );
}

function List() {
  const home = useDesign((s) => s.home);
  const applyHome = useDesign((s) => s.applyHome);
  const lines = useMemo(() => quantities(home), [home]);
  const { currency, prices } = home.costs ?? NO_COSTS;
  const money = new Intl.NumberFormat(undefined, { style: 'currency', currency });
  const change = (costs: Partial<Costs>) =>
    applyHome((h) => ({ ...h, costs: { ...NO_COSTS, ...h.costs, ...costs } }));
  const sum = (some: Line[]) =>
    some.reduce((total, l) => total + l.quantity * (prices[l.priceKey] ?? 0), 0);
  const unpriced = lines.filter((l) => prices[l.priceKey] === undefined).length;

  if (lines.length === 0) return <p className="hint">There is nothing in this home yet.</p>;
  return (
    <>
      <p className="hint">
        Counted and measured from the design. Enter what things cost you to see the total.
      </p>
      <div className="table-scroll">
        <table className="list">
          <thead>
            <tr>
              <th scope="col">What</th>
              <th scope="col" className="number">
                Quantity
              </th>
              <th scope="col" className="number">
                Unit price
              </th>
              <th scope="col" className="number">
                Total
              </th>
            </tr>
          </thead>
          <tbody>
            {GROUPS.map((group) => {
              const some = lines.filter((l) => l.group === group);
              if (some.length === 0) return null;
              return (
                <Fragment key={group}>
                  <tr className="heading">
                    <th scope="colgroup" colSpan={3}>
                      {group}
                    </th>
                    <td className="number">{sum(some) > 0 && money.format(sum(some))}</td>
                  </tr>
                  {some.map((line) => (
                    <Row
                      key={line.priceKey + line.color}
                      line={line}
                      price={prices[line.priceKey]}
                      format={(v) => money.format(v)}
                      onPrice={(price) => {
                        const next = { ...prices };
                        if (price === null) delete next[line.priceKey];
                        else next[line.priceKey] = price;
                        change({ prices: next });
                      }}
                    />
                  ))}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      <footer>
        <label className="currency">
          Currency
          <select value={currency} onChange={(e) => change({ currency: e.target.value })}>
            {[...new Set([...CURRENCIES, currency])].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="button"
          onClick={() => download(toCsv(lines, prices, currency), home.name, ' shopping list.csv')}
        >
          <Download size={16} /> Spreadsheet
        </button>
        <p className="total">
          <strong>{money.format(sum(lines))}</strong>
          {unpriced > 0 && <small>{unpriced} without a price</small>}
        </p>
      </footer>
    </>
  );
}

function Row(props: {
  line: Line;
  price: number | undefined;
  format: (value: number) => string;
  onPrice: (price: number | null) => void;
}) {
  const { line, price, format, onPrice } = props;
  const units = useEditor((s) => s.units);
  const [text, setText] = useState<string | null>(null);
  // Prices are kept for square metres, whatever is shown.
  const size = line.unit === 'm²' && units === 'imperial' ? SQUARE_FOOT : 1;
  const quantity = line.quantity / size;
  const shown = price === undefined ? '' : String(Math.round(price * size * 100) / 100);

  const commit = () => {
    if (text === null || text === shown) return setText(null);
    setText(null);
    const value = Number(text.trim().replace(',', '.'));
    if (text.trim() === '') onPrice(null);
    else if (Number.isFinite(value) && value >= 0 && value <= 1e9) onPrice(value / size);
  };

  return (
    <tr>
      <td>
        {line.color && <span className="dot" style={{ background: line.color }} />}
        {line.name}
      </td>
      <td className="number">
        {line.unit === 'piece'
          ? quantity
          : `${quantity.toFixed(1)} ${units === 'metric' ? 'm²' : 'ft²'}`}
      </td>
      <td className="number">
        <input
          inputMode="decimal"
          aria-label={`Unit price of ${line.name}`}
          value={text ?? shown}
          placeholder="–"
          onChange={(e) => setText(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        />
      </td>
      <td className="number">{price !== undefined && format(line.quantity * price)}</td>
    </tr>
  );
}
