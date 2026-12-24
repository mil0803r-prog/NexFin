import { Icon } from '../icons';
import { FormEvent, useState } from 'react';
import { Data, byCategory, cash, debt, inMonth, money, netWorth, parseEntry, portfolio, sumType, ymd } from '../finance';
import { addMovement, useStore } from '../store';
import { Card } from '../ui';

export function listen(onText: (t: string) => void, onError: (m: string) => void) {
  const SR = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;
  if (!SR) return onError('Este navegador no permite dictado por voz.');
  const r = new SR();
  r.lang = 'es-PE';
  r.onresult = (e: any) => onText(e.results[0][0].transcript);
  r.onerror = () => onError('No se pudo usar el micrófono.');
  r.start();
}

const summary = (d: Data) => {
  const ms = inMonth(d, ymd().slice(0, 7));
  return `Patrimonio ${money(netWorth(d))}; disponible ${money(cash(d))}; inversiones ${money(portfolio(d).value)}; deudas ${money(debt(d))}. Este mes: ingresos ${money(sumType(ms, 'income'))}, gastos ${money(sumType(ms, 'expense'))}. Por categoría: ${byCategory(d, ms).map((c) => `${c.label} ${money(c.value)}`).join(', ') || 'sin gastos'}. Metas: ${d.goals.map((g) => `${g.name} ${money(g.current)}/${money(g.target)}`).join(', ') || 'ninguna'}.`;
};

async function answer(q: string, d: Data): Promise<string> {
  if (!d.geminiKey) return `${summary(d)}\n\n(Para respuestas conversacionales agrega tu clave de Gemini en Ajustes.)`;
  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': d.geminiKey },
    body: JSON.stringify({ contents: [{ parts: [{ text: `Eres LIA, asesora financiera de Machine. Responde breve y en español.\nDatos del usuario: ${summary(d)}\nPregunta: ${q}` }] }] }),
  });
  if (!res.ok) return `Gemini respondió con error ${res.status}. Revisa tu clave.\n\n${summary(d)}`;
  return (await res.json()).candidates?.[0]?.content?.parts?.[0]?.text ?? 'Sin respuesta.';
}

export default function Lia() {
  const { d, set, toast } = useStore();
  const [chat, setChat] = useState<{ me: boolean; text: string }[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  const send = async (q: string) => {
    if (!q.trim() || busy) return;
    setText('');
    setChat((c) => [...c, { me: true, text: q }]);
    const p = /(gast|pagu|compr|recib|cobr|ingres)/i.test(q) && !q.includes('?') ? parseEntry(q, d) : null;
    if (p && p.amount > 0) {
      if (confirm(`¿Registrar ${p.type === 'income' ? 'ingreso' : 'gasto'} de ${money(p.amount)}?`)) {
        set((s) => addMovement(s, { ...p, accountId: s.accounts[0]?.id ?? '', toId: '', date: ymd() }));
        setChat((c) => [...c, { me: false, text: `Registrado: ${money(p.amount)}.` }]);
      }
      return;
    }
    setBusy(true);
    const reply = await answer(q, d).catch(() => `Sin conexión con Gemini.\n\n${summary(d)}`);
    setChat((c) => [...c, { me: false, text: reply }]);
    setBusy(false);
  };

  return (
    <Card>
      <div className="chat">
        <p className="bubble">Hola, soy LIA. Pregúntame por tus finanzas o dime “gasté 15 en taxi”.</p>
        {chat.map((m, i) => <p key={i} className={`bubble ${m.me ? 'me' : ''}`}>{m.text}</p>)}
        {busy && <p className="bubble">Analizando…</p>}
      </div>
      <div className="row wrap">{['¿En qué gasto más?', '¿Cómo voy con mis metas?', '¿Consejo para ahorrar hoy?'].map((q) => <button key={q} className="ghost" onClick={() => send(q)}>{q}</button>)}</div>
      <form className="row" onSubmit={(e: FormEvent) => { e.preventDefault(); send(text); }}>
        <input aria-label="Mensaje" placeholder="Escribe o habla…" value={text} onChange={(e) => setText(e.target.value)} />
        <button type="button" className="ghost" aria-label="Hablar" onClick={() => listen(send, toast)}><Icon name="mic" /></button>
        <button type="submit" aria-label="Enviar"><Icon name="send" /></button>
      </form>
    </Card>
  );
}
