import { ChangeEvent, useState } from 'react';
import { Data, importBackup } from './finance';
import { applyRows, autoMapping, buildRows, Cell, jsonTable, parseDelimited, Table, toTable } from './importer';
import { Icon } from './icons';
import { useStore } from './store';

async function read(file: File): Promise<{ backup: Data } | { table: Table }> {
  if (file.size > 10 * 1024 * 1024) throw new Error('El archivo pesa más de 10 MB.');
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (ext === 'xlsx') {
    const { readSheet } = await import('read-excel-file/browser');
    return { table: toTable((await readSheet(file)) as Cell[][]) };
  }
  if (ext === 'xls') throw new Error('Es un Excel antiguo (.xls). Ábrelo y guárdalo como .xlsx o CSV.');
  if (!['json', 'csv', 'tsv', 'txt'].includes(ext)) throw new Error('Puedo leer Excel (.xlsx), CSV, TXT y JSON. Las fotos y PDF no.');
  const bytes = await file.arrayBuffer();
  let text: string;
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
  catch { text = new TextDecoder('windows-1252').decode(bytes); } // Excel en Windows
  if (ext !== 'json') return { table: toTable(parseDelimited(text)) };
  const raw = JSON.parse(text);
  if (raw?.app === 'Finanzas Mil' || (raw?.version === 1 && Array.isArray(raw.accounts))) return { backup: importBackup(raw) };
  return { table: jsonTable(raw) };
}

/** Un botón: se elige el archivo y se importa. Solo agrega, no repite y no cambia saldos. */
export default function ImportData({ backup }: { backup: () => void }) {
  const { d, set, toast } = useStore();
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
      toast(`✓ ${result.added} movimientos importados`);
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
      <label className="file"><span><Icon name="upload" size={18} />Importar datos</span><input type="file" accept=".xlsx,.xls,.csv,.tsv,.txt,.json" onChange={pick} /></label>
      {undo && <button className="ghost" onClick={revert}>Deshacer importación ({undo.count})</button>}
    </>
  );
}
