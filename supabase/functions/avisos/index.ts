import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3';
import { alertStyle, allowedEndpoint, clock, notices, Notice, settings } from './core.ts';

// La clave de servicio la pone Supabase dentro de la función; nunca está en el repositorio.
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info', 'access-control-allow-methods': 'GET, POST, OPTIONS' };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'content-type': 'application/json' } });

/** Las claves de envío se crean aquí la primera vez y solo las puede leer el servidor. */
async function config() {
  const read = async () => {
    const { data, error } = await db.from('push_config').select('public_key,private_key,cron_secret').eq('id', 1).single();
    if (error) throw error;
    return data;
  };
  let c = await read();
  if (!c.public_key) {
    const keys = webpush.generateVAPIDKeys();
    await db.from('push_config').update({ public_key: keys.publicKey, private_key: keys.privateKey }).eq('id', 1).is('public_key', null);
    c = await read();
  }
  webpush.setVapidDetails('https://nex-fin-inky.vercel.app', c.public_key, c.private_key);
  return c;
}

interface Sub { endpoint: string; user_id: string; p256dh: string; auth: string }
async function send(sub: Sub, notice: Notice) {
  if (!allowedEndpoint(sub.endpoint)) return false;
  try {
    await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, JSON.stringify(notice), { TTL: 12 * 3600, urgency: 'high', timeout: 8000 });
    return true;
  } catch (e) {
    // 404/410: el dispositivo ya no existe.
    const status = (e as { statusCode?: number }).statusCode;
    if (status === 404 || status === 410) await db.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
    else console.error('envío', status, (e as Error).message);
    return false;
  }
}

async function run() {
  const { data: subs, error } = await db.from('push_subscriptions').select('endpoint,user_id,p256dh,auth').limit(2000);
  if (error) throw error;
  const users = [...new Set(subs.map((s) => s.user_id))];
  let sent = 0;
  for (const user of users) {
    const { data: row } = await db.from('user_data').select('data').eq('user_id', user).maybeSingle();
    if (!row) continue;
    const today = clock(new Date(), settings(row.data).tz).date;
    for (const notice of notices(row.data)) {
      // Una vez al día por aviso: si ya está anotado, no se repite.
      const { error: seen } = await db.from('push_sent').insert({ user_id: user, key: notice.key.slice(0, 100), day: today });
      if (seen) continue;
      for (const sub of subs.filter((s) => s.user_id === user).slice(0, 10)) if (await send(sub, notice)) sent++;
    }
  }
  return { users: users.length, sent };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  try {
    const route = new URL(req.url).pathname.replace(/^.*?\/avisos\/?/, '');
    const c = await config();
    if (req.method === 'GET' && route === '') return json({ publicKey: c.public_key });
    if (req.method === 'POST' && route === 'run') {
      if (req.headers.get('x-cron-secret') !== c.cron_secret) return json({ error: 'No autorizado.' }, 401);
      return json(await run());
    }
    if (req.method === 'POST' && route === 'test') {
      const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? '';
      const { data } = await db.auth.getUser(token);
      if (!data.user) return json({ error: 'Vuelve a entrar.' }, 401);
      const { data: subs, error } = await db.from('push_subscriptions').select('endpoint,user_id,p256dh,auth').eq('user_id', data.user.id).limit(10);
      if (error) throw error;
      const { data: row } = await db.from('user_data').select('data').eq('user_id', data.user.id).maybeSingle();
      let sent = 0;
      for (const sub of subs) if (await send(sub, { key: 'prueba', title: 'NexFin', body: '✓ Las notificaciones funcionan', url: './#inicio', ...alertStyle(settings(row?.data)) })) sent++;
      return json({ sent, devices: subs.length });
    }
    return json({ error: 'No existe.' }, 404);
  } catch (e) {
    console.error(e);
    return json({ error: 'Error del servidor.' }, 500);
  }
});
