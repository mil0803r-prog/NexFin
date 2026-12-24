import { createClient, Session } from '@supabase/supabase-js';
import { SUPABASE_KEY, SUPABASE_URL } from './config';
import { Data } from './finance';
import { Remote } from './sync';

/** null mientras no se configure Supabase: la app funciona solo en el dispositivo. */
export const supabase = SUPABASE_URL && SUPABASE_KEY ? createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { flowType: 'pkce' } }) : null;
export type { Session };

export const signIn = () => supabase!.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: 'select_account' } } });

export const remoteFor = (userId: string): Remote => ({
  async read() {
    const { data, error } = await supabase!.from('user_data').select('data,version').eq('user_id', userId).maybeSingle();
    if (error) throw error;
    return data as { data: Data; version: number } | null;
  },
  async write(data, base) {
    const table = supabase!.from('user_data');
    const { data: rows, error } = base === 0
      ? await table.insert({ user_id: userId, data }).select('version')
      : await table.update({ data, version: base + 1, updated_at: new Date().toISOString() }).eq('user_id', userId).eq('version', base).select('version');
    if (error?.code === '23505') return false;
    if (error) throw error;
    return rows.length > 0;
  },
});
