import { FormEvent, ReactNode, useEffect, useRef, useState } from 'react';
import { money } from './finance';

/** Una sola familia: naranjas y grises cálidos. */
export const COLORS = ['#ea580c', '#fb923c', '#fdba74', '#fed7aa', '#57504b', '#8a827d', '#bbb4af', '#ddd8d5'];

/** Número que cuenta hasta su nuevo valor. */
export function Amount({ value }: { value: number }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setShown(value); return; }
    const start = performance.now(), a = from.current;
    let raf = 0;
    const tick = (now: number) => {
      const k = Math.min(1, (now - start) / 700);
      from.current = a + (value - a) * (1 - Math.pow(1 - k, 3));
      setShown(from.current);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{money(shown)}</>;
}

export const Card = ({ title, action, children, className = '' }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={`card ${className}`}>
    {(title || action) && <header><h2>{title}</h2>{action}</header>}
    {children}
  </section>
);
export const Empty = ({ children }: { children: ReactNode }) => <p className="muted empty">{children}</p>;
export const Bar = ({ value, color }: { value: number; color?: string }) => (
  <div className="bar"><i style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color }} /></div>
);

export function Line({ points, height = 90 }: { points: number[]; height?: number }) {
  if (points.length < 2) return null;
  const min = Math.min(...points), span = Math.max(...points) - min || 1;
  const path = points.map((p, i) => `${(i / (points.length - 1)) * 300},${height - 4 - ((p - min) / span) * (height - 8)}`).join(' ');
  return (
    <svg className="line" viewBox={`0 0 300 ${height}`} preserveAspectRatio="none" role="img" aria-label="Evolución">
      <polygon points={`0,${height} ${path} 300,${height}`} />
      <polyline points={path} pathLength={1} />
    </svg>
  );
}

export function Donut({ items }: { items: { label: string; value: number }[] }) {
  const total = items.reduce((s, i) => s + i.value, 0);
  if (!total) return <Empty>Sin datos todavía.</Empty>;
  let offset = 25;
  return (
    <div className="donut">
      <svg viewBox="0 0 42 42" role="img" aria-label="Distribución">
        {items.map((it, i) => {
          const pct = (it.value / total) * 100;
          const c = <circle key={it.label} r="15.915" cx="21" cy="21" stroke={COLORS[i % COLORS.length]} strokeDasharray={`${pct} ${100 - pct}`} strokeDashoffset={offset} />;
          offset -= pct;
          return c;
        })}
      </svg>
      <ul>{items.map((it, i) => <li key={it.label}><b style={{ background: COLORS[i % COLORS.length] }} />{it.label}<span>{Math.round((it.value / total) * 100)}% · {money(it.value)}</span></li>)}</ul>
    </div>
  );
}

export interface Field { name: string; label: string; type?: 'text' | 'number' | 'date' | 'select' | 'password'; options?: [string, string][]; value?: string | number; optional?: boolean }

/** Formulario en hoja inferior; sirve para crear y editar cualquier registro. */
export function Sheet({ title, fields, onSave, onClose, submit = 'Guardar' }: { title: string; fields: Field[]; onSave: (v: Record<string, string>) => void; onClose: () => void; submit?: string }) {
  const [v, setV] = useState<Record<string, string>>(() => Object.fromEntries(fields.map((f) => [f.name, String(f.value ?? (f.type === 'select' ? f.options?.[0]?.[0] ?? '' : ''))])));
  const send = (e: FormEvent) => { e.preventDefault(); onSave(v); onClose(); };
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [onClose]);
  return (
    <div className="overlay" onClick={onClose}>
      <form className="sheet" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()} onSubmit={send}>
        <h2>{title}</h2>
        {fields.map((f) => (
          <label key={f.name}>{f.label}
            {f.type === 'select' ? (
              <select value={v[f.name]} onChange={(e) => setV({ ...v, [f.name]: e.target.value })}>{f.options!.map(([val, text]) => <option key={val} value={val}>{text}</option>)}</select>
            ) : (
              <input type={f.type ?? 'text'} step="any" min={f.type === 'number' ? 0 : undefined} required={!f.optional} value={v[f.name]} onChange={(e) => setV({ ...v, [f.name]: e.target.value })} />
            )}
          </label>
        ))}
        <div className="row"><button type="button" className="ghost" onClick={onClose}>Cancelar</button><button type="submit">{submit}</button></div>
      </form>
    </div>
  );
}
