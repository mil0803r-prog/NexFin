// API REST y servidor MCP de NexFin. Sin dependencias: el almacenamiento se recibe desde fuera.
// Solo lee y agrega; no edita ni borra.
export interface Store {
  userFor(keyHash: string): Promise<string | null>;
  read(userId: string): Promise<{ data: any; version: number } | null>;
  /** Guarda solo si la versión sigue siendo `base`. */
  write(userId: string, data: any, base: number): Promise<boolean>;
}
class Fail extends Error { constructor(message: string, public status = 400) { super(message); } }

const round = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const norm = (v: unknown) => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date());
const newId = () => crypto.randomUUID().replace(/-/g, '').slice(0, 16);
const list = (v: unknown): any[] => (Array.isArray(v) ? v : []);

function balance(d: any, id: string) {
  let total = list(d.accounts).find((a) => a.id === id)?.initial ?? 0;
  for (const m of list(d.movements)) {
    if (m.accountId === id) total += m.type === 'income' || m.type === 'divest' ? m.amount : -m.amount;
    if (m.type === 'transfer' && m.toId === id) total += m.amount;
  }
  return round(total);
}
const pending = (l: any) => round(l.kind === 'friend' ? Math.max(0, (l.total || l.principal) - l.repaid) : l.fee * (l.months - l.paidInstallments));
function invested(d: any) {
  let sum = 0;
  for (const inv of list(d.investments)) {
    let qty = 0, deposit = 0;
    for (const t of [...list(inv.trades)].sort((a, b) => a.date.localeCompare(b.date))) {
      if (t.kind === 'buy') {
        qty += t.qty;
        deposit += t.qty * t.price * Math.pow(1 + inv.rate / 100, Math.max(0, (Date.parse(today()) - Date.parse(t.date)) / 86400000) / 365);
      } else if (t.kind === 'sell') qty -= Math.min(t.qty, qty);
    }
    const value = inv.type === 'Depósito a plazo' ? deposit : qty * inv.price;
    sum += inv.currency === 'USD' ? value * d.usdRate : value;
  }
  return round(sum);
}

const names = (d: any, key: 'accounts' | 'categories', id: string) => list(d[key]).find((x) => x.id === id)?.name ?? '';
const TYPE: Record<string, string> = { income: 'ingreso', expense: 'gasto', transfer: 'transferencia', invest: 'inversión', divest: 'retiro de inversión' };
const showMovement = (d: any, m: any) => ({ fecha: m.date, tipo: TYPE[m.type] ?? m.type, monto: m.amount, categoria: names(d, 'categories', m.categoryId), cuenta: names(d, 'accounts', m.accountId), nota: m.note });
const showLoan = (l: any) => ({ prestamista: l.lender, tipo: l.kind === 'friend' ? 'amigo' : 'banco', monto: l.principal, cuota: l.fee, meses: l.months, cuotas_pagadas: l.paidInstallments, pendiente: pending(l), inicio: l.start, nota: l.note });

function summary(d: any) {
  const month = today().slice(0, 7);
  const sum = (t: string) => round(list(d.movements).filter((m) => m.type === t && m.date.startsWith(month)).reduce((s, m) => s + m.amount, 0));
  const accounts = list(d.accounts).map((a) => ({ cuenta: a.name, saldo: balance(d, a.id) }));
  const cash = round(accounts.reduce((s, a) => s + a.saldo, 0)), debts = round(list(d.loans).reduce((s, l) => s + pending(l), 0)), inv = invested(d);
  return { moneda: 'PEN', mes: month, ingresos_mes: sum('income'), gastos_mes: sum('expense'), disponible: cash, invertido: inv, deudas: debts, patrimonio_neto: round(cash + inv - debts), cuentas: accounts };
}

