import { useEffect, useRef, useState } from 'react';
import { useSwipeDrawer } from './drawer';
import { play } from './sound';
import { Data } from './finance';
import { Account, Ctx } from './store';
import { Icon, IconName } from './icons';
import Home from './pages/Home';
import Movements, { MovementSheet } from './pages/Movements';
import Investments from './pages/Investments';
import Accounts from './pages/Accounts';
import Loans from './pages/Loans';
import { Budget, Goals } from './pages/Plan';
import { Calendar, Stats } from './pages/Insights';
import Lia from './LiaChat';
import Settings from './pages/Settings';

const PAGES = {
  inicio: ['home', 'Inicio', Home], movimientos: ['swap', 'Movimientos', Movements], inversiones: ['trend', 'Inversiones', Investments], cuentas: ['wallet', 'Cuentas', Accounts],
  presupuesto: ['pie', 'Presupuesto', Budget], metas: ['target', 'Metas', Goals], prestamos: ['bank', 'Préstamos', Loans], calendario: ['calendar', 'Calendario', Calendar],
  stats: ['bars', 'Estadísticas', Stats], ajustes: ['gear', 'Ajustes', Settings],
} satisfies Record<string, [IconName, string, () => import("react").JSX.Element]>;
type Page = keyof typeof PAGES;
const GROUPS: [string, Page[]][] = [['General', ['inicio', 'movimientos', 'cuentas', 'inversiones']], ['Planificación', ['presupuesto', 'metas', 'prestamos', 'calendario']], ['Herramientas', ['stats']]];
const fromHash = (): Page => (location.hash.slice(1) in PAGES ? (location.hash.slice(1) as Page) : 'inicio');

export interface Props { d: Data; set: (fn: (d: Data) => Data) => void; msg: string; toast: (msg: string) => void; account?: Account }

export default function App({ d, set, msg, toast, account }: Props) {
  const [page, setPage] = useState<Page>(fromHash);
  const [adding, setAdding] = useState(false);
  const [menu, setMenu] = useState(false);
  const side = useRef<HTMLElement>(null);
  useSwipeDrawer(side, menu, setMenu);
  useEffect(() => { const on = () => { setPage(fromHash()); setMenu(false); scrollTo(0, 0); }; addEventListener('hashchange', on); return () => removeEventListener('hashchange', on); }, []);

  useEffect(() => {
    const on = (e: MessageEvent) => { if (e.data?.type === 'aviso') play(e.data.sound); };
    navigator.serviceWorker?.addEventListener('message', on);
    return () => navigator.serviceWorker?.removeEventListener('message', on);
  }, []);
  const [, title, View] = PAGES[page];
  const link = (key: Page) => (
    <a key={key} href={`#${key}`} aria-current={page === key ? 'page' : undefined} onClick={() => setMenu(false)}><Icon name={PAGES[key][0]} />{PAGES[key][1]}</a>
  );
  const hour = new Date().getHours();
  const hello = `${hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches'}${d.name ? `, ${d.name}` : ''}`;
  const today = new Date().toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' });
  return (
    <Ctx.Provider value={{ d, set, toast, account }}>
      <aside ref={side} className={menu ? 'open' : undefined}>
        <div className="brand"><img src="./logo.svg" alt="Logo de NexFin" /><div><span>NexFin</span><small>Tu dinero en marcha</small></div></div>
        {GROUPS.map(([name, keys]) => <nav key={name} aria-label={name}><h3>{name}</h3>{keys.map(link)}</nav>)}
        <div className="who">
          <p>{account ? account.email : 'Tus datos se guardan solo en este dispositivo.'}</p>
          <a href="#ajustes" aria-label="Ajustes" title="Ajustes" aria-current={page === 'ajustes' ? 'page' : undefined} onClick={() => setMenu(false)}><Icon name="gear" size={22} /></a>
        </div>
      </aside>
      <div className="page">
        <header className="top">
          <button className="round mob" aria-label="Abrir menú" aria-expanded={menu} onClick={() => setMenu(true)}><Icon name="menu" /></button>
          <div className="grow">
            <h1>{page === 'inicio' ? hello : title}</h1>
            <small>{today}{account && account.status !== 'ok' ? (account.status === 'saving' ? ' · Guardando…' : ' · Sin conexión') : ''}</small>
          </div>
          <button className="desk" onClick={() => setAdding(true)}><Icon name="plus" />Nuevo movimiento</button>
        </header>
        <main key={page}><View /></main>
      </div>
      {menu && <div className="veil" onClick={() => setMenu(false)} />}
      <Lia />
      {adding && <MovementSheet onClose={() => setAdding(false)} />}
      {msg && <div className="toast" role="status">{msg}</div>}
    </Ctx.Provider>
  );
}
