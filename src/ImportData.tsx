import { ChangeEvent, useState } from 'react';
import { createPortal } from 'react-dom';
import { Data, fmtDate, importBackup, money } from './finance';
import { applyRows, buildRows, Cell, Field, guessMapping, jsonTable, Mapping, parseDelimited, Sign, Table, toTable } from './importer';
import { Icon } from './icons';
import { useStore } from './store';

const LABELS: Record<Field, string> = { date: 'Fecha', amount: 'Monto', income: 'Ingresos (columna aparte)', expense: 'Gastos (columna aparte)', type: 'Tipo', note: 'Descripción', category: 'Categoría', account: 'Cuenta', to: 'Cuenta destino' };
const TYPES = { income: 'Ingreso', expense: 'Gasto', transfer: 'Transferencia', invest: 'Inversión', divest: 'Retiro de inversión' };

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

export default function ImportData({ backup }: { backup: () => void }) {
  const { d, set, toast } = useStore();
  const [file, setFile] = useState<{ name: string; table: Table } | null>(null);
  const [map, setMap] = useState<Mapping>({});
  const [sign, setSign] = useState<Sign>('auto');
  const [account, setAccount] = useState('');
  const [keep, setKeep] = useState(true);

  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      const r = await read(f);
      if ('table' in r) {
        setFile({ name: f.name, table: r.table }); setMap(guessMapping(r.table.headers));
        setSign('auto'); setAccount(d.accounts[0]?.id ?? ''); setKeep(true);
        return;
      }
      if (!confirm(`Es un respaldo con ${r.backup.movements.length} movimientos y ${r.backup.accounts.length} cuentas. Reemplazará los datos actuales (se descargará antes una copia). ¿Continuar?`)) return;
      backup();
      set((s) => ({ ...r.backup, geminiKey: s.geminiKey }));
      toast('✓ Respaldo restaurado');
    } catch (err) { toast(err instanceof Error && !(err instanceof SyntaxError) ? err.message : 'No pude leer ese archivo.'); }
  };

  const result = file ? buildRows(file.table, map, sign) : null;
  const save = () => {
    if (!result) return;
    const r = applyRows(d, result.rows, account, keep);
    if (r.added) { backup(); set((s) => applyRows(s, result.rows, account, keep).data); }
    toast(r.added ? `✓ ${r.added} movimientos importados${r.repeated ? `, ${r.repeated} ya existían` : ''}` : 'Todo eso ya estaba importado.');
    setFile(null);
  };

  return (
    <>
      <label className="file"><span><Icon name="upload" size={18} />Importar datos o restaurar respaldo</span><input type="file" accept=".xlsx,.xls,.csv,.tsv,.txt,.json" onChange={pick} /></label>
      <small>Excel, CSV o JSON de otra app o de tu banco.</small>
      {file && result && createPortal(
        <div className="overlay" onClick={() => setFile(null)}>
          <div className="sheet" role="dialog" aria-label="Importar datos" onClick={(e) => e.stopPropagation()}>
            <header><h2>Importar datos</h2><button type="button" className="icon" aria-label="Cerrar" onClick={() => setFile(null)}><Icon name="close" /></button></header>
            <div className="fields">
              <p className="muted wide">{file.name}: revisa que cada dato salga de la columna correcta.</p>
              <div className="wide">
                <b>{result.rows.length} movimientos listos</b>{result.skipped > 0 && <small> · {result.skipped} filas sin fecha o monto se omiten</small>}
                <ul className="preview">
                  {result.rows.slice(0, 5).map((r, i) => <li key={i}><span>{fmtDate(r.date)} · {TYPES[r.type]}<small>{r.note || r.category}</small></span><b>{money(r.amount)}</b></li>)}
                </ul>
              </div>
              {(Object.keys(LABELS) as Field[]).map((f) => (
                <label key={f} className="half">{LABELS[f]}
                  <select value={map[f] ?? ''} onChange={(e) => setMap((m) => ({ ...m, [f]: e.target.value === '' ? undefined : Number(e.target.value) }))}>
                    <option value="">No hay</option>
                    {file.table.headers.map((h, i) => <option key={i} value={i}>{h}</option>)}
                  </select>
                </label>
              ))}
              <label className="wide">Si el archivo no dice el tipo
                <select value={sign} onChange={(e) => setSign(e.target.value as Sign)}><option value="auto">Decidir por el signo (sin signo: gasto)</option><option value="expense">Son gastos</option><option value="income">Son ingresos</option></select>
              </label>
              <label className="wide">Cuenta para las filas sin cuenta
                <select value={account} onChange={(e) => setAccount(e.target.value)}>{d.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
              </label>
              <label className="wide check"><input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} />Mantener mis saldos actuales (importar solo como historial)</label>
            </div>
            <footer><button type="button" className="ghost" onClick={() => setFile(null)}>Cancelar</button><button type="button" disabled={!result.rows.length || !account} onClick={save}>Importar</button></footer>
          </div>
        </div>, document.body)}
    </>
  );
}
