import { create } from 'zustand';
import { newId } from '../model/operations';
import { parseHome } from '../model/parse';
import { fromShareHash, isShareHash } from '../model/share';
import type { Home } from '../model/types';
import { newVersion } from '../model/versions';
import { useDesign } from './design';
import { useEditor } from './editor';
import {
  deleteHome,
  deleteLink,
  listHomes,
  listLinks,
  putLink,
  saveHome,
  type SavedHome,
} from './storage';
import type { Local } from './sync';

const LAST = 'dreamspace.last';
const DELAY = 400;

interface ProjectStore {
  homes: SavedHome[];
  /** Whether the saved homes have been read. Nothing is written before that. */
  ready: boolean;
  status: 'saved' | 'saving' | 'failed';
  /** Changes whenever something here was saved or deleted. */
  savedAt: number;
  dialog: boolean;
  /** Something the user should know, such as a file that could not be read. */
  notice: string | null;
  setDialog: (dialog: boolean) => void;
  setNotice: (notice: string | null) => void;
}

export const useProjects = create<ProjectStore>()((set) => ({
  homes: [],
  ready: false,
  status: 'saved',
  savedAt: 0,
  dialog: false,
  notice: null,
  setDialog: (dialog) => set({ dialog }),
  setNotice: (notice) => set({ notice }),
}));

/** The version on disk, and when it was written. */
let saved: { home: Home; updatedAt: number | null } | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let writing = Promise.resolve();

/** Writes the current home if it has changed. Writes never overlap. */
export function save(): Promise<void> {
  clearTimeout(timer);
  timer = undefined;
  writing = writing.then(write);
  return writing;
}

async function write(): Promise<void> {
  const { home, base } = useDesign.getState();
  if (!useProjects.getState().ready || base || saved?.home === home) return;
  try {
    const known = saved?.home.id === home.id ? saved.updatedAt : null;
    const updatedAt = await saveHome(home, known);
    if (updatedAt === null) {
      keepBoth(home, 'in another tab');
      return write();
    }
    saved = { home, updatedAt };
    remember(home.id);
    useProjects.setState({ savedAt: updatedAt });
    // More may have changed while this was being written.
    if (useDesign.getState().home === home) useProjects.setState({ status: 'saved' });
  } catch {
    useProjects.setState({ status: 'failed' });
  }
}

/** Saves before another home replaces this one. False means: stay here. */
async function leave(): Promise<boolean> {
  await save();
  const { home, past } = useDesign.getState();
  if (saved?.home === home || past.length === 0) return true;
  return window.confirm(`“${home.name}” could not be saved. Leave it and lose your changes?`);
}

const copyOf = (home: Home) => ({ id: newId(), name: `${home.name} (copy)`.slice(0, 120) });

/** The same home was changed elsewhere: carry on in a copy, losing neither. */
function keepBoth(home: Home, where: string) {
  const copy = copyOf(home);
  const rename = <T extends { home: Home }>(s: T): T => ({ ...s, home: { ...s.home, ...copy } });
  // Undoing must stay in the copy as well.
  useDesign.setState(({ past, future }) => ({
    home: { ...home, ...copy },
    past: past.map(rename),
    future: future.map(rename),
  }));
  useProjects.setState({
    notice: `“${home.name}” was changed ${where}, so this one is now a copy.`,
  });
}

function remember(id: string) {
  try {
    localStorage.setItem(LAST, id);
  } catch {
    // Only used to reopen the same home next time.
  }
}

function open(home: Home, updatedAt: number | null) {
  if (updatedAt !== null) saved = { home, updatedAt };
  useEditor.getState().setTool({ type: 'select' });
  useDesign.getState().load(home);
  useProjects.setState({ dialog: false, status: 'saved' });
  remember(home.id);
}

export async function openSaved({ id }: SavedHome) {
  if (!(await leave())) return;
  const fresh = (await listHomes()).find((h) => h.id === id);
  if (fresh) open(fresh.home, fresh.updatedAt);
}

export async function openNew(home: Home) {
  if (await leave()) open(home, null);
}

