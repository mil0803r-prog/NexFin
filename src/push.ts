// Alta y baja de este dispositivo para recibir notificaciones con la app cerrada.
import { supabase } from './cloud';
import { SUPABASE_KEY, SUPABASE_URL } from './config';

const API = `${SUPABASE_URL}/functions/v1/avisos`;
export const pushSupported = () => !!supabase && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

const worker = async () => (await navigator.serviceWorker.getRegistration()) ? navigator.serviceWorker.ready : null;
export async function currentSubscription() {
  if (!pushSupported()) return null;
  return (await (await worker())?.pushManager.getSubscription()) ?? null;
}

const bytes = (base64: string) => Uint8Array.from(atob(base64.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

export async function enablePush() {
  if (await Notification.requestPermission() !== 'granted') throw new Error('Debes permitir las notificaciones en el navegador.');
  const registration = await worker();
  if (!registration) throw new Error('Recarga la página e inténtalo otra vez.');
  const res = await fetch(API, { headers: { apikey: SUPABASE_KEY } });
  if (!res.ok) throw new Error('No se pudo contactar el servidor de avisos.');
  const { publicKey } = await res.json();
  // Se renueva la suscripción: puede venir de otra cuenta en este equipo.
  await (await registration.pushManager.getSubscription())?.unsubscribe();
  const sub = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(publicKey) });
  const { endpoint, keys } = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
  const { error } = await supabase!.from('push_subscriptions').insert({ endpoint, p256dh: keys.p256dh, auth: keys.auth });
  if (error) { await sub.unsubscribe(); throw new Error('No se pudo guardar este dispositivo.'); }
}

export async function disablePush() {
  const sub = await currentSubscription();
  if (!sub) return;
  await supabase!.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
  await sub.unsubscribe();
}

export async function testPush() {
  const token = (await supabase!.auth.getSession()).data.session?.access_token;
  const res = await fetch(`${API}/test`, { method: 'POST', headers: { apikey: SUPABASE_KEY, authorization: `Bearer ${token}` } });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.sent) throw new Error(body.error || 'No se envió. Desactiva y vuelve a activar las notificaciones.');
}
