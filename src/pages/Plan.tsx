import { Icon } from '../icons';
import { useState } from 'react';
import { Goal, fmtDate, money, round, uid, ymd } from '../finance';
import { upsert, useStore } from '../store';
import { FixedExpenses } from '../FixedCalendar';
import WeeklyPlan from '../WeeklyPlan';
import { Bar, Card, Donut, Empty, Ring, Sheet } from '../ui';

export function Budget() {
  const { d, set } = useStore();
  const [sheet, setSheet] = useState<'income'>();
  const fixed = round(d.fixed.reduce((s, f) => s + f.amount, 0) / 4.33), planned = round(d.planned.reduce((s, p) => s + p.amount, 0));
  const free = round(d.weeklyIncome - fixed - planned);

  return (
    <>
      <section className="hero"><small>Saldo libre de la semana</small><p className="big">{money(free)}</p><button onClick={() => setSheet('income')}>Ingreso semanal: {money(d.weeklyIncome)}</button></section>
      <div className="cards">
      <Card title="Distribución semanal">
        <Donut items={[{ label: 'Fijos (por semana)', value: fixed }, { label: 'Variables', value: planned }, { label: 'Libre', value: Math.max(0, free) }].filter((x) => x.value > 0)} />
      </Card>
      <FixedExpenses />
      <WeeklyPlan />
      </div>
      {sheet === 'income' && <Sheet title="Ingreso presupuestado por semana" onClose={() => setSheet(undefined)} fields={[{ name: 'v', label: 'S/', type: 'number', value: d.weeklyIncome }]} onSave={(v) => set((s) => ({ ...s, weeklyIncome: Number(v.v) }))} />}
    </>
  );
}

export function Goals() {
  const { d, set, toast } = useStore();
  const [sheet, setSheet] = useState<{ goal?: Goal; add?: boolean }>();
  const g = sheet?.goal;
  const total = d.goals.reduce((s, x) => s + x.target, 0), saved = d.goals.reduce((s, x) => s + x.current, 0);
  return (
    <>
      <section className="hero"><small>Progreso global</small><p className="big">{money(saved)} <small>de {money(total)}</small></p><Bar value={(saved / (total || 1)) * 100} /><button onClick={() => setSheet({})}>+ Nueva meta</button></section>
      {!d.goals.length && <Card><Empty icon="target" title="Crea tu primera meta">Fondo de emergencia, laptop, viaje…</Empty></Card>}
      <div className="cards">
      {d.goals.map((x) => {
        const months = x.deadline ? Math.max(1, Math.ceil((Date.parse(x.deadline) - Date.now()) / (30 * 86400000))) : 0;
        return (
          <Card key={x.id} title={x.name} action={<span className="tag">Prioridad {x.priority}</span>}>
            <div className="row"><Ring value={(x.current / (x.target || 1)) * 100} /><div><p className="big">{money(x.current)}</p><small>de {money(x.target)}</small></div></div>
            {x.current >= x.target ? <p className="up">✓ Completada</p> : months > 0 && <p className="muted">Ahorra {money((x.target - x.current) / months)} al mes para llegar el {fmtDate(x.deadline)}.</p>}
            <div className="row"><button className="grow" onClick={() => setSheet({ goal: x, add: true })}>Aportar</button><button className="ghost" onClick={() => setSheet({ goal: x })}>Editar</button>
              <button className="icon" aria-label="Eliminar meta" onClick={() => confirm('¿Eliminar esta meta?') && set((s) => ({ ...s, goals: s.goals.filter((y) => y.id !== x.id) }))}><Icon name="trash" /></button></div>
          </Card>
        );
      })}
      </div>
      {sheet?.add && g && <Sheet title={`Aportar a ${g.name}`} onClose={() => setSheet(undefined)} fields={[{ name: 'v', label: 'Monto (S/)', type: 'number' }]} onSave={(v) => { set((s) => ({ ...s, goals: upsert(s.goals, { ...g, current: round(g.current + Number(v.v)) }) })); toast('✓ Aporte registrado'); }} />}
      {sheet && !sheet.add && <Sheet title={g ? 'Editar meta' : 'Nueva meta'} onClose={() => setSheet(undefined)}
        fields={[{ name: 'name', label: 'Nombre', value: g?.name }, { name: 'target', label: 'Monto objetivo', type: 'number', value: g?.target }, { name: 'current', label: 'Monto actual', type: 'number', value: g?.current ?? 0 }, { name: 'deadline', label: 'Fecha límite (opcional)', type: 'date', value: g?.deadline, optional: true }, { name: 'priority', label: 'Prioridad', type: 'select', options: [['media', 'Media'], ['alta', 'Alta'], ['baja', 'Baja']], value: g?.priority }]}
        onSave={(v) => set((s) => ({ ...s, goals: upsert(s.goals, { id: g?.id ?? uid(), name: v.name, target: Number(v.target), current: Number(v.current), deadline: v.deadline, priority: v.priority as Goal['priority'] }) }))} />}
    </>
  );
}
