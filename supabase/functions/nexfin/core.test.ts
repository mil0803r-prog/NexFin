import { describe, expect, it } from 'vitest';
import { addMovement } from '../../../src/store';
import { emptyData, netWorth } from '../../../src/finance';
import { handle, hashKey, Store } from './core';

const KEY = `nf_${'a'.repeat(43)}`;
async function setup() {
  const rows: Record<string, { data: any; version: number }> = { ana: { data: emptyData(), version: 1 }, beto: { data: emptyData(), version: 1 } };
  const hash = await hashKey(KEY);
  let busy = 0;
  const store: Store = {
    userFor: async (h) => (h === hash ? 'ana' : null),
    read: async (u) => structuredClone(rows[u]),
    write: async (u, data, base) => {
      if (busy-- > 0) { rows[u] = { data: addMovement(rows[u].data, { type: 'expense', amount: 1, categoryId: 'otros', accountId: 'efectivo', toId: '', date: '2026-01-01', note: 'desde la app' }), version: base + 1 }; return false; }
      if (rows[u].version !== base) return false;
      rows[u] = { data, version: base + 1 };
      return true;
    },
  };
  const call = async (path: string, body?: unknown, key = KEY) => {
    const r = await handle(new Request(`https://x.supabase.co/nexfin/${path}`, { method: body ? 'POST' : 'GET', headers: key ? { authorization: `Bearer ${key}` } : {}, body: body ? JSON.stringify(body) : undefined }), store);
    return { status: r.status, body: r.status === 202 || r.status === 405 ? null : await r.json() };
  };
  return { rows, call, collide: () => { busy = 1; } };
}

describe('API y MCP', () => {
  it('rechaza sin clave o con otra clave', async () => {
    const { call } = await setup();
    expect((await call('api/resumen', undefined, '')).status).toBe(401);
    expect((await call('api/resumen', undefined, `nf_${'b'.repeat(43)}`)).status).toBe(401);
    expect((await call(`api/resumen/${KEY}`, undefined, '')).status).toBe(401);
  });
  it('agrega solo en los datos del dueño, sin pisar lo que guardó la app', async () => {
    const { call, rows, collide } = await setup();
    collide();
    expect((await call('api/movimientos', { tipo: 'ingreso', monto: 100, fecha: '2026-01-02' })).status).toBe(201);
    expect(rows.ana.data.movements.map((m: any) => m.amount)).toEqual([100, 1]);
    expect(rows.beto.data.movements).toEqual([]);
    expect((await call('api/movimientos', { tipo: 'gasto', monto: -5 })).status).toBe(400);
  });
  it('habla MCP con la clave en la dirección y calcula igual que la app', async () => {
    const { call, rows } = await setup();
    const mcp = (method: string, params?: unknown) => call(`mcp/${KEY}`, { jsonrpc: '2.0', id: 1, method, params }, '');
    expect((await mcp('initialize', {})).body.result.serverInfo.name).toBe('nexfin');
    expect((await mcp('tools/list')).body.result.tools).toHaveLength(6);
    expect((await call(`mcp/${KEY}`, { jsonrpc: '2.0', method: 'notifications/initialized' }, '')).status).toBe(202);
    await mcp('tools/call', { name: 'agregar_prestamo', arguments: { prestamista: 'BCP', monto: 1000, cuota: 100, meses: 12, cuotas_pagadas: 2 } });
    const out = JSON.parse((await mcp('tools/call', { name: 'resumen' })).body.result.content[0].text);
    expect([out.deudas, out.patrimonio_neto]).toEqual([1000, netWorth(rows.ana.data)]);
    expect((await mcp('tools/call', { name: 'borrar_todo' })).body.result.isError).toBe(true);
  });
});
