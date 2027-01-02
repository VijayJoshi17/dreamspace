import { Download, ExternalLink } from 'lucide-react';
import { Fragment, useMemo } from 'react';
import {
  GROUPS,
  lineCost,
  quantities,
  setProduct,
  toBuy,
  toCsv,
  unitPrice,
  type Line,
} from '../catalog/quantities';
import type { Costs } from '../model/types';
import { formatLength } from '../model/units';
import { useDesign } from '../store/design';
import { useEditor } from '../store/editor';
import { Dialog } from './Dialog';
import { download } from './download';
import { PriceInput } from './PriceInput';

const CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'AUD', 'CAD', 'CHF', 'JPY', 'SEK', 'AED'];
const NO_COSTS: Costs = { currency: 'USD', prices: {} };
const SQUARE_FOOT = 0.3048 ** 2;
/** In litres. */
const GALLON = 3.785;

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
  const { currency, prices, budget } = home.costs ?? NO_COSTS;
  const money = new Intl.NumberFormat(undefined, { style: 'currency', currency });
  const change = (costs: Partial<Costs>) =>
    applyHome((h) => ({ ...h, costs: { ...NO_COSTS, ...h.costs, ...costs } }));
  const sum = (some: Line[]) => some.reduce((total, l) => total + lineCost(l, prices), 0);
  const total = sum(lines);
  const unpriced = lines.filter(
    (l) => !l.product?.owned && unitPrice(l, prices) === undefined,
  ).length;

  const setPrice = (line: Line, price: number | undefined) => {
    // Products have a price of their own, everything else one for its kind.
    if (line.product?.name || line.product?.price !== undefined) {
      return applyHome((h) => setProduct(h, line.items!, { price }));
    }
    const next = { ...prices };
    if (price === undefined) delete next[line.priceKey];
    else next[line.priceKey] = price;
    change({ prices: next });
  };

  if (lines.length === 0) return <p className="hint">There is nothing in this home yet.</p>;
  return (
    <>
      <p className="hint">
        Counted and measured from the design. Select furniture on the plan to give it a name, a shop
        link and its own price.
      </p>
      <div className="table-scroll">
        <table className="list">
          <thead>
            <tr>
              <th scope="col">What</th>
              <th scope="col">Have it</th>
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
                    <th scope="colgroup" colSpan={4}>
                      {group}
                    </th>
                    <td className="number">{sum(some) > 0 && money.format(sum(some))}</td>
                  </tr>
                  {some.map((line) => (
                    <Row
                      key={line.items?.[0] ?? line.priceKey + line.color}
                      line={line}
                      price={unitPrice(line, prices)}
                      format={(v) => money.format(v)}
                      onPrice={(price) => setPrice(line, price)}
                      onOwned={(owned) => applyHome((h) => setProduct(h, line.items!, { owned }))}
                    />
                  ))}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="costs-bar">
        <footer className="costs">
          <label className="currency">
            Currency
            <select value={currency} onChange={(e) => change({ currency: e.target.value })}>
              {[...new Set([...CURRENCIES, currency])].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="currency">
            Budget
            <PriceInput value={budget} max={1e12} onChange={(b) => change({ budget: b })} />
          </label>
          <button
            type="button"
            className="button"
            onClick={() =>
              download(toCsv(lines, prices, currency), home.name, ' shopping list.csv')
            }
          >
            <Download size={16} /> Spreadsheet
          </button>
          <p className="total">
            <strong>{money.format(total)}</strong>
            {budget !== undefined && (
              <small className={total > budget ? 'over' : undefined}>
                {total > budget
                  ? `${money.format(total - budget)} over budget`
                  : `${money.format(budget - total)} left`}
              </small>
            )}
            {unpriced > 0 && <small>{unpriced} without a price</small>}
          </p>
        </footer>
        {budget !== undefined && budget > 0 && (
          <progress
            className={total > budget ? 'budget over' : 'budget'}
            aria-label="Part of the budget used"
            max={budget}
            value={Math.min(total, budget)}
          />
        )}
      </div>
    </>
  );
}

function Row(props: {
  line: Line;
  price: number | undefined;
  format: (value: number) => string;
  onPrice: (price: number | undefined) => void;
  onOwned: (owned: boolean) => void;
}) {
  const { line, price, format, onPrice, onOwned } = props;
  const units = useEditor((s) => s.units);
  // Prices are kept for square metres, whatever is shown.
  const size = line.unit === 'm²' && units === 'imperial' ? SQUARE_FOOT : 1;
  const area = units === 'metric' ? 'm²' : 'ft²';
  const quantity = line.quantity / size;
  const owned = line.product?.owned === true;
  const buy = toBuy(line);

  return (
    <tr className={owned ? 'owned' : undefined}>
      <td>
        {line.color && <span className="dot" style={{ background: line.color }} />}
        {line.product?.link ? (
          <a href={line.product.link} target="_blank" rel="noopener noreferrer">
            {line.name} <ExternalLink size={12} aria-label="Opens the shop page" />
          </a>
        ) : (
          line.name
        )}
        {buy && (
          <small>
            {buy.unit === 'l'
              ? `About ${units === 'metric' ? `${buy.amount} l` : `${Math.ceil(buy.amount / GALLON)} gal`} of paint for two coats`
              : `Buy ${Math.ceil(buy.amount / size)} ${area} to allow for cuts`}
          </small>
        )}
      </td>
      <td>
        {line.items && (
          <input
            type="checkbox"
            aria-label={`I already have ${line.name}`}
            checked={owned}
            onChange={(e) => onOwned(e.target.checked)}
          />
        )}
      </td>
      <td className="number">
        {line.unit === 'piece'
          ? quantity
          : line.unit === 'm'
            ? formatLength(line.quantity, units)
            : `${quantity.toFixed(1)} ${area}`}
      </td>
      <td className="number">
        {!owned && (
          <PriceInput
            label={`Unit price of ${line.name}`}
            value={price === undefined ? undefined : price * size}
            onChange={(p) => onPrice(p === undefined ? p : p / size)}
          />
        )}
      </td>
      <td className="number">{!owned && price !== undefined && format(line.quantity * price)}</td>
    </tr>
  );
}
