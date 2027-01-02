import { useCallback, useEffect, useMemo, useState } from 'react';
import { extras, summarise } from '../catalog/compare';
import type { Design, Home } from '../model/types';
import { familyOf, inOrder } from '../model/versions';
import { formatArea } from '../model/units';
import { planSvg } from '../plan/exportPlan';
import { useDesign } from '../store/design';
import { useEditor } from '../store/editor';
import { openSaved, refreshHomes, tryVersion, useProjects } from '../store/projects';
import { BuildingWork } from './BuildingWork';
import { Drawing } from './Drawing';
import { Dialog } from './Dialog';

/** Two homes, or two versions of one, next to each other. */
export function CompareDialog() {
  const open = useEditor((s) => s.dialog === 'compare');
  const setDialog = useEditor((s) => s.setDialog);
  return (
    <Dialog open={open} wide title="Compare" onClose={() => setDialog(null)}>
      <Content />
    </Dialog>
  );
}

function Content() {
  const saved = useProjects((s) => s.homes);
  const current = useDesign((s) => s.home);
  const setDialog = useEditor((s) => s.setDialog);
  const [chosen, choose] = useState<[string | null, string | null]>([null, null]);
  const [level, setLevel] = useState(0);
  const [building, setBuilding] = useState(false);
  const [swapped, setSwapped] = useState(false);
  useEffect(() => void refreshHomes(), []);

  const others = saved.filter((h) => h.id !== current.id).map((h) => h.home);
  const homes = [current, ...others];
  const left = homes.find((h) => h.id === chosen[0]) ?? current;
  const right =
    homes.find((h) => h.id === chosen[1]) ??
    others.find((h) => familyOf(h) === familyOf(current)) ??
    others[0];

  if (!right) {
    return (
      <div className="account">
        <p className="hint">
          Make a second version of this home, change what you like, then compare the two here.
        </p>
        <div>
          <button
            type="button"
            className="button primary"
            onClick={() => {
              setDialog(null);
              void tryVersion();
            }}
          >
            Try another version
          </button>
        </div>
      </div>
    );
  }
  const floors = Math.max(left.floors.length, right.floors.length);
  const shown = Math.min(level, floors - 1);
  const order = inOrder(left, right);
  const [before, after] = swapped ? [order[1], order[0]] : order;
  return (
    <>
      <div className="segmented levels" role="group" aria-label="What to compare">
        <button type="button" aria-pressed={!building} onClick={() => setBuilding(false)}>
          Side by side
        </button>
        <button type="button" aria-pressed={building} onClick={() => setBuilding(true)}>
          Building work
        </button>
      </div>
      {building && (
        <BuildingWork before={before} after={after} onSwap={() => setSwapped(!swapped)} />
      )}
      {!building && floors > 1 && (
        <div className="segmented levels" role="group" aria-label="Floor to compare">
          {Array.from({ length: floors }, (_, i) => (
            <button key={i} type="button" aria-pressed={i === shown} onClick={() => setLevel(i)}>
              {(left.floors[i] ?? right.floors[i])!.name}
            </button>
          ))}
        </div>
      )}
      {!building && (
        <div className="compare">
          {([left, right] as const).map((home, n) => (
            <Side
              key={n}
              home={home}
              other={n === 0 ? right : left}
              homes={homes}
              floor={home.floors[shown]}
              label={n === 0 ? 'First home' : 'Second home'}
              isCurrent={home.id === current.id}
              onChoose={(id) => choose(n === 0 ? [id, right.id] : [left.id, id])}
              onOpen={() => {
                const entry = saved.find((s) => s.id === home.id);
                setDialog(null);
                if (entry) void openSaved(entry);
              }}
            />
          ))}
        </div>
      )}
    </>
  );
}

function Side(props: {
  home: Home;
  other: Home;
  homes: Home[];
  floor: Design | undefined;
  label: string;
  isCurrent: boolean;
  onChoose: (id: string) => void;
  onOpen: () => void;
}) {
  const { home, other, homes, floor, label, isCurrent, onChoose, onOpen } = props;
  const units = useEditor((s) => s.units);
  const s = useMemo(() => summarise(home), [home]);
  const more = useMemo(() => extras(home, other), [home, other]);
  const money = new Intl.NumberFormat(undefined, { style: 'currency', currency: s.currency });
  return (
    <section aria-label={label}>
      <select aria-label={label} value={home.id} onChange={(e) => onChoose(e.target.value)}>
        {homes.map((h) => (
          <option key={h.id} value={h.id}>
            {h.name}
          </option>
        ))}
      </select>
      <p className="full-name" aria-hidden="true">
        {home.name}
      </p>
      <Plan floor={floor} name={home.name} />
      <dl>
        <dt>Layout check</dt>
        <dd>
          {s.problems + s.suggestions === 0
            ? 'No problems'
            : `${s.problems} ${s.problems === 1 ? 'problem' : 'problems'}, ${s.suggestions} ${s.suggestions === 1 ? 'suggestion' : 'suggestions'}`}
        </dd>
        <dt>Open floor</dt>
        <dd>
          {formatArea(s.open, units)} of {formatArea(s.area, units)}
        </dd>
        <dt>Furniture</dt>
        <dd>{s.pieces} pieces</dd>
        <dt>Still to buy</dt>
        <dd>
          {money.format(s.cost)}
          {s.unpriced > 0 && <small>{s.unpriced} without a price</small>}
        </dd>
        <dt>Only here</dt>
        <dd>{more.length ? more.join(', ') : 'Nothing'}</dd>
      </dl>
      {isCurrent ? (
        <p className="hint">This one is open</p>
      ) : (
        <button type="button" className="button" onClick={onOpen}>
          Open this one
        </button>
      )}
    </section>
  );
}

function Plan({ floor, name }: { floor: Design | undefined; name: string }) {
  const units = useEditor((s) => s.units);
  const draw = useCallback(() => (floor ? planSvg(floor, units) : ''), [floor, units]);
  return <Drawing draw={draw} alt={`Plan of ${name}`} empty="Nothing on this floor" />;
}