/** Carries on in a copy of the open home, leaving the original as it is. */
export async function tryVersion() {
  await refreshHomes();
  const { home } = useDesign.getState();
  const version = newVersion(
    home,
    useProjects.getState().homes.map((h) => h.home),
  );
  await openNew(version);
  if (!isOpen(version.id)) return;
  useProjects.setState({
    notice: `You are now in “${version.name}”. “${home.name}” stays as it was.`,
  });
}

export async function importFile(file: File) {
  try {
    if (file.size > 50e6) throw new Error('This file is too large to be a Dreamspace design.');
    const home = parseHome(await file.text());
    // Never replace a home that is already here.
    await openNew({ ...home, id: newId() });
  } catch (error) {
    useProjects.setState({ notice: (error as Error).message });
  }
}

export async function refreshHomes() {
  await save();
  try {
    useProjects.setState({ homes: await listHomes() });
  } catch {
    useProjects.setState({ homes: [], status: 'failed' });
  }
}

export async function removeHome(id: string) {
  await deleteHome(id);
  useProjects.setState({ savedAt: Date.now() });
  await refreshHomes();
}

const isOpen = (id: string) => useDesign.getState().home.id === id;
/** Whether the open home has changes that are not saved yet, or is being changed. */
const isBusy = () => {
  const { home, base } = useDesign.getState();
  return base !== null || home !== saved?.home;
};

/** The homes in this browser for saving online, which may replace the open one. */
export const localHomes: Local = {
  list: listHomes,
  links: listLinks,
  link: putLink,
  unlink: deleteLink,
  async put(home, updatedAt, known) {
    if (isOpen(home.id) && isBusy()) return null;
    const time = await saveHome(home, known, updatedAt);
    // If it was changed just now, saving it next will make a copy.
    if (time !== null && isOpen(home.id) && !isBusy()) {
      const floor = useDesign.getState().design.id;
      saved = { home, updatedAt: time };
      useDesign.getState().load(home);
      if (home.floors.some((f) => f.id === floor)) useDesign.getState().goToFloor(floor);
    }
    return time;
  },
  async copy({ home }) {
    if (!isOpen(home.id)) {
      await saveHome({ ...home, ...copyOf(home) }, null);
      return true;
    }
    if (isBusy()) return false;
    keepBoth(home, 'on another device');
    await save();
    return !isOpen(home.id) && !isBusy();
  },
  async remove({ id, updatedAt }) {
    // What is on the screen stays until another home is opened.
    if (isOpen(id)) return;
    await deleteHome(id, updatedAt);
    await deleteLink(id);
  },
};

/** Opens the home in a shared link as a new one, next to those already here. */
async function openShared() {
  const { hash } = window.location;
  if (!isShareHash(hash)) return;
  // Reloading later must not bring it back a second time.
  window.history.replaceState(null, '', window.location.pathname + window.location.search);
  try {
    const home = await fromShareHash(hash);
    useEditor.getState().setDialog(null);
    await openNew({ ...home, id: newId() });
    useProjects.setState({ notice: `“${home.name}” was opened from a link and is now yours.` });
  } catch (error) {
    useProjects.setState({ dialog: false, notice: (error as Error).message });
  }
}

/** Opens the most recent home and starts saving changes. Called once. */
export async function start() {
  let homes: SavedHome[] = [];
  try {
    homes = await listHomes();
  } catch {
    useProjects.setState({ status: 'failed' });
  }
  const last = homes.find((h) => h.id === localStorage.getItem(LAST)) ?? homes[0];
  if (last) open(last.home, last.updatedAt);
  else saved = { home: useDesign.getState().home, updatedAt: null };
  useProjects.setState({ homes, ready: true, dialog: !last });

  useDesign.subscribe((state, previous) => {
    if (state.base || (state.home === previous.home && state.base === previous.base)) return;
    if (state.home === saved?.home) return;
    useProjects.setState({ status: 'saving' });
    clearTimeout(timer);
    timer = setTimeout(save, DELAY);
  });
  await openShared();
  window.addEventListener('hashchange', () => void openShared());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void save();
  });
  window.addEventListener('beforeunload', (e) => {
    if (saved?.home === useDesign.getState().home) return;
    void save();
    e.preventDefault();
  });
}
