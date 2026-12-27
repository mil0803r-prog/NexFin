import { describe, expect, it } from 'vitest';
import { allowedEndpoint, notices } from './core';

// 27/12/2026 14:00 UTC = 09:00 en Lima.
const now = new Date('2026-12-27T14:00:00Z');
const data = {
  fixed: [{ id: 'f', name: 'Alquiler', amount: 1500, day: 28, paidMonth: '', remind: 1, time: '09:00' }],
  loans: [{ id: 'l', kind: 'bank', lender: 'Los Andes', fee: 167, months: 18, paidInstallments: 11, start: '2026-01-27' }],
};

describe('avisos', () => {
  it('arma gastos fijos y cuotas que tocan', () => {
    expect(notices(data, now).map((x) => x.title)).toEqual(['Alquiler: S/ 1,500.00 vence mañana', 'Cuota Los Andes: S/ 167.00 vence hoy']);
  });
  it('respeta la hora, el pago hecho y lo desactivado', () => {
    expect(notices(data, new Date('2026-12-27T13:59:00Z'))).toHaveLength(0);
    expect(notices({ ...data, notify: { loans: false }, fixed: [{ ...data.fixed[0], paidMonth: '2026-12' }] }, now)).toHaveLength(0);
  });
  it('usa el título y el recordatorio diario elegidos', () => {
    const out = notices({ ...data, notify: { loans: false, title: 'Ojo: {nombre}', daily: true, dailyTime: '08:00', dailyMessage: 'Anota' } }, now);
    expect(out.map((x) => [x.title, x.body])).toEqual([['Ojo: Alquiler', 'Recordatorio de gasto fijo'], ['NexFin', 'Anota']]);
  });
  it('solo envía a servicios de notificaciones conocidos', () => {
    expect(allowedEndpoint('https://fcm.googleapis.com/fcm/send/x')).toBe(true);
    expect(allowedEndpoint('http://fcm.googleapis.com/x')).toBe(false);
    expect(allowedEndpoint('https://fcm.googleapis.com.evil.com/x')).toBe(false);
  });
});
