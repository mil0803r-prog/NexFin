// Modelo de datos y cálculos puros (sin React ni almacenamiento).
export type MovType = 'income' | 'expense' | 'transfer' | 'invest' | 'divest';
export interface Account { id: string; name: string; type: 'Banco' | 'Digital' | 'Efectivo'; initial: number; color: string }
export interface Category { id: string; name: string; icon: string }
export interface Movement { id: string; type: MovType; amount: number; categoryId: string; accountId: string; toId: string; date: string; note: string; investmentId?: string }
export interface Goal { id: string; name: string; target: number; current: number; deadline: string; priority: 'baja' | 'media' | 'alta' }
export interface Loan { id: string; kind: 'bank' | 'friend'; lender: string; principal: number; months: number; fee: number; start: string; paidInstallments: number; repaid: number; note: string;
  /** Préstamo personal con interés: total a devolver. */
  total?: number; payments?: LoanPayment[];
  color?: string }
/** `n` = cuota (banco); `movementId` = gasto descontado de una cuenta ('' si ninguno). */
export interface LoanPayment { id: string; date: string; amount: number; n?: number; movementId?: string }
export interface Fixed { id: string; name: string; amount: number; day: number; paidMonth: string;
  /** Días antes del aviso (-1 = sin recordatorio), hora HH:MM, mensaje y color. */
  remind?: number; time?: string; message?: string; color?: string;
  /** Primera fecha de pago elegida en el calendario. */
  start?: string }
