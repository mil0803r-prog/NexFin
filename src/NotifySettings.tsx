import { useEffect, useState } from 'react';
import { Buzz, BUZZ, Notify, Sound, notices, settings } from '../supabase/functions/avisos/core';
import { currentSubscription, disablePush, enablePush, pushSupported, testPush } from './push';
import { play } from './sound';
import { useStore } from './store';

export default function NotifySettings() {
  const { d, set, toast } = useStore();
  const n = settings(d);
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { currentSubscription().then((s) => setOn(!!s && Notification.permission === 'granted')).catch(() => {}); }, []);

  const change = (patch: Partial<Notify>) => set((s) => ({ ...s, notify: { ...settings(s), ...patch, tz: Intl.DateTimeFormat().resolvedOptions().timeZone } }));
  const act = async (work: () => Promise<void>, done: string, state?: boolean) => {
    setBusy(true);
    try { await work(); if (state !== undefined) setOn(state); toast(done); } catch (e) { toast((e as Error).message); }
    setBusy(false);
  };

  if (!pushSupported()) return <p className="muted">Este navegador no admite notificaciones. En iPhone, primero agrega NexFin a la pantalla de inicio.</p>;
  const example = notices({ notify: { ...n, daily: false, loans: false, fixed: true }, fixed: [{ id: 'x', name: 'Internet', amount: 80, day: 1, paidMonth: '', remind: 31, time: '00:00' }] })[0];
  const check = (key: 'fixed' | 'loans' | 'daily', label: string) => (
    <label className="check"><input type="checkbox" checked={n[key]} onChange={(e) => change({ [key]: e.target.checked })} />{label}</label>
  );

  return (
    <div className="notify">
      {on ? <div className="row wrap">
        <button className="grow" disabled={busy} onClick={() => act(testPush, '✓ Enviada. Debe llegarte en unos segundos.')}>Enviar prueba</button>
        <button className="ghost" disabled={busy} onClick={() => act(disablePush, 'Notificaciones desactivadas en este dispositivo', false)}>Desactivar</button>
      </div> : <button disabled={busy} onClick={() => act(async () => { await enablePush(); change({}); }, '✓ Notificaciones activadas', true)}>Activar en este celular</button>}
      <p className="muted">{on ? 'Activadas en este dispositivo. Llegan aunque la app esté cerrada.' : 'Actívalas en cada celular donde quieras recibirlas.'}</p>

      {check('fixed', 'Gastos fijos (hora y días se eligen en cada gasto)')}
      {check('loans', 'Cuotas de préstamos')}
      {n.loans && <div className="row wrap">
        <label className="grow">Días antes<select value={n.loanDays} onChange={(e) => change({ loanDays: Number(e.target.value) })}>{[0, 1, 3, 7].map((v) => <option key={v} value={v}>{v === 0 ? 'El mismo día' : `${v} día${v > 1 ? 's' : ''} antes`}</option>)}</select></label>
        <label className="grow">Hora<input type="time" value={n.loanTime} onChange={(e) => e.target.value && change({ loanTime: e.target.value })} /></label>
      </div>}
      {check('daily', 'Recordarme cada día anotar mis gastos')}
      {n.daily && <>
        <label>Hora<input type="time" value={n.dailyTime} onChange={(e) => e.target.value && change({ dailyTime: e.target.value })} /></label>
        <label>Mensaje<input maxLength={120} value={n.dailyMessage} onChange={(e) => change({ dailyMessage: e.target.value })} /></label>
      </>}
      <label>Texto del aviso<input maxLength={80} value={n.title} onChange={(e) => change({ title: e.target.value })} /></label>
      <p className="muted">Usa {'{nombre}'}, {'{monto}'} y {'{cuando}'}.{example && <> Ejemplo: <b>{example.title}</b></>}</p>
      <label>Sonido<select value={n.sound} onChange={(e) => { const sound = e.target.value as Sound; change({ sound }); play(sound); }}>
        <option value="campana">Campana</option><option value="monedas">Monedas</option><option value="alerta">Alerta</option><option value="silencio">Silencio</option>
      </select></label>
      {n.sound !== 'silencio' && <label>Vibración<select value={n.buzz} onChange={(e) => { const buzz = e.target.value as Buzz; change({ buzz }); navigator.vibrate?.(BUZZ[buzz]); }}>
        <option value="suave">Suave</option><option value="normal">Normal</option><option value="fuerte">Fuerte</option><option value="no">Sin vibración</option>
      </select></label>}
      {n.sound !== 'silencio' && <button type="button" className="ghost" onClick={() => play(n.sound)}>▶ Escuchar sonido</button>}
      <p className="muted">Campana, Monedas y Alerta suenan con la app abierta. Con la app cerrada suena el tono de tu celular; se cambia en los ajustes de notificaciones del teléfono.</p>
    </div>
  );
}
