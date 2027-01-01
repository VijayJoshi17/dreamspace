/**
 * Where homes are saved online. Both values are public: what people may see is
 * decided by the rules in `supabase/schema.sql`. Without them there are no accounts.
 */
export const SERVER: string = import.meta.env.VITE_SUPABASE_URL ?? '';
export const KEY: string = import.meta.env.VITE_SUPABASE_KEY ?? '';
export const ONLINE = SERVER !== '' && KEY !== '';

/** Where the browser keeps who is signed in. */
export const SESSION = 'dreamspace.session';
