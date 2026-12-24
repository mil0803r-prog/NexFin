import { Icon } from '../icons';
import { useState } from 'react';
import { Fixed, Goal, fmtDate, money, round, uid, ymd } from '../finance';
import { addMovement, upsert, useStore } from '../store';
import { Bar, Card, Donut, Empty, Ring, Sheet } from '../ui';

export function Budget() {
  const { d, set, toast } = useStore();
  const [sheet, setSheet] = useState<'fixed' | 'planned' | 'income'>();
  const month = ymd().slice(0, 7);
  const monday = ymd(new Date(Date.now() - ((new Date().getDay() + 6) % 7) * 86400000));
  const spent = (cat: string) => round(d.movements.filter((m) => m.type === 'expense' && m.categoryId === cat && m.date >= monday).reduce((s, m) => s + m.amount, 0));
  const fixed = round(d.fixed.reduce((s, f) => s + f.amount, 0) / 4.33), planned = round(d.planned.reduce((s, p) => s + p.amount, 0));
  const free = round(d.weeklyIncome - fixed - planned);

  const toggle = (f: Fixed) => {
    const paid = f.paidMonth !== month, note = `Gasto fijo: ${f.name}`;
    set((s) => {
      const out = { ...s, fixed: upsert(s.fixed, { ...f, paidMonth: paid ? month : '' }) };
      if (paid) return addMovement(out, { type: 'expense', amount: f.amount, categoryId: 'servicios', accountId: s.accounts[0]?.id ?? '', toId: '', date: ymd(), note });
      return { ...out, movements: out.movements.filter((m) => !(m.note === note && m.date.startsWith(month))) };
    });
    toast(paid ? '✓ Marcado como pagado y registrado' : 'Marcado como pendiente');
  };

  return (
    <>
      <section className="hero"><small>Saldo libre de la semana</small><p className="big">{money(free)}</p><button onClick={() => setSheet('income')}>Ingreso semanal: {money(d.weeklyIncome)}</button></section>
      <div className="cards">
      <Card title="Distribución semanal">
        <Donut items={[{ label: 'Fijos (por semana)', value: fixed }, { label: 'Variables', value: planned }, { label: 'Libre', value: Math.max(0, free) }].filter((x) => x.value > 0)} />
      </Card>
      <Card title="Gastos fijos y recurrentes" action={<button onClick={() => setSheet('fixed')}>+ Fijo</button>}>
        {!d.fixed.length && <Empty icon="calendar" title="Sin gastos fijos">Alquiler, luz, internet, suscripciones…</Empty>}
        <ul className="plain">{[...d.fixed].sort((a, b) => a.day - b.day).map((f) => (
          <li key={f.id}>
            <div><b>{f.name}</b><small>Día {f.day} de cada mes</small></div><strong>{money(f.amount)}</strong>
            <button className={f.paidMonth === month ? '' : 'ghost'} onClick={() => toggle(f)}>{f.paidMonth === month ? 'Pagado' : 'Por pagar'}</button>
            <button className="icon" aria-label="Eliminar" onClick={() => set((s) => ({ ...s, fixed: s.fixed.filter((x) => x.id !== f.id) }))}><Icon name="trash" /></button>
          </li>
        ))}</ul>
      </Card>
      <Card title="Gastos variables planificados" action={<button onClick={() => setSheet('planned')}>+ Variable</button>}>
        {!d.planned.length && <Empty icon="pie" title="Sin límites semanales">Define cuánto quieres gastar por semana en cada cosa.</Empty>}
        {d.planned.map((p) => (
          <div key={p.id} className="meter">
            <div><b>{p.name}</b><span>{money(spent(p.categoryId))} / {money(p.amount)}</span>
              <button className="icon" aria-label="Eliminar" onClick={() => set((s) => ({ ...s, planned: s.planned.filter((x) => x.id !== p.id) }))}><Icon name="trash" /></button></div>
            <Bar value={(spent(p.categoryId) / p.amount) * 100} over={spent(p.categoryId) > p.amount} />
          </div>
        ))}
      </Card>
      </div>
      {sheet === 'income' && <Sheet title="Ingreso presupuestado por semana" onClose={() => setSheet(undefined)} fields={[{ name: 'v', label: 'S/', type: 'number', value: d.weeklyIncome }]} onSave={(v) => set((s) => ({ ...s, weeklyIncome: Number(v.v) }))} />}
      {sheet === 'fixed' && <Sheet title="Gasto fijo" onClose={() => setSheet(undefined)} fields={[{ name: 'name', label: 'Concepto' }, { name: 'amount', label: 'Monto (S/)', type: 'number' }, { name: 'day', label: 'Día de pago (1-31)', type: 'number' }]}
        onSave={(v) => set((s) => ({ ...s, fixed: [...s.fixed, { id: uid(), name: v.name, amount: Number(v.amount), day: Math.min(31, Math.max(1, Math.round(Number(v.day)))), paidMonth: '' }] }))} />}
      {sheet === 'planned' && <Sheet title="Gasto variable semanal" onClose={() => setSheet(undefined)} fields={[{ name: 'name', label: 'Concepto' }, { name: 'amount', label: 'Límite semanal (S/)', type: 'number' }, { name: 'categoryId', label: 'Categoría', type: 'select', options: d.categories.map((c) => [c.id, c.name]) }]}
        onSave={(v) => set((s) => ({ ...s, planned: [...s.planned, { id: uid(), name: v.name, amount: Number(v.amount), categoryId: v.categoryId }] }))} />}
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
