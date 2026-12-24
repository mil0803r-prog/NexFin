import { Data, emptyData } from './finance';

/** Lo que la sincronización necesita del servidor. */
export interface Remote {
  read(): Promise<{ data: Data; version: number } | null>;
  /** Guarda solo si la versión del servidor sigue siendo `base` (0 = crear). Devuelve false si cambió. */
  write(data: Data, base: number): Promise<boolean>;
}
/** Copia local de una cuenta: `version` es la última vista en el servidor. */
export interface Cache { data: Data; version: number; dirty: boolean }
export interface Result { cache: Cache; conflict?: Data }

// La clave de IA nunca sale del dispositivo.
const strip = (d: Data): Data => ({ ...d, geminiKey: '' });
const keepKey = (remote: Data, local: Data): Data => ({ ...emptyData(), ...remote, geminiKey: local.geminiKey });

export async function sync(remote: Remote, cache: Cache): Promise<Result> {
  const server = await remote.read();
  if (server && server.version !== cache.version) {
    // Otro dispositivo guardó primero: manda el servidor y lo local sin subir se devuelve aparte.
    return { cache: { data: keepKey(server.data, cache.data), version: server.version, dirty: false }, conflict: cache.dirty ? cache.data : undefined };
  }
  if (server && !cache.dirty) return { cache };
  const base = server ? server.version : 0;
  if (!(await remote.write(strip(cache.data), base))) return sync(remote, cache);
  return { cache: { data: cache.data, version: base + 1, dirty: false } };
}
