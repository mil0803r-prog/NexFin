import { describe, expect, it } from 'vitest';
import { Loan, balance, emptyData, inPeriod, loanHistory, loanInfo, setInstallments, undoRepayment } from './finance';

const bank: Loan = { id: 'b', kind: 'bank', lender: 'BCP', principal: 1000, months: 12, fee: 100, start: '2026-01-15', paidInstallments: 2, repaid: 0, note: '', payments: [{ id: 'p', date: '2026-02-15', amount: 100 }] };

describe('préstamos', () => {
  it('reparte el interés entre lo pagado y lo pendiente', () => {
    const i = loanInfo(bank);
    expect([i.total, i.paid, i.pending, i.interest]).toEqual([1200, 200, 1000, 200]);
    expect(i.interestPaid + i.interestPending).toBeCloseTo(200);
    expect(i.schedule.reduce((s, c) => s + c.interest, 0)).toBeCloseTo(200);
  });
  it('reparte el interés parejo, como la app anterior', () => {
    const i = loanInfo({ ...bank, principal: 2500, months: 18, fee: 167, paidInstallments: 12 });
    expect([i.schedule[0].capital, i.schedule[0].interest, i.paid, i.interestPaid]).toEqual([138.89, 28.11, 2004, 337.32]);
  });
  it('personal con y sin interés', () => {
    const p: Loan = { ...bank, kind: 'friend', principal: 500, total: 600, repaid: 300, payments: [] };
    expect(loanInfo(p)).toMatchObject({ pending: 300, interest: 100, interestPaid: 50 });
    expect(loanInfo({ ...p, total: undefined })).toMatchObject({ pending: 200, interest: 0 });
  });
  it('el historial lista cada cuota pagada desde la primera', () => {
    expect(loanHistory(bank).done.map((p) => [p.n, p.date])).toEqual([[2, '2026-02-15'], [1, '2026-01-15']]);
  });
  it('marca y quita cuotas, devolviendo el gasto a la cuenta', () => {
    const d = { ...emptyData(), loans: [bank], movements: [{ id: 'm', type: 'expense' as const, amount: 100, categoryId: 'otros', accountId: 'efectivo', toId: '', date: '2026-02-15', note: 'Pago préstamo: BCP' }] };
    const more = setInstallments(d, 'b', 4, '2026-12-25');
    expect(more.loans[0].paidInstallments).toBe(4);
    expect(loanHistory(more.loans[0]).done[0]).toMatchObject({ n: 4, date: '2026-04-15' });
    expect(balance(more, 'efectivo')).toBe(-100);
    const none = setInstallments(more, 'b', 0);
    expect([none.loans[0].paidInstallments, none.loans[0].payments, balance(none, 'efectivo')]).toEqual([0, [], 0]);
  });
  it('anula el último abono personal', () => {
    const l: Loan = { ...bank, kind: 'friend', repaid: 300, payments: [{ id: 'a', date: '2026-03-01', amount: 100, movementId: '' }] };
    expect(undoRepayment({ ...emptyData(), loans: [l] }, 'b').loans[0]).toMatchObject({ repaid: 200, payments: [] });
  });
});

describe('filtro de inicio', () => {
  it('separa hoy, la semana desde el lunes y el mes', () => {
    const m = (date: string) => ({ id: date, type: 'expense' as const, amount: 1, categoryId: 'otros', accountId: 'efectivo', toId: '', date, note: '' });
    const d = { ...emptyData(), movements: ['2026-12-27', '2026-12-21', '2026-12-20', '2026-11-30', '2026-12-28'].map(m) };
    // 27/12/2026 es domingo: la semana empezó el lunes 21.
    expect(inPeriod(d, 'day', '2026-12-27')).toHaveLength(1);
    expect(inPeriod(d, 'week', '2026-12-27')).toHaveLength(2);
    expect(inPeriod(d, 'month', '2026-12-27')).toHaveLength(3);
  });
});
