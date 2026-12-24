import { Icon } from '../icons';
import { useState } from 'react';
import { AssetType, Investment, Trade, compound, money, portfolio, position, round, toPEN, uid, ymd } from '../finance';
import { addMovement, upsert, useStore } from '../store';
import { Amount, Card, Donut, Empty, Line, Sheet } from '../ui';

const TYPES: AssetType[] = ['Acción', 'ETF', 'Cripto', 'Fondo mutuo', 'Depósito a plazo', 'Inmueble', 'Negocio', 'Otro'];

const withPrice = (i: Investment, price: number): Investment => ({ ...i, price, history: [...i.history.filter((h) => h.date !== ymd()), { date: ymd(), price }].slice(-365) });

export default function Investments() {
  const { d, set, toast } = useStore();
  const [sheet, setSheet] = useState<{ kind: 'new' | 'price' | Trade['kind']; inv?: Investment }>();
  const [sim, setSim] = useState({ initial: 1000, monthly: 200, rate: 8, years: 10 });
  const [loading, setLoading] = useState(false);
  const p = portfolio(d);
  const alloc = TYPES.map((t) => ({ label: t, value: round(d.investments.filter((i) => i.type === t).reduce((s, i) => s + toPEN(d, position(i).value, i.currency), 0)) })).filter((x) => x.value > 0);
  const future = compound(sim.initial, sim.monthly, sim.rate, Math.min(50, Math.max(1, sim.years)));
  const coins = d.investments.filter((i) => i.coinId);

  const refresh = async () => {
    setLoading(true);
    try {
      const ids = coins.map((i) => i.coinId).join(',');
      const res = await fetch(`https://api.coingecko.com/api/v3/simple/price?vs_currencies=usd,pen&ids=${encodeURIComponent(ids)}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      set((s) => ({ ...s, investments: s.investments.map((i) => { const v = data[i.coinId]?.[i.currency.toLowerCase()]; return v ? withPrice(i, v) : i; }) }));
      toast('✓ Precios actualizados');
    } catch { toast('No se pudieron obtener los precios.'); }
    setLoading(false);
  };

  const trade = (inv: Investment, kind: Trade['kind'], v: Record<string, string>) => {
    const deposit = inv.type === 'Depósito a plazo';
    const qty = kind === 'dividend' || deposit ? 1 : Number(v.qty), price = Number(v.price);
    if (!(qty > 0) || !(price > 0)) return toast('Cantidad y precio deben ser mayores a 0.');
    const held = position(inv).qty;
    if (kind === 'sell' && !deposit && qty > held + 1e-9) return toast(`Solo tienes ${held} unidades.`);
    set((s) => {
      let amount = round(toPEN(s, qty * price, inv.currency));
      let next: Investment = { ...inv, trades: [...inv.trades, { id: uid(), kind, qty, price, date: v.date }] };
      // Retirar un depósito liquida todo: el monto recibido es el que se ingresa.
      if (deposit && kind === 'sell') next = { ...inv, trades: [] };
      if (!deposit && kind !== 'dividend') next = withPrice(next, price);
      const out = { ...s, investments: upsert(s.investments, next) };
      return v.accountId ? addMovement(out, { type: kind === 'buy' ? 'invest' : kind === 'sell' ? 'divest' : 'income', amount, categoryId: '', accountId: v.accountId, toId: '', date: v.date, note: `${kind === 'buy' ? 'Compra' : kind === 'sell' ? 'Venta' : 'Dividendo'}: ${inv.name}`, investmentId: inv.id }) : out;
    });
    toast('✓ Operación registrada');
  };

  const inv = sheet?.inv;
  return (
    <>
      <section className="hero">
        <small>Valor del portafolio</small>
        <p className="big"><Amount value={p.value} /></p>
        <p className={p.gain >= 0 ? 'up' : 'down'}>{p.gain >= 0 ? '▲' : '▼'} {money(p.gain)} ({p.cost ? ((p.gain / p.cost) * 100).toFixed(2) : '0.00'}%) sobre {money(p.cost)}</p>
        <div className="row">
          <button onClick={() => setSheet({ kind: 'new' })}>+ Nueva inversión</button>
          {coins.length > 0 && <button className="ghost" disabled={loading} onClick={refresh}>{loading ? 'Actualizando…' : '↻ Precios cripto'}</button>}
        </div>
      </section>
      {d.investments.length === 0 && <Card><Empty icon="trend" title="Empieza tu portafolio">Registra acciones, ETF, cripto, fondos, depósitos a plazo o negocios.</Empty></Card>}
      <div className="cards">
      {d.investments.map((i) => {
        const x = position(i), deposit = i.type === 'Depósito a plazo';
        return (
          <Card key={i.id} title={i.name} action={<span className="tag">{i.type}</span>}>
            <div className="tiles">
              <div className="tile"><small>Valor</small><b>{money(x.value, i.currency)}</b></div>
              <div className="tile"><small>Ganancia</small><b className={x.gain >= 0 ? 'up' : 'down'}>{money(x.gain, i.currency)}</b></div>
              <div className="tile"><small>{deposit ? 'Tasa anual' : 'Cantidad'}</small><b>{deposit ? `${i.rate}%` : +x.qty.toFixed(8)}</b></div>
            </div>
            {!deposit && <p className="muted">Precio {money(i.price, i.currency)} · Cobrado {money(x.dividends, i.currency)} · Ganancia realizada {money(x.realized, i.currency)}</p>}
            <Line height={50} points={i.history.map((h) => h.price)} />
            <div className="row wrap">
              <button onClick={() => setSheet({ kind: 'buy', inv: i })}>{deposit ? 'Depositar' : 'Comprar'}</button>
              <button className="ghost" onClick={() => setSheet({ kind: 'sell', inv: i })}>{deposit ? 'Retirar' : 'Vender'}</button>
              {!deposit && <button className="ghost" onClick={() => setSheet({ kind: 'dividend', inv: i })}>Dividendo</button>}
              {!deposit && <button className="ghost" onClick={() => setSheet({ kind: 'price', inv: i })}>Precio</button>}
              <button className="icon" aria-label="Eliminar inversión" onClick={() => confirm(`¿Eliminar ${i.name}? Sus movimientos de cuenta se conservan.`) && set((s) => ({ ...s, investments: s.investments.filter((y) => y.id !== i.id), movements: s.movements.map((m) => (m.investmentId === i.id ? { ...m, investmentId: undefined } : m)) }))}><Icon name="trash" /></button>
            </div>
          </Card>
        );
      })}
      </div>
      <div className="cards">
      {alloc.length > 0 && <Card title="Distribución"><Donut items={alloc} /></Card>}
      <Card title="Simulador de interés compuesto">
        <div className="tiles two">
          {([['initial', 'Inicial S/'], ['monthly', 'Cada mes S/'], ['rate', '% anual'], ['years', 'Años']] as const).map(([k, label]) => (
            <label key={k}>{label}<input type="number" min={0} value={sim[k]} onChange={(e) => setSim({ ...sim, [k]: Number(e.target.value) })} /></label>
          ))}
        </div>
        <p className="big">{money(future[future.length - 1])}</p>
        <p className="muted">Aportarías {money(sim.initial + sim.monthly * 12 * Math.min(50, Math.max(1, sim.years)))}. Estimación; la rentabilidad no está garantizada.</p>
        <Line points={future} />
      </Card>
      </div>
      {sheet?.kind === 'new' && (
        <Sheet title="Nueva inversión" onClose={() => setSheet(undefined)}
          fields={[
            { name: 'name', label: 'Nombre (ej. S&P 500, Bitcoin)' },
            { name: 'type', label: 'Tipo', type: 'select', options: TYPES.map((t) => [t, t]) },
            { name: 'currency', label: 'Moneda', type: 'select', options: [['PEN', 'Soles'], ['USD', 'Dólares']] },
            { name: 'rate', label: '% anual (solo depósito a plazo)', type: 'number', optional: true },
            { name: 'coinId', label: 'ID de CoinGecko para precio automático (ej. bitcoin)', optional: true },
          ]}
          onSave={(v) => set((s) => ({ ...s, investments: [...s.investments, { id: uid(), name: v.name, type: v.type as AssetType, currency: v.currency as 'PEN' | 'USD', price: 0, rate: Number(v.rate) || 0, coinId: v.type === 'Cripto' ? v.coinId.trim().toLowerCase() : '', trades: [], history: [] }] }))} />
      )}
      {inv && sheet?.kind === 'price' && (
        <Sheet title={`Precio actual · ${inv.name}`} onClose={() => setSheet(undefined)} fields={[{ name: 'price', label: `Precio (${inv.currency})`, type: 'number', value: inv.price }]}
          onSave={(v) => set((s) => ({ ...s, investments: upsert(s.investments, withPrice(inv, Number(v.price))) }))} />
      )}
      {inv && sheet && sheet.kind !== 'price' && sheet.kind !== 'new' && (
        <Sheet title={`${{ buy: 'Comprar', sell: 'Vender', dividend: 'Dividendo' }[sheet.kind]} · ${inv.name}`} onClose={() => setSheet(undefined)}
          fields={[
            ...(sheet.kind !== 'dividend' && inv.type !== 'Depósito a plazo' ? [{ name: 'qty', label: 'Cantidad', type: 'number' as const }] : []),
            { name: 'price', label: `${sheet.kind === 'dividend' || inv.type === 'Depósito a plazo' ? (sheet.kind === 'sell' ? 'Monto recibido, se retira todo el depósito' : 'Monto') : 'Precio por unidad'} (${inv.currency})`, type: 'number', value: inv.type === 'Depósito a plazo' && sheet.kind === 'sell' ? position(inv).value : undefined },
            { name: 'accountId', label: sheet.kind === 'buy' ? 'Pagar desde' : 'Depositar en', type: 'select', options: [...d.accounts.map((a) => [a.id, a.name] as [string, string]), ['', 'No mover ninguna cuenta']] },
            { name: 'date', label: 'Fecha', type: 'date', value: ymd() },
          ]}
          onSave={(v) => trade(inv, sheet.kind as Trade['kind'], v)} />
      )}
    </>
  );
}
