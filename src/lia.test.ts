import { describe, expect, it } from 'vitest';
import { emptyData } from './finance';
import { instructions, localAnswer } from './lia';

const d = {
  ...emptyData(), geminiKey: 'clave-secreta',
  movements: [{ id: '1', type: 'expense' as const, amount: 15, categoryId: 'comida', accountId: 'efectivo', toId: '', date: '2026-12-24', note: 'menú' }],
  loans: [{ id: 'l', kind: 'bank' as const, lender: 'BCP', principal: 1000, months: 12, fee: 100, start: '2026-12-01', paidInstallments: 2, repaid: 0, note: '' }],
};
const ask = (q: string) => localAnswer(q, d, '2026-12-25');

describe('LIA', () => {
  it('responde con los datos', () => {
    expect(ask('¿Cuánto debo?')).toContain('BCP');
    expect(ask('¿cuánto gasté ayer?')).toContain('15');
    expect(ask('¿Cuánto gasté en comida este mes?')).toContain('en Comida');
    expect(ask('¿En qué gasto más?')).toContain('Comida');
    expect(ask('¿Cómo voy con mis metas?')).toContain('metas');
  });
  it('explica la app', () => {
    expect(ask('¿Cómo importo mis datos?')).toContain('Importar:');
    expect(ask('¿Dónde veo mis préstamos?')).toContain('Préstamos:');
    expect(ask('como hago una transferencia')).toContain('Transferencia:');
  });
  it('envía todo a la IA menos la clave', () => {
    const text = instructions(d);
    for (const part of ['GUÍA DE LA APP', 'menú', 'BCP', 'Efectivo']) expect(text).toContain(part);
    expect(text).not.toContain('clave-secreta');
  });
});
