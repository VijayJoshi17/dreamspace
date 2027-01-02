import { ArrowLeftRight, Printer } from 'lucide-react';
import { useCallback, useMemo } from 'react';
import { isNothing, pairFloors, worksBetween } from '../catalog/renovation';
import type { Home } from '../model/types';
import { printWorks, worksSvg } from '../plan/exportPlan';
import type { Pair } from '../plan/RenovationSheet';
import { WorksLegend, WorksTable } from '../plan/WorksTable';
import { useEditor } from '../store/editor';
import { Drawing } from './Drawing';

interface Props {
  before: Home;
  after: Home;
  onSwap: () => void;
}

/** What has to come down and what has to be built to turn one home into the other. */
export function BuildingWork({ before, after, onSwap }: Props) {
  const units = useEditor((s) => s.units);
  const floors = useMemo(
    () =>
      pairFloors(before, after)
        .map((pair) => ({ pair, works: worksBetween(pair.before, pair.after) }))
        .filter(({ works }) => !isNothing(works)),
    [before, after],
  );
  return (
    <div className="building-work">
      <p>
        From <strong>{before.name}</strong> to <strong>{after.name}</strong>{' '}
        <button type="button" className="button" onClick={onSwap}>
          <ArrowLeftRight size={16} /> Swap
        </button>
      </p>
      {floors.length === 0 ? (
        <p className="hint">The walls, doors and windows of these two are the same</p>
      ) : (
        <>
          <WorksLegend />
          {floors.map(({ pair }) => (
            <figure key={pair.after.id}>
              {floors.length > 1 && <figcaption>{pair.after.name}</figcaption>}
              <Work pair={pair} />
            </figure>
          ))}
          <WorksTable works={floors.map((f) => f.works)} units={units} />
          <p className="hint">
            Ask an engineer before you take down a wall: it may carry the floor or the roof above
          </p>
          <div>
            <button
              type="button"
              className="button primary"
              onClick={() => void printWorks(before, after, units)}
            >
              <Printer size={16} /> Print for a builder
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function Work({ pair }: { pair: Pair }) {
  const units = useEditor((s) => s.units);
  const draw = useCallback(() => worksSvg(pair, units) ?? '', [pair, units]);
  const floor = pair.after.name.toLowerCase();
  return (
    <Drawing draw={draw} alt={`Building work on the ${floor}`} empty="Nothing on this floor" />
  );
}
