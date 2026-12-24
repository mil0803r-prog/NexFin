import { useCallback, useEffect, useState } from 'react';
import { Data } from './finance';
import { Ctx, load, save } from './store';
import { MovementSheet } from './pages/Movements';
import Home from './pages/Home';
import Movements from './pages/Movements';
import Investments from './pages/Investments';
import Accounts from './pages/Accounts';
import Loans from './pages/Loans';
import { Budget, Goals } from './pages/Plan';
import { Calendar, Stats } from './pages/Insights';
import Lia from './pages/Lia';
import Settings from './pages/Settings';

const PAGES = {
  inicio: ['M3 11l9-8 9 8M5 10v10h14V10', 'Inicio', Home], movimientos: ['M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4', 'Movimientos', Movements], inversiones: ['M3 17l6-6 4 4 8-8M15 7h6v6', 'Inversiones', Investments],
  cuentas: ['M3 6h18v12H3zM3 10h18', 'Cuentas', Accounts], presupuesto: ['M12 3a9 9 0 1 0 9 9h-9zM16 3.9V8h4.1', 'Presupuesto', Budget], metas: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', 'Metas', Goals],
  prestamos: ['M3 9l9-6 9 6H3zM5 9v9M10 9v9M14 9v9M19 9v9M3 21h18', 'Préstamos', Loans], calendario: ['M4 5h16v16H4zM4 10h16M8 3v4M16 3v4', 'Calendario', Calendar], stats: ['M5 21V11M12 21V4M19 21v-7', 'Estadísticas', Stats],
  lia: ['M4 4h16v12H9l-5 4z', 'LIA', Lia], ajustes: ['M4 7h10M18 7h2M14 5v4M4 17h4M12 17h8M8 15v4', 'Ajustes', Settings],
} as const;
type Page = keyof typeof PAGES;
const fromHash = (): Page => (location.hash.slice(1) in PAGES ? (location.hash.slice(1) as Page) : 'inicio');

export default function App() {
  const [d, setData] = useState<Data>(load);
  const [page, setPage] = useState<Page>(fromHash);
  const [adding, setAdding] = useState(false);
  const [msg, setMsg] = useState('');
  const [more, setMore] = useState(false);
  const set = useCallback((fn: (d: Data) => Data) => setData(fn), []);
  const toast = useCallback((m: string) => setMsg(m), []);

  useEffect(() => { try { save(d); } catch { setMsg('No se pudo guardar: almacenamiento lleno.'); } }, [d]);
  useEffect(() => { const on = () => { setPage(fromHash()); setMore(false); scrollTo(0, 0); }; addEventListener('hashchange', on); return () => removeEventListener('hashchange', on); }, []);
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(''), 3000); return () => clearTimeout(t); }, [msg]);
  // Sincroniza cambios hechos en otra pestaña.
  useEffect(() => { const on = () => setData(load()); addEventListener('storage', on); return () => removeEventListener('storage', on); }, []);

  const View = PAGES[page][2];
  return (
    <Ctx.Provider value={{ d, set, toast }}>
      {more && <div className="scrim" onClick={() => setMore(false)} />}
      <nav className={more ? 'open' : ''}>
        <strong>Finanzas Mil <em>pro</em></strong>
        {Object.entries(PAGES).map(([key, [icon, label]], i) => (
          <a key={key} href={`#${key}`} className={i >= 4 ? 'extra' : undefined} onClick={() => setMore(false)} aria-current={page === key ? 'page' : undefined}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={icon} /></svg>{label}</a>
        ))}
        <button className="more" aria-expanded={more} aria-current={Object.keys(PAGES).indexOf(page) >= 4 ? 'page' : undefined} onClick={() => setMore(!more)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h.01M12 12h.01M19 12h.01" /></svg>Más
        </button>
      </nav>
      <main key={page}><h1>{PAGES[page][1]}</h1><View /></main>
      <button className="fab" aria-label="Nuevo movimiento" onClick={() => setAdding(true)}>+</button>
      {adding && <MovementSheet onClose={() => setAdding(false)} />}
      {msg && <div className="toast" role="status">{msg}</div>}
    </Ctx.Provider>
  );
}
