import { ChangeEvent, useRef, useState } from 'react';
import { Data, importBackup } from './finance';
import { applyRows, autoMapping, buildRows, Cell, jsonTable, parseDelimited, Table, toTable } from './importer';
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

/** Un botón: se elige el archivo y se importa. Solo agrega, no repite y no cambia saldos. */
export default function ImportData({ backup }: { backup: () => void }) {
  const { d, set, toast } = useStore();
  const input = useRef<HTMLInputElement>(null);
  const [undo, setUndo] = useState<{ before: Data; count: number } | null>(null);

  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const r = await read(file);
      if ('backup' in r) {
        // Un respaldo completo sí reemplaza todo: se pide confirmación.
        if (!confirm(`Es un respaldo completo y reemplazará tus datos actuales (antes se descarga una copia). ¿Continuar?`)) return;
        backup();
        set((s) => ({ ...r.backup, geminiKey: s.geminiKey }));
        return toast('✓ Respaldo restaurado');
      }
      const { rows } = buildRows(r.table, autoMapping(r.table));
      if (!rows.length) return toast('No encontré montos en ese archivo.');
      const result = applyRows(d, rows, d.accounts[0]?.id ?? '', true);
      if (!result.added) return toast('Todo eso ya estaba importado.');
      set((s) => applyRows(s, rows, s.accounts[0]?.id ?? '', true).data);
      setUndo({ before: d, count: result.added });
      toast(result.added === 1 ? '✓ 1 movimiento importado' : `✓ ${result.added} movimientos importados`);
    } catch (err) { toast(err instanceof Error && !(err instanceof SyntaxError) ? err.message : 'No pude leer ese archivo.'); }
  };

  const revert = () => {
    if (!undo) return;
    const { before } = undo, kept = new Set(before.movements.map((m) => m.id));
    set((s) => ({ ...s, movements: s.movements.filter((m) => kept.has(m.id)), accounts: before.accounts, categories: before.categories }));
    setUndo(null);
    toast('Importación deshecha');
  };

  return (
    <>
      <button className="ghost" onClick={() => input.current?.click()}><Icon name="upload" size={18} />Importar datos</button>
      {/* Sin "accept": algunos celulares dejaban en gris los archivos válidos. */}
      <input ref={input} type="file" hidden onChange={pick} />
      {undo && <button className="ghost" onClick={revert}>Deshacer importación ({undo.count})</button>}
    </>
  );
}
