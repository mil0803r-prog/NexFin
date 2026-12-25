import { useState } from 'react';
import { ymd } from './finance';
import { AiPrefs, PRICES, listModels, loadAi, priceOf, saveAi, usd } from './openai';
import { useStore } from './store';
import { Bar } from './ui';

export default function AiSettings() {
  const { d, set, toast, account } = useStore();
  const user = account?.email ?? 'local';
  const [ai, setAi] = useState(() => loadAi(user));
  const [models, setModels] = useState<string[]>(Object.keys(PRICES));
  const [loading, setLoading] = useState(false);
  const change = (patch: Partial<AiPrefs>) => setAi((p) => { const next = { ...p, ...patch }; saveAi(user, next); return next; });

  const refresh = async () => {
    setLoading(true);
    try { setModels(await listModels(ai.key)); toast('✓ Modelos de tu cuenta cargados'); }
    catch (e) { toast(e instanceof TypeError ? 'No se pudo conectar con OpenAI.' : (e as Error).message); }
    setLoading(false);
  };

  const price = priceOf(ai.model, ai);
  const setPrice = (i: 0 | 1, v: number) => {
    const next: [number, number] = [...(price ?? [0, 0])];
    next[i] = v;
    change({ prices: { ...ai.prices, [ai.model]: next } });
  };
  const month = d.aiSpend?.[ymd().slice(0, 7)] ?? 0;
  const uses = d.aiUses ?? [];
  const top = Math.max(...uses.map((u) => u.cost), 0);

  return (
    <>
      <label>Clave API de OpenAI (solo en este dispositivo)<input type="password" autoComplete="off" placeholder="sk-…" value={ai.key} onChange={(e) => change({ key: e.target.value.trim() })} /></label>
      <label>Modelo
        <select value={ai.model} onChange={(e) => change({ model: e.target.value })}>
          {[...new Set([ai.model, ...models])].map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
      </label>
      <button className="ghost" disabled={!ai.key || loading} onClick={refresh}>{loading ? 'Cargando…' : 'Cargar los modelos de mi cuenta'}</button>
      <div className="row">
        <label className="grow">US$ entrada / millón<input type="number" min={0} step="0.01" value={price?.[0] ?? ''} onChange={(e) => setPrice(0, Number(e.target.value))} /></label>
        <label className="grow">US$ salida / millón<input type="number" min={0} step="0.01" value={price?.[1] ?? ''} onChange={(e) => setPrice(1, Number(e.target.value))} /></label>
      </div>
      <p className="muted">{price ? 'Precio de referencia: compáralo con la página de precios de OpenAI y corrígelo si cambió.' : 'No tengo el precio de este modelo: escríbelo para calcular el gasto.'}</p>

      <div className="meter">
        <div><b>Gastado este mes</b><span>{usd(month)}{ai.budget > 0 && ` de ${usd(ai.budget)}`}</span></div>
        {ai.budget > 0 && <Bar value={(month / ai.budget) * 100} over={month > ai.budget} />}
      </div>
      <label>Límite mensual de aviso (US$, opcional)<input type="number" min={0} step="0.5" value={ai.budget || ''} onChange={(e) => change({ budget: Number(e.target.value) })} /></label>

      <b>Cada uso</b>
      {!uses.length && <p className="muted">Aquí verás cuánto costó cada pregunta a LIA.</p>}
      {uses.map((u) => (
        <div key={u.at} className="meter">
          <div><span>{u.question}<small>{new Date(u.at).toLocaleString('es-PE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · {u.model} · {u.input + u.output} tokens</small></span><b>{u.priced ? usd(u.cost) : 'sin precio'}</b></div>
          <Bar value={top ? (u.cost / top) * 100 : 0} />
        </div>
      ))}
      {uses.length > 0 && <button className="ghost" onClick={() => set((s) => ({ ...s, aiUses: [] }))}>Limpiar la lista</button>}
      <p className="muted">Es una estimación; el cobro real lo ves en tu cuenta de OpenAI. Se guardan los últimos 30 usos.</p>

      <label>Clave API de Gemini (se usa si no pones la de OpenAI)<input type="password" autoComplete="off" value={d.geminiKey} onChange={(e) => set((s) => ({ ...s, geminiKey: e.target.value.trim() }))} /></label>
    </>
  );
}
