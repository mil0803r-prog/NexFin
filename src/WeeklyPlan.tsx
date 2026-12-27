// Gastos variables de la semana: se toca una categoría y solo se escribe el monto.
import { FormEvent, useState } from 'react';
import { inPeriod, money, round, uid, ymd } from './finance';
import { useStore } from './store';
import { Bar, Card } from './ui';
import { Icon, iconFor } from './icons';

export default function WeeklyPlan() {
  const { d, set, toast } = useStore();
  const [picked, setPicked] = useState('');
  const [amount, setAmount] = useState('');
  const [name, setName] = useState<string>();
  const budget = d.weeklyVariable ?? 0;
  const [draft, setDraft] = useState<string>();
  const week = inPeriod(d, 'week', ymd()).filter((m) => m.type === 'expense');
  const spent = (id: string) => round(week.filter((m) => m.categoryId === id).reduce((s, m) => s + m.amount, 0));
  const limit = (id: string) => round(d.planned.filter((p) => p.categoryId === id).reduce((s, p) => s + p.amount, 0));
  const assigned = round(d.planned.reduce((s, p) => s + p.amount, 0)), left = round(budget - assigned);
  const categories = d.categories.filter((c) => c.id !== 'sueldo');
  const current = categories.find((c) => c.id === picked);

  const pick = (id: string) => { setName(undefined); setPicked(id === picked ? '' : id); setAmount(limit(id) ? String(limit(id)) : ''); };
  const put = (value: number) => {
    if (!current) return;
    set((s) => {
      const others = s.planned.filter((p) => p.categoryId !== current.id);
      return { ...s, planned: value > 0 ? [...others, { id: uid(), name: current.name, amount: value, categoryId: current.id }] : others };
    });
    toast(value > 0 ? `✓ ${current.name}: ${money(value)} por semana` : `${current.name} quitado`);
    setPicked('');
  };
  const save = (e: FormEvent) => { e.preventDefault(); const value = round(Number(amount)); if (value > 0) put(value); };
  const saveBudget = (e: FormEvent) => { e.preventDefault(); set((s) => ({ ...s, weeklyVariable: Math.max(0, round(Number(draft))) })); setDraft(undefined); };
  const create = (e: FormEvent) => {
    e.preventDefault();
    const text = name!.trim();
    if (!text) return;
    const found = d.categories.find((c) => c.name.toLowerCase() === text.toLowerCase());
    const id = found?.id ?? uid();
    if (!found) set((s) => ({ ...s, categories: [...s.categories, { id, name: text, icon: '' }] }));
    setName(undefined); setPicked(id); setAmount('');
  };

  return (
    <Card title="Gastos variables de la semana" sub="Toca una categoría y pon el monto">
      {draft !== undefined || !budget ? (
        <form className="week-form" onSubmit={saveBudget}>
          <label>¿Cuánto tienes para esta semana?<input type="number" inputMode="decimal" step="0.01" min={0} placeholder="200" value={draft ?? ''} onChange={(e) => setDraft(e.target.value)} /></label>
          <button type="submit" disabled={!draft}>Guardar</button>
        </form>
      ) : (
        <div className="week-total">
          <div><small>Para la semana</small><button type="button" className="link" onClick={() => setDraft(String(budget))}>{money(budget)} <Icon name="edit" size={16} /></button></div>
          <div><small>Repartido</small><b>{money(assigned)}</b></div>
          <div><small>{left < 0 ? 'Te pasaste' : 'Te queda'}</small><b className={left < 0 ? 'down' : 'up'}>{money(Math.abs(left))}</b></div>
        </div>
      )}
      {budget > 0 && <Bar value={(assigned / budget) * 100} over={left < 0} />}

      <div className="cat-grid">
        {categories.map((c) => (
          <button key={c.id} type="button" aria-pressed={c.id === picked} className={limit(c.id) ? 'has' : ''} onClick={() => pick(c.id)}>
            <Icon name={iconFor(c.name)} /><span>{c.name}</span>{limit(c.id) > 0 && <b>{money(limit(c.id))}</b>}
          </button>
        ))}
        <button type="button" onClick={() => { setPicked(''); setName(''); }}><Icon name="plus" /><span>Nueva</span></button>
      </div>

      {name !== undefined && <form className="week-form" onSubmit={create}>
        <label>Nombre de la categoría<input autoFocus maxLength={30} value={name} onChange={(e) => setName(e.target.value)} /></label>
        <button type="submit">Crear</button>
      </form>}
      {current && <form className="week-pick" onSubmit={save}>
        <label>{current.name}: monto por semana (S/)<input key={current.id} autoFocus type="number" inputMode="decimal" step="0.01" min={0} placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
        <div className="row wrap">
          {[10, 20, 50].map((v) => <button key={v} type="button" className="ghost" onClick={() => put(v)}>S/ {v}</button>)}
          {left > 0 && <button type="button" className="ghost" onClick={() => put(round(limit(current.id) + left))}>Todo lo que queda</button>}
        </div>
        <div className="row">
          <button type="submit" className="grow" disabled={!(Number(amount) > 0)}>Guardar</button>
          {limit(current.id) > 0 && <button type="button" className="ghost" onClick={() => put(0)}>Quitar</button>}
        </div>
      </form>}

      {d.planned.length > 0 && <div className="week-list">
        {categories.filter((c) => limit(c.id) > 0).map((c) => (
          <button key={c.id} type="button" className="meter" onClick={() => pick(c.id)}>
            <div><b>{c.name}</b><span>gastado {money(spent(c.id))} de {money(limit(c.id))}</span></div>
            <Bar value={(spent(c.id) / limit(c.id)) * 100} over={spent(c.id) > limit(c.id)} />
          </button>
        ))}
      </div>}
    </Card>
  );
}
