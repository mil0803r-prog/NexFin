import { describe, expect, it } from 'vitest';
import { Fixed, emptyData } from './finance';
import { calendarLink, dueDate, dueReminders, nextDue } from './fixed';

const rent: Fixed = { id: 'a', name: 'Alquiler', amount: 500, day: 1, paidMonth: '2026-12', remind: 3 };

describe('gastos fijos', () => {
  it('ajusta el día a meses cortos', () => expect(dueDate({ ...rent, day: 31 }, '2027-02')).toBe('2027-02-28'));
  it('si ya se pagó, toca el mes siguiente', () => expect(nextDue(rent, '2026-12-27')).toBe('2027-01-01'));
  it('respeta la primera fecha elegida', () => expect(nextDue({ ...rent, paidMonth: '', day: 10, start: '2027-03-10' }, '2026-12-27')).toBe('2027-03-10'));
  it('avisa según los días elegidos', () => {
    const d = { ...emptyData(), fixed: [rent] };
    expect(dueReminders(d, '2026-12-28')).toHaveLength(0);
    expect(dueReminders(d, '2026-12-29')[0].days).toBe(3);
    expect(dueReminders({ ...d, fixed: [{ ...rent, remind: -1 }] }, '2026-12-31')).toHaveLength(0);
  });
  it('repite en Google Calendar contando desde fin de mes', () => {
    const url = new URL(calendarLink({ ...rent, time: '08:30' }, '2026-12-27'));
    expect(url.searchParams.get('recur')).toBe('RRULE:FREQ=MONTHLY;BYMONTHDAY=-3');
    expect(url.searchParams.get('dates')).toBe('20261229T083000/20261229T090000');
  });
});
