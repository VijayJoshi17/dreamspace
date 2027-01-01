import { Columns2, Copy, FileUp, Plus, Trash2, UserRound } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { TEMPLATES } from '../catalog/templates';
import { emptyHome } from '../model/home';
import { useAccount } from '../store/account';
import { useDesign } from '../store/design';
import { useEditor } from '../store/editor';
import { ONLINE } from '../store/online';
import {
  importFile,
  openNew,
  openSaved,
  refreshHomes,
  removeHome,
  tryVersion,
  useProjects,
} from '../store/projects';
import type { SavedHome } from '../store/storage';
import { Dialog } from './Dialog';
import { HomeThumbnail } from './HomeThumbnail';

export function ProjectsDialog() {
  const open = useProjects((s) => s.dialog);
  const empty = useProjects((s) => s.homes.length === 0);
  const setDialog = useProjects((s) => s.setDialog);
  return (
    <Dialog
      open={open}
      title={empty ? 'Design your home' : 'Your homes'}
      onClose={() => setDialog(false)}
    >
      <Content />
    </Dialog>
  );
}

function Content() {
  const homes = useProjects((s) => s.homes);
  const notice = useProjects((s) => s.notice);
  const user = useAccount((s) => s.user);
  const current = useDesign((s) => s.home.id);
  // Building the templates takes a moment, so only once per opening.
  const [templates] = useState(() => TEMPLATES.map((t) => ({ ...t, home: t.build() })));
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    useProjects.getState().setNotice(null);
    void refreshHomes();
  }, []);

  return (
    <>
      {homes.length > 0 && (
        <div className="versions">
          <button type="button" className="button" onClick={() => void tryVersion()}>
            <Copy size={16} /> Try another version
          </button>
          <button
            type="button"
            className="button"
            onClick={() => {
              useProjects.getState().setDialog(false);
              useEditor.getState().setDialog('compare');
            }}
          >
            <Columns2 size={16} /> Compare
          </button>
          <p className="hint">Change things in a copy, and keep the one you like best</p>
        </div>
      )}
      {homes.length > 0 && (
        <ul className="homes">
          {homes.map((saved) => (
            <HomeCard key={saved.id} saved={saved} current={saved.id === current} />
          ))}
        </ul>
      )}

      <h3>{homes.length ? 'Start another' : 'Start with'}</h3>
      <ul className="homes">
        <li>
          <button type="button" className="card" onClick={() => openNew(emptyHome())}>
            <span className="blank">
              <Plus size={20} />
            </span>
            <strong>Empty plan</strong>
            <small>Draw your own rooms</small>
          </button>
        </li>
        {templates.map((t) => (
          <li key={t.id}>
            <button type="button" className="card" onClick={() => openNew(t.build())}>
              <HomeThumbnail home={t.home} />
              <strong>{t.name}</strong>
              <small>{t.description}</small>
            </button>
          </li>
        ))}
      </ul>

      {notice && <p className="error">{notice}</p>}
      <footer>
        <button type="button" className="button" onClick={() => file.current!.click()}>
          <FileUp size={16} /> Open a file
        </button>
        <p className="hint">
          {user
            ? `Homes are saved online for ${user.email}.`
            : ONLINE
              ? 'Homes are kept in this browser. Sign in to have them on every device.'
              : 'Homes are kept in this browser. Export a design file to back one up or move it.'}
        </p>
        {ONLINE && !user && (
          <button
            type="button"
            className="button"
            onClick={() => {
              useProjects.getState().setDialog(false);
              useAccount.getState().setOpen(true);
            }}
          >
            <UserRound size={16} /> Sign in
          </button>
        )}
        <input
          ref={file}
          type="file"
          hidden
          accept=".json,application/json"
          aria-label="Design file"
          onChange={(e) => {
            const chosen = e.target.files?.[0];
            e.target.value = '';
            if (chosen) void importFile(chosen);
          }}
        />
      </footer>
    </>
  );
}

function HomeCard({ saved, current }: { saved: SavedHome; current: boolean }) {
  const [confirming, setConfirming] = useState(false);
  const { home, updatedAt } = saved;
  return (
    <li>
      <button
        type="button"
        className="card"
        aria-current={current}
        onClick={() => openSaved(saved)}
      >
        <HomeThumbnail home={home} />
        <strong>{home.name}</strong>
        <small>
          {new Date(updatedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
        </small>
      </button>
      {!current && (
        <button
          type="button"
          className={confirming ? 'remove confirming' : 'remove'}
          aria-label={confirming ? `Really delete ${home.name}` : `Delete ${home.name}`}
          onBlur={() => setConfirming(false)}
          onClick={() => (confirming ? removeHome(saved.id) : setConfirming(true))}
        >
          {confirming ? 'Delete for good?' : <Trash2 size={16} />}
        </button>
      )}
    </li>
  );
}
