import { useState } from 'react';
import { Movement, MovType, money, uid, ymd } from '../finance';
import { upsert, useStore } from '../store';
import { Card, Empty, Sheet } from '../ui';
import { Icon, iconFor } from '../icons';

const LABEL: Record<MovType, string> = { expense: 'Gasto', income: 'Ingreso', transfer: 'Transferencia', invest: 'Inversión', divest: 'Retiro de inversión' };

export function MovementSheet({ onClose, item, date, type: initial }: { onClose: () => void; item?: Movement; date?: string; type?: MovType }) {
  const { d, set, toast } = useStore();
  const accounts = d.accounts.map((a) => [a.id, a.name] as [string, string]);
  return (
    <Sheet
      title={item ? 'Editar movimiento' : 'Nuevo movimiento'} onClose={onClose}
      onDelete={item ? () => confirm('¿Eliminar este movimiento?') && set((s) => ({ ...s, movements: s.movements.filter((x) => x.id !== item.id) })) : undefined}
      fields={[
        { name: 'type', label: 'Tipo', type: 'segment', options: [['expense', 'Gasto'], ['income', 'Ingreso'], ['transfer', 'Transferencia']], value: item?.type ?? initial },
        { name: 'amount', label: 'Monto en soles', type: 'amount', value: item?.amount },
        { name: 'categoryId', label: 'Categoría', type: 'select', options: d.categories.map((c) => [c.id, c.name]), value: item?.categoryId, when: (v) => v.type !== 'transfer' },
        { name: 'accountId', label: 'Cuenta', type: 'select', options: accounts, value: item?.accountId, half: true },
        { name: 'toId', label: 'Cuenta destino', type: 'select', options: [['', 'Elegir…'], ...accounts], value: item?.toId, half: true, when: (v) => v.type === 'transfer' },
        { name: 'date', label: 'Fecha', type: 'date', value: item?.date ?? date ?? ymd(), half: true },
        { name: 'note', label: 'Nota (opcional)', value: item?.note, optional: true },
      ]}
      onSave={(v) => {
        const amount = Number(v.amount), type = v.type as MovType;
        if (!(amount > 0)) return toast('El monto debe ser mayor a 0.');
        if (type === 'transfer' && (!v.toId || v.toId === v.accountId)) return toast('Elige una cuenta destino distinta.');
        const m: Movement = { id: item?.id ?? uid(), type, amount, categoryId: type === 'transfer' ? '' : v.categoryId, accountId: v.accountId, toId: type === 'transfer' ? v.toId : '', date: v.date, note: v.note };
        set((s) => ({ ...s, movements: upsert(s.movements, m) }));
        toast('Movimiento guardado');
      }}
    />
  );
}

const dayLabel = (date: string) => {
  if (date === ymd()) return 'Hoy';
  if (date === ymd(new Date(Date.now() - 86400000))) return 'Ayer';
  return new Date(`${date}T12:00`).toLocaleDateString('es-PE', { weekday: 'short', day: 'numeric', month: 'short' });
};

/** Lista agrupada por día; se toca una fila para editarla. */
export function MovementList({ items }: { items: Movement[] }) {
  const { d } = useStore();
  const [editing, setEditing] = useState<Movement>();
  if (!items.length) return <Empty icon="swap" title="Aún no hay movimientos">Registra un gasto o un ingreso y aparecerá aquí.</Empty>;
  const days = [...new Set(items.map((m) => m.date))];
  return (
    <div className="list">
      {days.map((day) => (
        <div key={day}>
          <h4>{dayLabel(day)}</h4>
          {items.filter((m) => m.date === day).map((m) => {
            const cat = d.categories.find((c) => c.id === m.categoryId);
            const acc = d.accounts.find((a) => a.id === m.accountId)?.name ?? 'Sin cuenta';
            const plus = m.type === 'income' || m.type === 'divest';
            const locked = !!m.investmentId;
            return (
              <button key={m.id} className="rowitem" disabled={locked} onClick={() => setEditing(m)}>
                <span className={`badge ${plus ? 'in' : ''}`}><Icon name={m.type === 'transfer' ? 'swap' : locked ? 'trend' : plus ? 'down' : iconFor(cat?.name ?? '')} /></span>
                <span className="info"><b>{m.note || cat?.name || LABEL[m.type]}</b><small>{m.type === 'transfer' ? LABEL.transfer : cat?.name ?? LABEL[m.type]} · {acc}</small></span>
                <strong className={plus ? 'up' : ''}>{plus ? '+' : m.type === 'transfer' ? '' : '−'}{money(m.amount)}</strong>
              </button>
            );
          })}
        </div>
      ))}
      {editing && <MovementSheet item={editing} onClose={() => setEditing(undefined)} />}
    </div>
  );
}

export default function Movements() {
  const { d } = useStore();
  const [q, setQ] = useState(''), [type, setType] = useState(''), [month, setMonth] = useState('');
  const [adding, setAdding] = useState(false);
  const items = d.movements
    .filter((m) => (!type || m.type === type) && (!month || m.date.startsWith(month)))
    .filter((m) => `${m.note} ${d.categories.find((c) => c.id === m.categoryId)?.name ?? ''}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => b.date.localeCompare(a.date));
  const total = (t: MovType) => items.reduce((s, m) => (m.type === t ? s + m.amount : s), 0);
  return (
    <>
      <div className="tiles">
        <div className="tile"><small>Ingresos</small><b className="up">{money(total('income'))}</b></div>
        <div className="tile"><small>Gastos</small><b>{money(total('expense'))}</b></div>
        <div className="tile"><small>Registros</small><b>{items.length}</b></div>
      </div>
      <button className="mob" onClick={() => setAdding(true)}><Icon name="plus" />Nuevo movimiento</button>
      {adding && <MovementSheet onClose={() => setAdding(false)} />}
      <Card>
        <div className="filters">
          <label className="search"><Icon name="search" /><input aria-label="Buscar" placeholder="Buscar por nota o categoría" value={q} onChange={(e) => setQ(e.target.value)} /></label>
          <select aria-label="Tipo" value={type} onChange={(e) => setType(e.target.value)}><option value="">Todos</option>{Object.entries(LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <input type="month" aria-label="Mes" value={month} onChange={(e) => setMonth(e.target.value)} />
        </div>
        <MovementList items={items} />
      </Card>
    </>
  );
}
