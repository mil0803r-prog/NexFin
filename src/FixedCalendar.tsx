import { CSSProperties, useEffect, useState } from 'react';
import { Fixed, money, uid, ymd } from './finance';
import { calendarLink, dueReminders, nextDue, whenText } from './fixed';
import { addMovement, upsert, useStore } from './store';
import { Card, Empty, Sheet } from './ui';
import { Icon } from './icons';

const COLORS: [string, string][] = [['#ea580c', 'Naranja'], ['#2563eb', 'Azul'], ['#15803d', 'Verde'], ['#7c3aed', 'Morado'], ['#dc2626', 'Rojo'], ['#0f766e', 'Turquesa'], ['#db2777', 'Rosado']];

/** Hora actual, para que el calendario y los avisos avancen solos. */
export function useNow(every = 30000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), every); return () => clearInterval(t); }, [every]);
  return now;
}

/** Notificaciones del teléfono mientras la app está abierta o en segundo plano. */
export function ReminderNotices() {
  const { d } = useStore();
  const now = useNow();
  useEffect(() => {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const today = ymd(now), time = now.toTimeString().slice(0, 5);
    for (const { f, days } of dueReminders(d, today)) {
      const key = `nexfin_aviso_${f.id}`;
      if (time < (f.time || '09:00') || localStorage.getItem(key) === today) continue;
      localStorage.setItem(key, today);
      const title = `${f.name}: ${money(f.amount)} ${whenText(days)}`;
      const options = { body: f.message || 'Recordatorio de gasto fijo', icon: '/logo.svg', tag: f.id };
      navigator.serviceWorker?.getRegistration().then((r) => (r ? r.showNotification(title, options) : void new Notification(title, options))).catch(() => {});
    }
  }, [d, now]);
  return null;
}

export function Reminders() {
  const { d } = useStore();
  const list = dueReminders(d, ymd(useNow()));
  if (!list.length) return null;
  return (
    <Card title="Recordatorios" action={<a href="#presupuesto">Ver</a>}>
      <ul className="plain">{list.map(({ f, date, days }) => (
        <li key={f.id}><i className="dot" style={{ background: f.color || COLORS[0][0] }} /><div><b>{f.name}</b><small className={days < 0 ? 'down' : ''}>{whenText(days)} · {date.split('-').reverse().join('/')}{f.message ? ` · ${f.message}` : ''}</small></div><strong>{money(f.amount)}</strong></li>
      ))}</ul>
    </Card>
  );
}

export function FixedExpenses() {
  const { d, set, toast } = useStore();
  const now = useNow(), today = ymd(now), thisMonth = today.slice(0, 7);
  const [sheet, setSheet] = useState<{ fixed?: Fixed }>();
  const [permission, setPermission] = useState(() => ('Notification' in window ? Notification.permission : 'unsupported'));

  const sorted = [...d.fixed].sort((a, b) => a.day - b.day);

  const toggle = (f: Fixed) => {
    const paid = f.paidMonth !== thisMonth, note = `Gasto fijo: ${f.name}`;
    set((s) => {
      const out = { ...s, fixed: upsert(s.fixed, { ...f, paidMonth: paid ? thisMonth : '' }) };
      if (paid) return addMovement(out, { type: 'expense', amount: f.amount, categoryId: 'servicios', accountId: s.accounts[0]?.id ?? '', toId: '', date: today, note });
      return { ...out, movements: out.movements.filter((m) => !(m.note === note && m.date.startsWith(thisMonth))) };
    });
    toast(paid ? '✓ Marcado como pagado y registrado' : 'Marcado como pendiente');
  };
  const ask = () => Notification.requestPermission().then(setPermission);

  const row = (f: Fixed) => (
    <li key={f.id} className="fixed-row" style={{ '--c': f.color || COLORS[0][0] } as CSSProperties}>
      <div className="fixed-top">
        <div><b>{f.name}</b><small>Cada día {f.day} · {(f.remind ?? 1) < 0 ? 'sin recordatorio' : `aviso ${(f.remind ?? 1) === 0 ? 'el mismo día' : `${f.remind ?? 1} día(s) antes`}, ${f.time || '09:00'}`}</small>{f.message && <small>{f.message}</small>}</div>
        <strong>{money(f.amount)}</strong>
      </div>
      <label className="fixed-date">Fecha de pago
        <input type="date" value={nextDue(f, today)} onChange={(e) => e.target.value > '2000' && set((s) => ({ ...s, fixed: upsert(s.fixed, { ...f, start: e.target.value, day: Number(e.target.value.slice(8)) }) }))} />
      </label>
      <div className="fixed-actions">
        <button className={f.paidMonth === thisMonth ? '' : 'ghost'} onClick={() => toggle(f)}>{f.paidMonth === thisMonth ? '✓ Pagado' : 'Por pagar'}</button>
        {(f.remind ?? 1) >= 0 && <a className="outline" href={calendarLink(f, today)} target="_blank" rel="noreferrer"><Icon name="calendar" size={18} />Google Calendar</a>}
        <button className="icon" aria-label={`Editar ${f.name}`} onClick={() => setSheet({ fixed: f })}><Icon name="edit" /></button>
        <button className="icon" aria-label={`Eliminar ${f.name}`} onClick={() => confirm(`¿Eliminar "${f.name}"?`) && set((s) => ({ ...s, fixed: s.fixed.filter((x) => x.id !== f.id) }))}><Icon name="trash" /></button>
      </div>
    </li>
  );

  const g = sheet?.fixed;
  return (
    <>
      <Card title="Gastos fijos y recordatorios" action={<button onClick={() => setSheet({})}>+ Fijo</button>}>
        {permission === 'default' && <button className="ghost" onClick={ask}>Activar notificaciones</button>}
        {permission === 'denied' && <p className="muted">Las notificaciones están bloqueadas en tu navegador.</p>}
        {!sorted.length && <Empty icon="calendar" title="Sin gastos fijos">Alquiler, luz, internet, suscripciones…</Empty>}
        <ul className="fixed-list">{sorted.map(row)}</ul>
        {sorted.length > 0 && <p className="muted">Para que te avise con la app cerrada, toca Google Calendar y guarda el evento.</p>}
      </Card>
      {sheet && <Sheet title={g ? 'Editar gasto fijo' : 'Gasto fijo'} onClose={() => setSheet(undefined)}
        fields={[
          { name: 'name', label: 'Concepto', value: g?.name },
          { name: 'amount', label: 'Monto (S/)', type: 'number', value: g?.amount },
          { name: 'start', label: 'Fecha de pago (se repite cada mes)', type: 'date', value: g ? nextDue(g, today) : today },
          { name: 'remind', label: 'Recordarme', type: 'select', options: [['1', '1 día antes'], ['0', 'El mismo día'], ['3', '3 días antes'], ['7', '7 días antes'], ['-1', 'Sin recordatorio']], value: g?.remind ?? 1 },
          { name: 'time', label: 'Hora del aviso', type: 'time', value: g?.time || '09:00' },
          { name: 'message', label: 'Mensaje del recordatorio (opcional)', value: g?.message, optional: true },
          { name: 'color', label: 'Color', type: 'select', options: COLORS, value: g?.color ?? COLORS[0][0] },
        ]}
        onSave={(v) => set((s) => ({ ...s, fixed: upsert(s.fixed, { id: g?.id ?? uid(), paidMonth: g?.paidMonth ?? '', name: v.name, amount: Number(v.amount), start: v.start, day: Number(v.start.slice(8)), remind: Number(v.remind), time: v.time, message: v.message.trim(), color: v.color }) }))} />}
    </>
  );
}
