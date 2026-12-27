// Gastos fijos: fechas de pago, recordatorios y evento para Google Calendar. Sin React.
import { Data, Fixed, addMonths, money, ymd } from './finance';

const lastDay = (month: string) => new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate();
/** Fecha de pago en ese mes; los días 29-31 caen en el último día si el mes es más corto. */
export const dueDate = (f: Fixed, month: string) => `${month}-${String(Math.min(f.day, lastDay(month))).padStart(2, '0')}`;
export const shiftDays = (date: string, days: number) => { const d = new Date(`${date}T12:00`); d.setDate(d.getDate() + days); return ymd(d); };
const nextMonth = (month: string) => addMonths(`${month}-01`, 1).slice(0, 7);
const between = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00`) - Date.parse(`${a}T12:00`)) / 86400000);

/** Próximo pago sin hacer: el de este mes o, si ya se pagó, el del siguiente. */
export function nextDue(f: Fixed, today = ymd()) {
  const month = today.slice(0, 7), due = f.paidMonth >= month ? nextMonth(month) : month, start = f.start?.slice(0, 7) ?? '';
  return dueDate(f, start > due ? start : due);
}

/** Recordatorios que ya toca mostrar (incluye los vencidos sin pagar). */
export function dueReminders(d: Data, today = ymd()) {
  return d.fixed
    .filter((f) => (f.remind ?? 1) >= 0)
    .map((f) => ({ f, date: nextDue(f, today) }))
    .map((r) => ({ ...r, days: between(today, r.date) }))
    .filter((r) => r.days <= (r.f.remind ?? 1))
    .sort((a, b) => a.date.localeCompare(b.date));
}
export const whenText = (days: number) => (days < 0 ? `venció hace ${-days} día${days === -1 ? '' : 's'}` : days === 0 ? 'vence hoy' : days === 1 ? 'vence mañana' : `vence en ${days} días`);

/** Evento mensual en Google Calendar: avisa aunque la app esté cerrada. */
export function calendarLink(f: Fixed, today = ymd()) {
  const before = Math.max(0, f.remind ?? 1), offset = f.day - before;
  // Con BYMONTHDAY negativo se cuenta desde fin de mes (p. ej. 3 días antes del día 1).
  const rule = offset <= 0 ? offset - 1 : offset > 28 ? -1 : offset;
  const start = shiftDays(nextDue(f, today), -before).replaceAll('-', '');
  const [h, m] = (f.time || '09:00').split(':').map(Number);
  const at = (minutes: number) => `${start}T${String(Math.floor(minutes / 60)).padStart(2, '0')}${String(minutes % 60).padStart(2, '0')}00`;
  const from = Math.min(h * 60 + m, 23 * 60 + 29);
  const q = new URLSearchParams({
    action: 'TEMPLATE', text: `Pagar ${f.name} ${money(f.amount)}`, dates: `${at(from)}/${at(from + 30)}`, ctz: 'America/Lima',
    recur: `RRULE:FREQ=MONTHLY;BYMONTHDAY=${rule}`, details: f.message || `Gasto fijo: día ${f.day} de cada mes`,
  });
  return `https://calendar.google.com/calendar/render?${q}`;
}
