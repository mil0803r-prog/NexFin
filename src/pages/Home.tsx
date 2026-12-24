import { FormEvent, useState } from 'react';
import { cash, debt, money, netWorth, parseEntry, portfolio, sumType, ymd, uid } from '../finance';
import { addMovement, upsert, useStore } from '../store';
import { Amount, Card, Line, Sheet } from '../ui';
import { MovementList } from './Movements';
import { listen } from './Lia';

export default function Home() {
  const { d, set, toast } = useStore();
  const [text, setText] = useState('');
  const [editQuick, setEditQuick] = useState<number>();
  const today = ymd(), month = today.slice(0, 7);
  const todays = d.movements.filter((m) => m.date === today), monthly = d.movements.filter((m) => m.date.startsWith(month));

  // Patrimonio en efectivo de los últimos 30 días.
  const trend: number[] = [];
  let running = cash(d);
  for (let i = 0; i < 30; i++) {
    const day = ymd(new Date(Date.now() - i * 86400000));
    trend.unshift(running);
    for (const m of d.movements) if (m.date === day && m.type !== 'transfer') running -= m.type === 'income' || m.type === 'divest' ? m.amount : -m.amount;
  }

  const record = (type: 'income' | 'expense', amount: number, categoryId: string, note: string) => {
    set((s) => addMovement(s, { type, amount, categoryId, note, accountId: s.accounts[0]?.id ?? '', toId: '', date: today }));
    toast(`✓ ${type === 'income' ? 'Ingreso' : 'Gasto'} de ${money(amount)} registrado`);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const p = parseEntry(text, d);
    if (!p || !(p.amount > 0)) return toast('Escribe algo como: gasté 15 en taxi');
    record(p.type as 'income' | 'expense', p.amount, p.categoryId, p.note);
    setText('');
  };
  const q = editQuick === undefined ? undefined : d.quick[editQuick];

  return (
    <>
      <Card className="hero">
        <small>Patrimonio neto {d.name && `de ${d.name}`}</small>
        <p className="big"><Amount value={netWorth(d)} /></p>
        <div className="stats">
          <a href="#cuentas">Disponible<b><Amount value={cash(d)} /></b></a>
          <a href="#inversiones">Invertido<b><Amount value={portfolio(d).value} /></b></a>
          <a href="#prestamos">Deudas<b className="down"><Amount value={debt(d)} /></b></a>
        </div>
        <Line points={trend} />
      </Card>
      <form className="row card wide" onSubmit={submit}>
        <input aria-label="Anotar" placeholder="Gasté 15 en taxi…" value={text} onChange={(e) => setText(e.target.value)} />
        <button type="button" className="ghost" aria-label="Dictar" onClick={() => listen(setText, toast)}><span className="emoji">🎙️</span></button>
        <button type="submit">Anotar</button>
      </form>
      <Card title="Gastos frecuentes · 1 toque">
        <div className="grid4">
          {d.quick.map((k, i) => (
            <div key={k.id} className="quick">
              <button className="ghost" onClick={() => record('expense', k.amount, k.categoryId, k.label)}><span className="emoji">{k.icon}</span>{k.label}<b>{money(k.amount)}</b></button>
              <button className="icon" aria-label={`Editar ${k.label}`} onClick={() => setEditQuick(i)}>✏️</button>
            </div>
          ))}
        </div>
      </Card>
      <div className="stack">
        <Card title="Hoy"><p className="up">+{money(sumType(todays, 'income'))}</p><p className="down">-{money(sumType(todays, 'expense'))}</p></Card>
        <Card title="Este mes"><p className="up">+{money(sumType(monthly, 'income'))}</p><p className="down">-{money(sumType(monthly, 'expense'))}</p></Card>
      </div>
      <Card className="wide" title="Actividad reciente" action={<a href="#movimientos">Ver todo</a>}>
        <MovementList items={[...d.movements].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6)} />
      </Card>
      {q && (
        <Sheet title="Gasto frecuente" onClose={() => setEditQuick(undefined)}
          fields={[{ name: 'label', label: 'Nombre', value: q.label }, { name: 'amount', label: 'Monto', type: 'number', value: q.amount }, { name: 'icon', label: 'Emoji', value: q.icon }, { name: 'categoryId', label: 'Categoría', type: 'select', options: d.categories.map((c) => [c.id, c.name]), value: q.categoryId }]}
          onSave={(v) => set((s) => ({ ...s, quick: upsert(s.quick, { id: q.id || uid(), label: v.label, icon: v.icon, categoryId: v.categoryId, amount: Number(v.amount) || q.amount }) }))} />
      )}
    </>
  );
}
