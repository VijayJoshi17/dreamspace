import { createClient, type PostgrestError, type SupabaseClient } from '@supabase/supabase-js';
import { parseHome } from '../model/parse';
import { KEY, SERVER, SESSION } from './online';
import { HomeError, type Remote } from './sync';

let client: SupabaseClient | null = null;

export const supabase = () =>
  (client ??= createClient(SERVER, KEY, {
    // With PKCE a link only signs in the browser that asked for it. Otherwise
    // someone could send a link to their own account and receive your homes.
    auth: { flowType: 'pkce', storageKey: SESSION },
  }));

function check(error: PostgrestError | null, name: string) {
  if (!error) return;
  if (error.code === '23514') throw new HomeError(`“${name}” is too large to save online`);
  if (error.code === 'P0001')
    throw new HomeError(`“${name}” does not fit, as there is room for 200 homes online`);
  throw new Error(error.message);
}

export function remoteHomes(): Remote {
  const homes = () => supabase().from('homes');
  return {
    async list() {
      const { data, error } = await homes()
        .select('id, revision, deleted, updated_at')
        .order('deleted')
        .order('updated_at', { ascending: false });
      check(error, '');
      return (data ?? []).map((row) => ({
        id: row.id as string,
        revision: row.revision as number,
        deleted: row.deleted as boolean,
        updatedAt: Date.parse(row.updated_at as string),
      }));
    },
    async read(id) {
      const { data, error } = await homes()
        .select('home, revision, updated_at')
        .eq('id', id)
        .eq('deleted', false)
        .maybeSingle();
      check(error, '');
      if (!data) return null;
      try {
        const home = parseHome(JSON.stringify(data.home));
        if (home.id !== id) throw new Error('This design is damaged.');
        return {
          home,
          revision: data.revision as number,
          updatedAt: Date.parse(data.updated_at as string),
        };
      } catch (e) {
        throw new HomeError(`A home could not be opened: ${(e as Error).message}`);
      }
    },
    async add(home) {
      const { data, error } = await homes()
        .insert({ id: home.id, home })
        .select('revision')
        .single();
      // Another device was first.
      if (error?.code === '23505') return null;
      check(error, home.name);
      return data!.revision as number;
    },
    async change(home, revision) {
      const { data, error } = await homes()
        .update({ home, deleted: false })
        .eq('id', home.id)
        .eq('revision', revision)
        .select('revision')
        .maybeSingle();
      check(error, home.name);
      return data ? (data.revision as number) : null;
    },
    async remove(id, revision) {
      const { data, error } = await homes()
        .update({ deleted: true })
        .eq('id', id)
        .eq('revision', revision)
        .select('revision')
        .maybeSingle();
      check(error, '');
      return data ? (data.revision as number) : null;
    },
  };
}
