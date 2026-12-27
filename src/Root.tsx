import { useCallback, useEffect, useRef, useState } from 'react';
import App from './App';
import { remoteFor, Session, signIn, supabase } from './cloud';
import { Data, emptyData } from './finance';
import { disablePush } from './push';
import { KEY, load, save } from './store';
import { Cache, sync } from './sync';
import Welcome from './Welcome';

function useToast() {
  const [msg, setMsg] = useState('');
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(''), 4000); return () => clearTimeout(t); }, [msg]);
  return [msg, setMsg] as const;
}

/** Sin Supabase configurado: todo en el dispositivo. */
function Local() {
  const [d, setData] = useState<Data>(() => load());
  const [msg, toast] = useToast();
  useEffect(() => { try { save(d); } catch { toast('No se pudo guardar: almacenamiento lleno.'); } }, [d, toast]);
  useEffect(() => { const on = () => setData(load()); addEventListener('storage', on); return () => removeEventListener('storage', on); }, []);
  return <App d={d} set={setData} msg={msg} toast={toast} />;
}

const metaKey = (key: string) => `${key}_meta`;
const readCache = (key: string): Cache | null => {
  const meta = localStorage.getItem(metaKey(key));
  return meta ? { data: load(key), ...JSON.parse(meta) } : null;
};
const writeCache = (key: string, c: Cache) => {
  save(c.data, key);
  localStorage.setItem(metaKey(key), JSON.stringify({ version: c.version, dirty: c.dirty }));
};
const hasData = (d: Data) => d.movements.length + d.investments.length + d.loans.length + d.goals.length + d.fixed.length + d.planned.length > 0 || d.accounts.some((a) => a.initial !== 0);

/** Primera vez en este dispositivo: se ofrece subir lo que se registró antes de tener cuenta. */
function initialCache(key: string, email: string, serverIsEmpty: boolean): Cache {
  if (serverIsEmpty && localStorage.getItem(KEY)) {
    const local = load();
    if (hasData(local) && confirm(`Hay datos guardados en este dispositivo. ¿Subirlos a la cuenta ${email}? Acepta solo si son tuyos.`)) {
      // Se renombra para que no se ofrezca a otra cuenta.
      localStorage.setItem(`${KEY}_migrado`, localStorage.getItem(KEY)!);
      localStorage.removeItem(KEY);
      return { data: local, version: 0, dirty: true };
    }
  }
  return { data: emptyData(), version: 0, dirty: serverIsEmpty };
}

function Cloud({ session }: { session: Session }) {
  const { id, email = '' } = session.user;
  const key = `${KEY}_${id}`;
  const [cache, setCache] = useState<Cache | null>(() => readCache(key));
  const [status, setStatus] = useState<'ok' | 'saving' | 'offline'>('ok');
  const [failed, setFailed] = useState(false);
  const [msg, toast] = useToast();
  const current = useRef(cache);
  const running = useRef(false);

  const commit = useCallback((c: Cache) => {
    current.current = c;
    try { writeCache(key, c); } catch { toast('No se pudo guardar en el dispositivo: almacenamiento lleno.'); }
    setCache(c);
  }, [key, toast]);

  const run = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    try {
      const remote = remoteFor(id);
      let start = current.current;
      if (!start) {
        const server = await remote.read();
        start = initialCache(key, email, !server);
        current.current = start;
      }
      if (start.dirty) setStatus('saving');
      const result = await sync(remote, start);
      const now = current.current!;
      if (result.conflict) {
        localStorage.setItem(`${key}_conflicto_${Date.now()}`, JSON.stringify(now.data));
        toast('Otro dispositivo guardó antes. Se cargó esa versión; la tuya quedó copiada aquí.');
        commit(result.cache);
      } else if (now !== start) {
        // Hubo cambios mientras se subía: se conservan y se vuelven a subir.
        commit({ data: now.data, version: result.cache.version, dirty: true });
      } else commit(result.cache);
      setStatus('ok');
      setFailed(false);
    } catch {
      setStatus('offline');
      setFailed(true);
    } finally {
      running.current = false;
    }
  }, [id, email, key, commit, toast]);

  // Al entrar, al volver a la pestaña, al recuperar conexión y cada minuto.
  useEffect(() => {
    void run();
    const on = () => { if (document.visibilityState === 'visible') void run(); };
    addEventListener('online', on);
    document.addEventListener('visibilitychange', on);
    const t = setInterval(on, 60000);
    return () => { removeEventListener('online', on); document.removeEventListener('visibilitychange', on); clearInterval(t); };
  }, [run]);
  useEffect(() => { if (!cache?.dirty || status === 'offline') return; const t = setTimeout(() => void run(), 800); return () => clearTimeout(t); }, [cache, status, run]);

  const set = useCallback((fn: (d: Data) => Data) => {
    const c = current.current!;
    commit({ ...c, data: fn(c.data), dirty: true });
    setStatus((s) => (s === 'offline' ? s : 'saving'));
  }, [commit]);

  const signOut = useCallback(async () => {
    await run();
    const c = current.current;
    if (c?.dirty && !confirm('Hay cambios sin subir. Se quedan en este dispositivo hasta que vuelvas a entrar. ¿Cerrar sesión?')) return;
    // Si todo está subido, no se deja copia en un equipo que quizá sea compartido.
    if (c && !c.dirty) { localStorage.removeItem(key); localStorage.removeItem(metaKey(key)); }
    // Este equipo deja de recibir los avisos de esta cuenta.
    await disablePush().catch(() => {});
    await supabase!.auth.signOut({ scope: 'local' });
  }, [run, key]);

  if (!cache) {
    return failed
      ? <Gate text="No se pudieron cargar tus datos. Revisa tu conexión."><button onClick={() => void run()}>Reintentar</button><button className="ghost" onClick={() => supabase!.auth.signOut({ scope: 'local' })}>Salir</button></Gate>
      : <Gate text="Cargando tus datos…" />;
  }
  return <App d={cache.data} set={set} msg={msg} toast={toast} account={{ email, status, signOut }} />;
}

function Gate({ text, children }: { text: string; children?: React.ReactNode }) {
  return (
    <div className="gate">
      <div>
        <img src="./logo.svg" alt="" />
        <h1>NexFin</h1>
        <p className="muted">{text}</p>
        {children}
      </div>
    </div>
  );
}

function Auth() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [error, setError] = useState(() => new URLSearchParams(location.search).get('error_description') ?? '');
  useEffect(() => {
    const { data } = supabase!.auth.onAuthStateChange((_, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  if (session === undefined) return <Gate text="Cargando…" />;
  if (session) return <Cloud key={session.user.id} session={session} />;
  const start = async () => { const { error } = await signIn(); if (error) setError(error.message); };
  return <Welcome onStart={start} error={error} />;
}

export default function Root() {
  return supabase ? <Auth /> : <Local />;
}
