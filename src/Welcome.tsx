import '@fontsource-variable/sora';
import './welcome.css';

const GoogleIcon = () => (
  <svg viewBox="0 0 48 48" width="22" height="22" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

const WORDS = ['controlar tus gastos', 'hacer crecer tu dinero', 'cumplir tus metas'];

export default function Welcome({ onStart, error }: { onStart: () => void; error: string }) {
  return (
    <main className="welcome">
      <section className="w-text">
        <div className="w-brand"><img src="./logo.svg" alt="" />NexFin</div>
        <h1>Este es el lugar correcto para <em>mejorar tus finanzas</em></h1>
        <p className="w-rotate">
          <span className="sr">Controla tus gastos, haz crecer tu dinero y cumple tus metas.</span>
          <span aria-hidden="true">Aquí vas a</span>
          <span className="w-words" aria-hidden="true">{WORDS.map((w, i) => <b key={w} style={{ animationDelay: `${i * 3}s` }}>{w}</b>)}</span>
        </p>
        <button className="w-google" onClick={onStart}><GoogleIcon />Empezar con Google</button>
        {error && <p role="alert">No se pudo iniciar sesión: {error}</p>}
        <small>Gratis. Cada cuenta ve solo sus datos.</small>
      </section>

      <div className="w-art" aria-hidden="true">
        <div className="w-card">
          <img src="./logo.svg" alt="" />
          <svg viewBox="0 0 300 140">
            {[44, 62, 54, 80, 98, 122].map((h, i) => <rect key={i} x={14 + i * 48} y={136 - h} width="30" height={h} rx="8" style={{ animationDelay: `${0.3 + i * 0.12}s` }} />)}
            <path d="M14 108 70 84l46 10 52-36 46-14 68-34" pathLength={1} />
          </svg>
        </div>
        <span className="w-chip a">↗ Ingresos</span>
        <span className="w-chip b">◎ Metas</span>
        <span className="w-chip c">▲ Inversiones</span>
      </div>
    </main>
  );
}
