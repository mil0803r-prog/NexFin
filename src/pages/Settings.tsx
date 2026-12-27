import { Icon, IconName } from '../icons';
import { ReactNode, useState } from 'react';
import ImportData from '../ImportData';
import ApiAccess from '../ApiAccess';
import AiSettings from '../AiSettings';
import NotifySettings from '../NotifySettings';
import { forgetAi } from '../openai';
import { emptyData, toCSV, uid, ymd } from '../finance';
import { download, useStore } from '../store';
import { Sheet } from '../ui';

/** Solo una sección abierta a la vez (mismo `name`). */
const Section = ({ icon, title, sub, children }: { icon: IconName; title: string; sub: string; children: ReactNode }) => (
  <details name="ajustes">
    <summary><Icon name={icon} size={22} /><span><b>{title}</b><small>{sub}</small></span><Icon name="right" size={18} /></summary>
    <div className="body">{children}</div>
  </details>
);
const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <section><h3>{title}</h3><div className="group">{children}</div></section>
);

export default function Settings() {
  const { d, set, toast, account } = useStore();
  const [adding, setAdding] = useState(false);
  const backup = () => download(`respaldo_nexfin_${ymd()}.json`, JSON.stringify({ ...d, geminiKey: '' }, null, 2), 'application/json');

  return (
    <div className="settings">
      <Group title="Cuenta">
        <Section icon="brief" title="Perfil" sub="Nombre y tipo de cambio">
          <label>Tu nombre<input value={d.name} onChange={(e) => set((s) => ({ ...s, name: e.target.value }))} /></label>
          <label>Tipo de cambio (S/ por US$)<input type="number" step="0.01" min={0} value={d.usdRate} onChange={(e) => set((s) => ({ ...s, usdRate: Number(e.target.value) }))} /></label>
          <button className="ghost" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())}>Pantalla completa</button>
        </Section>
        {account && (
          <Section icon="check" title="Sesión" sub={account.email}>
            <button className="ghost" onClick={() => { forgetAi(account.email); void account.signOut(); }}>Cerrar sesión</button>
          </Section>
        )}
      </Group>
      <Group title="Preferencias">
        {account && <Section icon="calendar" title="Notificaciones" sub="Avisos en tu celular">
          <NotifySettings />
        </Section>}
        <Section icon="tag" title="Categorías" sub={`${d.categories.length} categorías`}>
          <div className="row wrap">{d.categories.map((c) => (
            <button key={c.id} className="ghost" onClick={() => {
              if (d.movements.some((m) => m.categoryId === c.id)) return toast('Tiene movimientos; no se puede quitar.');
              if (confirm(`¿Quitar ${c.name}?`)) set((s) => ({ ...s, categories: s.categories.filter((x) => x.id !== c.id) }));
            }}>{c.name}<Icon name="close" size={14} /></button>
          ))}</div>
          <button onClick={() => setAdding(true)}><Icon name="plus" />Nueva categoría</button>
        </Section>
      </Group>
      <Group title="Conexiones">
        <Section icon="chat" title="Inteligencia artificial" sub="OpenAI o Gemini: LIA les envía tus datos">
          <AiSettings />
        </Section>
        {account && (
          <Section icon="bolt" title="API y MCP" sub="Conecta Claude u otras herramientas">
            <ApiAccess />
          </Section>
        )}
      </Group>
      <Group title="Tus datos">
        <Section icon="upload" title="Importar" sub="Trae datos de otra app">
          <ImportData />
        </Section>
        <Section icon="download" title="Respaldo" sub="Descargar o exportar">
          <p className="muted">{account ? 'Tus datos se guardan en tu cuenta. Aun así, descarga una copia de vez en cuando.' : 'Tus datos viven en este dispositivo. Descarga una copia con frecuencia.'}</p>
          <button onClick={backup}>Descargar respaldo (JSON)</button>
          <button className="ghost" onClick={() => download(`movimientos_${ymd()}.csv`, '\ufeff' + toCSV(d), 'text/csv')}>Exportar a Excel (CSV)</button>
        </Section>
        <Section icon="trash" title="Borrar datos" sub="No se puede deshacer">
          <button className="danger" onClick={() => {
            if (prompt('Esto borra todo. Escribe BORRAR para confirmar.') !== 'BORRAR') return;
            backup(); set(() => emptyData()); toast('Datos borrados');
          }}>Borrar todos los datos</button>
        </Section>
      </Group>
      {adding && <Sheet title="Nueva categoría" onClose={() => setAdding(false)} fields={[{ name: 'name', label: 'Nombre' }]} onSave={(v) => set((s) => ({ ...s, categories: [...s.categories, { id: uid(), name: v.name, icon: '' }] }))} />}
    </div>
  );
}
