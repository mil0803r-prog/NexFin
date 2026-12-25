import { describe, expect, it } from 'vitest';
import { Loan, loanHistory, loanInfo } from './finance';

const bank: Loan = { id: 'b', kind: 'bank', lender: 'BCP', principal: 1000, months: 12, fee: 100, start: '2026-01-15', paidInstallments: 2, repaid: 0, note: '', payments: [{ id: 'p', date: '2026-02-15', amount: 100 }] };

describe('préstamos', () => {
  it('reparte el interés entre lo pagado y lo pendiente', () => {
    const i = loanInfo(bank);
    expect([i.total, i.paid, i.pending, i.interest]).toEqual([1200, 200, 1000, 200]);
    expect(i.interestPaid + i.interestPending).toBeCloseTo(200);
    expect(i.schedule.reduce((s, c) => s + c.interest, 0)).toBeCloseTo(200);
    // En una cuota fija se paga más interés al principio.
    expect(i.schedule[0].interest).toBeGreaterThan(i.schedule[11].interest);
  });
  it('personal con y sin interés', () => {
    const p: Loan = { ...bank, kind: 'friend', principal: 500, total: 600, repaid: 300, payments: [] };
    expect(loanInfo(p)).toMatchObject({ pending: 300, interest: 100, interestPaid: 50 });
    expect(loanInfo({ ...p, total: undefined })).toMatchObject({ pending: 200, interest: 0 });
  });
  it('el historial separa lo pagado antes de anotarlo', () => {
    expect(loanHistory(bank)).toMatchObject({ earlier: 100 });
  });
});
