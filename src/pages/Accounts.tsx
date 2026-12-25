import { Icon } from '../icons';
import { useState } from 'react';
import { Account, balance, cash, money, round, uid } from '../finance';
import { upsert, useStore } from '../store';
import { Amount, Card, Sheet } from '../ui';

export default function Accounts() {
  const { d, set, toast } = useStore();
  const [edit, setEdit] = useState<Account | 'new'>();
  const item = edit === 'new' ? undefined : edit;
  return (
    <>
      <section className="hero"><small>Saldo total consolidado</small><p className="big"><Amount value={cash(d)} /></p><button onClick={() => setEdit('new')}>+ Nueva cuenta</button></section>
      <div className="cards">
        {d.accounts.map((a) => (
          <Card key={a.id} title={a.name} action={<span className="tag">{a.type}</span>}>
            <p className="big">{money(balance(d, a.id))}</p>
            <div className="row between"><button className="ghost" onClick={() => setEdit(a)}>Editar</button>
            <button className="icon" aria-label="Eliminar cuenta" onClick={() => {
              if (d.movements.some((m) => m.accountId === a.id || m.toId === a.id)) return toast('La cuenta tiene movimientos; elimínalos primero.');
              if (confirm(`¿Eliminar ${a.name}?`)) set((s) => ({ ...s, accounts: s.accounts.filter((x) => x.id !== a.id) }));
            }}><Icon name="trash" /></button></div>
          </Card>
        ))}
      </div>
      <p className="muted">Para mover dinero entre cuentas usa «Transferir» en Inicio.</p>
      {edit && (
        <Sheet title={item ? 'Editar cuenta' : 'Nueva cuenta'} onClose={() => setEdit(undefined)}
          fields={[
            { name: 'name', label: 'Nombre (BCP, Yape, Efectivo…)', value: item?.name },
            { name: 'type', label: 'Tipo', type: 'select', options: [['Banco', 'Banco'], ['Digital', 'Digital'], ['Efectivo', 'Efectivo']], value: item?.type },
            { name: 'balance', label: 'Saldo actual (S/)', type: 'number', value: item ? balance(d, item.id) : 0 },
          ]}
          onSave={(v) => set((s) => {
            const id = item?.id ?? uid();
            const moved = item ? balance(s, id) - item.initial : 0;
            return { ...s, accounts: upsert(s.accounts, { id, name: v.name, type: v.type as Account['type'], initial: round(Number(v.balance) - moved), color: '' }) };
          })} />
      )}
    </>
  );
}
