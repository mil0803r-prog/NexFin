import { FormEvent, useState } from 'react';
import { MovType, Period, addMonths, balance, cash, debt, inMonth, inPeriod, loanInfo, money, netWorth, parseEntry, portfolio, sumType, uid, ymd } from '../finance';
import { addMovement, upsert, useStore } from '../store';
import { Amount, Bar, Card, Columns, Empty, Line, Sheet } from '../ui';
import { Icon, IconName, iconFor } from '../icons';
import { MovementList, MovementSheet } from './Movements';
import { listen } from '../LiaChat';
import { Reminders } from '../FixedCalendar';

export default function Home() {
  const { d, set, toast } = useStore();
  const [text, setText] = useState('');
  const [editQuick, setEditQuick] = useState<number>();
  const [editing, setEditing] = useState(false);
  const [add, setAdd] = useState<MovType>();
  const [period, setPeriod] = useState<Period>('month');
  const today = ymd(), month = today.slice(0, 7);
  const monthly = inMonth(d, month), income = sumType(monthly, 'income'), expense = sumType(monthly, 'expense');

  const range = inPeriod(d, period, today), of = period === 'day' ? 'de hoy' : period === 'week' ? 'de la semana' : 'del mes';
  const periods = [['day', 'Día'], ['week', 'Semana'], ['month', 'Mes']] as const;

  const trend: number[] = [];
  let running = cash(d);
  for (let i = 0; i < (period === 'month' ? 30 : 7); i++) {
    const day = ymd(new Date(Date.now() - i * 86400000));
    trend.unshift(running);
    for (const m of d.movements) if (m.date === day && m.type !== 'transfer') running -= m.type === 'income' || m.type === 'divest' ? m.amount : -m.amount;
  }
  const flow = Array.from({ length: 6 }, (_, i) => {
    const key = addMonths(`${month}-01`, i - 5).slice(0, 7), ms = inMonth(d, key);
    return { label: new Date(`${key}-15`).toLocaleDateString('es-PE', { month: 'short' }), income: sumType(ms, 'income'), expense: sumType(ms, 'expense') };
  });
  const upcoming = [
    ...d.loans.flatMap((l) => loanInfo(l).schedule.filter((c) => !c.paid).slice(0, 1).map((c) => ({ name: `Cuota ${l.lender}`, date: c.date, amount: c.amount }))),
    ...d.fixed.map((f) => ({ name: f.name, date: addMonths(`${month}-${String(f.day).padStart(2, '0')}`, f.paidMonth === month ? 1 : 0), amount: f.amount })),
  ].sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4);

  const record = (type: 'income' | 'expense', amount: number, categoryId: string, note: string) => {
    set((s) => addMovement(s, { type, amount, categoryId, note, accountId: s.accounts[0]?.id ?? '', toId: '', date: today }));
    toast(`${type === 'income' ? 'Ingreso' : 'Gasto'} de ${money(amount)} registrado`);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const p = parseEntry(text, d);
    if (!p || !(p.amount > 0)) return toast('Escribe algo como: gasté 15 en taxi');
    record(p.type as 'income' | 'expense', p.amount, p.categoryId, p.note);
    setText('');
  };
  const q = editQuick === undefined ? undefined : d.quick[editQuick];
  const actions: [IconName, string, () => void][] = [
    ['up', 'Gasto', () => setAdd('expense')], ['down', 'Ingreso', () => setAdd('income')], ['swap', 'Transferir', () => setAdd('transfer')], ['trend', 'Invertir', () => { location.hash = 'inversiones'; }],
  ];

  return (
    <div className="split">
      <div className="col">
        <div className="segment" role="radiogroup" aria-label="Periodo">
          {periods.map(([key, label]) => <button key={key} type="button" role="radio" aria-checked={period === key} onClick={() => setPeriod(key)}>{label}</button>)}
        </div>
        <section className="hero">
          <small>Patrimonio neto</small>
          <p className="big"><Amount value={netWorth(d)} /></p>
          <Line height={64} points={trend} />
          <div className="kpis">
            <a href="#cuentas">Disponible<b><Amount value={cash(d)} /></b></a>
            <a href="#movimientos">Ingresos {of}<b><Amount value={sumType(range, 'income')} /></b></a>
            <a href="#movimientos">Gastos {of}<b><Amount value={sumType(range, 'expense')} /></b></a>
            <a href="#inversiones">Invertido<b><Amount value={portfolio(d).value} /></b></a>
            <a href="#prestamos">Deudas<b><Amount value={debt(d)} /></b></a>
          </div>
        </section>
        <Reminders />
        <div className="actions">{actions.map(([icon, label, run]) => <button key={label} onClick={run}><span><Icon name={icon} size={22} /></span>{label}</button>)}</div>
        <form className="smart" onSubmit={submit}>
          <input aria-label="Anotar" placeholder="Escribe: gasté 15 en taxi" value={text} onChange={(e) => setText(e.target.value)} />
          <button type="button" className="icon" aria-label="Dictar" onClick={() => listen(setText, toast)}><Icon name="mic" /></button>
          <button type="submit" aria-label="Anotar"><Icon name="send" /></button>
        </form>
        <Card title="Gastos frecuentes" sub="Un toque y queda registrado" action={<button className="link" onClick={() => setEditing(!editing)}>{editing ? 'Listo' : 'Editar'}</button>}>
          <div className="quick">
            {d.quick.map((k, i) => (
              <button key={k.id} className={editing ? 'editing' : ''} onClick={() => (editing ? setEditQuick(i) : record('expense', k.amount, k.categoryId, k.label))}>
                <span className="badge"><Icon name={editing ? 'edit' : iconFor(k.label)} /></span><b>{k.label}</b><small>{money(k.amount)}</small>
              </button>
            ))}
          </div>
        </Card>
        <Card title="Actividad reciente" action={<a href="#movimientos">Ver todo</a>}>
          <MovementList items={[...d.movements].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6)} />
        </Card>
      </div>
      <div className="col">
        <Card title="Este mes" sub={income > 0 ? `Ahorras el ${Math.round(((income - expense) / income) * 100)}% de lo que ingresa` : 'Registra tus ingresos para ver tu ahorro'}>
          <div className="tiles two">
            <div className="tile tint"><small>Ingresos</small><b className="up">{money(income)}</b></div>
            <div className="tile"><small>Gastos</small><b>{money(expense)}</b></div>
          </div>
          <Columns data={flow} />
        </Card>
        <Card title="Cuentas" action={<a href="#cuentas">Ver</a>}>
          {d.accounts.map((a) => <div key={a.id} className="line-item"><span className="badge"><Icon name={a.type === 'Banco' ? 'bank' : 'wallet'} /></span><span>{a.name}</span><b>{money(balance(d, a.id))}</b></div>)}
        </Card>
        <Card title="Próximos pagos" action={<a href="#calendario">Calendario</a>}>
          {!upcoming.length && <Empty icon="calendar" title="Sin pagos a la vista">Agrega gastos fijos o préstamos.</Empty>}
          {upcoming.map((u) => <div key={u.name + u.date} className="line-item"><span className="badge"><Icon name="calendar" /></span><span>{u.name}<small>{new Date(`${u.date}T12:00`).toLocaleDateString('es-PE', { day: 'numeric', month: 'short' })}{u.date < today && ' · vencido'}</small></span><b>{money(u.amount)}</b></div>)}
        </Card>
        {d.goals.length > 0 && (
          <Card title="Metas" action={<a href="#metas">Ver</a>}>
            {d.goals.slice(0, 3).map((g) => <div key={g.id} className="meter"><div><span>{g.name}</span><small>{Math.round((g.current / (g.target || 1)) * 100)}%</small></div><Bar value={(g.current / (g.target || 1)) * 100} /></div>)}
          </Card>
        )}
      </div>
      {add && <MovementSheet type={add} onClose={() => setAdd(undefined)} />}
      {q && (
        <Sheet title="Gasto frecuente" onClose={() => setEditQuick(undefined)}
          fields={[{ name: 'label', label: 'Nombre', value: q.label }, { name: 'amount', label: 'Monto', type: 'number', value: q.amount, half: true }, { name: 'categoryId', label: 'Categoría', type: 'select', options: d.categories.map((c) => [c.id, c.name]), value: q.categoryId, half: true }]}
          onSave={(v) => set((s) => ({ ...s, quick: upsert(s.quick, { id: q.id || uid(), label: v.label, icon: q.icon, categoryId: v.categoryId, amount: Number(v.amount) || q.amount }) }))} />
      )}
    </div>
  );
}
