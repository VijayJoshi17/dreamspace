import { Download, FolderOpen, Keyboard, ListChecks, Redo2, Undo2, UserRound } from 'lucide-react';
import { useAccount } from '../store/account';
import { useDesign } from '../store/design';
import { useEditor, type View } from '../store/editor';
import { ONLINE } from '../store/online';
import { useProjects } from '../store/projects';
import { leaveHome, stepInside, useWalk } from '../store/walk';

const VIEWS: { view: View; label: string; key: string }[] = [
  { view: 'plan', label: 'Plan', key: '1' },
  { view: 'split', label: 'Split', key: '2' },
  { view: '3d', label: '3D', key: '3' },
];

export function TopBar() {
  const { undo, redo } = useDesign.getState();
  const canUndo = useDesign((s) => s.past.length > 0);
  const canRedo = useDesign((s) => s.future.length > 0);
  const setDialog = useProjects((s) => s.setDialog);
  const openDialog = useEditor((s) => s.setDialog);
  const units = useEditor((s) => s.units);
  const view = useEditor((s) => s.view);
  const setView = useEditor((s) => s.setView);
  const inside = useWalk((s) => s.walker !== null) && view === '3d';
  const empty = useDesign((s) => Object.keys(s.design.walls).length === 0);
  const setUnits = useEditor((s) => s.setUnits);
  return (
    <header className="topbar">
      <h1>Dreamspace</h1>
      <button type="button" className="button" onClick={() => setDialog(true)}>
        <FolderOpen size={16} /> <span>Homes</span>
      </button>
      <HomeName />
      <div className="group">
        <button
          type="button"
          className="icon-button"
          aria-label="Undo"
          title="Undo (Ctrl+Z)"
          disabled={!canUndo}
          onClick={undo}
        >
          <Undo2 size={16} />
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label="Redo"
          title="Redo (Ctrl+Shift+Z)"
          disabled={!canRedo}
          onClick={redo}
        >
          <Redo2 size={16} />
        </button>
      </div>
      <div className="segmented" role="group" aria-label="View">
        {VIEWS.map(({ view: v, label, key }) => (
          <button
            key={v}
            type="button"
            aria-pressed={view === v && !inside}
            title={`${label} (${key})`}
            onClick={() => {
              if (inside) leaveHome();
              setView(v);
            }}
          >
            {label}
          </button>
        ))}
        <button
          type="button"
          aria-pressed={inside}
          disabled={empty}
          title="Walk through the home as if you were in it (4)"
          onClick={() => stepInside()}
        >
          Inside
        </button>
      </div>
      <div className="spacer" />
      <button type="button" className="button" onClick={() => openDialog('list')}>
        <ListChecks size={16} /> <span>List</span>
      </button>
      <button type="button" className="button" onClick={() => openDialog('export')}>
        <Download size={16} /> <span>Export</span>
      </button>
      {ONLINE && <AccountButton />}
      <button
        type="button"
        className="icon-button help"
        aria-label="Keyboard shortcuts"
        title="Keyboard shortcuts (?)"
        onClick={() => openDialog('keys')}
      >
        <Keyboard size={16} />
      </button>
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

function AccountButton() {
  const user = useAccount((s) => s.user);
  const setOpen = useAccount((s) => s.setOpen);
  return (
    <button
      type="button"
      className="button"
      title={user ? `Signed in as ${user.email}` : 'Save your homes online'}
      onClick={() => setOpen(true)}
    >
      <UserRound size={16} /> <span>{user ? 'Account' : 'Sign in'}</span>
    </button>
  );
}

const STATUS = { saved: 'Saved', saving: 'Saving…', failed: 'Not saved' };
const ONLINE_STATUS = {
  synced: 'Saved online',
  syncing: 'Saving online…',
  offline: 'Saved on this device',
  problem: 'Saved on this device',
};

function HomeName() {
  const name = useDesign((s) => s.home.name);
  const applyHome = useDesign((s) => s.applyHome);
  const status = useProjects((s) => s.status);
  const online = useAccount((s) => s.user && s.state);
  return (
    <>
      <input
        key={name}
        className="home-name"
        aria-label="Name of this home"
        maxLength={120}
        defaultValue={name}
        onBlur={(e) => {
          const value = e.target.value.trim();
          if (value && value !== name) applyHome((home) => ({ ...home, name: value }));
          else e.target.value = name;
        }}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      />
      <span
        className={`status ${status}`}
        role="status"
        title={
          status === 'failed'
            ? 'This browser does not allow saving. Export a design file to keep your work.'
            : online === 'offline'
              ? 'It will be saved online once you are connected again.'
              : undefined
        }
      >
        {status === 'saved' && online ? ONLINE_STATUS[online] : STATUS[status]}
      </span>
    </>
  );
}
