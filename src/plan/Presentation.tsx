import { finishColor, materialOf } from '../catalog/materials';
import { GROUPS, lineCost, quantities, toBuy, unitPrice } from '../catalog/quantities';
import { heightOf } from '../catalog/views';
import { roomWallFinish } from '../model/operations';
import { floorArea, roomShapes } from '../model/topology';
import type { Finish, Home } from '../model/types';
import { formatArea, formatLength, type Units } from '../model/units';
import { PlanPages } from './exportPlan';

export interface Include {
  pictures: boolean;
  plans: boolean;
  list: boolean;
  prices: boolean;
}

export interface Pictures {
  cover: string | null;
  rooms: { name: string; src: string }[];
}

interface Props {
  home: Home;
  units: Units;
  include: Include;
  pictures: Pictures;
}

const chunks = <T,>(list: T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(list.length / size) }, (_, i) =>
    list.slice(i * size, (i + 1) * size),
  );

/** A home on paper, for people who do not have the app in front of them. */
export function Presentation({ home, units, include, pictures }: Props) {
  const rooms = home.floors.flatMap((floor) =>
    roomShapes(floor).map(({ room, face, outer }) => ({
      room,
      floor,
      area: floorArea(floor, face),
      height: heightOf(floor, outer),
    })),
  );
  const area = rooms.reduce((sum, r) => sum + r.area, 0);
  const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
  return (
    <>
      <section className="cover">
        <header>
          <h1>{home.name}</h1>
          <p>
            {[
              formatArea(area, units),
              count(rooms.length, 'room'),
              count(home.floors.length, 'floor'),
              new Date().toLocaleDateString(undefined, { dateStyle: 'long' }),
            ].join(' · ')}
          </p>
        </header>
        {pictures.cover && <img src={pictures.cover} alt={`${home.name} from outside`} />}
      </section>

      {chunks(pictures.rooms, 4).map((some, i) => (
        <section className="photos" key={i}>
          <h2>Rooms</h2>
          <div className={some.length === 1 ? 'single' : undefined}>
            {some.map(({ name, src }) => (
              <figure key={src}>
                <img src={src} alt={name} />
                <figcaption>{name}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      ))}

      {include.plans && (
        <>
          <PlanPages home={home} units={units} />
          {rooms.length > 0 && (
            <section className="flow">
              <h2>Sizes and finishes</h2>
              <table>
                <thead>
                  <tr>
                    <th>Room</th>
                    {home.floors.length > 1 && <th>Floor</th>}
                    <th className="number">Area</th>
                    <th className="number">Ceiling height</th>
                    <th>Flooring</th>
                    <th>Walls</th>
                  </tr>
                </thead>
                <tbody>
                  {rooms.map(({ room, floor, area: size, height }) => (
                    <tr key={room.id}>
                      <td>{room.name}</td>
                      {home.floors.length > 1 && <td>{floor.name}</td>}
                      <td className="number">{formatArea(size, units)}</td>
                      <td className="number">{formatLength(height, units)}</td>
                      <td>{finishName(room.floor)}</td>
                      <td>{finishName(roomWallFinish(floor, room.id))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}
        </>
      )}
      {include.list && <Shopping home={home} prices={include.prices} />}
    </>
  );
}

const finishName = (finish: Finish) => {
  const { name, color } = materialOf(finish);
  const own = finishColor(finish);
  return own === color && finish.material !== 'paint' ? name : `${name} ${own}`;
};

function Shopping({ home, prices: wanted }: { home: Home; prices: boolean }) {
  const lines = quantities(home);
  if (lines.length === 0) return null;
  const { prices, currency, budget } = home.costs ?? {
    prices: {},
    currency: 'USD',
    budget: undefined,
  };
  const money = new Intl.NumberFormat(undefined, { style: 'currency', currency });
  // Columns without a single price would only raise questions.
  const withPrices = wanted && lines.some((l) => unitPrice(l, prices) !== undefined);
  const total = lines.reduce((sum, l) => sum + lineCost(l, prices), 0);
  const open = lines.filter((l) => !l.product?.owned && unitPrice(l, prices) === undefined).length;
  return (
    <section className="flow">
      <h2>Shopping list</h2>
      <table>
        <thead>
          <tr>
            <th>What</th>
            <th className="number">Quantity</th>
            <th className="number">To buy</th>
            {withPrices && (
              <>
                <th className="number">Unit price</th>
                <th className="number">Total</th>
              </>
            )}
          </tr>
        </thead>
        {GROUPS.map((group) => {
          const some = lines.filter((l) => l.group === group);
          return (
            some.length > 0 && (
              <tbody key={group}>
                <tr className="part">
                  <th colSpan={withPrices ? 5 : 3}>{group}</th>
                </tr>
                {some.map((l, i) => {
                  const buy = toBuy(l);
                  const price = unitPrice(l, prices);
                  const unit = l.unit === 'piece' ? '' : ` ${l.unit}`;
                  return (
                    <tr key={i}>
                      <td>
                        {l.product?.link ? <a href={l.product.link}>{l.name}</a> : l.name}
                        {l.color && ` ${l.color}`}
                      </td>
                      <td className="number">
                        {Math.round(l.quantity * 10) / 10}
                        {unit}
                      </td>
                      <td className="number">
                        {l.product?.owned
                          ? 'Already there'
                          : buy
                            ? `${buy.amount} ${buy.unit}`
                            : Math.round(l.quantity * 10) / 10}
                      </td>
                      {withPrices && (
                        <>
                          <td className="number">
                            {price === undefined ? '' : money.format(price)}
                          </td>
                          <td className="number">
                            {price === undefined ? '' : money.format(lineCost(l, prices))}
                          </td>
                        </>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            )
          );
        })}
        {withPrices && (
          <tbody>
            <tr className="part">
              <th colSpan={4}>
                Total
                {open > 0 &&
                  `, without ${open} ${open === 1 ? 'line' : 'lines'} that have no price`}
                {budget !== undefined && `, of a budget of ${money.format(budget)}`}
              </th>
              <th className="number">{money.format(total)}</th>
            </tr>
          </tbody>
        )}
      </table>
    </section>
  );
}
