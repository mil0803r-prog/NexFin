import { useState } from 'react';
import { addMonths, byCategory, inMonth, loanInfo, money, sumType, ymd } from '../finance';
import { useStore } from '../store';
import { Card, Donut, Line } from '../ui';
import { MovementList, MovementSheet } from './Movements';

const monthName = (m: string) => new Date(`${m}-15`).toLocaleDateString('es-PE', { month: 'long', year: 'numeric' });
const useMonth = () => {
  const [m, setM] = useState(ymd().slice(0, 7));
  const nav = (
    <div className="row between"><button className="ghost" aria-label="Mes anterior" onClick={() => setM(addMonths(`${m}-01`, -1).slice(0, 7))}>‹</button><b className="cap">{monthName(m)}</b><button className="ghost" aria-label="Mes siguiente" onClick={() => setM(addMonths(`${m}-01`, 1).slice(0, 7))}>›</button></div>
  );
  return [m, nav] as const;
};

export function Calendar() {
  const { d } = useStore();
  const [month, nav] = useMonth();
  const [day, setDay] = useState(ymd());
  const [adding, setAdding] = useState(false);
  const [y, m] = month.split('-').map(Number);
  const blanks = (new Date(y, m - 1, 1).getDay() + 6) % 7, days = new Date(y, m, 0).getDate();
  const due = (date: string) => [
    ...d.fixed.filter((f) => Math.min(f.day, days) === Number(date.slice(8))).map((f) => `${f.name} ${money(f.amount)}`),
    ...d.loans.flatMap((l) => loanInfo(l).schedule.filter((c) => !c.paid && c.date === date).map((c) => `${l.lender}: cuota ${money(c.amount)}`)),
  ];
  return (
    <>
      <Card>
        {nav}
        <div className="cal">
          {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((x, i) => <small key={i}>{x}</small>)}
          {Array.from({ length: blanks }, (_, i) => <span key={`b${i}`} />)}
          {Array.from({ length: days }, (_, i) => {
            const date = `${month}-${String(i + 1).padStart(2, '0')}`, ms = d.movements.filter((x) => x.date === date);
            return (
              <button key={date} className={`ghost ${date === day ? 'sel' : ''}`} onClick={() => setDay(date)}>
                {i + 1}
                <i>{ms.some((x) => x.type === 'income') && <em className="dot up" />}{ms.some((x) => x.type === 'expense') && <em className="dot down" />}{due(date).length > 0 && <em className="dot due" />}</i>
              </button>
            );
          })}
        </div>
      </Card>
      <Card title={day} action={<button onClick={() => setAdding(true)}>+ Registrar</button>}>
        {due(day).map((t) => <p key={t}>Vence: {t}</p>)}
        <MovementList items={d.movements.filter((x) => x.date === day)} />
      </Card>
      {adding && <MovementSheet date={day} onClose={() => setAdding(false)} />}
    </>
  );
}

export function Stats() {
  const { d } = useStore();
  const [month, nav] = useMonth();
  const prev = addMonths(`${month}-01`, -1).slice(0, 7);
  const ms = inMonth(d, month), income = sumType(ms, 'income'), expense = sumType(ms, 'expense'), before = sumType(inMonth(d, prev), 'expense');
  const cats = byCategory(d, ms);
  const rate = income ? Math.round(((income - expense) / income) * 100) : 0;
  const six = Array.from({ length: 6 }, (_, i) => sumType(inMonth(d, addMonths(`${month}-01`, i - 5).slice(0, 7)), 'expense'));
  return (
    <>
      <Card className="wide">{nav}
        <div className="stats"><span>Ingresos<b className="up">{money(income)}</b></span><span>Gastos<b className="down">{money(expense)}</b></span><span>Balance<b>{money(income - expense)}</b></span><span>Ahorro<b>{rate}%</b></span></div>
      </Card>
      <Card title="Gastos por categoría"><Donut items={cats} /></Card>
      <Card title="Gastos · últimos 6 meses"><Line points={six} /><p className="muted">{six.map((v) => money(v)).join(' · ')}</p></Card>
      <Card className="wide" title="Informe mensual" action={<button className="ghost" onClick={() => print()}>Imprimir / PDF</button>}>
        <p>{cats.length ? `Tu mayor gasto fue ${cats[0].label} (${money(cats[0].value)}).` : 'Aún no hay gastos este mes.'} {before > 0 && `Gastaste ${Math.abs(Math.round(((expense - before) / before) * 100))}% ${expense > before ? 'más' : 'menos'} que el mes anterior.`}</p>
        <p>{income === 0 ? 'Registra tus ingresos para calcular tu tasa de ahorro.' : rate >= 20 ? 'Buen ritmo de ahorro: considera invertir una parte.' : 'Intenta ahorrar al menos el 20% de tus ingresos.'}</p>
      </Card>
    </>
  );
}
