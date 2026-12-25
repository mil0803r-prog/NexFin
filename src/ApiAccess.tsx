import { useEffect, useState } from 'react';
import { supabase } from './cloud';
import { SUPABASE_URL } from './config';
import { useStore } from './store';
import { Card } from './ui';

const BASE = `${SUPABASE_URL}/functions/v1/nexfin`;

/** La clave se crea en el dispositivo y el servidor solo guarda su huella. */
async function createKey() {
  const b64 = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const key = `nf_${b64}`;
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key)))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const { error } = await supabase!.from('api_keys').upsert({ key_hash: hash, created_at: new Date().toISOString() }, { onConflict: 'user_id' });
  if (error) throw error;
  return key;
}

export default function ApiAccess() {
  const { toast } = useStore();
  const [exists, setExists] = useState(false);
  const [key, setKey] = useState('');
  useEffect(() => { void supabase!.from('api_keys').select('created_at').maybeSingle().then(({ data }) => setExists(!!data)); }, []);

  const create = async () => {
    if (exists && !confirm('La clave anterior dejará de funcionar. ¿Crear una nueva?')) return;
    try { setKey(await createKey()); setExists(true); } catch { toast('No se pudo crear la clave.'); }
  };
  const revoke = async () => {
    if (!confirm('Lo que use esta clave perderá el acceso. ¿Quitarla?')) return;
    const { error } = await supabase!.from('api_keys').delete().not('key_hash', 'is', null);
    if (error) return toast('No se pudo quitar la clave.');
    setKey(''); setExists(false); toast('Clave quitada');
  };
  const copy = (value: string) => navigator.clipboard.writeText(value).then(() => toast('✓ Copiado'), () => toast('Mantén pulsado el texto para copiarlo.'));

  return (
    <Card title="API y MCP" sub="Conecta Claude u otras herramientas">
      <p className="muted">Con tu clave se puede ver tus datos y agregar movimientos y préstamos. No puede editar ni borrar. No la compartas.</p>
      {key && (
        <>
          <p className="muted">Cópiala ahora: no se vuelve a mostrar.</p>
          <label>Conector MCP (dirección)<input readOnly value={`${BASE}/mcp/${key}`} onFocus={(e) => e.target.select()} /></label>
          <button onClick={() => copy(`${BASE}/mcp/${key}`)}>Copiar dirección MCP</button>
          <label>Clave de API<input readOnly value={key} onFocus={(e) => e.target.select()} /></label>
          <button className="ghost" onClick={() => copy(key)}>Copiar clave</button>
        </>
      )}
      {!key && <button onClick={create}>{exists ? 'Crear una clave nueva' : 'Crear mi clave'}</button>}
      {exists && <button className="danger" onClick={revoke}>Quitar acceso</button>}
    </Card>
  );
}
