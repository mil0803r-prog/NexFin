// Lectura de archivos de otras apps (CSV, Excel, JSON) y su conversión a movimientos. Sin React.
import { balance, Data, Movement, MovType, round, uid, ymd } from './finance';

export type Cell = string | number | boolean | Date | null | undefined;
export interface Table { headers: string[]; rows: Cell[][] }
export const FIELDS = ['date', 'amount', 'income', 'expense', 'type', 'note', 'category', 'account', 'to'] as const;
export type Field = (typeof FIELDS)[number];
export type Mapping = Partial<Record<Field, number>>;
export interface Row { type: MovType; amount: number; date: string; note: string; category: string; account: string; to: string; investmentId?: string }

const MAX_ROWS = 20000;
const norm = (v: unknown) => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

export function parseDelimited(text: string): string[][] {
  const clean = text.replace(/^\ufeff/, '');
  const head = clean.split(/\r?\n/).slice(0, 15).join('\n');
  // El separador es el que más se repite en las primeras líneas.
  const sep = [';', '\t', '|', ','].map((s) => [s, head.split(s).length] as const).sort((a, b) => b[1] - a[1])[0][0];
  const rows: string[][] = [];
  let row: string[] = [], cell = '', quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const c = clean[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (clean[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"' && !cell) quoted = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell.replace(/\r$/, '')); rows.push(row); }
  return rows.filter((r) => r.some((v) => v.trim()));
}

const NAMES: Record<Field, RegExp> = {
  date: /^(fecha|date|dia|created)/,
  amount: /^(monto|importe|amount|valor|total|cantidad|precio|price|value)/,
  income: /^(ingresos?|abonos?|credito|credit|deposito|entrada|haber)\b/,
  expense: /^(gastos?|egresos?|cargos?|debito|debit|retiro|salida|debe)\b/,
  type: /^(tipo|type)/,
  note: /^(descripcion|description|concepto|detalle|nota|note|glosa|titulo|title|nombre|memo|comentario|referencia)/,
  category: /^(categoria|category|rubro)/,
  account: /^(cuenta|account|wallet|billetera|metodo|medio)/,
  to: /^(cuenta.?destino|destino|to.?account)/,
};

export function guessMapping(headers: string[]): Mapping {
  const map: Mapping = {};
  // "destino" primero, para que no lo tome "cuenta".
  for (const f of ['to', ...FIELDS.filter((x) => x !== 'to')] as Field[]) {
    const i = headers.findIndex((h, n) => NAMES[f].test(norm(h)) && !Object.values(map).includes(n));
    if (i >= 0) map[f] = i;
  }
  return map;
}

/** Busca la fila de títulos: los extractos suelen traer texto antes. */
export function toTable(data: Cell[][]): Table {
  data = data.filter((r) => r.some((c) => String(c ?? '').trim()));
  if (!data.length) throw new Error('El archivo está vacío.');
  let head = 0, best = 0;
  // Una fila con montos o fechas son datos, no títulos.
  const isData = (r: Cell[]) => r.some((c) => typeof c === 'number' || c instanceof Date || parseAmount(c) !== null || parseDate(c) !== null);
  data.slice(0, 25).forEach((r, i) => {
    if (isData(r)) return;
    const score = Object.keys(guessMapping(r.map((c) => String(c ?? '')))).length;
    if (score > best) { best = score; head = i; }
  });
  const width = Math.max(...data.slice(head, head + 50).map((r) => r.length));
  // Sin ningún título reconocido y con números en la primera fila: el archivo no trae títulos.
  const bare = !best && isData(data[0]);
  const headers = Array.from({ length: width }, (_, i) => (bare ? '' : String(data[head][i] ?? '').trim()) || `Columna ${i + 1}`);
  const rows = data.slice(bare ? 0 : head + 1);
  if (!rows.length) throw new Error('No encontré filas con datos.');
  if (rows.length > MAX_ROWS) throw new Error(`Son demasiadas filas (máximo ${MAX_ROWS}). Divide el archivo.`);
  return { headers, rows };
}

/** Reconoce las columnas por su título y, si faltan, por lo que contienen. */
export function autoMapping(table: Table): Mapping {
  const map = guessMapping(table.headers);
  const sample = table.rows.slice(0, 100);
  const free = () => table.headers.map((_, i) => i).filter((i) => !Object.values(map).includes(i));
  const most = (i: number, ok: (c: Cell) => boolean) => sample.filter((r) => ok(r[i])).length > sample.length * 0.7;
  const isDate = (c: Cell) => (typeof c === 'number' ? false : parseDate(c) !== null);
  if (map.date === undefined) map.date = free().find((i) => most(i, isDate));
  if (map.amount === undefined && map.income === undefined && map.expense === undefined) map.amount = free().find((i) => most(i, (c) => !isDate(c) && parseAmount(c) !== null));
  if (map.note === undefined) map.note = free().find((i) => most(i, (c) => typeof c === 'string' && parseAmount(c) === null && !isDate(c)));
  return map;
}

/** Un JSON de otra app: se usa la lista de objetos más larga que tenga. */
export function jsonTable(raw: unknown): Table {
  const lists = Array.isArray(raw) ? [raw] : Object.values((raw ?? {}) as object).filter(Array.isArray);
  const list = (lists as unknown[][]).map((l) => l.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x))).sort((a, b) => b.length - a.length)[0];
  if (!list?.length) throw new Error('No encontré movimientos en ese JSON.');
  const headers = [...new Set(list.flatMap((o) => Object.keys(o)))];
  return toTable([headers, ...list.map((o) => headers.map((h) => (typeof o[h] === 'object' ? '' : (o[h] as Cell))))]);
}

export function parseAmount(v: Cell): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  let s = String(v ?? '').replace(/s\/\.?|us\$|pen|usd|[$€\s\u00a0']/gi, '');
  const negative = /^\(.*\)$/.test(s) || s.startsWith('-') || s.endsWith('-');
  s = s.replace(/[()+-]/g, '');
  if (!/^\d[\d.,]*$|^[.,]\d+$/.test(s)) return null;
  const dot = s.lastIndexOf('.'), comma = s.lastIndexOf(',');
  if (dot >= 0 && comma >= 0) s = comma > dot ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (/^[1-9]\d{0,2}([.,]\d{3})+$/.test(s)) s = s.replace(/[.,]/g, '');
  else s = s.replace(',', '.');
  const n = Number(s);
  return Number.isFinite(n) ? round(negative ? -n : n) : null;
}

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'se', 'oct', 'nov', 'dic'];
const iso = (y: number, m: number, d: number) => {
  const t = new Date(Date.UTC(y, m - 1, d));
  return y > 1970 && y < 2100 && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : null;
};
export function parseDate(v: Cell, monthFirst = false): string | null {
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v.toISOString().slice(0, 10);
  if (typeof v === 'number') {
    if (v > 20000 && v < 80000) return new Date(Math.round((v - 25569) * 86400000)).toISOString().slice(0, 10); // número de Excel
    const t = new Date(v > 1e11 ? v : v * 1000);
    return v > 1e8 ? t.toISOString().slice(0, 10) : null;
  }
  const s = norm(v);
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return iso(+m[1], +m[2], +m[3]);
  const year = (y: string) => (y.length === 2 ? 2000 + Number(y) : Number(y));
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})\b/);
  if (m) return monthFirst ? iso(year(m[3]), +m[1], +m[2]) : iso(year(m[3]), +m[2], +m[1]);
  m = s.match(/^(\d{1,2})[\s-]+(?:de\s+)?([a-z]{3,})\.?[\s-]+(?:del?\s+)?(\d{4}|\d{2})\b/);
  if (m) {
    const month = MONTHS.findIndex((p) => m![2].startsWith(p));
    return month < 0 ? null : iso(year(m[3]), month + 1, +m[1]);
  }
  return null;
}

