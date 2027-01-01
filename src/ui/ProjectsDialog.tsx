import { FileUp, Plus, Trash2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { TEMPLATES } from '../catalog/templates';
import { emptyHome } from '../model/home';
import { useDesign } from '../store/design';
import {
  importFile,
  openNew,
  openSaved,
  refreshHomes,
  removeHome,
  useProjects,
} from '../store/projects';
import type { SavedHome } from '../store/storage';
import { HomeThumbnail } from './HomeThumbnail';

export function ProjectsDialog() {
  const open = useProjects((s) => s.dialog);
  const setDialog = useProjects((s) => s.setDialog);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!open) return dialog.current?.close();
    dialog.current?.showModal();
    useProjects.getState().setNotice(null);
    void refreshHomes();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      className="projects"
      aria-labelledby="projects-title"
      onClose={() => setDialog(false)}
      onClick={(e) => e.target === e.currentTarget && setDialog(false)}
    >
      {open && <Content onClose={() => setDialog(false)} />}
    </dialog>
  );
}

function Content({ onClose }: { onClose: () => void }) {
  const homes = useProjects((s) => s.homes);
  const notice = useProjects((s) => s.notice);
  const current = useDesign((s) => s.home.id);
  // Building the templates takes a moment, so only once per opening.
  const [templates] = useState(() => TEMPLATES.map((t) => ({ ...t, home: t.build() })));
  const file = useRef<HTMLInputElement>(null);

  return (
    <div className="content">
      <header>
        <h2 id="projects-title">{homes.length ? 'Your homes' : 'Design your home'}</h2>
        <button type="button" className="icon-button" aria-label="Close" onClick={onClose}>
          <X size={18} />
        </button>
      </header>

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
              <Plus size={28} />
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
          Homes are kept in this browser. Save a file to back one up or move it.
        </p>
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
    </div>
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
          {confirming ? 'Delete for good?' : <Trash2 size={15} />}
        </button>
      )}
    </li>
  );
}
