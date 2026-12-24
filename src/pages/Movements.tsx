import { useState } from 'react';
import { Movement, MovType, money, uid, ymd } from '../finance';
import { upsert, useStore } from '../store';
import { Card, Empty, Sheet } from '../ui';

const LABEL: Record<MovType, string> = { expense: 'Gasto', income: 'Ingreso', transfer: 'Transferencia', invest: 'Inversión', divest: 'Retiro de inversión' };

export function MovementSheet({ onClose, item, date }: { onClose: () => void; item?: Movement; date?: string }) {
  const { d, set, toast } = useStore();
  const accounts = d.accounts.map((a) => [a.id, a.name] as [string, string]);
  return (
    <Sheet
      title={item ? 'Editar movimiento' : 'Nuevo movimiento'} onClose={onClose}
      fields={[
        { name: 'type', label: 'Tipo', type: 'select', options: (['expense', 'income', 'transfer'] as const).map((t) => [t, LABEL[t]]), value: item?.type },
        { name: 'amount', label: 'Monto (S/)', type: 'number', value: item?.amount },
        { name: 'categoryId', label: 'Categoría', type: 'select', options: d.categories.map((c) => [c.id, `${c.icon} ${c.name}`]), value: item?.categoryId },
        { name: 'accountId', label: 'Cuenta', type: 'select', options: accounts, value: item?.accountId },
        { name: 'toId', label: 'Cuenta destino (solo transferencias)', type: 'select', options: [['', 'Ninguna'], ...accounts], value: item?.toId },
        { name: 'date', label: 'Fecha', type: 'date', value: item?.date ?? date ?? ymd() },
        { name: 'note', label: 'Nota (opcional)', value: item?.note, optional: true },
      ]}
      onSave={(v) => {
        const amount = Number(v.amount), type = v.type as MovType;
        if (!(amount > 0)) return toast('El monto debe ser mayor a 0.');
        if (type === 'transfer' && (!v.toId || v.toId === v.accountId)) return toast('Elige una cuenta destino distinta.');
        const m: Movement = { id: item?.id ?? uid(), type, amount, categoryId: type === 'transfer' ? '' : v.categoryId, accountId: v.accountId, toId: type === 'transfer' ? v.toId : '', date: v.date, note: v.note };
        set((s) => ({ ...s, movements: upsert(s.movements, m) }));
        toast('✓ Guardado');
      }}
    />
  );
}

export function MovementList({ items }: { items: Movement[] }) {
  const { d, set } = useStore();
  const [editing, setEditing] = useState<Movement>();
  if (!items.length) return <Empty>Sin movimientos. Toca + para registrar el primero.</Empty>;
  return (
    <ul className="list mov">
      {items.map((m, i) => {
        const cat = d.categories.find((c) => c.id === m.categoryId);
        const acc = d.accounts.find((a) => a.id === m.accountId)?.name ?? '';
        const plus = m.type === 'income' || m.type === 'divest';
        const locked = !!m.investmentId;
        return (
          <li key={m.id} style={{ animationDelay: `${Math.min(i, 12) * 30}ms` }}>
            <span className="ico">{m.type === 'transfer' ? '🔁' : locked ? '📈' : cat?.icon ?? '💸'}</span>
            <div><b>{m.note || cat?.name || LABEL[m.type]}</b><small>{m.date} · {LABEL[m.type]} · {acc}</small></div>
            <strong className={plus ? 'up' : m.type === 'transfer' ? '' : 'down'}>{plus ? '+' : m.type === 'transfer' ? '' : '-'}{money(m.amount)}</strong>
            <span className="actions">
            {!locked && <button className="icon" aria-label="Editar" onClick={() => setEditing(m)}>✏️</button>}
            {!locked && <button className="icon" aria-label="Eliminar" onClick={() => confirm('¿Eliminar este movimiento?') && set((s) => ({ ...s, movements: s.movements.filter((x) => x.id !== m.id) }))}>🗑️</button>}
            </span>
          </li>
        );
      })}
      {editing && <MovementSheet item={editing} onClose={() => setEditing(undefined)} />}
    </ul>
  );
}

export default function Movements() {
  const { d } = useStore();
  const [q, setQ] = useState(''), [type, setType] = useState(''), [month, setMonth] = useState('');
  const items = d.movements
    .filter((m) => (!type || m.type === type) && (!month || m.date.startsWith(month)))
    .filter((m) => `${m.note} ${d.categories.find((c) => c.id === m.categoryId)?.name ?? ''}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => b.date.localeCompare(a.date));
  return (
    <Card>
      <div className="row filters">
        <input placeholder="Buscar…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={type} onChange={(e) => setType(e.target.value)}><option value="">Todos</option>{Object.entries(LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <input type="month" aria-label="Mes" value={month} onChange={(e) => setMonth(e.target.value)} />
      </div>
      <MovementList items={items} />
    </Card>
  );
}
