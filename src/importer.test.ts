import { describe, expect, it } from 'vitest';
import { balance, emptyData, toCSV } from './finance';
import { applyRows, autoMapping, buildRows, guessMapping, jsonTable, parseAmount, parseDate, parseDelimited, sections, importSelected, toTable } from './importer';

const read = (csv: string) => { const t = toTable(parseDelimited(csv)); return buildRows(t, guessMapping(t.headers)); };

describe('importar de otras apps', () => {
  it('entiende montos y fechas habituales', () => {
    expect(['S/ 1,234.56', '1.234,56', '15,5', '(20.00)', '1,500', '-3.5', 'abc'].map(parseAmount)).toEqual([1234.56, 1234.56, 15.5, -20, 1500, -3.5, null]);
    expect(['2026-03-05', '05/03/2026', '5-mar-26', '31/02/2026'].map((v) => parseDate(v))).toEqual(['2026-03-05', '2026-03-05', '2026-03-05', null]);
  });
  it('lee un extracto con texto antes y columnas de cargo y abono', () => {
    const { rows, skipped } = read('Mi banco;;;\nFecha;Descripción;Cargo;Abono\n01/12/2026;Luz;80,50;\n02/12/2026;Sueldo;;2.500,00\nTotal;;80,50;2.500,00');
    expect(rows.map((r) => [r.type, r.amount, r.note])).toEqual([['expense', 80.5, 'Luz'], ['income', 2500, 'Sueldo']]);
    expect(skipped).toBe(1);
  });
  it('usa el signo, el orden mes/día y los JSON de listas', () => {
    expect(read('date,amount,description\n12/25/2026,-10,Taxi\n12/26/2026,40,Venta').rows.map((r) => [r.date, r.type])).toEqual([['2026-12-25', 'expense'], ['2026-12-26', 'income']]);
    const t = jsonTable({ transactions: [{ date: '2026-01-02', amount: 9, type: 'gasto', title: 'Pan' }] });
    expect(buildRows(t, guessMapping(t.headers)).rows[0]).toMatchObject({ type: 'expense', amount: 9, note: 'Pan' });
  });
  it('funciona sin títulos o sin columna de fecha', () => {
    const bare = toTable(parseDelimited('Pan;3,50\nTaxi;12\nTotal;15,50'));
    expect(buildRows(bare, autoMapping(bare), '2026-05-05').rows.map((r) => [r.note, r.amount, r.date])).toEqual([['Pan', 3.5, '2026-05-05'], ['Taxi', 12, '2026-05-05']]);
  });
  it('no duplica, crea cuentas y categorías, y puede conservar el saldo', () => {
    const { rows } = read('Fecha,Monto,Tipo,Categoria,Cuenta,Nota\n2026-01-01,5,gasto,Mascotas,Yape,pan\n2026-01-01,5,gasto,Mascotas,Yape,pan');
    const first = applyRows(emptyData(), rows, 'efectivo', true);
    const yape = first.data.accounts.find((a) => a.name === 'Yape')!;
    expect([first.added, balance(first.data, yape.id), first.data.categories.some((c) => c.name === 'Mascotas')]).toEqual([2, 0, true]);
    expect(applyRows(first.data, rows, 'efectivo', false)).toMatchObject({ added: 0, repeated: 2 });
    expect(applyRows(first.data, read(toCSV(first.data)).rows, 'efectivo', false).added).toBe(0);
  });
  it('importa solo las secciones marcadas', () => {
    const file = emptyData();
    file.accounts.push({ id: 'b', name: 'BCP', type: 'Banco', initial: 100, color: '' });
    file.movements = [{ id: 'm', type: 'expense', amount: 30, categoryId: 'comida', accountId: 'b', toId: '', date: '2026-01-01', note: 'x' }];
    file.goals = [{ id: 'g', name: 'Viaje', target: 500, current: 0, deadline: '', priority: 'media' }];
    expect(sections({ backup: file }).map((s) => s.id)).toEqual(['movements', 'accounts', 'categories', 'goals']);
    const goals = importSelected(emptyData(), { backup: file }, new Set(['goals'])).data;
    expect([goals.goals.length, goals.movements.length, goals.accounts.length]).toEqual([1, 0, 1]);
    const acc = importSelected(emptyData(), { backup: file }, new Set(['accounts'])).data;
    expect([balance(acc, 'b'), acc.movements.length]).toEqual([70, 0]);
    const all = importSelected(emptyData(), { backup: file }, new Set(['accounts', 'movements', 'goals']));
    expect([balance(all.data, 'b'), all.data.movements.length]).toEqual([70, 1]);
    expect(importSelected(all.data, { backup: file }, new Set(['accounts', 'movements', 'goals'])).added).toBe(0);
    const only = importSelected(emptyData(), { backup: file }, new Set(['movements'])).data;
    expect([only.accounts.length, balance(only, 'efectivo'), only.movements.length]).toEqual([1, 0, 1]);
  });
});
