// Qué avisos tocan ahora. Sin dependencias: lo usan la función de Supabase y las pruebas.
export type Sound = 'campana' | 'monedas' | 'alerta' | 'silencio';
export type Buzz = 'suave' | 'normal' | 'fuerte' | 'no';
export const BUZZ: Record<Buzz, number[]> = { suave: [80], normal: [200, 100, 200], fuerte: [500, 150, 500, 150, 500], no: [] };
export interface Notify {
  fixed: boolean; loans: boolean; daily: boolean;
  /** Hora de cuotas, días antes de la cuota y hora del recordatorio para anotar. */
  loanTime: string; loanDays: number; dailyTime: string;
  title: string; dailyMessage: string; sound: Sound; buzz: Buzz; tz: string;
}
export const DEFAULTS: Notify = {
  fixed: true, loans: true, daily: false, loanTime: '09:00', loanDays: 1, dailyTime: '20:00',
  title: '{nombre}: {monto} {cuando}', dailyMessage: '¿Ya anotaste tus gastos de hoy?', sound: 'campana', buzz: 'normal', tz: 'America/Lima',
};
export interface Notice { key: string; title: string; body: string; url: string; sound: Sound; vibrate: number[] }
/** Sonido y vibración elegidos, para cualquier aviso. */
export const alertStyle = (n: Notify) => ({ sound: n.sound, vibrate: BUZZ[n.buzz] ?? BUZZ.normal });

const list = (v: unknown): any[] => (Array.isArray(v) ? v : []);
const pad = (n: number) => String(n).padStart(2, '0');
const iso = (d: Date) => d.toISOString().slice(0, 10);
const day = (date: string) => new Date(`${date}T12:00:00Z`);
const between = (a: string, b: string) => Math.round((day(b).getTime() - day(a).getTime()) / 86400000);
/** El mismo día `n` meses después, sin pasar del fin de mes. */
function inMonth(month: string, add: number, dayOfMonth: number) {
  const [y, m] = month.split('-').map(Number);
  const last = new Date(Date.UTC(y, m + add, 0)).getUTCDate();
  return iso(new Date(Date.UTC(y, m - 1 + add, Math.min(dayOfMonth, last))));
}
const money = (n: number) => `S/ ${Number(n).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
export const whenText = (days: number) => (days < 0 ? `venció hace ${-days} día${days === -1 ? '' : 's'}` : days === 0 ? 'vence hoy' : days === 1 ? 'vence mañana' : `vence en ${days} días`);

/** Fecha (AAAA-MM-DD) y hora (HH:MM) en la zona de la persona. */
export function clock(now: Date, tz: string) {
  let parts: Record<string, string>;
  try {
    parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now).map((p) => [p.type, p.value]));
  } catch { return clock(now, 'America/Lima'); }
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

export const settings = (data: any): Notify => ({ ...DEFAULTS, ...(data?.notify ?? {}) });
const fill = (template: string, values: Record<string, string>) => template.replace(/\{(nombre|monto|cuando)\}/g, (_, k) => values[k]).slice(0, 120);

export function notices(data: any, now = new Date()): Notice[] {
  const n = settings(data), { date: today, time } = clock(now, n.tz), month = today.slice(0, 7);
  const out: Notice[] = [];
  const add = (key: string, name: string, amount: number, due: string, body: string, url: string) =>
    out.push({ key, url, ...alertStyle(n), body, title: fill(n.title || DEFAULTS.title, { nombre: name, monto: money(amount), cuando: whenText(between(today, due)) }) });

  if (n.fixed) for (const f of list(data?.fixed)) {
    const remind = f.remind ?? 1;
    if (remind < 0 || time < (f.time || '09:00')) continue;
    const next = f.paidMonth >= month ? inMonth(month, 1, f.day) : inMonth(month, 0, f.day);
    const start = typeof f.start === 'string' && f.start.slice(0, 7) > next.slice(0, 7) ? inMonth(f.start.slice(0, 7), 0, f.day) : next;
    if (between(today, start) <= remind) add(`fijo:${f.id}`, f.name, f.amount, start, f.message || 'Recordatorio de gasto fijo', './#presupuesto');
  }
  if (n.loans && time >= n.loanTime) for (const l of list(data?.loans)) {
    if (l.kind !== 'bank' || l.paidInstallments >= l.months) continue;
    const due = inMonth(String(l.start).slice(0, 7), l.paidInstallments, Number(String(l.start).slice(8)));
    if (between(today, due) <= n.loanDays) add(`cuota:${l.id}`, `Cuota ${l.lender}`, l.fee, due, `Cuota ${l.paidInstallments + 1} de ${l.months}`, './#prestamos');
  }
  if (n.daily && time >= n.dailyTime) out.push({ key: 'diario', title: 'NexFin', body: n.dailyMessage || DEFAULTS.dailyMessage, url: './#inicio', ...alertStyle(n) });
  return out;
}

/** Solo servicios de notificaciones conocidos: la dirección la envía el dispositivo. */
export const allowedEndpoint = (endpoint: string) => {
  try {
    const u = new URL(endpoint);
    return u.protocol === 'https:' && /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)$/.test(u.hostname);
  } catch { return false; }
};
