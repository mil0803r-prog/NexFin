import { Icon } from '../icons';
import { ChangeEvent, useState } from 'react';
import { emptyData, importBackup, toCSV, uid, ymd } from '../finance';
import { download, useStore } from '../store';
import { Card, Sheet } from '../ui';

export default function Settings() {
  const { d, set, toast, account } = useStore();
  const [adding, setAdding] = useState(false);
  const backup = () => download(`respaldo_nexfin_${ymd()}.json`, JSON.stringify({ ...d, geminiKey: '' }, null, 2), 'application/json');

  const restore = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const data = importBackup(JSON.parse(await file.text()));
      if (!confirm(`El archivo trae ${data.movements.length} movimientos y ${data.accounts.length} cuentas. Reemplazará los datos actuales (se descargará antes una copia). ¿Continuar?`)) return;
      backup();
      set((s) => ({ ...data, geminiKey: s.geminiKey }));
      toast('✓ Respaldo restaurado');
    } catch (err) { toast(err instanceof Error ? err.message : 'Archivo inválido'); }
  };

  return (
    <div className="cards">
      {account && (
        <Card title="Tu cuenta">
          <p className="muted">{account.email}</p>
          <button className="ghost" onClick={account.signOut}>Cerrar sesión</button>
        </Card>
      )}
      <Card title="Perfil">
        <label>Tu nombre<input value={d.name} onChange={(e) => set((s) => ({ ...s, name: e.target.value }))} /></label>
        <label>Tipo de cambio (S/ por US$)<input type="number" step="0.01" min={0} value={d.usdRate} onChange={(e) => set((s) => ({ ...s, usdRate: Number(e.target.value) }))} /></label>
        <button className="ghost" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())}>Pantalla completa</button>
      </Card>
      <Card title="Categorías" action={<button onClick={() => setAdding(true)}>+ Categoría</button>}>
        <div className="row wrap">{d.categories.map((c) => (
          <button key={c.id} className="ghost" onClick={() => {
            if (d.movements.some((m) => m.categoryId === c.id)) return toast('Tiene movimientos; no se puede quitar.');
            if (confirm(`¿Quitar ${c.name}?`)) set((s) => ({ ...s, categories: s.categories.filter((x) => x.id !== c.id) }));
          }}>{c.name}<Icon name="close" size={14} /></button>
        ))}</div>
      </Card>
      <Card title="Inteligencia artificial">
        <label>Clave API de Gemini (se guarda solo en este dispositivo)<input type="password" autoComplete="off" value={d.geminiKey} onChange={(e) => set((s) => ({ ...s, geminiKey: e.target.value.trim() }))} /></label>
      </Card>
      <Card title="Datos y respaldos">
        <p className="muted">{account ? 'Tus datos se guardan en tu cuenta. Aun así, descarga una copia de vez en cuando.' : 'Tus datos viven en este dispositivo. Descarga una copia con frecuencia.'}</p>
        <button onClick={backup}>Descargar respaldo (JSON)</button>
        <button className="ghost" onClick={() => download(`movimientos_${ymd()}.csv`, '\ufeff' + toCSV(d), 'text/csv')}>Exportar a Excel (CSV)</button>
        <label className="file"><span><Icon name="upload" size={18} />Restaurar respaldo</span><input type="file" accept="application/json,.json" onChange={restore} /></label>
        <button className="danger" onClick={() => {
          if (prompt('Esto borra todo. Escribe BORRAR para confirmar.') !== 'BORRAR') return;
          backup(); set(() => emptyData()); toast('Datos borrados');
        }}>Borrar todos los datos</button>
      </Card>
      {adding && <Sheet title="Nueva categoría" onClose={() => setAdding(false)} fields={[{ name: 'name', label: 'Nombre' }]} onSave={(v) => set((s) => ({ ...s, categories: [...s.categories, { id: uid(), name: v.name, icon: '' }] }))} />}
    </div>
  );
}