export interface Planned { id: string; name: string; amount: number; categoryId: string }
export interface Quick { id: string; label: string; amount: number; icon: string; categoryId: string }
export type AssetType = 'Acción' | 'ETF' | 'Cripto' | 'Fondo mutuo' | 'Depósito a plazo' | 'Inmueble' | 'Negocio' | 'Otro';
export interface Trade { id: string; kind: 'buy' | 'sell' | 'dividend'; qty: number; price: number; date: string }
export interface Investment { id: string; name: string; type: AssetType; currency: 'PEN' | 'USD'; price: number; rate: number; coinId: string; trades: Trade[]; history: { date: string; price: number }[] }
export interface AiUse { at: string; model: string; question: string; input: number; output: number; cost: number; priced: boolean }
export interface Data {
  /** Gasto de IA en US$ por mes (AAAA-MM) y últimos usos. */
  aiSpend?: Record<string, number>; aiUses?: AiUse[];
  version: 1; name: string; usdRate: number; historyStart: string; weeklyIncome: number; geminiKey: string;
  accounts: Account[]; categories: Category[]; movements: Movement[]; goals: Goal[]; loans: Loan[];
  /** Preferencias de notificaciones (ver supabase/functions/avisos). */
  notify?: import('../supabase/functions/avisos/core').Notify;
  /** Lo que se tiene cada semana para gastos variables. */
  weeklyVariable?: number;
  fixed: Fixed[]; planned: Planned[]; quick: Quick[]; investments: Investment[];
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
export const round = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export const ymd = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const money = (n: number, cur: 'PEN' | 'USD' = 'PEN') =>
  `${n < 0 ? '-' : ''}${cur === 'PEN' ? 'S/' : 'US$'}\u00a0${Math.abs(n).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const fmtDate = (date: string) => new Date(`${date}T12:00`).toLocaleDateString('es-PE', { day: 'numeric', month: 'short', year: 'numeric' });

export function emptyData(): Data {
  const cats = [['Comida', '🍽️'], ['Pasaje', '🚌'], ['Gastos Hormiga', '🐜'], ['Servicios', '💡'], ['Salud', '💊'], ['Entretenimiento', '🎬'], ['Sueldo', '💼'], ['Otros', '📦']];
  const categories = cats.map(([name, icon]) => ({ id: name.toLowerCase().replace(/\s/g, '-'), name, icon }));
  return {
    version: 1, name: '', usdRate: 3.75, historyStart: '', weeklyIncome: 0, geminiKey: '',
    accounts: [{ id: 'efectivo', name: 'Efectivo', type: 'Efectivo', initial: 0, color: '#f59e0b' }],
    categories, movements: [], goals: [], loans: [], fixed: [], planned: [], investments: [],
    quick: [
      { id: 'q1', label: 'Café', amount: 5, icon: '☕', categoryId: 'gastos-hormiga' },
      { id: 'q2', label: 'Almuerzo', amount: 15, icon: '🍽️', categoryId: 'comida' },
      { id: 'q3', label: 'Pasaje', amount: 2.5, icon: '🚌', categoryId: 'pasaje' },
      { id: 'q4', label: 'Taxi', amount: 12, icon: '🚕', categoryId: 'pasaje' },
    ],
  };
}

export function balance(d: Data, accountId: string): number {
  let total = d.accounts.find((a) => a.id === accountId)?.initial ?? 0;
  for (const m of d.movements) {
    if (m.accountId === accountId) total += m.type === 'income' || m.type === 'divest' ? m.amount : -m.amount;
    if (m.type === 'transfer' && m.toId === accountId) total += m.amount;
  }
  return round(total);
}
export const cash = (d: Data) => round(d.accounts.reduce((s, a) => s + balance(d, a.id), 0));

export const inMonth = (d: Data, month: string) => d.movements.filter((m) => m.date.startsWith(month));
export const sumType = (ms: Movement[], t: MovType) => round(ms.reduce((s, m) => (m.type === t ? s + m.amount : s), 0));
export function byCategory(d: Data, ms: Movement[]) {
  const map = new Map<string, number>();
  for (const m of ms) if (m.type === 'expense') map.set(m.categoryId, (map.get(m.categoryId) ?? 0) + m.amount);
  return [...map].map(([id, value]) => ({ label: d.categories.find((c) => c.id === id)?.name ?? 'Sin categoría', value: round(value) })).sort((a, b) => b.value - a.value);
}

/** Posición con costo promedio. Un depósito a plazo crece solo según su tasa anual. */
export function position(inv: Investment, today = ymd()) {
  let qty = 0, cost = 0, realized = 0, dividends = 0;
  for (const t of [...inv.trades].sort((a, b) => a.date.localeCompare(b.date))) {
    if (t.kind === 'buy') { qty += t.qty; cost += t.qty * t.price; }
    else if (t.kind === 'sell') {
      const q = Math.min(t.qty, qty), avg = qty ? cost / qty : 0;
      realized += q * (t.price - avg); cost -= q * avg; qty -= q;
    } else dividends += t.price;
  }
  let value = qty * inv.price;
  if (inv.type === 'Depósito a plazo') {
    // Cada depósito rinde desde su propia fecha.
    value = inv.trades.reduce((s, t) => {
      if (t.kind !== 'buy') return s;
      const days = Math.max(0, (Date.parse(today) - Date.parse(t.date)) / 86400000);
      return s + t.qty * t.price * Math.pow(1 + inv.rate / 100, days / 365);
    }, 0);
  }
  return { qty, cost: round(cost), value: round(value), gain: round(value - cost), realized: round(realized), dividends: round(dividends) };
}
export const toPEN = (d: Data, n: number, cur: 'PEN' | 'USD') => (cur === 'USD' ? n * d.usdRate : n);
export function portfolio(d: Data) {
  let cost = 0, value = 0;
  for (const i of d.investments) { const p = position(i); cost += toPEN(d, p.cost, i.currency); value += toPEN(d, p.value, i.currency); }
  return { cost: round(cost), value: round(value), gain: round(value - cost) };
}

export function addMonths(date: string, n: number) {
  const [y, m, day] = date.split('-').map(Number);
  const last = new Date(y, m - 1 + n + 1, 0).getDate();
  return ymd(new Date(y, m - 1 + n, Math.min(day, last)));
}
/** El interés se reparte igual en todas las cuotas; la última cierra el redondeo. */
export function loanInfo(l: Loan) {
  if (l.kind === 'friend') {
    const total = l.total || l.principal, paid = round(l.repaid), interest = round(Math.max(0, total - l.principal));
    const interestPaid = round(total ? interest * Math.min(1, paid / total) : 0);
    return { total, paid, pending: round(Math.max(0, total - paid)), interest, interestPaid, interestPending: round(interest - interestPaid), schedule: [] };
  }
  const total = round(l.fee * l.months), interest = round(Math.max(0, total - l.principal)), each = l.months ? round(interest / l.months) : 0;
  const schedule = Array.from({ length: l.months }, (_, i) => {
    const part = i === l.months - 1 ? round(interest - each * (l.months - 1)) : each;
    return { n: i + 1, date: addMonths(l.start, i), amount: l.fee, interest: part, capital: round(l.fee - part), paid: i < l.paidInstallments };
  });
  const paid = round(l.fee * l.paidInstallments), interestPaid = round(schedule.filter((c) => c.paid).reduce((s, c) => s + c.interest, 0));
  return { total, paid, pending: round(total - paid), interest, interestPaid, interestPending: round(interest - interestPaid), schedule };
}

/** Pagos con su número de cuota; a los antiguos sin número se les asignan las últimas pagadas. */
function numbered(l: Loan): LoanPayment[] {
  let free = l.paidInstallments;
  return [...(l.payments ?? [])].sort((a, b) => b.date.localeCompare(a.date)).map((p) => (p.n || l.kind === 'friend' ? p : { ...p, n: free-- }));
}

/** Banco: una línea por cuota pagada, desde la primera. Personal: los abonos y lo devuelto antes de anotarlo. */
export function loanHistory(l: Loan) {
  const done = numbered(l);
  if (l.kind === 'friend') {
    const earlier = round(l.repaid - done.reduce((s, p) => s + p.amount, 0));
    return { done, earlier: Math.max(0, earlier) };
  }
  const by = new Map(done.map((p) => [p.n, p]));
  const paid = loanInfo(l).schedule.filter((c) => c.paid).map((c) => by.get(c.n) ?? { id: `c${c.n}`, n: c.n, date: c.date, amount: c.amount, movementId: '' });
  return { done: paid.reverse(), earlier: 0 };
}

/** Quita del historial los pagos dados y devuelve a la cuenta los gastos que generaron. */
function withoutMovements(d: Data, l: Loan, removed: LoanPayment[]) {
  let movements = d.movements;
  for (const p of removed) {
    const found = movements.find((m) => (p.movementId === undefined
      ? m.note === `Pago préstamo: ${l.lender}` && m.date === p.date && m.amount === p.amount // pagos anteriores sin vínculo
      : m.id === p.movementId));
    if (found) movements = movements.filter((m) => m !== found);
  }
  return movements;
}

/** Deja pagadas exactamente las primeras `count` cuotas de un préstamo de banco. */
export function setInstallments(d: Data, id: string, count: number, today = ymd()): Data {
  const l = d.loans.find((x) => x.id === id);
  if (!l || l.kind !== 'bank') return d;
  const target = Math.max(0, Math.min(l.months, count)), all = numbered(l);
  const removed = all.filter((p) => p.n! > target);
  const added = loanInfo(l).schedule.slice(l.paidInstallments, target)
    .map((c) => ({ id: uid(), n: c.n, date: c.date < today ? c.date : today, amount: c.amount, movementId: '' }));
  const next = { ...l, paidInstallments: target, payments: [...all.filter((p) => p.n! <= target), ...added] };
  return { ...d, loans: d.loans.map((x) => (x.id === id ? next : x)), movements: withoutMovements(d, l, removed) };
}

/** Anula el último abono de un préstamo personal. */
export function undoRepayment(d: Data, id: string): Data {
  const l = d.loans.find((x) => x.id === id);
  const last = l?.payments?.[l.payments.length - 1];
  if (!l || !last) return d;
  const next = { ...l, repaid: round(Math.max(0, l.repaid - last.amount)), payments: l.payments!.slice(0, -1) };
  return { ...d, loans: d.loans.map((x) => (x.id === id ? next : x)), movements: withoutMovements(d, l, [last]) };
}

export type Period = 'day' | 'week' | 'month';
/** Movimientos de hoy, de la semana (desde el lunes) o del mes, hasta hoy inclusive. */
export function inPeriod(d: Data, period: Period, today = ymd()) {
  const date = new Date(`${today}T12:00`);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  const from = period === 'day' ? today : period === 'week' ? ymd(date) : `${today.slice(0, 7)}-01`;
  return d.movements.filter((m) => m.date >= from && m.date <= today);
}

export const debt = (d: Data) => round(d.loans.reduce((s, l) => s + loanInfo(l).pending, 0));
export const netWorth = (d: Data) => round(cash(d) + portfolio(d).value - debt(d));

export function compound(initial: number, monthly: number, annualRate: number, years: number) {
  const r = Math.pow(1 + annualRate / 100, 1 / 12) - 1;
  let v = initial;
  const points = [v];
  for (let m = 1; m <= years * 12; m++) { v = v * (1 + r) + monthly; if (m % 12 === 0) points.push(round(v)); }
  return points;
}

/** "gasté 15 en taxi" -> movimiento propuesto */
export function parseEntry(text: string, d: Data) {
  const t = text.toLowerCase();
  const match = t.match(/(\d+(?:[.,]\d{1,2})?)/);
  if (!match) return null;
  const amount = parseFloat(match[1].replace(',', '.'));
  const type: MovType = /(recib|ingres|cobr|me pagaron|gan[eé]|sueldo)/.test(t) ? 'income' : 'expense';
  const words: Record<string, string> = { taxi: 'pasaje', bus: 'pasaje', pasaje: 'pasaje', almuerzo: 'comida', comida: 'comida', cena: 'comida', desayuno: 'comida', 'café': 'gastos-hormiga', snack: 'gastos-hormiga', luz: 'servicios', agua: 'servicios', internet: 'servicios', farmacia: 'salud', cine: 'entretenimiento', sueldo: 'sueldo' };
  const byName = d.categories.find((c) => t.includes(c.name.toLowerCase()));
  const byWord = Object.entries(words).find(([w]) => t.includes(w))?.[1];
  const categoryId = byName?.id ?? d.categories.find((c) => c.id === byWord)?.id ?? d.categories.find((c) => c.id === 'otros')?.id ?? '';
  return { type, amount, categoryId, note: text.trim() };
}

const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const str = (v: unknown, def = '') => (typeof v === 'string' ? v : def);

/** Acepta un respaldo propio o el JSON que descarga la app anterior. */
export function importBackup(raw: any): Data {
  if (raw?.version === 1 && Array.isArray(raw.accounts) && Array.isArray(raw.movements)) return { ...emptyData(), ...raw };
  if (raw?.app !== 'Finanzas Mil') throw new Error('El archivo no es un respaldo de Finanzas Mil.');
  const base = emptyData();
  const movements: Movement[] = (raw.movements ?? []).map((m: any) => ({
    id: str(m.id) || uid(), type: ['income', 'expense', 'transfer'].includes(m.type) ? m.type : 'expense', amount: num(m.amount),
    categoryId: str(m.categoryId), accountId: str(m.accountOriginId) || str(m.accountId), toId: str(m.accountDestinationId),
    date: m.date ? ymd(new Date(m.date)) : ymd(), note: str(m.note),
  }));
  const tmp: Data = { ...base, movements, accounts: (raw.accounts ?? []).map((a: any) => ({ id: str(a.id) || uid(), name: str(a.name, 'Cuenta'), type: ['Banco', 'Digital', 'Efectivo'].includes(a.type) ? a.type : 'Banco', initial: 0, color: str(a.color, '#3b82f6') })) };
  // El respaldo antiguo trae el saldo actual: se deduce el inicial para que coincida.
  tmp.accounts = tmp.accounts.map((a, i) => ({ ...a, initial: round(num(raw.accounts[i].balance) - balance(tmp, a.id)) }));
  const cats: Category[] = (raw.categories ?? []).map((c: any) => ({ id: str(c.id) || uid(), name: str(c.name, 'Categoría'), icon: '🏷️' }));
  return {
    ...tmp,
    name: str(raw.userProfile?.name),
    categories: [...cats, ...base.categories.filter((b) => !cats.some((c) => c.name === b.name))],
    goals: (raw.goals ?? []).map((g: any) => ({ id: str(g.id) || uid(), name: str(g.name), target: num(g.targetAmount), current: num(g.currentAmount), deadline: str(g.deadline), priority: ['baja', 'media', 'alta'].includes(g.priority) ? g.priority : 'media' })),
  };
}

export function toCSV(d: Data) {
  const acc = (id: string) => d.accounts.find((a) => a.id === id)?.name ?? '';
  // El apóstrofo evita que Excel ejecute texto como fórmula.
  const cell = (v: string) => `"${(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`;
  const rows = d.movements.map((m) => [m.date, m.type, m.amount.toFixed(2), d.categories.find((c) => c.id === m.categoryId)?.name ?? '', acc(m.accountId), acc(m.toId), m.note].map(cell).join(','));
  return ['Fecha,Tipo,Monto,Categoria,Cuenta_Origen,Cuenta_Destino,Nota', ...rows].join('\n');
}
