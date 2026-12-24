import '@fontsource-variable/sora';
import { PointerEvent, useEffect, useState } from 'react';
import './welcome.css';

const GoogleIcon = () => (
  <svg viewBox="0 0 48 48" width="22" height="22" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

/** Dibujos de línea de 24×24. */
const ICONS = {
  wallet: 'M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h11M16 13.5h.01',
  coins: 'M12 8c3.900 0 7-1.300 7-3s-3.100-3-7-3-7 1.300-7 3 3.100 3 7 3ZM5 5v14c0 1.700 3.100 3 7 3s7-1.300 7-3V5M5 10c0 1.700 3.100 3 7 3s7-1.300 7-3M5 15c0 1.700 3.100 3 7 3s7-1.300 7-3',
  pig: 'M5 11a7 6 0 0 1 12-3l3-1v4l1.500 1v4h-3l-1.500 3h-3v-2h-3v2H8l-1.500-3.500A6 6 0 0 1 5 11ZM15 11h.01M9 8h4',
  trend: 'M3 17l6-6 4 4 8-8M15 7h6v6',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM12 12h.01',
  card: 'M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM3 10h18M7 15h4',
  pie: 'M12 3v9h9M20.500 15.500A9 9 0 1 1 8.500 3.500',
  calendar: 'M4 6h16v15H4ZM4 11h16M8 3v5M16 3v5',
};
type IconKey = keyof typeof ICONS;
const Line = ({ name }: { name: IconKey }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[name]} /></svg>
);

/** Fondo: los iconos repetidos en una rejilla pareja, sin huecos. */
function Pattern() {
  const names: IconKey[] = ['wallet', 'trend', 'coins', 'target', 'card', 'pie', 'pig', 'calendar'];
  return (
    <svg className="w-bg" aria-hidden="true">
      <defs>
        <pattern id="w-icons" width="288" height="144" patternUnits="userSpaceOnUse">
          {names.map((n, i) => (
            <g key={n} transform={`translate(${(i % 4) * 72 + (i < 4 ? 22 : 40)} ${i < 4 ? 22 : 94}) scale(1.2)`}><path d={ICONS[n]} /></g>
          ))}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#w-icons)" />
    </svg>
  );
}

const FEATURES: [IconKey, string, string][] = [
  ['wallet', 'Controla tus gastos', 'Sabes en qué se va tu dinero.'],
  ['target', 'Cumple tus metas', 'Ahorra con un objetivo claro.'],
  ['trend', 'Sigue tus inversiones', 'Mira cómo crece tu patrimonio.'],
];

const TABS = [
  { id: 'ingresos', label: 'Ingresos', icon: 'coins' },
  { id: 'metas', label: 'Metas', icon: 'target' },
  { id: 'inversiones', label: 'Inversiones', icon: 'trend' },
] as const;
type Tab = (typeof TABS)[number]['id'];

/** Cuenta desde cero hasta el valor. */
function Count({ to, prefix = '', suffix = '' }: { to: number; prefix?: string; suffix?: string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return setN(to);
    let frame = 0;
    const start = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / 900);
      setN(Math.round(to * (1 - (1 - k) ** 3)));
      if (k < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [to]);
  return <>{prefix}{n.toLocaleString('es-PE')}{suffix}</>;
}

function Demo({ tab }: { tab: Tab }) {
  if (tab === 'ingresos') return (
    <>
      <span>Ingresos del mes</span>
      <strong><Count to={3200} prefix="S/ " /></strong>
      <svg viewBox="0 0 300 130" preserveAspectRatio="xMidYMax meet">{[44, 62, 54, 80, 98, 122].map((h, i) => <rect key={i} x={6 + i * 50} y={128 - h} width="34" height={h} rx="9" style={{ animationDelay: `${i * 0.08}s` }} />)}</svg>
    </>
  );
  if (tab === 'metas') return (
    <>
      <span>Tus metas</span>
      <strong><Count to={72} suffix="%" /></strong>
      <ul>
        {([['Viaje a Cusco', 72], ['Moto nueva', 45], ['Fondo de emergencia', 88]] as const).map(([name, pct], i) => (
          <li key={name}>{name}<b>{pct}%</b><i style={{ width: `${pct}%`, animationDelay: `${i * 0.12}s` }} /></li>
        ))}
      </ul>
    </>
  );
  return (
    <>
      <span>Rendimiento</span>
      <strong><Count to={12} prefix="+" suffix="%" /></strong>
      <svg viewBox="0 0 300 130">
        <path className="area" d="M6 112 62 86l46 12 52-42 46-12 88-34V130H6Z" />
        <path className="line" d="M6 112 62 86l46 12 52-42 46-12 88-34" pathLength={1} />
      </svg>
    </>
  );
}

export default function Welcome({ onStart, error }: { onStart: () => void; error: string }) {
  const [tab, setTab] = useState<Tab>('ingresos');
  const [auto, setAuto] = useState(true);
  const [taps, setTaps] = useState<{ id: number; x: number; y: number }[]>([]);
  const [going, setGoing] = useState(false);

  // Las vistas pasan solas hasta que la persona elige una.
  useEffect(() => {
    if (!auto || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => setTab((c) => TABS[(TABS.findIndex((x) => x.id === c) + 1) % TABS.length].id), 4200);
    return () => clearInterval(t);
  }, [auto]);
  // Si vuelve atrás desde Google, el botón se reactiva.
  useEffect(() => { const on = () => setGoing(false); addEventListener('pageshow', on); return () => removeEventListener('pageshow', on); }, []);
  useEffect(() => { if (error) setGoing(false); }, [error]);

  const press = (e: PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    const tap = { id: e.timeStamp, x: e.clientX - r.left, y: e.clientY - r.top };
    setTaps((all) => [...all.slice(-5), tap]);
  };

  return (
    <main className="welcome" onPointerDown={press}>
      <Pattern />
      <div className="w-main">
        <section className="w-intro">
          <div className="w-brand"><img src="./logo.svg" alt="" />NexFin</div>
          <h1>Este es el lugar correcto para <em>mejorar tus finanzas</em></h1>
          <p>Controla tus gastos, cumple tus metas e invierte mejor.</p>
          <ul>
            {FEATURES.map(([icon, title, text]) => <li key={title}><span><Line name={icon} /></span><div><b>{title}</b>{text}</div></li>)}
          </ul>
        </section>

        <section className="w-start">
          <div className="w-tabs" role="group" aria-label="Ver ejemplo">
            {TABS.map((t) => (
              <button key={t.id} aria-pressed={tab === t.id} onClick={() => { setTab(t.id); setAuto(false); }}><Line name={t.icon} />{t.label}</button>
            ))}
          </div>
          <div className="w-card" key={tab}><Demo tab={tab} /><em>Ejemplo</em></div>
          <button className="w-google" disabled={going} onClick={() => { setGoing(true); onStart(); }}>
            {going ? <span className="w-spin" /> : <GoogleIcon />}{going ? 'Abriendo Google…' : 'Empezar con Google'}
          </button>
          {error && <p role="alert">No se pudo iniciar sesión: {error}</p>}
          <small>Gratis. Cada cuenta ve solo sus datos.</small>
        </section>
      </div>

      {taps.map((t) => (
        <span key={t.id} className="w-tap" style={{ left: t.x, top: t.y }} aria-hidden="true" onAnimationEnd={() => setTaps((all) => all.filter((x) => x.id !== t.id))}>
          <i /><b>S/</b><b>S/</b><b>S/</b>
        </span>
      ))}
    </main>
  );
}
