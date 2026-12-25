import { ChangeEvent, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Data, importBackup } from './finance';
import { autoMapping, buildRows, Cell, importSelected, jsonTable, parseDelimited, sections, Source, Table, toTable } from './importer';
import { Icon } from './icons';
import { useStore } from './store';

async function read(file: File): Promise<{ backup: Data } | { table: Table }> {
  if (file.size > 10 * 1024 * 1024) throw new Error('El archivo pesa más de 10 MB.');
  // Se mira el contenido: en el celular el nombre no siempre trae la extensión correcta.
  const bytes = new Uint8Array(await file.arrayBuffer());
  const magic = String.fromCharCode(...bytes.slice(0, 4));
  if (magic.startsWith('PK')) {
    const { readSheet } = await import('read-excel-file/browser');
    return { table: toTable((await readSheet(file)) as Cell[][]) };
  }
  if (magic === '\xd0\xcf\x11\xe0') throw new Error('Es un Excel antiguo (.xls). Ábrelo y guárdalo como .xlsx o CSV.');
  if (magic === '%PDF' || bytes.slice(0, 4000).includes(0)) throw new Error('Puedo leer Excel, CSV, TXT y JSON. Las fotos y PDF no.');
  let text: string;
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
  catch { text = new TextDecoder('windows-1252').decode(bytes); } // Excel en Windows
  const json = /^\s*[[{]/.test(text.replace(/^\ufeff/, ''));
  if (!json) return { table: toTable(parseDelimited(text)) };
  const raw = JSON.parse(text.replace(/^\ufeff/, ''));
  if (raw?.app === 'Finanzas Mil' || (raw?.version === 1 && Array.isArray(raw.accounts))) return { backup: importBackup(raw) };
  return { table: jsonTable(raw) };
}

/** Un botón: se elige el archivo y se marca qué importar. Solo agrega. */
export default function ImportData() {
  const { d, set, toast } = useStore();
  const input = useRef<HTMLInputElement>(null);
  const [source, setSource] = useState<Source | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [undo, setUndo] = useState<{ before: Data; count: number } | null>(null);
  const list = source ? sections(source) : [];

  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const r = await read(file);
      const src: Source = 'backup' in r ? r : { rows: buildRows(r.table, autoMapping(r.table)).rows };
      if (!sections(src).length) return toast('No encontré datos en ese archivo.');
      setSource(src);
      setPicked(new Set(sections(src).map((x) => x.id)));
    } catch (err) { toast(err instanceof Error && !(err instanceof SyntaxError) ? err.message : 'No pude leer ese archivo.'); }
  };

  const toggle = (id: string) => setPicked((p) => { const n = new Set(p); if (!n.delete(id)) n.add(id); return n; });

  const save = () => {
    if (!source) return;
    const { added } = importSelected(d, source, picked);
    setSource(null);
    if (!added) return toast('Todo eso ya lo tenías.');
    set((s) => importSelected(s, source, picked).data);
    setUndo({ before: d, count: added });
    toast(added === 1 ? '✓ 1 dato importado' : `✓ ${added} datos importados`);
  };

  const revert = () => {
    if (!undo) return;
    const { before } = undo;
    const keep = <T extends { id: string }>(now: T[], old: T[]) => now.filter((x) => old.some((o) => o.id === x.id));
    set((s) => ({
      ...s, accounts: before.accounts, categories: before.categories, movements: keep(s.movements, before.movements), goals: keep(s.goals, before.goals),
      loans: keep(s.loans, before.loans), investments: keep(s.investments, before.investments), fixed: keep(s.fixed, before.fixed), planned: keep(s.planned, before.planned),
    }));
    setUndo(null);
    toast('Importación deshecha');
  };

  return (
    <>
      <button className="ghost" onClick={() => input.current?.click()}><Icon name="upload" size={18} />Importar datos</button>
      {/* Sin "accept": algunos celulares dejaban en gris los archivos válidos. */}
      <input ref={input} type="file" hidden onChange={pick} />
      {undo && <button className="ghost" onClick={revert}>Deshacer importación</button>}
      {source && createPortal(
        <div className="overlay" onClick={() => setSource(null)}>
          <div className="sheet" role="dialog" aria-label="¿Qué quieres importar?" onClick={(e) => e.stopPropagation()}>
            <header><h2>¿Qué quieres importar?</h2><button type="button" className="icon" aria-label="Cerrar" onClick={() => setSource(null)}><Icon name="close" /></button></header>
            <div className="fields">
              {list.map((x) => (
                <label key={x.id} className="pick"><input type="checkbox" checked={picked.has(x.id)} onChange={() => toggle(x.id)} /><span>{x.label}</span><b>{x.count}</b></label>
              ))}
            </div>
            <footer><button type="button" disabled={!list.some((x) => picked.has(x.id))} onClick={save}>Importar</button></footer>
          </div>
        </div>, document.body)}
    </>
  );
}
