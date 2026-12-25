import { createClient } from 'npm:@supabase/supabase-js@2';
import { handle, Store } from './core.ts';

// La clave de servicio la pone Supabase dentro de la función; nunca está en el repositorio.
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

// Cada consulta va filtrada por el dueño de la clave.
const store: Store = {
  async userFor(hash) {
    const { data, error } = await db.from('api_keys').select('user_id').eq('key_hash', hash).maybeSingle();
    if (error) throw error;
    return data?.user_id ?? null;
  },
  async read(userId) {
    const { data, error } = await db.from('user_data').select('data,version').eq('user_id', userId).maybeSingle();
    if (error) throw error;
    return data;
  },
  async write(userId, data, base) {
    const { data: rows, error } = await db.from('user_data').update({ data, version: base + 1, updated_at: new Date().toISOString() }).eq('user_id', userId).eq('version', base).select('version');
    if (error) throw error;
    return rows.length > 0;
  },
};

Deno.serve((req) => handle(req, store));
