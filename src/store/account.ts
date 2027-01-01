import type { AuthError } from '@supabase/supabase-js';
import { create } from 'zustand';
import { ONLINE, SESSION } from './online';
import { localHomes, refreshHomes, save, useProjects } from './projects';
import { syncHomes } from './sync';

interface AccountStore {
  user: { id: string; email: string } | null;
  /** How the homes here compare with those online. */
  state: 'synced' | 'syncing' | 'offline' | 'problem';
  /** What went wrong, for the account window. */
  problem: string | null;
  open: boolean;
  setOpen: (open: boolean) => void;
}

export const useAccount = create<AccountStore>()((set) => ({
  user: null,
  state: 'syncing',
  problem: null,
  open: false,
  setOpen: (open) => set({ open }),
}));

/** Changes are sent once things have been quiet for a moment. */
const DELAY = 2000;
const RETRY = 30_000;

// Most of this is only downloaded by people who have an account.
const load = () => import('./remote');

let timer: ReturnType<typeof setTimeout> | undefined;
let running: Promise<void> | null = null;
let again = false;

function later(delay: number) {
  clearTimeout(timer);
  timer = setTimeout(() => void sync(), delay);
}

/** Only one tab at a time, or they would trip over each other. */
const alone = (run: () => Promise<void>): Promise<void> =>
  navigator.locks ? navigator.locks.request('dreamspace.sync', run) : run();

/** Brings this browser and the account up to date with each other. */
export function sync(): Promise<void> {
  clearTimeout(timer);
  if (running) {
    again = true;
    return running;
  }
  running = alone(once).finally(() => {
    running = null;
    if (again) later(0);
    again = false;
  });
  return running;
}

async function once() {
  const { user } = useAccount.getState();
  if (!user) return;
  if (!navigator.onLine) return useAccount.setState({ state: 'offline', problem: null });
  useAccount.setState({ state: 'syncing' });
  let next: Partial<AccountStore>;
  try {
    await save();
    const { remoteHomes } = await load();
    const problems = await syncHomes(localHomes, remoteHomes(), user.id);
    next = problems.length
      ? { state: 'problem', problem: problems.join('. ') }
      : { state: 'synced', problem: null };
    if (useProjects.getState().dialog) await refreshHomes();
  } catch (error) {
    console.warn('Saving online failed:', error);
    next = navigator.onLine
      ? { state: 'problem', problem: 'The server could not be reached. Trying again shortly' }
      : { state: 'offline', problem: null };
    later(RETRY);
  }
  // Someone may have signed out in the meantime.
  if (useAccount.getState().user?.id === user.id) useAccount.setState(next);
}

const readable = (error: AuthError) =>
  error.status === 429
    ? 'Too many emails were sent. Wait a few minutes, then try again'
    : error.code === 'email_address_invalid' || error.code === 'validation_failed'
      ? 'This email address does not work'
      : 'The email could not be sent. Try again in a moment';

/** Sends an email with a link that signs in. Returns what went wrong, if anything. */
export async function sendLink(email: string): Promise<string | null> {
  try {
    const { supabase } = await load();
    const { origin, pathname } = window.location;
    const { error } = await supabase().auth.signInWithOtp({
      email,
      options: { emailRedirectTo: origin + pathname },
    });
    return error && readable(error);
  } catch {
    return 'The email could not be sent. Check your connection';
  }
}

/** Signs out of this browser. Homes stay where they are. Returns what went wrong, if anything. */
export async function signOut(): Promise<string | null> {
  // What was changed last should not be missing elsewhere.
  await sync();
  const { supabase } = await load();
  const { error } = await supabase().auth.signOut({ scope: 'local' });
  return error && 'You are still signed in. Check your connection and try again';
}

/** Whether the address is that of a link from an email, and if so whether it failed. */
function arrival(): 'code' | 'error' | null {
  const { search, hash } = window.location;
  const params = [new URLSearchParams(search), new URLSearchParams(hash.slice(1))];
  if (params.some((p) => p.has('error_code') || p.has('error_description'))) return 'error';
  return params[0]!.has('code') ? 'code' : null;
}

/** Picks up who is signed in. Called once, after the homes here have been read. */
export async function startAccount() {
  if (!ONLINE) return;
  const arrived = arrival();
  window.addEventListener('storage', (e) => {
    // Signed in from another tab, where the link opened.
    if (e.key === SESSION && e.newValue) void connect();
  });
  if (arrived || localStorage.getItem(SESSION)) await connect();
  if (!arrived) return;
  // Reloading must not try to use the link again.
  window.history.replaceState(null, '', window.location.pathname);
  if (!useAccount.getState().user) {
    useProjects.setState({ dialog: false });
    useAccount.setState({
      open: true,
      problem:
        arrived === 'error'
          ? 'This link has expired or was already used. Send a new one'
          : 'This link only works in the browser that asked for it. Send a new one from here',
    });
  }
}

let connected = false;

async function connect() {
  if (connected) return;
  connected = true;
  try {
    const { supabase } = await load();
    const { auth } = supabase();
    const {
      data: { session },
    } = await auth.getSession();
    const show = (user?: { id: string; email?: string }) => {
      const before = useAccount.getState().user;
      if (before?.id === user?.id) return;
      useAccount.setState({
        user: user ? { id: user.id, email: user.email ?? '' } : null,
        state: 'syncing',
        problem: null,
      });
      if (user) later(0);
    };
    show(session?.user);
    auth.onAuthStateChange((_, session) => show(session?.user));
  } catch {
    // The download failed, for instance without a connection.
    connected = false;
    window.addEventListener('online', () => void connect(), { once: true });
    return;
  }
  useProjects.subscribe((state, previous) => {
    if (state.savedAt !== previous.savedAt && useAccount.getState().user) later(DELAY);
  });
  window.addEventListener('online', () => void sync());
  window.addEventListener('offline', () => void sync());
  document.addEventListener('visibilitychange', () => {
    if (useAccount.getState().user) void sync();
  });
}
