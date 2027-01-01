import { Shuffle } from 'lucide-react';
import { useDeferredValue, useMemo, useState } from 'react';
import { roomKind } from '../catalog/furnish';
import { itemType } from '../catalog/furniture';
import {
  clearKitchen,
  finishKitchen,
  FRONTS,
  KITCHEN_SHAPES,
  kitchenIn,
  placeKitchen,
  planKitchens,
  WORKTOPS,
  type KitchenOptions,
  type KitchenPlan,
  type KitchenShape,
} from '../catalog/kitchen';
import { finishColor, materialOf } from '../catalog/materials';
import { edit } from '../model/operations';
import type { Design, Finish, Item } from '../model/types';
import { formatLength } from '../model/units';
import { useDesign } from '../store/design';
import { useEditor } from '../store/editor';
import { swatch } from './swatch';

const SHAPES = Object.keys(KITCHEN_SHAPES) as KitchenShape[];
const OPTIONS: Record<keyof KitchenOptions, string> = {
  dishwasher: 'Dishwasher',
  pantry: 'Tall pantry cabinet',
  uppers: 'Wall cabinets',
  island: 'Island with stools',
};
/** Where the cabinets are, from above. */
const ICONS: Record<KitchenShape, string> = {
  line: 'M4 4H44V12H4Z',
  l: 'M4 4H44V12H12V32H4Z',
  galley: 'M4 4H44V12H4Z M4 24H44V32H4Z',
  u: 'M4 4H44V32H36V12H12V32H4Z',
};

const plansFor = (design: Design, room: string, options: KitchenOptions) => {
  const empty = clearKitchen(design, room);
  return Object.fromEntries(
    SHAPES.map((s) => [s, planKitchens(empty, room, s, options)]),
  ) as Record<KitchenShape, KitchenPlan[]>;
};

