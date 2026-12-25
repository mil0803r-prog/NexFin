// OpenAI para LIA. La clave y las preferencias se quedan en el dispositivo, fuera de los datos sincronizados.

export interface AiPrefs { key: string; model: string; prices: Record<string, [number, number]>; budget: number }

/**
 * US$ por millón de tokens [entrada, salida]. Referencia de diciembre 2026, tomada de resultados de búsqueda
 * (no verificada en la página oficial); la persona puede corregirla en Ajustes.
 */
export const PRICES: Record<string, [number, number]> = {
  'gpt-6-luna': [0.1, 0.5], 'gpt-6.1-terra': [1, 5], 'gpt-6-sol': [2, 10], 'gpt-6.2-sol': [2, 10], 'gpt-6.2-astra': [8, 40], 'gpt-6.3-astra': [8, 40],
};
export const DEFAULT_MODEL = 'gpt-6-luna';

const slot = (user: string) => `nexfin_openai_${user}`;
export function loadAi(user: string): AiPrefs {
  const base: AiPrefs = { key: '', model: DEFAULT_MODEL, prices: {}, budget: 0 };
  try { return { ...base, ...JSON.parse(localStorage.getItem(slot(user)) ?? '{}') }; } catch { return base; }
}
export const saveAi = (user: string, p: AiPrefs) => localStorage.setItem(slot(user), JSON.stringify(p));
export const forgetAi = (user: string) => localStorage.removeItem(slot(user));

export const priceOf = (model: string, p: Pick<AiPrefs, 'prices'>): [number, number] | undefined =>
  p.prices[model] ?? PRICES[model.replace(/-\d{4}-\d{2}-\d{2}$/, '')];
export const costOf = (input: number, output: number, price?: [number, number]) => (price ? (input * price[0] + output * price[1]) / 1e6 : 0);
export const usd = (n: number) => `US$ ${n.toFixed(n > 0 && n < 0.01 ? 5 : n < 1 ? 4 : 2)}`;

/** Solo modelos de conversación: fuera audio, imagen, embeddings y los que no usan chat/completions. */
export const isChatModel = (id: string) => /^(gpt-|o\d)/.test(id) && !/audio|realtime|transcri|tts|image|search|embed|moderation|instruct|codex|-pro\b|live/.test(id);

async function call(path: string, key: string, body?: unknown) {
  const res = await fetch(`https://api.openai.com/v1/${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${key}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(res.status === 401 ? 'Clave de OpenAI inválida.' : out.error?.message ?? `OpenAI respondió con error ${res.status}.`);
  return out;
}

export const listModels = async (key: string): Promise<string[]> =>
  (await call('models', key)).data.map((m: { id: string }) => m.id).filter(isChatModel).sort();

export async function chatOpenAi(p: AiPrefs, system: string, turns: { me: boolean; text: string }[]) {
  const out = await call('chat/completions', p.key, {
    model: p.model,
    messages: [{ role: 'system', content: system }, ...turns.map((t) => ({ role: t.me ? 'user' : 'assistant', content: t.text }))],
  });
  const input = out.usage?.prompt_tokens ?? 0, output = out.usage?.completion_tokens ?? 0;
  return { text: (out.choices?.[0]?.message?.content as string) || 'Sin respuesta.', input, output };
}
