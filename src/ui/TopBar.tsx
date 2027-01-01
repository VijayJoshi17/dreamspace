import { Redo2, Undo2 } from 'lucide-react';
import { useDesign } from '../store/design';
import { useEditor, type View } from '../store/editor';

const VIEWS: { view: View; label: string; key: string }[] = [
  { view: 'plan', label: 'Plan', key: '1' },
  { view: 'split', label: 'Split', key: '2' },
  { view: '3d', label: '3D', key: '3' },
];

export function TopBar() {
  const { undo, redo } = useDesign.getState();
  const canUndo = useDesign((s) => s.past.length > 0);
  const canRedo = useDesign((s) => s.future.length > 0);
  const units = useEditor((s) => s.units);
  const view = useEditor((s) => s.view);
  const setView = useEditor((s) => s.setView);
  const setUnits = useEditor((s) => s.setUnits);
  return (
    <header className="topbar">
      <h1>Dreamspace</h1>
      <div className="group">
        <button
          type="button"
          className="icon-button"
          aria-label="Undo"
          title="Undo (Ctrl+Z)"
          disabled={!canUndo}
          onClick={undo}
        >
          <Undo2 size={18} />
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label="Redo"
          title="Redo (Ctrl+Shift+Z)"
          disabled={!canRedo}
          onClick={redo}
        >
          <Redo2 size={18} />
        </button>
      </div>
      <div className="segmented" role="group" aria-label="View">
        {VIEWS.map(({ view: v, label, key }) => (
          <button
            key={v}
            type="button"
            aria-pressed={view === v}
            title={`${label} (${key})`}
            onClick={() => setView(v)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="spacer" />
      <select
        aria-label="Units"
        value={units}
        onChange={(e) => setUnits(e.target.value as typeof units)}
      >
        <option value="metric">Metres</option>
        <option value="imperial">Feet</option>
      </select>
    </header>
  );
}