/** Fits a kitchen into a room: cabinets from wall to wall, and everything in reach. */
export function KitchenPanel() {
  const design = useDesign((s) => s.design);
  const selection = useEditor((s) => s.selection);
  const [chosen, choose] = useState<string | null>(null);
  const rooms = Object.values(design.rooms);
  const selected = selection?.kind === 'room' ? design.rooms[selection.id] : undefined;
  const room =
    selected ??
    (chosen ? design.rooms[chosen] : undefined) ??
    rooms.find((r) => roomKind(r.name) === 'kitchen') ??
    rooms[0];

  if (!room) return <p className="hint">Draw a room first, then plan a kitchen in it here.</p>;
  return (
    <div className="kitchen">
      {rooms.length > 1 && (
        <select
          aria-label="Room for the kitchen"
          value={room.id}
          onChange={(e) => {
            choose(e.target.value);
            useEditor.getState().select({ kind: 'room', id: e.target.value });
          }}
        >
          {rooms.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
      )}
      <Planner key={room.id} room={room.id} />
    </div>
  );
}

function Planner({ room }: { room: string }) {
  const design = useDesign((s) => s.design);
  const apply = useDesign((s) => s.apply);
  const units = useEditor((s) => s.units);
  const [options, setOptions] = useState<KitchenOptions>({
    dishwasher: true,
    pantry: false,
    uppers: true,
    island: false,
  });
  /** What was placed last, and which of the places for it. */
  const [placed, setPlaced] = useState<{ plan: KitchenPlan; place: number } | null>(null);
  const [colors, setColors] = useState<{ fronts?: Finish; worktop?: Finish }>({});
  // While something is dragged, moving it comes first.
  const settled = useDeferredValue(design);
  const plans = useMemo(() => plansFor(settled, room, options), [settled, room, options]);

  const existing = kitchenIn(design, room);
  const cabinet = existing.find((i) => i.type === 'base-cabinet' || i.type === 'drawer-cabinet');
  const finishOf = (slot: 'fronts' | 'worktop'): Finish =>
    cabinet?.finishes[slot] ?? colors[slot] ?? itemType('base-cabinet')!.slots[slot]!.finish;
  // After an undo, or once it has been changed by hand, it is not this plan any more.
  const current = placed?.plan.items.every((i) => i.id in design.items) ? placed : null;

  const put = (plan: KitchenPlan, place: number) => {
    apply((d) =>
      placeKitchen(d, room, plan, { fronts: finishOf('fronts'), worktop: finishOf('worktop') }),
    );
    setPlaced({ plan, place });
  };
  const paint = (slot: 'fronts' | 'worktop', finish: Finish) => {
    setColors({ ...colors, [slot]: finish });
    if (existing.length === 0) return;
    apply((d) =>
      edit(d, (draft) => {
        for (const i of finishKitchen(existing, { [slot]: finish })) draft.items[i.id] = i;
      }),
    );
  };
  const change = (key: keyof KitchenOptions, on: boolean) => {
    const next = { ...options, [key]: on };
    setOptions(next);
    if (!current) return;
    const { shape } = current.plan;
    const places = plansFor(useDesign.getState().design, room, next)[shape];
    const place = Math.min(current.place, places.length - 1);
    if (places[place]) put(places[place], place);
  };

  const places = current ? plans[current.plan.shape] : [];
  const nothing = SHAPES.every((s) => plans[s].length === 0);
  return (
    <>
      <p className="hint">
        {existing.length > 0
          ? 'Choosing a shape replaces the kitchen in this room'
          : 'Choose a shape to fill the walls with cabinets'}
      </p>
      <div className="shapes" role="group" aria-label="Shape">
        {SHAPES.map((s) => (
          <button
            key={s}
            type="button"
            className="tile"
            aria-pressed={current?.plan.shape === s}
            disabled={plans[s].length === 0}
            onClick={() => put(plans[s][0]!, 0)}
          >
            <svg viewBox="0 0 48 36" aria-hidden="true">
              <path d={ICONS[s]} />
            </svg>
            <span>{KITCHEN_SHAPES[s]}</span>
            {plans[s].length === 0 && <small>Does not fit</small>}
          </button>
        ))}
      </div>
      {nothing && (
        <p className="hint">
          There is no free wall that is long enough. Move furniture away from the walls, or leave
          something out below.
        </p>
      )}
      {places.length > 1 && (
        <button
          type="button"
          className="button"
          onClick={() => {
            const place = (current!.place + 1) % places.length;
            put(places[place]!, place);
          }}
        >
          <Shuffle size={16} /> Other walls
        </button>
      )}
      <fieldset className="finish">
        <legend>Include</legend>
        {(Object.keys(OPTIONS) as (keyof KitchenOptions)[]).map((key) => (
          <label className="check" key={key}>
            <input
              type="checkbox"
              checked={options[key]}
              onChange={(e) => change(key, e.target.checked)}
            />
            {OPTIONS[key]}
          </label>
        ))}
        {current && options.island && !current.plan.island && (
          <p className="hint" role="status">
            There is no space to walk around an island here
          </p>
        )}
        {current && places.length === 0 && (
          <p className="hint" role="status">
            That does not fit, so the kitchen stays as it was
          </p>
        )}
      </fieldset>
      <Swatches
        label="Fronts"
        list={FRONTS}
        value={finishOf('fronts')}
        set={(f) => paint('fronts', f)}
      />
      <Swatches
        label="Worktop"
        list={WORKTOPS}
        value={finishOf('worktop')}
        set={(f) => paint('worktop', f)}
      />
      {current && (
        <section className="finish">
          <h3>This kitchen</h3>
          <dl className="facts">
            <dt>Worktop</dt>
            <dd>{formatLength(current.plan.worktop, units)}</dd>
            <dt>Sink, hob, fridge and back</dt>
            <dd>{formatLength(current.plan.triangle, units)}</dd>
          </dl>
          <p className="hint">
            {current.plan.triangle > 7
              ? 'That is a long walk. Up to 7 m is comfortable'
              : 'Up to 7 m is a comfortable walk'}
          </p>
          <ul className="parts">
            {partsOf(current.plan.items).map(([name, n]) => (
              <li key={name}>
                <span>{name}</span>
                <span>{n}</span>
              </li>
            ))}
          </ul>
          <p className="hint small">
            Measure the walls, water and power connections on site before you order.
          </p>
        </section>
      )}
    </>
  );
}

/** What to order, such as two base cabinets of 80 cm. */
function partsOf(items: Item[]): [string, number][] {
  const counts = new Map<string, number>();
  for (const item of items) {
    const name = `${itemType(item.type)!.name}, ${Math.round(item.width * 1000) / 10} cm`;
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts].sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }));
}

function Swatches(props: {
  label: string;
  list: { name: string; finish: Finish }[];
  value: Finish;
  set: (finish: Finish) => void;
}) {
  const { label, list, value, set } = props;
  return (
    <fieldset className="finish">
      <legend>{label}</legend>
      <div className="swatches">
        {list.map(({ name, finish }) => (
          <button
            key={name}
            type="button"
            title={name}
            aria-label={name}
            aria-pressed={
              finish.material === value.material && finishColor(finish) === finishColor(value)
            }
            style={{
              backgroundImage: swatch(materialOf(finish)),
              backgroundColor: finishColor(finish),
            }}
            onClick={() => set(finish)}
          />
        ))}
      </div>
    </fieldset>
  );
}
