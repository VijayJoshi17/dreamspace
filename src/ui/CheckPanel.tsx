import { CircleCheck, Lightbulb, TriangleAlert, Wand2 } from 'lucide-react';
import { useDeferredValue, useMemo } from 'react';
import { CHECKS, checkFloor, type Issue } from '../catalog/check';
import type { Design } from '../model/types';
import { useDesign } from '../store/design';
import { useEditor } from '../store/editor';

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Everything in the home that would be a nuisance to live with. */
export function CheckPanel() {
  // While something is dragged, moving it comes first.
  const home = useDeferredValue(useDesign((s) => s.home));
  const floors = useMemo(
    () => home.floors.map((floor) => ({ floor, issues: checkFloor(home, floor) })),
    [home],
  );
  const all = floors.flatMap((f) => f.issues);
  const problems = all.filter((i) => i.level === 'problem').length;
  const advice = all.length - problems;

  if (home.floors.every((f) => Object.keys(f.rooms).length === 0)) {
    return <p className="hint">Draw a room first, then find out here whether everything works.</p>;
  }
  if (all.length === 0) {
    return (
      <>
        <p className="checked" role="status">
          <CircleCheck size={16} /> No problems found
        </p>
        <ul className="checks hint">
          {CHECKS.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      </>
    );
  }
  return (
    <>
      <p className="hint" role="status">
        {[
          problems > 0 && count(problems, 'problem', 'problems'),
          advice > 0 && count(advice, 'suggestion', 'suggestions'),
        ]
          .filter(Boolean)
          .join(' and ')}
      </p>
      <div className="issues">
        {floors.map(
          ({ floor, issues }) =>
            issues.length > 0 && (
              <section key={floor.id}>
                {home.floors.length > 1 && <h3>{floor.name}</h3>}
                <ul>
                  {issues.map((issue) => (
                    <IssueRow key={issue.id} floor={floor} issue={issue} />
                  ))}
                </ul>
              </section>
            ),
        )}
        <p className="hint small">
          Common sizes for comfort, not building rules. Ask a professional before you build.
        </p>
      </div>
    </>
  );
}

function IssueRow({ floor, issue }: { floor: Design; issue: Issue }) {
  const units = useEditor((s) => s.units);
  const current = useEditor((s) => s.issue === issue.id);
  const show = () => {
    useDesign.getState().goToFloor(floor.id);
    const { view, setView, setIssue, select, selectItems } = useEditor.getState();
    if (view === '3d') setView('plan');
    if (issue.items.length > 0) selectItems(issue.items);
    else if (issue.opening) select({ kind: 'opening', id: issue.opening });
    else select(null);
    setIssue(issue.id);
  };
  const Icon = issue.level === 'problem' ? TriangleAlert : Lightbulb;
  return (
    <li className={`issue ${issue.level}`}>
      <button type="button" aria-pressed={current} onClick={show}>
        <Icon size={16} aria-label={issue.level === 'problem' ? 'Problem' : 'Suggestion'} />
        <strong>{issue.title}</strong>
        <small>{issue.text(units)}</small>
      </button>
      {issue.fix && (
        <button
          type="button"
          className="button"
          onClick={() => {
            show();
            useDesign.getState().apply(issue.fix!.change);
          }}
        >
          <Wand2 size={16} /> {issue.fix.label}
        </button>
      )}
    </li>
  );
}
