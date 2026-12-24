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
  inicio: ['🏠', 'Inicio', Home], movimientos: ['↕️', 'Movimientos', Movements], inversiones: ['📈', 'Inversiones', Investments],
  cuentas: ['💳', 'Cuentas', Accounts], presupuesto: ['🧮', 'Presupuesto', Budget], metas: ['🎯', 'Metas', Goals],
  prestamos: ['🏦', 'Préstamos', Loans], calendario: ['📅', 'Calendario', Calendar], stats: ['📊', 'Estadísticas', Stats],
  lia: ['✨', 'LIA', Lia], ajustes: ['⚙️', 'Ajustes', Settings],
} as const;
type Page = keyof typeof PAGES;
const fromHash = (): Page => (location.hash.slice(1) in PAGES ? (location.hash.slice(1) as Page) : 'inicio');

export default function App() {
  const [d, setData] = useState<Data>(load);
  const [page, setPage] = useState<Page>(fromHash);
  const [adding, setAdding] = useState(false);
  const [msg, setMsg] = useState('');
  const set = useCallback((fn: (d: Data) => Data) => setData(fn), []);
  const toast = useCallback((m: string) => setMsg(m), []);

  useEffect(() => { try { save(d); } catch { setMsg('No se pudo guardar: almacenamiento lleno.'); } document.documentElement.dataset.theme = d.theme; }, [d]);
  useEffect(() => { const on = () => { setPage(fromHash()); scrollTo(0, 0); }; addEventListener('hashchange', on); return () => removeEventListener('hashchange', on); }, []);
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(''), 3000); return () => clearTimeout(t); }, [msg]);
  // Sincroniza cambios hechos en otra pestaña.
  useEffect(() => { const on = () => setData(load()); addEventListener('storage', on); return () => removeEventListener('storage', on); }, []);

  const View = PAGES[page][2];
  return (
    <Ctx.Provider value={{ d, set, toast }}>
      <nav>
        <strong>Finanzas Mil <em>pro</em></strong>
        {Object.entries(PAGES).map(([key, [icon, label]]) => (
          <a key={key} href={`#${key}`} aria-current={page === key ? 'page' : undefined}><span>{icon}</span>{label}</a>
        ))}
      </nav>
      <main key={page}><h1>{PAGES[page][1]}</h1><View /></main>
      <button className="fab" aria-label="Nuevo movimiento" onClick={() => setAdding(true)}>+</button>
      {adding && <MovementSheet onClose={() => setAdding(false)} />}
      {msg && <div className="toast" role="status">{msg}</div>}
    </Ctx.Provider>
  );
}