const amount = (v: unknown, field: string) => {
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0 || n > 1e9) throw new Fail(`"${field}" debe ser un número mayor que 0.`);
  return round(n);
};
const date = (v: unknown) => {
  if (v === undefined || v === '') return today();
  const s = String(v);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || new Date(`${s}T00:00Z`).toISOString?.().slice(0, 10) !== s) throw new Fail('La fecha va como AAAA-MM-DD.');
  return s;
};
const text = (v: unknown) => String(v ?? '').trim().slice(0, 200);

function newMovement(d: any, a: any) {
  const type = ({ gasto: 'expense', ingreso: 'income' } as Record<string, string>)[norm(a.tipo)];
  if (!type) throw new Fail('"tipo" es "gasto" o "ingreso".');
  const account = a.cuenta ? list(d.accounts).find((x) => norm(x.name) === norm(a.cuenta)) : list(d.accounts)[0];
  if (!account) throw new Fail(`No existe esa cuenta. Cuentas: ${list(d.accounts).map((x) => x.name).join(', ')}.`);
  const category = list(d.categories).find((x) => norm(x.name) === norm(a.categoria || 'Otros')) ?? list(d.categories).find((x) => norm(x.name) === 'otros');
  const m = { id: newId(), type, amount: amount(a.monto, 'monto'), categoryId: category?.id ?? '', accountId: account.id, toId: '', date: date(a.fecha), note: text(a.nota) };
  return { data: { ...d, movements: [m, ...list(d.movements)] }, out: showMovement(d, m) };
}
function newLoan(d: any, a: any) {
  const kind = norm(a.tipo) === 'amigo' ? 'friend' : 'bank';
  const principal = amount(a.monto, 'monto');
  const months = kind === 'bank' ? Math.round(amount(a.meses, 'meses')) : 0;
  const paid = Math.round(Number(a.cuotas_pagadas) || 0);
  if (months > 600 || paid < 0 || paid > months) throw new Fail('Revisa "meses" y "cuotas_pagadas".');
  if (!text(a.prestamista)) throw new Fail('Falta "prestamista".');
  const l = { id: newId(), kind, lender: text(a.prestamista), principal, months, fee: kind === 'bank' ? amount(a.cuota, 'cuota') : 0, start: date(a.fecha_inicio), paidInstallments: paid, repaid: 0, note: text(a.nota) };
  return { data: { ...d, loans: [...list(d.loans), l] }, out: showLoan(l) };
}

const str = { type: 'string' }, num = { type: 'number' };
export const TOOLS = [
  { name: 'resumen', description: 'Saldos, ingresos y gastos del mes, deudas y patrimonio neto, en soles.', inputSchema: { type: 'object', properties: {} } },
  { name: 'listar_movimientos', description: 'Movimientos recientes. Filtra por mes (AAAA-MM) si se indica.', inputSchema: { type: 'object', properties: { mes: str, limite: num } } },
  { name: 'listar_prestamos', description: 'Préstamos y lo que falta pagar.', inputSchema: { type: 'object', properties: {} } },
  { name: 'listar_metas', description: 'Metas de ahorro.', inputSchema: { type: 'object', properties: {} } },
  { name: 'agregar_movimiento', description: 'Anota un gasto o ingreso. Fecha AAAA-MM-DD (hoy si falta).', inputSchema: { type: 'object', properties: { tipo: { type: 'string', enum: ['gasto', 'ingreso'] }, monto: num, categoria: str, cuenta: str, nota: str, fecha: str }, required: ['tipo', 'monto'] } },
  { name: 'agregar_prestamo', description: 'Registra un préstamo. Los de banco necesitan cuota y meses.', inputSchema: { type: 'object', properties: { prestamista: str, tipo: { type: 'string', enum: ['banco', 'amigo'] }, monto: num, cuota: num, meses: num, cuotas_pagadas: num, fecha_inicio: str, nota: str }, required: ['prestamista', 'monto'] } },
];

