import type { Home } from '../model/types';
import type { Link } from './sync';

export interface SavedHome {
  id: string;
  updatedAt: number;
  home: Home;
}

/**
 * A database of its own for each, as adding to an existing one would have to
 * wait until every tab with an older version is closed.
 */
const DATABASES = { homes: 'dreamspace', links: 'dreamspace-online' };
type StoreName = keyof typeof DATABASES;

const connections: Partial<Record<StoreName, Promise<IDBDatabase>>> = {};

function open(name: StoreName): Promise<IDBDatabase> {
  return (connections[name] ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASES[name], 1);
    request.onupgradeneeded = () => request.result.createObjectStore(name, { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }).catch((error: unknown) => {
    delete connections[name];
    throw error;
  }));
}

/** Runs one transaction and resolves once it is safely on disk. */
async function transact<T>(
  name: StoreName,
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore, result: (value: T) => void) => void,
): Promise<T> {
  const database = await open(name);
  return new Promise<T>((resolve, reject) => {
    const transaction = database.transaction(name, mode);
    let value: T;
    transaction.oncomplete = () => resolve(value);
    transaction.onerror = transaction.onabort = () => reject(transaction.error);
    run(transaction.objectStore(name), (v) => {
      value = v;
    });
  });
}

/** All saved homes, most recent first. */
export async function listHomes(): Promise<SavedHome[]> {
  const homes = await transact<SavedHome[]>('homes', 'readonly', (store, result) => {
    const request = store.getAll() as IDBRequest<SavedHome[]>;
    request.onsuccess = () => result(request.result);
  });
  // Homes from before floors had notes, or areas around them.
  for (const { home } of homes) {
    for (const floor of home.floors) {
      floor.notes ??= {};
      floor.areas ??= {};
    }
  }
  return homes.sort((a, b) => b.updatedAt - a.updatedAt);
}

/**
 * Saves a home and returns the time it was saved. Returns null without saving
 * when someone else, such as another tab, has saved it since `known`.
 */
export function saveHome(
  home: Home,
  known: number | null,
  time = Date.now(),
): Promise<number | null> {
  return transact<number | null>('homes', 'readwrite', (store, result) => {
    const request = store.get(home.id) as IDBRequest<SavedHome | undefined>;
    request.onsuccess = () => {
      const existing = request.result;
      if (existing && existing.updatedAt !== known) return result(null);
      const updatedAt = Math.max(time, (known ?? 0) + 1);
      store.put({ id: home.id, updatedAt, home } satisfies SavedHome);
      result(updatedAt);
    };
  });
}

/** Deletes a home, if `known` is given only when nobody has saved it since. */
export const deleteHome = (id: string, known?: number) =>
  transact<void>('homes', 'readwrite', (store) => {
    const request = store.get(id) as IDBRequest<SavedHome | undefined>;
    request.onsuccess = () => {
      if (known === undefined || request.result?.updatedAt === known) store.delete(id);
    };
  });

export const listLinks = () =>
  transact<Link[]>('links', 'readonly', (store, result) => {
    const request = store.getAll() as IDBRequest<Link[]>;
    request.onsuccess = () => result(request.result);
  });
export const putLink = (link: Link) =>
  transact<void>('links', 'readwrite', (store) => void store.put(link));
export const deleteLink = (id: string) =>
  transact<void>('links', 'readwrite', (store) => void store.delete(id));
