import { Icon } from '../icons';
import { useState } from 'react';
import { Loan, debt, fmtDate, loanInfo, money, round, uid, ymd } from '../finance';
import { addMovement, upsert, useStore } from '../store';
import { Amount, Bar, Card, Empty, Sheet } from '../ui';

export default function Loans() {
  const { d, set, toast } = useStore();
  const [sheet, setSheet] = useState<{ kind: 'bank' | 'friend' | 'pay'; loan?: Loan }>();
  const accounts: [string, string][] = [...d.accounts.map((a) => [a.id, a.name] as [string, string]), ['', 'No mover ninguna cuenta']];

  const pay = (l: Loan, amount: number, accountId: string) => {
    set((s) => {
      const next = l.kind === 'bank' ? { ...l, paidInstallments: l.paidInstallments + 1 } : { ...l, repaid: round(l.repaid + amount) };
      const out = { ...s, loans: upsert(s.loans, next) };
      return accountId ? addMovement(out, { type: 'expense', amount, categoryId: 'otros', accountId, toId: '', date: ymd(), note: `Pago préstamo: ${l.lender}` }) : out;
    });
    toast('✓ Pago registrado');
  };

  return (
    <>
      <section className="hero"><small>Deuda pendiente</small><p className="big"><Amount value={debt(d)} /></p>
        <div className="row"><button onClick={() => setSheet({ kind: 'bank' })}>+ Préstamo bancario</button><button className="ghost" onClick={() => setSheet({ kind: 'friend' })}>+ Préstamo 0%</button></div>
      </section>
      {!d.loans.length && <Card><Empty icon="bank" title="Sin préstamos">Registra créditos bancarios o dinero prestado sin interés.</Empty></Card>}
      <div className="cards">
      {d.loans.map((l) => {
        const i = loanInfo(l), next = i.schedule.find((c) => !c.paid);
        return (
          <Card key={l.id} title={l.lender} action={<span className="tag">{l.kind === 'bank' ? `${l.paidInstallments}/${l.months} cuotas` : '0% interés'}</span>}>
            <Bar value={(i.paid / (i.total || 1)) * 100} />
            <div className="tiles"><div className="tile"><small>Pagado</small><b className="up">{money(i.paid)}</b></div><div className="tile"><small>Falta</small><b>{money(i.pending)}</b></div><div className="tile"><small>Interés</small><b>{money(i.interest)}</b></div></div>
            {l.note && <p className="muted">{l.note}</p>}
            {next && <p className="muted">Próxima cuota: {fmtDate(next.date)} {next.date < ymd() && <b className="down">(vencida)</b>}</p>}
            {i.schedule.length > 0 && <details><summary>Cronograma</summary><ul className="plain">{i.schedule.map((c) => <li key={c.n}><div><b>Cuota {c.n}</b><small>{fmtDate(c.date)}</small></div><strong>{money(c.amount)}</strong><span className={c.paid ? 'up' : 'muted'}>{c.paid ? 'Pagada' : 'Pendiente'}</span></li>)}</ul></details>}
            <div className="row between">
              {i.pending > 0 ? <button onClick={() => setSheet({ kind: 'pay', loan: l })}>{l.kind === 'bank' ? 'Pagar cuota' : 'Abonar'}</button> : <b className="up">✓ Saldado</b>}
              <button className="icon" aria-label="Eliminar préstamo" onClick={() => confirm('¿Eliminar este préstamo?') && set((s) => ({ ...s, loans: s.loans.filter((x) => x.id !== l.id) }))}><Icon name="trash" /></button>
            </div>
          </Card>
        );
      })}
      </div>
      {sheet?.kind === 'bank' && (
        <Sheet title="Préstamo bancario" onClose={() => setSheet(undefined)}
          fields={[
            { name: 'lender', label: 'Banco o entidad', type: 'select', options: ['BCP', 'BBVA', 'Interbank', 'Scotiabank', 'Banco de la Nación', 'Mibanco', 'Caja Cusco', 'Caja Huancayo', 'Crédito Los Andes', 'Banco Falabella', 'Banco Ripley', 'BanBif', 'Yape Créditos', 'Otra entidad'].map((b) => [b, b]) },
            { name: 'note', label: 'Referencia / nombre (opcional)', optional: true },
            { name: 'principal', label: 'Monto prestado (S/)', type: 'number' },
            { name: 'months', label: 'Plazo en meses', type: 'number', value: 12 },
            { name: 'fee', label: 'Cuota mensual fija (S/)', type: 'number' },
            { name: 'start', label: 'Fecha del primer pago', type: 'date', value: ymd() },
          ]}
          onSave={(v) => set((s) => ({ ...s, loans: [...s.loans, { id: uid(), kind: 'bank', lender: v.lender, note: v.note, principal: Number(v.principal), months: Math.min(600, Math.max(1, Math.round(Number(v.months)))), fee: Number(v.fee), start: v.start, paidInstallments: 0, repaid: 0 }] }))} />
      )}
      {sheet?.kind === 'friend' && (
        <Sheet title="Préstamo sin interés" onClose={() => setSheet(undefined)}
          fields={[{ name: 'lender', label: '¿Quién te prestó?' }, { name: 'principal', label: 'Monto (S/)', type: 'number' }, { name: 'note', label: 'Motivo (opcional)', optional: true }]}
          onSave={(v) => set((s) => ({ ...s, loans: [...s.loans, { id: uid(), kind: 'friend', lender: v.lender, note: v.note, principal: Number(v.principal), months: 0, fee: 0, start: ymd(), paidInstallments: 0, repaid: 0 }] }))} />
      )}
      {sheet?.kind === 'pay' && sheet.loan && (
        <Sheet title={`Pagar a ${sheet.loan.lender}`} submit="Confirmar" onClose={() => setSheet(undefined)}
          fields={[
            ...(sheet.loan.kind === 'friend' ? [{ name: 'amount', label: 'Monto (S/)', type: 'number' as const, value: loanInfo(sheet.loan).pending }] : []),
            { name: 'accountId', label: 'Pagar desde', type: 'select', options: accounts },
          ]}
          onSave={(v) => { const l = sheet.loan!; const amount = l.kind === 'bank' ? l.fee : Math.min(Number(v.amount), loanInfo(l).pending); if (amount > 0) pay(l, amount, v.accountId); }} />
      )}
    </>
  );
}
