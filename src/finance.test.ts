import { describe, expect, it } from 'vitest';
import * as F from './finance';

const inv = (type: F.AssetType, trades: F.Trade[], price = 0, rate = 0): F.Investment => ({ id: 'i', name: 'x', type, currency: 'PEN', price, rate, coinId: '', trades, history: [] });

describe('finanzas', () => {
  it('calcula saldos con transferencias', () => {
    const d = F.emptyData();
    d.accounts.push({ id: 'b', name: 'BCP', type: 'Banco', initial: 100, color: '' });
    d.movements.push({ id: '1', type: 'transfer', amount: 30, categoryId: '', accountId: 'b', toId: 'efectivo', date: '2026-01-01', note: '' });
    expect([F.balance(d, 'b'), F.balance(d, 'efectivo'), F.cash(d)]).toEqual([70, 30, 100]);
  });
  it('usa costo promedio al vender', () => {
    const p = F.position(inv('Acción', [
      { id: '1', kind: 'buy', qty: 10, price: 10, date: '2026-01-01' },
      { id: '2', kind: 'buy', qty: 10, price: 20, date: '2026-01-02' },
      { id: '3', kind: 'sell', qty: 5, price: 30, date: '2026-01-03' },
    ], 20));
    expect(p).toMatchObject({ qty: 15, cost: 225, value: 300, gain: 75, realized: 75 });
  });
  it('un depósito a plazo rinde su tasa en un año', () => {
    expect(F.position(inv('Depósito a plazo', [{ id: '1', kind: 'buy', qty: 1, price: 1000, date: '2025-01-01' }], 0, 7), '2026-01-01').value).toBe(1070);
  });
  it('las cuotas no se saltan meses cortos', () => expect(F.addMonths('2026-01-31', 1)).toBe('2026-02-28'));
  it('interpreta texto', () => expect(F.parseEntry('gasté 15,50 en taxi', F.emptyData())).toMatchObject({ type: 'expense', amount: 15.5, categoryId: 'pasaje' }));
  it('importa el respaldo antiguo conservando el saldo', () => {
    const d = F.importBackup({ app: 'Finanzas Mil', accounts: [{ id: 'a', name: 'BCP', type: 'Banco', balance: 80 }], movements: [{ type: 'expense', amount: 20, accountOriginId: 'a', date: '2026-02-01T12:00:00Z' }] });
    expect([d.accounts[0].initial, F.balance(d, 'a')]).toEqual([100, 80]);
  });
  it('rechaza archivos ajenos y neutraliza fórmulas en CSV', () => {
    expect(() => F.importBackup({})).toThrow();
    const d = F.emptyData();
    d.movements.push({ id: '1', type: 'expense', amount: 1, categoryId: '', accountId: '', toId: '', date: '2026-01-01', note: '=HYPERLINK()' });
    expect(F.toCSV(d)).toContain(`"'=HYPERLINK()"`);
  });
});