function kind(v: Cell): MovType | null {
  const s = norm(v);
  if (/^(divest|desinver)/.test(s)) return 'divest';
  if (/^(invest|inver)/.test(s)) return 'invest';
  if (/^(transfer|traspaso)/.test(s)) return 'transfer';
  if (/^(income|ingres|abono|credit|entrada|deposit|\+)/.test(s)) return 'income';
  if (/^(expense|gasto|egres|cargo|debit|salida|retiro|compra|pago|-)/.test(s)) return 'expense';
  return null;
}

/** `sign` dice qué es un monto positivo cuando el archivo no lo aclara. */
/** Si el archivo no tiene columna de fecha, todo entra con la de `today`. */
export function buildRows(table: Table, map: Mapping, today = ymd()): { rows: Row[]; skipped: number } {
  const at = (r: Cell[], f: Field) => (map[f] === undefined ? undefined : r[map[f]!]);
  // Si alguna fecha solo tiene sentido como mes/día, el archivo usa ese orden.
  const monthFirst = table.rows.some((r) => { const m = norm(at(r, 'date')).match(/^(\d{1,2})[-/.](\d{1,2})[-/.]/); return !!m && +m[2] > 12; });
  const signed = map.amount !== undefined && table.rows.some((r) => (parseAmount(at(r, 'amount')) ?? 0) < 0);
  // Quita el apóstrofo que se antepone al exportar para Excel.
  const text = (v: Cell) => String(v ?? '').trim().replace(/^'(?=[=+\-@])/, '').slice(0, 200);
  const rows: Row[] = [];
  let skipped = 0;
  for (const r of table.rows) {
    const date = map.date === undefined ? today : parseDate(at(r, 'date'), monthFirst);
    const inc = Math.abs(parseAmount(at(r, 'income')) ?? 0), exp = Math.abs(parseAmount(at(r, 'expense')) ?? 0);
    const raw = parseAmount(at(r, 'amount'));
    let type = kind(at(r, 'type'));
    let amount: number;
    if (inc && !exp) { amount = inc; type ??= 'income'; }
    else if (exp && !inc) { amount = exp; type ??= 'expense'; }
    else {
      amount = Math.abs(raw ?? 0);
      type ??= (raw ?? 0) < 0 ? 'expense' : signed ? 'income' : 'expense';
    }
    const to = text(at(r, 'to'));
    // Las filas de totales no son movimientos.
    const total = r.some((c) => /^(sub)?total|^saldo/.test(norm(c)));
    if (!date || !amount || total || (type === 'transfer' && !to)) { skipped++; continue; }
    rows.push({ type, amount, date, note: text(at(r, 'note')), category: text(at(r, 'category')), account: text(at(r, 'account')), to: type === 'transfer' ? to : '' });
  }
  return { rows, skipped };
}

/** Agrega las filas sin repetir las que ya existen. `keepBalances` deja los saldos como estaban. */
export function applyRows(d: Data, rows: Row[], accountId: string, keepBalances: boolean): { data: Data; added: number; repeated: number } {
  const accounts = [...d.accounts], categories = [...d.categories];
  const accountFor = (name: string) => {
    if (!name) return accountId;
    let a = accounts.find((x) => norm(x.name) === norm(name));
    if (!a) accounts.push((a = { id: uid(), name, type: 'Banco', initial: 0, color: '#ea580c' }));
    return a.id;
  };
  const categoryFor = (name: string, type: MovType) => {
    if (type === 'transfer') return '';
    let c = categories.find((x) => norm(x.name) === norm(name || 'Otros'));
    if (!c) categories.push((c = { id: uid(), name: name || 'Otros', icon: '' }));
    return c.id;
  };
  const key = (m: Omit<Movement, 'id'>) => [m.date, m.type, m.amount.toFixed(2), norm(m.note), m.accountId].join('|');
  // Se cuenta cuántas veces existe cada uno: dos cafés iguales el mismo día son dos.
  const existing = new Map<string, number>();
  for (const m of d.movements) existing.set(key(m), (existing.get(key(m)) ?? 0) + 1);
  const added: Movement[] = [];
  let repeated = 0;
  for (const r of rows) {
    const m = { type: r.type, amount: r.amount, date: r.date, note: r.note, categoryId: categoryFor(r.category, r.type), accountId: accountFor(r.account), toId: r.to ? accountFor(r.to) : '', ...(r.investmentId && { investmentId: r.investmentId }) };
    const k = key(m), left = existing.get(k) ?? 0;
    if (left) { existing.set(k, left - 1); repeated++; continue; }
    added.push({ ...m, id: uid() });
  }
  let data: Data = { ...d, accounts, categories, movements: [...added, ...d.movements].sort((a, b) => b.date.localeCompare(a.date)) };
  if (keepBalances) {
    const before = (id: string) => (d.accounts.some((a) => a.id === id) ? balance(d, id) : 0);
    data = { ...data, accounts: data.accounts.map((a) => ({ ...a, initial: round(a.initial + before(a.id) - balance(data, a.id)) })) };
  }
  return { data, added: added.length, repeated };
}

/** Lo que trae un archivo: un respaldo completo o filas de movimientos. */
export type Source = { backup: Data } | { rows: Row[] };
export interface Section { id: string; label: string; count: number }

const BY_TYPE: [string, string, MovType[]][] = [['gastos', 'Gastos', ['expense']], ['ingresos', 'Ingresos', ['income']], ['otros', 'Transferencias e inversiones', ['transfer', 'invest', 'divest']]];
const LISTS = [['goals', 'Metas'], ['loans', 'Préstamos'], ['investments', 'Inversiones'], ['fixed', 'Pagos fijos'], ['planned', 'Gastos planeados']] as const;

export function sections(src: Source): Section[] {
  const all: Section[] = 'rows' in src
    ? BY_TYPE.map(([id, label, types]) => ({ id, label, count: src.rows.filter((r) => types.includes(r.type)).length }))
    : [
      { id: 'movements', label: 'Movimientos', count: src.backup.movements.length },
      { id: 'accounts', label: 'Cuentas', count: src.backup.accounts.length },
      { id: 'categories', label: 'Categorías', count: src.backup.categories.length },
      ...LISTS.map(([id, label]) => ({ id, label, count: src.backup[id].length })),
    ];
  return all.filter((x) => x.count > 0);
}

/** Agrega al estado actual solo lo marcado, sin repetir ni borrar nada. */
export function importSelected(d: Data, src: Source, picked: Set<string>): { data: Data; added: number } {
  if ('rows' in src) {
    const types = new Set(BY_TYPE.filter(([id]) => picked.has(id)).flatMap((x) => x[2]));
    const r = applyRows(d, src.rows.filter((x) => types.has(x.type)), d.accounts[0]?.id ?? '', true);
    return { data: r.data, added: r.added };
  }
  const file = src.backup;
  let added = 0;
  let data: Data = { ...d, accounts: [...d.accounts], categories: [...d.categories] };
  if (picked.has('accounts')) {
    for (const a of file.accounts) {
      // Si no se traen los movimientos, la cuenta entra con el saldo que tenía.
      const initial = picked.has('movements') ? a.initial : balance(file, a.id);
      const i = data.accounts.findIndex((x) => norm(x.name) === norm(a.name));
      if (i < 0) { data.accounts.push({ ...a, id: data.accounts.some((x) => x.id === a.id) ? uid() : a.id, initial }); added++; }
      else if (!data.accounts[i].initial && !d.movements.some((m) => m.accountId === data.accounts[i].id || m.toId === data.accounts[i].id) && initial) {
        data.accounts[i] = { ...data.accounts[i], initial }; added++;
      }
    }
  }
  if (picked.has('categories')) {
    for (const c of file.categories) {
      if (data.categories.some((x) => norm(x.name) === norm(c.name))) continue;
      data.categories.push(c); added++;
    }
  }
  if (picked.has('movements')) {
    const name = (id: string) => file.accounts.find((a) => a.id === id)?.name ?? '';
    const known = (n: string) => (data.accounts.some((a) => norm(a.name) === norm(n)) ? n : '');
    const rows = file.movements
      // Una transferencia sin sus dos cuentas movería mal la plata.
      .filter((m) => m.type !== 'transfer' || (known(name(m.accountId)) && known(name(m.toId))))
      .map((m): Row => ({
        type: m.type, amount: m.amount, date: m.date, note: m.note, investmentId: m.investmentId,
        category: file.categories.find((c) => c.id === m.categoryId)?.name ?? '',
        account: known(name(m.accountId)), to: m.type === 'transfer' ? name(m.toId) : '',
      }));
    const r = applyRows(data, rows, data.accounts[0]?.id ?? '', !picked.has('accounts'));
    data = r.data; added += r.added;
  }
  const merge = <T extends { id: string }>(mine: T[], theirs: T[], key: (x: T) => string) => {
    const fresh = theirs.filter((t) => !mine.some((m) => m.id === t.id || norm(key(m)) === norm(key(t))));
    added += fresh.length;
    return [...mine, ...fresh];
  };
  if (picked.has('goals')) data.goals = merge(data.goals, file.goals, (x) => `${x.name}|${x.target}`);
  if (picked.has('loans')) data.loans = merge(data.loans, file.loans, (x) => `${x.lender}|${x.principal}|${x.start}`);
  if (picked.has('investments')) data.investments = merge(data.investments, file.investments, (x) => x.name);
  if (picked.has('fixed')) data.fixed = merge(data.fixed, file.fixed, (x) => `${x.name}|${x.amount}`);
  if (picked.has('planned')) {
    const theirs = file.planned.map((p) => {
      const n = file.categories.find((c) => c.id === p.categoryId)?.name ?? '';
      return { ...p, categoryId: data.categories.find((c) => norm(c.name) === norm(n))?.id ?? p.categoryId };
    });
    data.planned = merge(data.planned, theirs, (x) => `${x.name}|${x.amount}`);
  }
  return { data, added };
}