async function run(store: Store, userId: string, name: string, a: any): Promise<unknown> {
  if (!TOOLS.some((t) => t.name === name)) throw new Fail('Operación desconocida.', 404);
  // Si la app guardó a la vez, se vuelve a leer: nunca se pisa lo suyo.
  for (let attempt = 0; attempt < 3; attempt++) {
    const row = await store.read(userId);
    if (!row) throw new Fail('Entra primero a la app para crear tus datos.', 409);
    const d = row.data;
    if (name === 'resumen') return summary(d);
    if (name === 'listar_prestamos') return list(d.loans).map(showLoan);
    if (name === 'listar_metas') return list(d.goals).map((g) => ({ meta: g.name, objetivo: g.target, ahorrado: g.current, fecha_limite: g.deadline }));
    if (name === 'listar_movimientos') {
      const limit = Math.min(Math.max(Math.round(Number(a.limite) || 30), 1), 200);
      return list(d.movements).filter((m) => !a.mes || m.date.startsWith(String(a.mes))).sort((x, y) => y.date.localeCompare(x.date)).slice(0, limit).map((m) => showMovement(d, m));
    }
    const change = name === 'agregar_movimiento' ? newMovement(d, a) : newLoan(d, a);
    if (await store.write(userId, change.data, row.version)) return { agregado: change.out };
  }
  throw new Fail('Los datos estaban cambiando. Intenta otra vez.', 409);
}

export async function hashKey(key: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const ROUTES: Record<string, string> = {
  'GET resumen': 'resumen', 'GET movimientos': 'listar_movimientos', 'POST movimientos': 'agregar_movimiento',
  'GET prestamos': 'listar_prestamos', 'POST prestamos': 'agregar_prestamo', 'GET metas': 'listar_metas',
};

export async function handle(req: Request, store: Store): Promise<Response> {
  try {
    const url = new URL(req.url);
    const [kind, extra] = url.pathname.replace(/^.*?\/nexfin\/?/, '').split('/');
    if (kind !== 'mcp' && kind !== 'api') return json({ error: 'No existe.' }, 404);
    // Los conectores que no permiten cabeceras usan la clave al final de la dirección MCP.
    const key = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') || (kind === 'mcp' ? extra : '') || '';
    const userId = /^nf_[A-Za-z0-9_-]{43}$/.test(key) ? await store.userFor(await hashKey(key)) : null;
    if (!userId) return json({ error: 'Clave inválida.' }, 401);
    const body = req.method === 'POST' ? await req.text() : '';
    if (body.length > 20000) return json({ error: 'Pedido demasiado grande.' }, 413);
    let input: any = {};
    try { if (body) input = JSON.parse(body); } catch { return json({ error: 'JSON inválido.' }, 400); }

    if (kind === 'api') {
      const tool = ROUTES[`${req.method} ${extra}`];
      if (!tool) return json({ error: 'No existe.' }, 404);
      return json(await run(store, userId, tool, req.method === 'GET' ? Object.fromEntries(url.searchParams) : input ?? {}), req.method === 'POST' ? 201 : 200);
    }

    if (req.method !== 'POST') return new Response(null, { status: 405 });
    const { id, method, params = {} } = input ?? {};
    if (id === undefined) return new Response(null, { status: 202 });
    const reply = (result: unknown) => json({ jsonrpc: '2.0', id, result });
    if (method === 'initialize') return reply({ protocolVersion: params.protocolVersion ?? '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'nexfin', version: '1.0.0' } });
    if (method === 'ping') return reply({});
    if (method === 'tools/list') return reply({ tools: TOOLS });
    if (method !== 'tools/call') return json({ jsonrpc: '2.0', id, error: { code: -32601, message: 'Método no disponible.' } });
    try {
      return reply({ content: [{ type: 'text', text: JSON.stringify(await run(store, userId, params.name, params.arguments ?? {})) }] });
    } catch (e) {
      if (!(e instanceof Fail)) throw e;
      return reply({ content: [{ type: 'text', text: e.message }], isError: true });
    }
  } catch (e) {
    if (e instanceof Fail) return json({ error: e.message }, e.status);
    console.error(e);
    return json({ error: 'Error del servidor.' }, 500);
  }
}
