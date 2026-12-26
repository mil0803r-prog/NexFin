import { Icon } from '../icons';
import { CSSProperties, Fragment, useState } from 'react';
import { Loan, fmtDate, loanHistory, loanInfo, money, round, setInstallments, undoRepayment, uid, ymd } from '../finance';
import { addMovement, upsert, useStore } from '../store';
import { Amount, Bar, Card, Empty, Sheet } from '../ui';

const COLORS: [string, string][] = [['#ea580c', 'Naranja'], ['#2563eb', 'Azul'], ['#15803d', 'Verde'], ['#7c3aed', 'Morado'], ['#dc2626', 'Rojo'], ['#0f766e', 'Turquesa'], ['#db2777', 'Rosado'], ['#1f2937', 'Negro']];

const BANK_COLORS: Record<string, string> = { 'Caja Cusco': '#dc2626', 'Los Andes': '#15803d', 'Crédito Los Andes': '#15803d', Yape: '#7c3aed', 'Yape Créditos': '#7c3aed' };
const colorOf = (l: Loan) => l.color ?? BANK_COLORS[l.lender] ?? COLORS[0][0];
const tint = (color: string) => ({ '--brand': color, '--accent': color, '--ink': color, '--tint': `${color}14` }) as CSSProperties;

export default function Loans() {
  const { d, set, toast } = useStore();
  const [sheet, setSheet] = useState<{ kind: 'bank' | 'friend' | 'pay'; loan?: Loan }>();
  const [tab, setTab] = useState<'all' | 'bank' | 'friend'>('all');
  const [picked, setPicked] = useState('');
  const [editDate, setEditDate] = useState(false);
  const accounts: [string, string][] = [...d.accounts.map((a) => [a.id, a.name] as [string, string]), ['', 'No mover ninguna cuenta']];

  const pay = (l: Loan, amount: number, accountId: string, date: string) => {
    set((s) => {
      const movementId = accountId ? uid() : '';
      const payments = [...(l.payments ?? []), { id: uid(), date, amount, movementId, ...(l.kind === 'bank' ? { n: l.paidInstallments + 1 } : {}) }];
      const next = l.kind === 'bank' ? { ...l, payments, paidInstallments: l.paidInstallments + 1 } : { ...l, payments, repaid: round(l.repaid + amount) };
      const out = { ...s, loans: upsert(s.loans, next) };
      return accountId ? { ...out, movements: [{ id: movementId, type: 'expense' as const, amount, categoryId: 'otros', accountId, toId: '', date, note: `Pago préstamo: ${l.lender}` }, ...out.movements] } : out;
    });
    toast('✓ Pago registrado');
  };

  const toggle = (l: Loan, n: number) => {
    const paid = n <= l.paidInstallments, target = paid ? n - 1 : n, many = Math.abs(target - l.paidInstallments);
    if (paid && !confirm(many > 1 ? `¿Quitar el pago de las cuotas ${n} a ${l.paidInstallments}?` : `¿Quitar el pago de la cuota ${n}?`)) return;
    if (!paid && many > 1 && !confirm(`¿Marcar pagadas las cuotas ${l.paidInstallments + 1} a ${n}?`)) return;
    set((s) => setInstallments(s, l.id, target));
    toast(paid ? 'Pago quitado' : '✓ Marcada como pagada');
  };

  const loanCard = (l: Loan) => {
    const i = loanInfo(l), next = i.schedule.find((c) => !c.paid), history = loanHistory(l), bank = l.kind === 'bank';
    const color = colorOf(l), done = Math.round((i.paid / (i.total || 1)) * 100);
    const left = bank ? l.months - l.paidInstallments : 0;
    const patch = (change: Partial<Loan>) => set((s) => ({ ...s, loans: upsert(s.loans, { ...l, ...change }) }));
    return (
      <article className="card loan" style={tint(color)}>
        <header className="loan-head">
          <span className="badge"><Icon name={bank ? 'bank' : 'wallet'} size={24} /></span>
          <div>
            <h3>{l.lender}</h3>
            <span className="tag soft">{l.note || `${bank ? 'Crédito' : 'Préstamo personal'} ${money(l.principal)}`}</span>
            {bank && <span className="tag">{l.paidInstallments}/{l.months} cuotas</span>}
            <p>{bank ? 'Capital financiado' : 'Recibido'}: <b>{money(l.principal)}</b>{bank && <> · Plazo: <b>{l.months}</b> meses</>}</p>
          </div>
          <button className="icon" aria-label="Eliminar préstamo" onClick={() => confirm('¿Eliminar este préstamo y su historial?') && set((s) => ({ ...s, loans: s.loans.filter((x) => x.id !== l.id) }))}><Icon name="trash" /></button>
        </header>

        <section className="box done">
          <div className="box-top"><h4><Icon name="check" size={18} />Cuánto pagué</h4><span>{done}% pagado</span></div>
          <p className="sum">{money(i.paid)}</p>
          <small>{bank ? `${l.paidInstallments} de ${l.months} cuotas abonadas` : `${history.done.length} abonos registrados`}</small>
          <div className="split"><span>Capital: <b>{money(round(i.paid - i.interestPaid))}</b></span><span>Interés: <em>{money(i.interestPaid)}</em></span></div>
        </section>
        <section className="box todo">
          <div className="box-top"><h4><Icon name="calendar" size={18} />Cuánto falta</h4><span>{100 - done}% restante</span></div>
          <p className="sum">{money(i.pending)}</p>
          <small>{bank ? <>{left} cuotas pendientes<b>{money(l.fee)}/mes</b></> : i.pending > 0 ? 'Por devolver' : 'Saldado'}</small>
          <div className="split"><span>Capital: <b>{money(round(i.pending - i.interestPending))}</b></span><span>Interés: <em>{money(i.interestPending)}</em></span></div>
        </section>

        <div>
          <Bar value={done} />
          <div className="under"><span>Amortizado: <em>{done}%</em></span>{bank && <span>Cuota fija mensual: <b>{money(l.fee)}</b></span>}</div>
        </div>

        <section className="box">
          <div className="start"><Icon name="calendar" /><div><h4>{bank ? 'Inicio 1er pago' : 'Fecha del préstamo'}</h4><p>{fmtDate(l.start)}</p></div></div>
          {editDate
            ? <input type="date" aria-label="Nueva fecha" defaultValue={l.start} onChange={(e) => { if (e.target.value) { patch({ start: e.target.value }); } }} />
            : <button type="button" className="outline" onClick={() => setEditDate(true)}><Icon name="edit" size={18} />Personalizar fecha</button>}
          {editDate && <button type="button" className="outline" onClick={() => setEditDate(false)}>Listo</button>}
        </section>

        {next && <section className="box next">
          <div className="next-top">
            <span className="num">{next.n}</span>
            <div><h4>Próxima cuota: {next.n} de {l.months}</h4><p className={next.date < ymd() ? 'late' : ''}>{next.date < ymd() ? 'Venció' : 'Vence'}: {fmtDate(next.date)}</p></div>
            <div className="right"><b>{money(next.amount)}</b><small>Cap {money(next.capital)} + Int {money(next.interest)}</small></div>
          </div>
          <button type="button" className="big-action" onClick={() => toggle(l, next.n)}><Icon name="check" />Marcar cuota {next.n} como pagada ({money(next.amount)})</button>
          <button type="button" className="link" onClick={() => setSheet({ kind: 'pay', loan: l })}>Pagar descontando de una cuenta</button>
        </section>}
        {!bank && i.pending > 0 && <button type="button" className="big-action" onClick={() => setSheet({ kind: 'pay', loan: l })}><Icon name="check" />Abonar</button>}
        {i.pending <= 0 && <p className="saldado">✓ Préstamo saldado</p>}

        {bank && <details className="cronograma" open>
          <summary><Icon name="bank" size={18} /><span>Cronograma de cuotas ({l.months})</span><b>{l.paidInstallments} pagadas / {left} pendientes</b></summary>
          <ul>{i.schedule.map((c) => <li key={c.n}><button type="button" className="cuota" aria-pressed={c.paid} onClick={() => toggle(l, c.n)}>
            <i>{c.paid && <Icon name="check" size={16} />}</i>
            <span><strong>Cuota {String(c.n).padStart(2, '0')}</strong><time>{c.date.split('-').reverse().join('/')}</time>{c.paid && <mark>Pagada</mark>}<small>Cap {money(c.capital)} · Int {money(c.interest)}</small></span>
            <b>{money(c.amount)}</b>
          </button></li>)}</ul>
        </details>}

        <details><summary>Historial de pagos ({history.done.length})</summary>
          <ul className="plain">
            {history.done.map((p) => <li key={p.id}><div><b>{fmtDate(p.date)}</b><small>{p.n ? `Cuota ${p.n}` : 'Abono'}</small></div><strong>{money(p.amount)}</strong></li>)}
            {history.earlier > 0 && <li><div><b>Antes de anotarlo</b><small>Sin fecha registrada</small></div><strong>{money(history.earlier)}</strong></li>}
          </ul>
          {!bank && history.done.length > 0 && <button className="ghost" onClick={() => confirm('¿Anular el último abono?') && set((s) => undoRepayment(s, l.id))}>Anular último abono</button>}
        </details>

        <div className="swatches" role="radiogroup" aria-label={`Color de ${l.lender}`}>
          {COLORS.map(([value, name]) => <button key={value} type="button" role="radio" aria-checked={color === value} aria-label={name} style={{ background: value }} onClick={() => patch({ color: value })} />)}
        </div>
      </article>
    );
  };

  const shown = d.loans.filter((l) => tab === 'all' || l.kind === tab);
  const sum = (key: 'total' | 'paid' | 'pending' | 'interest' | 'interestPaid' | 'interestPending') => round(shown.reduce((s, l) => s + loanInfo(l)[key], 0));
  const total = sum('total'), paid = sum('paid');
  const tabs = [['all', 'Todos'], ['bank', 'Banco'], ['friend', 'Personales']] as const;
  const current = shown.find((l) => l.id === picked) ?? shown[0];
  const add = (loan: Loan) => { set((s) => ({ ...s, loans: [...s.loans, loan] })); setTab('all'); setPicked(loan.id); };

  return (
    <>
      <div className="segment" role="radiogroup" aria-label="Tipo de préstamo">
        {tabs.map(([key, label]) => <button key={key} type="button" role="radio" aria-checked={tab === key} onClick={() => setTab(key)}>{label}</button>)}
      </div>
      {shown.length > 0 && <Card title="Total" sub={shown.length === 1 ? '1 préstamo' : `${shown.length} préstamos`}>
        <Bar value={(paid / (total || 1)) * 100} />
        <div className="tiles two">
          <div className="tile"><small>Ya pagué</small><b>{money(paid)}</b></div>
          <div className="tile"><small>Falta pagar</small><b>{money(sum('pending'))}</b></div>
          <div className="tile"><small>Interés ya pagado</small><b>{money(sum('interestPaid'))}</b></div>
          <div className="tile"><small>Interés por pagar</small><b>{money(sum('interestPending'))}</b></div>
        </div>
      </Card>}
      <div className="row wrap">
        <button className="grow" onClick={() => setSheet({ kind: 'bank' })}>+ Préstamo de banco</button>
        <button className="grow ghost" onClick={() => setSheet({ kind: 'friend' })}>+ Préstamo personal</button>
      </div>
      {shown.length > 0 && <nav className="chips" aria-label="Elegir préstamo">
        {shown.map((l) => <button key={l.id} type="button" aria-pressed={l.id === current?.id} style={tint(colorOf(l))} onClick={() => { setPicked(l.id); setEditDate(false); }}><Icon name={l.kind === 'bank' ? 'bank' : 'wallet'} size={18} />{l.lender}</button>)}
      </nav>}
      {!shown.length && <Card><Empty icon="bank" title="Sin préstamos">Registra créditos de banco o dinero que te prestó alguien.</Empty></Card>}
      {current && <Fragment key={current.id}>{loanCard(current)}</Fragment>}
      {sheet?.kind === 'bank' && (
        <Sheet title="Préstamo de banco" onClose={() => setSheet(undefined)}
          fields={[
            { name: 'lender', label: 'Banco o entidad', type: 'select', options: ['Caja Cusco', 'Los Andes', 'Yape', 'BCP', 'BBVA', 'Interbank', 'Scotiabank', 'Banco de la Nación', 'Mibanco', 'Caja Huancayo', 'Banco Falabella', 'Banco Ripley', 'BanBif', 'Otra entidad'].map((b) => [b, b]) },
            { name: 'note', label: 'Referencia / nombre (opcional)', optional: true },
            { name: 'principal', label: 'Monto prestado (S/)', type: 'number' },
            { name: 'months', label: 'Plazo en meses', type: 'number', value: 12 },
            { name: 'fee', label: 'Cuota mensual fija (S/)', type: 'number' },
            { name: 'start', label: 'Fecha del primer pago', type: 'date', value: ymd() },
            { name: 'paid', label: 'Cuotas que ya pagaste', type: 'number', value: 0 },
          ]}
          onSave={(v) => add({ id: uid(), kind: 'bank', lender: v.lender, note: v.note, principal: Number(v.principal), months: Math.min(600, Math.max(1, Math.round(Number(v.months)))), fee: Number(v.fee), start: v.start, paidInstallments: Math.min(Math.max(0, Math.round(Number(v.paid))), Math.min(600, Math.max(1, Math.round(Number(v.months))))), repaid: 0 })} />
      )}
      {sheet?.kind === 'friend' && (
        <Sheet title="Préstamo personal" onClose={() => setSheet(undefined)}
          fields={[{ name: 'lender', label: '¿Quién te prestó?' }, { name: 'principal', label: 'Monto (S/)', type: 'number' }, { name: 'total', label: 'Total a devolver (vacío si no hay interés)', type: 'number', optional: true }, { name: 'start', label: 'Fecha del préstamo', type: 'date', value: ymd() }, { name: 'repaid', label: 'Lo que ya devolviste (S/)', type: 'number', value: 0 }, { name: 'note', label: 'Motivo (opcional)', optional: true }]}
          onSave={(v) => add({ id: uid(), kind: 'friend', lender: v.lender, note: v.note, principal: Number(v.principal), months: 0, fee: 0, start: v.start, paidInstallments: 0, total: Math.max(Number(v.total) || 0, Number(v.principal)), repaid: Math.min(Math.max(0, Number(v.repaid)), Math.max(Number(v.total) || 0, Number(v.principal))) })} />
      )}
      {sheet?.kind === 'pay' && sheet.loan && (
        <Sheet title={`Pagar a ${sheet.loan.lender}`} submit="Confirmar" onClose={() => setSheet(undefined)}
          fields={[
            ...(sheet.loan.kind === 'friend' ? [{ name: 'amount', label: 'Monto (S/)', type: 'number' as const, value: loanInfo(sheet.loan).pending }] : []),
            { name: 'accountId', label: 'Pagar desde', type: 'select', options: accounts },
            { name: 'date', label: 'Fecha del pago', type: 'date', value: [loanInfo(sheet.loan).schedule.find((c) => !c.paid)?.date ?? ymd(), ymd()].sort()[0] },
          ]}
          onSave={(v) => { const l = sheet.loan!; const amount = l.kind === 'bank' ? l.fee : Math.min(Number(v.amount), loanInfo(l).pending); if (amount > 0) pay(l, amount, v.accountId, v.date); }} />
      )}
    </>
  );
}
