import { Icon } from '../icons';
import { CSSProperties, useState } from 'react';
import { Loan, fmtDate, loanHistory, loanInfo, money, round, setInstallments, undoRepayment, uid, ymd } from '../finance';
import { addMovement, upsert, useStore } from '../store';
import { Amount, Bar, Card, Empty, Sheet } from '../ui';

const COLORS: [string, string][] = [['#ea580c', 'Naranja'], ['#2563eb', 'Azul'], ['#15803d', 'Verde'], ['#7c3aed', 'Morado'], ['#dc2626', 'Rojo'], ['#0f766e', 'Turquesa'], ['#db2777', 'Rosado'], ['#1f2937', 'Negro']];

export default function Loans() {
  const { d, set, toast } = useStore();
  const [sheet, setSheet] = useState<{ kind: 'bank' | 'friend' | 'pay'; loan?: Loan }>();
  const [tab, setTab] = useState<'all' | 'bank' | 'friend'>('all');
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

  const shown = d.loans.filter((l) => tab === 'all' || l.kind === tab);
  const sum = (key: 'total' | 'paid' | 'pending' | 'interest' | 'interestPaid' | 'interestPending') => round(shown.reduce((s, l) => s + loanInfo(l)[key], 0));
  const total = sum('total'), paid = sum('paid');
  const tabs = [['all', 'Todos'], ['bank', 'Banco'], ['friend', 'Personales']] as const;

  return (
    <>
      <div className="segment" role="radiogroup" aria-label="Tipo de préstamo">
        {tabs.map(([key, label]) => <button key={key} type="button" role="radio" aria-checked={tab === key} onClick={() => setTab(key)}>{label}</button>)}
      </div>
      <section className="hero">
        <small>Falta pagar</small><p className="big"><Amount value={sum('pending')} /></p>
        <Bar value={(paid / (total || 1)) * 100} />
        <small>{total ? `Pagaste ${Math.round((paid / total) * 100)}% de ${money(total)}` : 'Sin préstamos en esta lista'}</small>
      </section>
      <div className="tiles four">
        <div className="tile tint"><small>Ya pagué</small><b className="up">{money(paid)}</b></div>
        <div className="tile"><small>Interés total</small><b>{money(sum('interest'))}</b></div>
        <div className="tile"><small>Interés ya pagado</small><b>{money(sum('interestPaid'))}</b></div>
        <div className="tile"><small>Interés por pagar</small><b>{money(sum('interestPending'))}</b></div>
      </div>
      <div className="row wrap">
        <button className="grow" onClick={() => setSheet({ kind: 'bank' })}>+ Préstamo de banco</button>
        <button className="grow ghost" onClick={() => setSheet({ kind: 'friend' })}>+ Préstamo personal</button>
      </div>
      {!shown.length && <Card><Empty icon="bank" title="Sin préstamos">Registra créditos de banco o dinero que te prestó alguien.</Empty></Card>}
      <div className="cards">
      {shown.map((l) => {
        const i = loanInfo(l), next = i.schedule.find((c) => !c.paid), history = loanHistory(l);
        const color = l.color ?? COLORS[0][0];
        return (
          <div key={l.id} className="loan" style={{ '--brand': color, '--accent': color, '--ink': color, '--tint': `${color}14` } as CSSProperties}>
          <Card title={l.lender} sub={l.kind === 'bank' ? `Banco · ${l.paidInstallments} de ${l.months} cuotas` : 'Personal'} action={<span className="tag">{money(l.principal)}</span>}>
            <Bar value={(i.paid / (i.total || 1)) * 100} />
            <div className="tiles"><div className="tile"><small>Pagado</small><b className="up">{money(i.paid)}</b></div><div className="tile"><small>Falta</small><b>{money(i.pending)}</b></div><div className="tile"><small>Interés</small><b>{money(i.interest)}</b></div></div>
            {i.interest > 0 && <p className="muted">Interés pagado {money(i.interestPaid)} · por pagar {money(i.interestPending)} · total a devolver {money(i.total)}</p>}
            {l.note && <p className="muted">{l.note}</p>}
            {next && <p className="muted">Próxima cuota: {fmtDate(next.date)} {next.date < ymd() && <b className="down">(vencida)</b>}</p>}
            <details><summary>Historial de pagos ({history.done.length})</summary>
              <ul className="plain">
                {history.done.map((p) => <li key={p.id}><div><b>{fmtDate(p.date)}</b><small>{p.n ? `Cuota ${p.n}` : 'Abono'}</small></div><strong>{money(p.amount)}</strong></li>)}
                {history.earlier > 0 && <li><div><b>Antes de anotarlo</b><small>Sin fecha registrada</small></div><strong>{money(history.earlier)}</strong></li>}
                <li><div><b>Monto prestado</b><small>{l.kind === 'bank' ? 'Primer pago: ' : 'Recibido el '}{fmtDate(l.start)}</small></div><strong>{money(l.principal)}</strong></li>
              </ul>
              {l.kind === 'friend' && history.done.length > 0 && <button className="ghost" onClick={() => confirm('¿Anular el último abono?') && set((s) => undoRepayment(s, l.id))}>Anular último abono</button>}
            </details>
            {i.schedule.length > 0 && <details><summary>Cuotas (toca para marcar o quitar)</summary>
              <label>Fecha del primer pago<input type="date" value={l.start} onChange={(e) => e.target.value && set((s) => ({ ...s, loans: upsert(s.loans, { ...l, start: e.target.value }) }))} /></label>
              <ul className="plain">{i.schedule.map((c) => <li key={c.n}><button type="button" className="cuota" aria-pressed={c.paid} onClick={() => toggle(l, c.n)}><i>{c.paid && <Icon name="check" size={16} />}</i><span><b>Cuota {c.n}</b><small>{fmtDate(c.date)} · interés {money(c.interest)}</small></span><strong>{money(c.amount)}</strong></button></li>)}</ul></details>}
            <div className="swatches" role="radiogroup" aria-label={`Color de ${l.lender}`}>
              {COLORS.map(([value, name]) => <button key={value} type="button" role="radio" aria-checked={color === value} aria-label={name} style={{ background: value }} onClick={() => set((s) => ({ ...s, loans: upsert(s.loans, { ...l, color: value }) }))} />)}
            </div>
            <div className="row between">
              {i.pending > 0 ? <button onClick={() => setSheet({ kind: 'pay', loan: l })}>{l.kind === 'bank' ? 'Pagar cuota' : 'Abonar'}</button> : <b className="up">✓ Saldado</b>}
              <button className="icon" aria-label="Eliminar préstamo" onClick={() => confirm('¿Eliminar este préstamo y su historial?') && set((s) => ({ ...s, loans: s.loans.filter((x) => x.id !== l.id) }))}><Icon name="trash" /></button>
            </div>
          </Card>
          </div>
        );
      })}
      </div>
      {shown.some((l) => l.kind === 'bank') && <p className="muted">El reparto del interés por cuota es una estimación; tu banco puede incluir seguros y comisiones.</p>}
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
          onSave={(v) => set((s) => ({ ...s, loans: [...s.loans, { id: uid(), kind: 'bank', lender: v.lender, note: v.note, principal: Number(v.principal), months: Math.min(600, Math.max(1, Math.round(Number(v.months)))), fee: Number(v.fee), start: v.start, paidInstallments: Math.min(Math.max(0, Math.round(Number(v.paid))), Math.min(600, Math.max(1, Math.round(Number(v.months))))), repaid: 0 }] }))} />
      )}
      {sheet?.kind === 'friend' && (
        <Sheet title="Préstamo personal" onClose={() => setSheet(undefined)}
          fields={[{ name: 'lender', label: '¿Quién te prestó?' }, { name: 'principal', label: 'Monto (S/)', type: 'number' }, { name: 'total', label: 'Total a devolver (vacío si no hay interés)', type: 'number', optional: true }, { name: 'start', label: 'Fecha del préstamo', type: 'date', value: ymd() }, { name: 'repaid', label: 'Lo que ya devolviste (S/)', type: 'number', value: 0 }, { name: 'note', label: 'Motivo (opcional)', optional: true }]}
          onSave={(v) => set((s) => ({ ...s, loans: [...s.loans, { id: uid(), kind: 'friend', lender: v.lender, note: v.note, principal: Number(v.principal), months: 0, fee: 0, start: v.start, paidInstallments: 0, total: Math.max(Number(v.total) || 0, Number(v.principal)), repaid: Math.min(Math.max(0, Number(v.repaid)), Math.max(Number(v.total) || 0, Number(v.principal))) }] }))} />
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
