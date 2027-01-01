import type { Home } from '../model/types';

export interface SavedHome {
  id: string;
  updatedAt: number;
  home: Home;
}

const STORE = 'homes';

let connection: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('dreamspace', 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }).catch((error: unknown) => {
    connection = null;
    throw error;
  });
  return connection;
}

/** Runs one transaction and resolves once it is safely on disk. */
async function transact<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore, result: (value: T) => void) => void,
): Promise<T> {
  const database = await open();
  return new Promise<T>((resolve, reject) => {
    const transaction = database.transaction(STORE, mode);
    let value: T;
    transaction.oncomplete = () => resolve(value);
    transaction.onerror = transaction.onabort = () => reject(transaction.error);
    run(transaction.objectStore(STORE), (v) => {
      value = v;
    });
  });
}

/** All saved homes, most recent first. */
export async function listHomes(): Promise<SavedHome[]> {
  const homes = await transact<SavedHome[]>('readonly', (store, result) => {
    const request = store.getAll() as IDBRequest<SavedHome[]>;
    request.onsuccess = () => result(request.result);
  });
  // Homes from before floors had notes.
  for (const { home } of homes) for (const floor of home.floors) floor.notes ??= {};
  return homes.sort((a, b) => b.updatedAt - a.updatedAt);
}

/**
 * Saves a home and returns the time it was saved. Returns null without saving
 * when someone else, such as another tab, has saved it since `known`.
 */
export function saveHome(home: Home, known: number | null): Promise<number | null> {
  return transact<number | null>('readwrite', (store, result) => {
    const request = store.get(home.id) as IDBRequest<SavedHome | undefined>;
    request.onsuccess = () => {
      const existing = request.result;
      if (existing && existing.updatedAt !== known) return result(null);
      const updatedAt = Math.max(Date.now(), (known ?? 0) + 1);
      store.put({ id: home.id, updatedAt, home } satisfies SavedHome);
      result(updatedAt);
    };
  });
}

export const deleteHome = (id: string) =>
  transact<void>('readwrite', (store) => void store.delete(id));
