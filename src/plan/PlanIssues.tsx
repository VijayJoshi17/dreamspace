import { useDeferredValue } from 'react';
import { checkFloor } from '../catalog/check';
import type { Point } from '../model/types';
import { useDesign } from '../store/design';
import { useEditor } from '../store/editor';

const path = (points: Point[]) => `M${points.map((p) => `${p.x} ${p.y}`).join('L')}Z`;

/** Marks where the layout check found something, in metres. */
export function PlanIssues() {
  const open = useEditor((s) => s.panel === 'check');
  return open ? <Marks /> : null;
}

function Marks() {
  const home = useDeferredValue(useDesign((s) => s.home));
  const id = useDesign((s) => s.design.id);
  const chosen = useEditor((s) => s.issue);
  const floor = home.floors.find((f) => f.id === id);
  if (!floor) return null;
  const issues = checkFloor(home, floor);
  return (
    <g className="plan-issues">
      {issues.map((issue) => (
        <path
          key={issue.id}
          className={`${issue.level} ${issue.id === chosen ? 'chosen' : ''}`}
          d={issue.areas.map(path).join('')}
        />
      ))}
    </g>
  );
}
