import { FormEvent, ReactNode, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { money } from './finance';
import { Icon, IconName } from './icons';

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
      const k = Math.min(1, (now - start) / 600);
      from.current = a + (value - a) * (1 - Math.pow(1 - k, 3));
      setShown(from.current);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{money(shown)}</>;
}

export const Card = ({ title, sub, action, children, className = '' }: { title?: ReactNode; sub?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={`card ${className}`}>
    {(title || action) && <header><div><h2>{title}</h2>{sub && <small>{sub}</small>}</div>{action}</header>}
    {children}
  </section>
);
export const Empty = ({ icon = 'tag', title, children, action }: { icon?: IconName; title: string; children?: ReactNode; action?: ReactNode }) => (
  <div className="empty"><span className="badge"><Icon name={icon} size={24} /></span><b>{title}</b>{children && <p>{children}</p>}{action}</div>
);
export const Bar = ({ value, over }: { value: number; over?: boolean }) => (
  <div className={`bar ${over ? 'over' : ''}`}><i style={{ width: `${Math.max(0, Math.min(100, value))}%` }} /></div>
);
export function Ring({ value }: { value: number }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <svg className="ring" viewBox="0 0 42 42" role="img" aria-label={`${Math.round(v)}%`}>
      <circle r="17" cx="21" cy="21" /><circle r="17" cx="21" cy="21" pathLength={100} strokeDasharray={`${v} 100`} />
      <text x="21" y="24.5">{Math.round(value)}%</text>
    </svg>
  );
}

export function Line({ points, height = 90 }: { points: number[]; height?: number }) {
  if (points.length < 2) return null;
  const min = Math.min(...points), max = Math.max(...points), span = max - min;
  const path = points.map((p, i) => `${(i / (points.length - 1)) * 300},${span ? height - 4 - ((p - min) / span) * (height - 10) : height / 2}`).join(' ');
  return (
    <svg className="line" style={{ height }} viewBox={`0 0 300 ${height}`} preserveAspectRatio="none" role="img" aria-label="Evolución">
      <polygon points={`0,${height} ${path} 300,${height}`} />
      <polyline points={path} />
    </svg>
  );
}

/** Barras de ingresos y gastos por mes. */
export function Columns({ data }: { data: { label: string; income: number; expense: number }[] }) {
  const max = Math.max(1, ...data.flatMap((d) => [d.income, d.expense]));
  return (
    <>
      <div className="columns">
        {data.map((d) => (
          <div key={d.label} title={`${d.label}: ingresos ${money(d.income)}, gastos ${money(d.expense)}`}>
            <span><i style={{ height: `${(d.income / max) * 100}%` }} /><i className="alt" style={{ height: `${(d.expense / max) * 100}%` }} /></span>
            <small>{d.label}</small>
          </div>
        ))}
      </div>
      <p className="legend"><b />Ingresos<b className="alt" />Gastos</p>
    </>
  );
}

export function Donut({ items }: { items: { label: string; value: number }[] }) {
  const total = items.reduce((s, i) => s + i.value, 0);
  if (!total) return <Empty icon="pie" title="Sin datos todavía" />;
  let offset = 25;
  return (
    <div className="donut">
      <div>
        <svg viewBox="0 0 42 42" role="img" aria-label="Distribución">
          {items.map((it, i) => {
            const pct = (it.value / total) * 100;
            const c = <circle key={it.label} r="15.915" cx="21" cy="21" stroke={COLORS[i % COLORS.length]} strokeDasharray={`${pct} ${100 - pct}`} strokeDashoffset={offset} />;
            offset -= pct;
            return c;
          })}
        </svg>
        <p><small>Total</small><b>{money(total)}</b></p>
      </div>
      <ul>{items.map((it, i) => <li key={it.label}><b style={{ background: COLORS[i % COLORS.length] }} /><span>{it.label}</span><em>{money(it.value)}</em><small>{Math.round((it.value / total) * 100)}%</small></li>)}</ul>
    </div>
  );
}

export interface Field {
  name: string; label: string; type?: 'text' | 'number' | 'date' | 'select' | 'password' | 'time' | 'segment' | 'amount';
  options?: [string, string][]; value?: string | number; optional?: boolean; half?: boolean;
  when?: (v: Record<string, string>) => boolean;
}

/** Formulario en hoja inferior (móvil) o ventana centrada (PC). */
export function Sheet({ title, fields, onSave, onClose, onDelete, submit = 'Guardar' }: { title: string; fields: Field[]; onSave: (v: Record<string, string>) => void; onClose: () => void; onDelete?: () => void; submit?: string }) {
  const [v, setV] = useState<Record<string, string>>(() => Object.fromEntries(fields.map((f) => [f.name, String(f.value ?? (f.type === 'select' || f.type === 'segment' ? f.options?.[0]?.[0] ?? '' : ''))])));
  const send = (e: FormEvent) => { e.preventDefault(); onSave(v); onClose(); };
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', esc);
    document.body.style.overflow = 'hidden';
    return () => { removeEventListener('keydown', esc); document.body.style.overflow = ''; };
  }, [onClose]);
  const change = (name: string, value: string) => setV((s) => ({ ...s, [name]: value }));
  return createPortal(
    <div className="overlay" onClick={onClose}>
      <form className="sheet" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()} onSubmit={send}>
        <header><h2>{title}</h2><button type="button" className="icon" aria-label="Cerrar" onClick={onClose}><Icon name="close" /></button></header>
        <div className="fields">
          {fields.filter((f) => !f.when || f.when(v)).map((f) =>
            f.type === 'segment' ? (
              <div key={f.name} className="segment" role="radiogroup" aria-label={f.label}>
                {f.options!.map(([val, text]) => <button key={val} type="button" role="radio" aria-checked={v[f.name] === val} onClick={() => change(f.name, val)}>{text}</button>)}
              </div>
            ) : (
              <label key={f.name} className={`${f.half ? 'half' : ''} ${f.type === 'amount' ? 'amount' : ''}`}>{f.label}
                {f.type === 'select' ? (
                  <select value={v[f.name]} onChange={(e) => change(f.name, e.target.value)}>{f.options!.map(([val, text]) => <option key={val} value={val}>{text}</option>)}</select>
                ) : f.type === 'amount' ? (
                  <input type="number" inputMode="decimal" step="0.01" min={0} placeholder="0.00" autoFocus required={!f.optional} value={v[f.name]} onChange={(e) => change(f.name, e.target.value)} />
                ) : (
                  <input type={f.type ?? 'text'} step="any" min={f.type === 'number' ? 0 : undefined} required={!f.optional} value={v[f.name]} onChange={(e) => change(f.name, e.target.value)} />
                )}
              </label>
            ),
          )}
        </div>
        <footer>
          {onDelete && <button type="button" className="ghost" onClick={() => { onDelete(); onClose(); }}><Icon name="trash" />Eliminar</button>}
          <button type="submit" className="grow">{submit}</button>
        </footer>
      </form>
    </div>,
    document.body,
  );
}
