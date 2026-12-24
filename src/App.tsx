import { useCallback, useEffect, useState } from 'react';
import { Data } from './finance';
import { Ctx, load, save } from './store';
import { Icon, IconName } from './icons';
import Home from './pages/Home';
import Movements, { MovementSheet } from './pages/Movements';
import Investments from './pages/Investments';
import Accounts from './pages/Accounts';
import Loans from './pages/Loans';
import { Budget, Goals } from './pages/Plan';
import { Calendar, Stats } from './pages/Insights';
import Lia from './pages/Lia';
import Settings from './pages/Settings';

const PAGES = {
  inicio: ['home', 'Inicio', Home], movimientos: ['swap', 'Movimientos', Movements], inversiones: ['trend', 'Inversiones', Investments], cuentas: ['wallet', 'Cuentas', Accounts],
  presupuesto: ['pie', 'Presupuesto', Budget], metas: ['target', 'Metas', Goals], prestamos: ['bank', 'Préstamos', Loans], calendario: ['calendar', 'Calendario', Calendar],
  stats: ['bars', 'Estadísticas', Stats], lia: ['chat', 'Asesora LIA', Lia], ajustes: ['sliders', 'Ajustes', Settings],
} satisfies Record<string, [IconName, string, () => import("react").JSX.Element]>;
type Page = keyof typeof PAGES;
const GROUPS: [string, Page[]][] = [['General', ['inicio', 'movimientos', 'cuentas', 'inversiones']], ['Planificación', ['presupuesto', 'metas', 'prestamos', 'calendario']], ['Herramientas', ['stats', 'lia', 'ajustes']]];
const fromHash = (): Page => (location.hash.slice(1) in PAGES ? (location.hash.slice(1) as Page) : 'inicio');

export default function App() {
  const [d, setData] = useState<Data>(load);
  const [page, setPage] = useState<Page>(fromHash);
  const [adding, setAdding] = useState(false);
  const [more, setMore] = useState(false);
  const [msg, setMsg] = useState('');
  const set = useCallback((fn: (d: Data) => Data) => setData(fn), []);
  const toast = useCallback((m: string) => setMsg(m), []);

  useEffect(() => { try { save(d); } catch { setMsg('No se pudo guardar: almacenamiento lleno.'); } }, [d]);
  useEffect(() => { const on = () => { setPage(fromHash()); setMore(false); scrollTo(0, 0); }; addEventListener('hashchange', on); return () => removeEventListener('hashchange', on); }, []);
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(''), 3000); return () => clearTimeout(t); }, [msg]);
  useEffect(() => { const on = () => setData(load()); addEventListener('storage', on); return () => removeEventListener('storage', on); }, []);

  const [, title, View] = PAGES[page];
  const link = (key: Page) => (
    <a key={key} href={`#${key}`} aria-current={page === key ? 'page' : undefined} onClick={() => setMore(false)}><Icon name={PAGES[key][0]} />{PAGES[key][1]}</a>
  );
  const hour = new Date().getHours();
  const hello = `${hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches'}${d.name ? `, ${d.name}` : ''}`;
  const today = new Date().toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' });
  return (
    <Ctx.Provider value={{ d, set, toast }}>
      <aside>
        <div className="brand"><img src="./icon.svg" alt="" width={40} height={40} /><div><span>machine</span><small>Tu dinero en marcha</small></div></div>
        {GROUPS.map(([name, keys]) => <nav key={name} aria-label={name}><h3>{name}</h3>{keys.map(link)}</nav>)}
        <p>Tus datos se guardan solo en este dispositivo.</p>
      </aside>
      <div className="page">
        <header className="top">
          <a className="mob mark" href="#inicio" aria-label="Machine, inicio"><img src="./icon.svg" alt="" width={42} height={42} /></a>
          <div className="grow">
            <h1>{page === 'inicio' ? hello : title}</h1>
            <small>{today}</small>
          </div>
          <button className="desk" onClick={() => setAdding(true)}><Icon name="plus" />Nuevo movimiento</button>
          <a className="round mob" href="#ajustes" aria-label="Ajustes"><Icon name="sliders" /></a>
        </header>
        <main key={page}><View /></main>
      </div>
      {more && (
        <div className="scrim" onClick={() => setMore(false)}>
          <div className="drawer" onClick={(e) => e.stopPropagation()}>{(['cuentas', 'presupuesto', 'metas', 'prestamos', 'calendario', 'stats', 'lia', 'ajustes'] as Page[]).map(link)}</div>
        </div>
      )}
      <nav className="tabs" aria-label="Principal">
        {link('inicio')}{link('movimientos')}
        <button className="add" aria-label="Nuevo movimiento" onClick={() => { setMore(false); setAdding(true); }}><Icon name="plus" size={26} /></button>
        {link('inversiones')}
        <button className="tab" aria-expanded={more} onClick={() => setMore(!more)}><Icon name="more" />Más</button>
      </nav>
      {adding && <MovementSheet onClose={() => setAdding(false)} />}
      {msg && <div className="toast" role="status">{msg}</div>}
    </Ctx.Provider>
  );
}
