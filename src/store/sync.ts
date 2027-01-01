import type { Home } from '../model/types';
import type { SavedHome } from './storage';

/** What this browser and the account last agreed on for a home. */
export interface Link {
  id: string;
  /** The account it belongs to. */
  owner: string;
  revision: number;
  /** When the local copy that was the same had been saved. */
  savedAt: number;
}

export interface RemoteEntry {
  id: string;
  revision: number;
  deleted: boolean;
  updatedAt: number;
}

/** The homes of the signed-in account. Writes return null if `revision` is not the latest. */
export interface Remote {
  list(): Promise<RemoteEntry[]>;
  read(id: string): Promise<{ home: Home; revision: number; updatedAt: number } | null>;
  add(home: Home): Promise<number | null>;
  change(home: Home, revision: number): Promise<number | null>;
  remove(id: string, revision: number): Promise<number | null>;
}

/** The homes in this browser. Writes do nothing if the home changed since `known`. */
export interface Local {
  list(): Promise<SavedHome[]>;
  links(): Promise<Link[]>;
  link(link: Link): Promise<void>;
  unlink(id: string): Promise<void>;
  /** Returns the time it was saved under, or null if it was left alone. */
  put(home: Home, updatedAt: number, known: number | null): Promise<number | null>;
  /** Saves it once more as a separate home. False if it is being changed right now. */
  copy(saved: SavedHome): Promise<boolean>;
  remove(saved: SavedHome): Promise<void>;
}

/** A problem with one home that should not stop the others. */
export class HomeError extends Error {}

/** The database does not keep the order of keys. */
const canonical = (value: unknown): string =>
  JSON.stringify(value, (_, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)))
      : v,
  );

/**
 * Brings this browser and an account up to date with each other. A home that
 * was changed on both sides is kept twice. Returns problems with single homes.
 */
export async function syncHomes(local: Local, remote: Remote, owner: string): Promise<string[]> {
  const entries = new Map((await remote.list()).map((e) => [e.id, e]));
  // Read after the account, so that a link is never older than what it is compared with.
  const homes = new Map((await local.list()).map((h) => [h.id, h]));
  const links = new Map((await local.links()).map((l) => [l.id, l]));
  const problems: string[] = [];

  for (const id of new Set([...homes.keys(), ...links.keys(), ...entries.keys()])) {
    const link = links.get(id);
    // Left here by someone else who uses this browser.
    if (link && link.owner !== owner) continue;
    try {
      await syncHome(id, homes.get(id), link, entries.get(id));
    } catch (error) {
      if (!(error instanceof HomeError)) throw error;
      problems.push(error.message);
    }
  }
  return problems;

  async function syncHome(id: string, home?: SavedHome, link?: Link, entry?: RemoteEntry) {
    const agree = (revision: number, savedAt: number) =>
      local.link({ id, owner, revision, savedAt });

    async function download() {
      const fresh = await remote.read(id);
      if (!fresh) return;
      const savedAt = Math.max(fresh.updatedAt, (home?.updatedAt ?? 0) + 1);
      const put = await local.put(fresh.home, savedAt, home?.updatedAt ?? null);
      if (put !== null) await agree(fresh.revision, put);
    }

    if (!home) {
      if (!entry || entry.deleted) return link && local.unlink(id);
      // Deleted here, unless it has been changed elsewhere in the meantime.
      if (link?.revision !== entry.revision) return download();
      if ((await remote.remove(id, entry.revision)) !== null) await local.unlink(id);
      return;
    }

    const changed = link?.savedAt !== home.updatedAt;
    if (!entry) {
      const revision = await remote.add(home.home);
      if (revision !== null) await agree(revision, home.updatedAt);
      return;
    }
    if (entry.deleted && !changed) {
      await local.remove(home);
      return;
    }
    if (entry.deleted || link?.revision === entry.revision) {
      if (!changed) return;
      const revision = await remote.change(home.home, entry.revision);
      if (revision !== null) await agree(revision, home.updatedAt);
      return;
    }
    if (!changed) return download();

    const theirs = await remote.read(id);
    if (!theirs) return;
    // Sent before, but the answer never arrived.
    if (canonical(theirs.home) === canonical(home.home)) {
      return agree(theirs.revision, home.updatedAt);
    }
    if (await local.copy(home)) return download();
  }
}
