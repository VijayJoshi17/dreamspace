import { beforeEach, expect, test } from 'vitest';
import { emptyHome } from '../model/home';
import type { Home } from '../model/types';
import type { SavedHome } from './storage';
import { HomeError, syncHomes, type Link, type Local, type Remote } from './sync';

/** An account that behaves as `supabase/schema.sql` does. */
function account() {
  const rows = new Map<string, { home: Home | null; revision: number; updatedAt: number }>();
  const write = (id: string, home: Home | null, revision: number) => {
    const row = rows.get(id);
    if (row?.revision !== revision) return null;
    rows.set(id, { home, revision: revision + 1, updatedAt: clock++ });
    return revision + 1;
  };
  const remote: Remote = {
    list: async () => [...rows].map(([id, r]) => ({ id, ...r, deleted: r.home === null })),
    read: async (id) => {
      const row = rows.get(id);
      return row?.home ? { ...row, home: structuredClone(row.home) } : null;
    },
    add: async (home) => {
      if (rows.has(home.id)) return null;
      rows.set(home.id, { home, revision: 1, updatedAt: clock++ });
      return 1;
    },
    change: async (home, revision) => write(home.id, home, revision),
    remove: async (id, revision) => write(id, null, revision),
  };
  return { rows, remote };
}

function browser() {
  const homes = new Map<string, SavedHome>();
  const links = new Map<string, Link>();
  const save = (home: Home) => void homes.set(home.id, { id: home.id, updatedAt: clock++, home });
  const local: Local = {
    list: async () => [...homes.values()],
    links: async () => [...links.values()],
    link: async (link) => void links.set(link.id, link),
    unlink: async (id) => void links.delete(id),
    put: async (home, updatedAt, known) => {
      if ((homes.get(home.id)?.updatedAt ?? null) !== known) return null;
      homes.set(home.id, { id: home.id, updatedAt, home });
      return updatedAt;
    },
    copy: async ({ home }) => {
      save({ ...home, id: `${home.id}-copy` });
      return true;
    },
    remove: async ({ id }) => {
      homes.delete(id);
      links.delete(id);
    },
  };
  const names = () => [...homes.values()].map((h) => h.home.name).sort();
  return { homes, links, local, save, names };
}

let clock = 1000;
let online: ReturnType<typeof account>;
let desk: ReturnType<typeof browser>;
let phone: ReturnType<typeof browser>;
const sync = (b: typeof desk, owner = 'me') => syncHomes(b.local, online.remote, owner);

const home = { ...emptyHome('Flat'), id: 'flat' };
const named = (name: string) => ({ ...home, name });

beforeEach(async () => {
  online = account();
  desk = browser();
  phone = browser();
  desk.save(home);
  await sync(desk);
  await sync(phone);
});

test('homes travel to other devices, and so do changes', async () => {
  expect(phone.names()).toEqual(['Flat']);
  phone.save(named('House'));
  await sync(phone);
  await sync(desk);
  expect(desk.names()).toEqual(['House']);
});

test('nothing is sent when nothing changed', async () => {
  await sync(desk);
  await sync(phone);
  expect(online.rows.get('flat')!.revision).toBe(1);
});

test('a home changed on two devices is kept twice, everywhere', async () => {
  desk.save(named('Desk'));
  phone.save(named('Phone'));
  await sync(desk);
  await sync(phone);
  await sync(phone);
  await sync(desk);
  expect(phone.names()).toEqual(['Desk', 'Phone']);
  expect(desk.names()).toEqual(['Desk', 'Phone']);
});

test('deleting reaches other devices, but not their newer changes', async () => {
  desk.homes.delete('flat');
  await sync(desk);
  expect(online.rows.get('flat')!.home).toBeNull();
  await sync(phone);
  expect(phone.names()).toEqual([]);

  await sync(desk);
  desk.save(home);
  await sync(desk);
  await sync(phone);
  desk.homes.delete('flat');
  phone.save(named('Still needed'));
  await sync(desk);
  await sync(phone);
  await sync(desk);
  expect(desk.names()).toEqual(['Still needed']);
});

test('an account that is suddenly empty deletes nothing here', async () => {
  online.rows.clear();
  await sync(desk);
  expect(desk.names()).toEqual(['Flat']);
  expect(online.rows.size).toBe(1);
});

test('a change whose answer got lost is not taken for a conflict', async () => {
  desk.save(named('House'));
  const change = online.remote.change;
  online.remote.change = async (...args) => {
    await change(...args);
    throw new Error('connection lost');
  };
  await expect(sync(desk)).rejects.toThrow('connection lost');
  online.remote.change = change;
  await sync(desk);
  expect(desk.names()).toEqual(['House']);
});

test('someone else signing in here neither gets nor loses these homes', async () => {
  const mine = online;
  online = account();
  await sync(desk, 'you');
  expect(online.rows.size).toBe(0);
  expect(desk.names()).toEqual(['Flat']);
  online = mine;
});

test('a problem with one home does not hold up the others', async () => {
  desk.save({ ...home, id: 'huge', name: 'Huge' });
  desk.save({ ...home, id: 'small', name: 'Small' });
  const add = online.remote.add;
  online.remote.add = (h) =>
    h.id === 'huge' ? Promise.reject(new HomeError('too large')) : add(h);
  expect(await sync(desk)).toEqual(['too large']);
  expect(online.rows.has('small')).toBe(true);
});
