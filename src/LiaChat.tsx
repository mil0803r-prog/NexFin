import { FormEvent, useEffect, useRef, useState } from 'react';
import { Data, money, parseEntry, ymd } from './finance';
import { Icon } from './icons';
import { instructions, localAnswer } from './lia';
import { chatOpenAi, costOf, loadAi, priceOf, usd } from './openai';
import { addMovement, useStore } from './store';

export function listen(onText: (t: string) => void, onError: (m: string) => void) {
  const SR = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;
  if (!SR) return onError('Este navegador no permite dictado por voz.');
  const r = new SR();
  r.lang = 'es-PE';
  r.onresult = (e: any) => onText(e.results[0][0].transcript);
  r.onerror = () => onError('No se pudo usar el micrófono.');
  r.start();
}

/** La cara de LIA: una asistente sonriente con audífonos y un destello. */
const Face = () => (
  <svg className="face" viewBox="0 0 64 64" aria-hidden="true">
    <path d="M14 33v-4a18 18 0 0 1 36 0v4" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
    <rect x="15" y="22" width="34" height="29" rx="14" fill="#fff" />
    <rect x="8" y="30" width="8" height="14" rx="4" fill="#fff" />
    <rect x="48" y="30" width="8" height="14" rx="4" fill="#fff" />
    <ellipse cx="25.5" cy="35" rx="3" ry="4" fill="#c2410c" />
    <ellipse cx="38.500" cy="35" rx="3" ry="4" fill="#c2410c" />
    <path d="M26 43q6 5 12 0" fill="none" stroke="#c2410c" strokeWidth="3" strokeLinecap="round" />
    <path d="M52 44q0 11-14 12" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
    <circle cx="36" cy="56" r="3.5" fill="#fff" />
    <path d="M52 4l2.5 6.5L61 13l-6.500 2.500L52 22l-2.500-6.500L43 13l6.500-2.500z" fill="#fff" />
  </svg>
);

interface Msg { me: boolean; text: string; note?: string }

async function answer(q: string, chat: Msg[], d: Data): Promise<string> {
  if (!d.geminiKey) return localAnswer(q, d);
  const turns = [...chat.slice(-8), { me: true, text: q }].map((m) => ({ role: m.me ? 'user' : 'model', parts: [{ text: m.text }] }));
  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': d.geminiKey },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: instructions(d) }] }, contents: turns }),
  });
  if (!res.ok) return `Gemini respondió con error ${res.status}. Revisa tu clave.\n\n${localAnswer(q, d)}`;
  return (await res.json()).candidates?.[0]?.content?.parts?.[0]?.text ?? localAnswer(q, d);
}

/** Botón flotante de la asesora. El panel queda montado para no perder la conversación. */
export default function Lia() {
  const { d, set, toast, account } = useStore();
  const user = account?.email ?? 'local';
  const [open, setOpen] = useState(false);
  const [chat, setChat] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { if (open) end.current?.scrollIntoView({ block: 'nearest' }); }, [chat, busy, open]);
  useEffect(() => {
    const close = () => setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && close();
    addEventListener('hashchange', close);
    addEventListener('keydown', esc);
    return () => { removeEventListener('hashchange', close); removeEventListener('keydown', esc); };
  }, []);

  const say = (me: boolean, t: string, note?: string) => setChat((c) => [...c, { me, text: t, note }]);
  const send = async (q: string) => {
    if (!q.trim() || busy) return;
    setText('');
    say(true, q);
    const p = /(gast[eé]|pagu[eé]|compr[eé]|recib[ií]|cobr[eé])/i.test(q) && !q.includes('?') ? parseEntry(q, d) : null;
    if (p && p.amount > 0) {
      const what = `${p.type === 'income' ? 'ingreso' : 'gasto'} de ${money(p.amount)}`;
      if (!confirm(`¿Registrar ${what}?`)) return say(false, 'No registré nada.');
      set((s) => addMovement(s, { ...p, accountId: s.accounts[0]?.id ?? '', toId: '', date: ymd() }));
      return say(false, `Registrado: ${what}.`);
    }
    setBusy(true);
    const ai = loadAi(user);
    if (ai.key) await askOpenAi(q, ai);
    else say(false, await answer(q, chat, d).catch(() => `Sin conexión con Gemini.\n\n${localAnswer(q, d)}`));
    setBusy(false);
  };

  const askOpenAi = async (q: string, ai: ReturnType<typeof loadAi>) => {
    try {
      const r = await chatOpenAi(ai, instructions(d), [...chat.slice(-8), { me: true, text: q }]);
      const price = priceOf(ai.model, ai), cost = costOf(r.input, r.output, price);
      const at = new Date().toISOString(), month = ymd().slice(0, 7);
      const total = (d.aiSpend?.[month] ?? 0) + cost;
      set((s) => ({
        ...s,
        aiSpend: { ...s.aiSpend, [month]: (s.aiSpend?.[month] ?? 0) + cost },
        aiUses: [{ at, model: ai.model, question: q.slice(0, 80), input: r.input, output: r.output, cost, priced: !!price }, ...(s.aiUses ?? [])].slice(0, 30),
      }));
      say(false, r.text, `${price ? `≈ ${usd(cost)}` : 'sin precio'} · ${r.input + r.output} tokens`);
      if (ai.budget > 0 && total > ai.budget) toast('Pasaste tu límite mensual de IA.');
    } catch (e) {
      const why = e instanceof TypeError ? 'No se pudo conectar con OpenAI.' : (e as Error).message;
      say(false, `${why}\n\n${localAnswer(q, d)}`);
    }
  };

  return (
    <>
      <button className="fab lia" aria-label="Asesora LIA" aria-expanded={open} onClick={() => setOpen(true)}><Face /></button>
      <div className="overlay lia-wrap" hidden={!open} onClick={() => setOpen(false)}>
        <section className="sheet" role="dialog" aria-label="Asesora LIA" onClick={(e) => e.stopPropagation()}>
          <header><span className="avatar"><Face /></span><div className="grow"><h2>LIA</h2><small className="muted">{loadAi(user).key ? `OpenAI ${loadAi(user).model}: recibe tus datos` : d.geminiKey ? 'Con IA de Google: recibe tus datos' : 'Conoce tus datos y la app'}</small></div><button type="button" className="icon" aria-label="Cerrar" onClick={() => setOpen(false)}><Icon name="close" /></button></header>
          <div className="chat">
            <p className="bubble">Hola, soy LIA. Pregúntame por tus finanzas, cómo usar la app, o dime “gasté 15 en taxi”.</p>
            {chat.map((m, i) => <p key={i} className={`bubble ${m.me ? 'me' : ''}`}>{m.text}{m.note && <small>{m.note}</small>}</p>)}
            {busy && <p className="bubble">Analizando…</p>}
            <div ref={end} />
          </div>
          <footer>
            <div className="hints">{['¿Cuánto tengo?', '¿En qué gasto más?', '¿Qué me falta pagar?', '¿Cómo importo mis datos?'].map((h) => <button key={h} type="button" className="ghost" onClick={() => send(h)}>{h}</button>)}</div>
            <form className="row" onSubmit={(e: FormEvent) => { e.preventDefault(); send(text); }}>
              <input aria-label="Mensaje" placeholder="Escribe o habla…" value={text} onChange={(e) => setText(e.target.value)} />
              <button type="button" className="ghost" aria-label="Hablar" onClick={() => listen(send, toast)}><Icon name="mic" /></button>
              <button type="submit" aria-label="Enviar"><Icon name="send" /></button>
            </form>
          </footer>
        </section>
      </div>
    </>
  );
}
