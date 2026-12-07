import React, { useMemo, useState } from 'react';
import { Pencil, Plus, TrendingUp, FileText, Trash2, Check, Repeat, ChevronDown, ChevronRight, CalendarClock } from 'lucide-react';
import { useStore } from '../store.jsx';
import { Topbar, Field, Seg, Empty, Ico, Sheet, Progress, CountUp, Attachments, AmountInput, MonthNav, Toggle, useConfirm, formatAmountInput, amountToInput } from '../components/ui.jsx';
import { SimpleBars } from '../components/charts.jsx';
import { MovementRow } from './Dashboard.jsx';
import { HOME_GROUPS, ADJUST_INDEX, homeCats, homeMonth, homeSeries, nextAdjustment, contractProgress, rentDates, rentForMonth, rentActive, rentDueDay, rentCloseDay, rentStartMonth, monthsLeft } from '../lib/home.js';
import { monthTotals } from '../lib/analytics.js';
import { fmtMoney, fmtDate, relDay, daysUntil, todayISO, parseAmount, currentMonth, monthName, sum, cls, monthKey, addMonths } from '../lib/util.js';
import { go, back } from '../router.js';

// Tarjeta para el inicio: cuánto cuesta la casa este mes
export function HomeCostCard({ mk }) {
  const { movs, cats, rate, homes } = useStore();
  const m = useMemo(() => homeMonth(movs, cats, mk, rate), [movs, cats, mk, rate]);
  const income = useMemo(() => monthTotals(movs, mk, rate).income, [movs, mk, rate]);
  if (!homes.length && !m.total) return null;
  const pct = income ? m.total / income : null;
  return (
    <div>
      <div className="section-title"><h3>🏠 La casa este mes</h3><button onClick={() => go('casa')}>Ver casa</button></div>
      <button className="card" style={{ width: '100%', textAlign: 'left' }} onClick={() => go('casa')}>
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <div><div className="card-title">Cuánto nos cuesta vivir acá</div><div style={{ fontSize: 26, fontWeight: 800 }}><CountUp value={m.total} /></div></div>
          {pct != null && <div className="right"><div className="bold num" style={{ fontSize: 18 }}>{Math.round(pct * 100)}%</div><div className="tiny muted">de los ingresos</div></div>}
        </div>
        <GroupBars m={m} />
      </button>
    </div>
  );
}

function GroupBars({ m }) {
  const total = m.total || 1;
  return (
    <div className="mt12">
      <div className="progress" style={{ height: 10, display: 'flex', gap: 2, background: 'transparent' }}>
        {HOME_GROUPS.map(g => m.byGroup[g.id] > 0 && <div key={g.id} style={{ width: `${m.byGroup[g.id] / total * 100}%`, background: g.color, borderRadius: 4 }} />)}
      </div>
      <div className="chart-legend">
        {HOME_GROUPS.map(g => <span key={g.id}><i style={{ background: g.color }} />{g.label} <b className="num" style={{ color: 'var(--text)' }}>{fmtMoney(m.byGroup[g.id] || 0, 'ARS', { compact: true })}</b></span>)}
      </div>
    </div>
  );
}

export default function Casa() {
  const { homes, movs, cats, catById, rate, dues } = useStore();
  const [mk, setMk] = useState(currentMonth());
  const [raise, setRaise] = useState(false);
  const [wizard, setWizard] = useState(false);
  const home = homes[0];
  const hc = homeCats(cats);
  const m = useMemo(() => homeMonth(movs, cats, mk, rate), [movs, cats, mk, rate]);
  const series = useMemo(() => homeSeries(movs, cats, 6, rate, mk), [movs, cats, rate, mk]);
  const income = useMemo(() => monthTotals(movs, mk, rate).income, [movs, mk, rate]);
  const avg = useMemo(() => { const prev = series.slice(0, -1).filter(s => s.total > 0); return prev.length ? sum(prev, s => s.total) / prev.length : 0; }, [series]);
  const catOf = (g) => hc.filter(c => c.homeGroup === g);
  const cat = (name) => hc.find(c => c.name === name);
  const alquilerCat = hc.find(c => c.homeGroup === 'alquiler');
  const adj = home && nextAdjustment(home);
  const cp = home && contractProgress(home);
  const rentMonth = home && rentForMonth(home, mk);
  const homeDues = dues.filter(d => d.active !== false && hc.some(c => c.id === d.categoryId)).slice(0, 6);

  // Expensas: ordinarias vs extraordinarias por mes
  const expCats = catOf('expensas');
  const expRows = series.map(s => ({
    mk: s.mk,
    ord: sum(expCats.filter(c => c.expensas !== 'extraordinarias'), c => s.byCat[c.id] || 0),
    ext: sum(expCats.filter(c => c.expensas === 'extraordinarias'), c => s.byCat[c.id] || 0),
  }));
  const lastExp = [...expRows].reverse().find(r => r.ord > 0);
  const prevExp = lastExp && [...expRows].reverse().find(r => r.ord > 0 && r.mk < lastExp.mk);

  // Servicios: último monto y variación
  const services = catOf('servicios').map(c => {
    const vals = series.map(s => s.byCat[c.id] || 0);
    const last = [...vals].reverse().find(v => v > 0) || 0;
    const nz = vals.filter(v => v > 0);
    const before = nz.length > 1 ? nz[nz.length - 2] : 0;
    return { c, last, avg: nz.length ? sum(nz) / nz.length : 0, change: before ? last / before - 1 : null };
  }).filter(s => s.last > 0 || dues.some(d => d.categoryId === s.c.id));

  const extrasEntries = m.entries.filter(e => catById[e.m.categoryId]?.homeGroup === 'extras');
  const recentExtras = movs.filter(x => catById[x.categoryId]?.homeGroup === 'extras').slice(0, 8);

  return (
    <div className="page wide">
      <Topbar title="Casa" sub={home ? (home.name || home.address || 'Mi casa') : 'Alquiler, expensas, servicios y extras'} backTo={null}
        right={home && <button className="icon-btn" aria-label="Editar casa" onClick={() => go('casa-editar', { id: home.id })}><Pencil size={18} /></button>} />

      <div className="hero">
        <div className="orb" />
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <div className="label">Cuánto nos cuesta vivir acá</div>
          <MonthNav value={mk} onChange={setMk} />
        </div>
        <div className="big mt12"><CountUp value={m.total} /></div>
        <div className="usd num">{income ? `${Math.round(m.total / income * 100)}% de los ingresos del hogar` : 'Cargá los ingresos para ver qué porcentaje es'}{avg ? ` · promedio ${fmtMoney(avg, 'ARS', { compact: true })}` : ''}</div>
        <div className="hero-split" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
          {HOME_GROUPS.map(g => <div key={g.id}><div className="k">{g.icon} {g.label}</div><div className="v num">{fmtMoney(m.byGroup[g.id] || 0, 'ARS', { compact: true })}</div></div>)}
        </div>
      </div>

      <div className="grid2 mt12">
        <button className="btn primary" onClick={() => go('nuevo', { cat: alquilerCat?.id, monto: rentMonth?.amount || '' })}>🏠 Pagar alquiler</button>
        <button className="btn" onClick={() => go('nuevo', { cat: cat('Expensas')?.id })}>🏢 Cargar expensas</button>
      </div>

      <div className="stagger dash-grid">
        {/* Alquiler */}
        <div>
          <div className="section-title"><h3>🏠 Alquiler</h3>{home && <button onClick={() => setWizard(true)}>Editar</button>}</div>
          {!home ? (
            <div className="card rent-empty">
              <div className="e">🏠</div>
              <div className="bold" style={{ fontSize: 17 }}>¿Cuánto pagás de alquiler?</div>
              <div className="small muted mt8">Cargás el monto una vez, elegís el día de cierre y el de vencimiento, y se repite solo cada mes. Si cambia, te pregunto.</div>
              <button className="btn primary mt16" onClick={() => setWizard(true)}>Configurar alquiler</button>
            </div>
          ) : <RentCard home={home} mk={mk} alquilerCat={alquilerCat} onEdit={() => setWizard(true)} onRaise={() => setRaise(true)} />}
        </div>

        {/* Expensas */}
        <div>
          <div className="section-title"><h3>🏢 Expensas</h3><button onClick={() => go('nuevo', { cat: cat('Expensas extraordinarias')?.id })}>+ Extraordinaria</button></div>
          <div className="card">
            {lastExp ? <>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <div><div className="card-title">Últimas ordinarias ({monthName(lastExp.mk).toLowerCase()})</div><div style={{ fontSize: 22, fontWeight: 800 }} className="num">{fmtMoney(lastExp.ord)}</div></div>
                {prevExp && <div className={cls('bold num', lastExp.ord > prevExp.ord ? 'neg' : 'pos')}>{lastExp.ord >= prevExp.ord ? '+' : ''}{Math.round((lastExp.ord / prevExp.ord - 1) * 100)}%</div>}
              </div>
              <div className="mt12">
                {expRows.filter(r => r.ord || r.ext).slice(-6).map(r => (
                  <div key={r.mk} className="kv"><span>{monthName(r.mk)}</span><span className="num">{fmtMoney(r.ord)}{r.ext > 0 && <span className="status-warn tiny"> + {fmtMoney(r.ext, 'ARS', { compact: true })} extra</span>}</span></div>
                ))}
              </div>
            </> : <Empty emoji="🏢" title="Sin expensas cargadas" text="Cargalas cada mes con la boleta adjunta y vas a ver cómo suben. Las extraordinarias van aparte." action={<button className="btn primary sm" onClick={() => go('nuevo', { cat: cat('Expensas')?.id })}>Cargar expensas</button>} />}
          </div>
        </div>

        {/* Servicios */}
        <div>
          <div className="section-title"><h3>💡 Servicios</h3><button onClick={() => go('vencimientos')}>Vencimientos</button></div>
          {services.length ? (
            <div className="list">
              {services.map(({ c, last, avg: a, change }) => (
                <button key={c.id} className="item" onClick={() => go('categoria', { id: c.id })}>
                  <Ico icon={c.icon} color={c.color} size="sm" />
                  <div className="grow"><div className="t">{c.name}</div><div className="s num">Promedio {fmtMoney(a, 'ARS', { compact: true })}</div></div>
                  <div className="right"><div className="amt num">{fmtMoney(last)}</div>{change != null && Math.abs(change) >= 0.01 && <div className={cls('tiny bold num', change > 0 ? 'neg' : 'pos')}>{change > 0 ? '▲' : '▼'} {Math.abs(Math.round(change * 100))}%</div>}</div>
                </button>
              ))}
            </div>
          ) : <div className="card"><Empty emoji="💡" title="Sin servicios cargados" text="Luz, gas, agua, internet y ABL: cargá cada boleta y te muestro si suben." /></div>}
        </div>

        {/* Arreglos y extras */}
        <div>
          <div className="section-title"><h3>🛠️ Arreglos y extras</h3><button onClick={() => go('nuevo', { cat: cat('Arreglos y mantenimiento')?.id })}>+ Cargar</button></div>
          {recentExtras.length ? <>
            {extrasEntries.length > 0 && <div className="small muted" style={{ margin: '0 4px 8px' }}>Este mes: <b className="num" style={{ color: 'var(--text)' }}>{fmtMoney(m.byGroup.extras)}</b></div>}
            <div className="list">{recentExtras.map(x => <MovementRow key={x.id} m={x} showDate />)}</div>
          </> : <div className="card"><Empty emoji="🛠️" title="Sin arreglos ni extras" text="Reparaciones, mantenimiento, depósito, comisión de la inmobiliaria, mudanza, mejoras…" /></div>}
        </div>

        {/* Gasto de la casa por mes */}
        <div>
          <div className="section-title"><h3>📊 Últimos 6 meses</h3></div>
          <div className="card"><SimpleBars data={series.map(s => ({ label: monthName(s.mk, true), value: s.total }))} color="#00a888" name="Casa" /></div>
        </div>

        {/* Próximos vencimientos de la casa */}
        {homeDues.length > 0 && (
          <div>
            <div className="section-title"><h3>📅 Próximos pagos</h3><button onClick={() => go('vencimientos')}>Ver todos</button></div>
            <div className="list">
              {homeDues.map(d => { const c = catById[d.categoryId]; return (
                <button key={d.id} className="item" onClick={() => go('vencimientos')}>
                  <Ico icon={c?.icon || '📅'} color={c?.color} size="sm" />
                  <div className="grow"><div className="t">{d.name}</div><div className="s">Vence {relDay(d.nextDate)}</div></div>
                  {d.amount ? <div className="amt num">{fmtMoney(d.amount, d.currency)}</div> : null}
                </button>
              ); })}
            </div>
          </div>
        )}
      </div>

      {home && <RaiseSheet open={raise} onClose={() => setRaise(false)} home={home} mk={mk} />}
      <RentWizard open={wizard} onClose={() => setWizard(false)} home={home} alquilerCat={alquilerCat} />
    </div>
  );
}

function RaiseSheet({ open, onClose, home, mk = currentMonth() }) {
  const { save, dues, showToast, catById } = useStore();
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(`${mk}-01`);
  React.useEffect(() => { if (open) { setDate(`${mk}-01`); setAmount(''); } }, [open, mk]);
  const n = parseAmount(amount); const cur = rentForMonth(home, mk).amount || Number(home.rentAmount) || 0;
  const rentDue = dues.find(d => catById[d.categoryId]?.homeGroup === 'alquiler' && d.active !== false);
  return (
    <Sheet open={open} onClose={onClose} title="Cambió el monto del alquiler">
      <p className="muted small" style={{ marginTop: -6 }}>Venías pagando {fmtMoney(cur, home.currency)}. Poné el monto nuevo; se usa desde ese mes en adelante.</p>
      <div className="grid2">
        <Field label="Nuevo alquiler"><AmountInput value={amount} onChange={setAmount} placeholder={formatAmountInput(String(cur))} autoFocus /></Field>
        <Field label="Desde el mes"><input className="input" type="month" value={date.slice(0, 7)} onChange={e => setDate(`${e.target.value}-01`)} /></Field>
      </div>
      {n > 0 && cur > 0 && <div className="card" style={{ marginBottom: 14 }}><div className="kv"><span>Aumento</span><span className="num">{fmtMoney(n - cur, home.currency, { sign: true })} ({Math.round((n / cur - 1) * 100)}%)</span></div></div>}
      {rentDue && <div className="small muted" style={{ marginBottom: 12 }}>También actualizo el vencimiento "{rentDue.name}" con el monto nuevo.</div>}
      <button className="btn primary block" disabled={!n} onClick={async () => {
        const { id, kind, owner_id, private: p, created_at, updated_at, ...rest } = home;
        const history = [...(home.rentHistory || [])];
        if (!history.length && cur) history.push({ date: home.contractStart || date, amount: cur });
        history.push({ date, amount: n });
        const ma = { ...(rest.monthAmounts || {}) };
        Object.keys(ma).forEach(k => { if (k >= date.slice(0, 7)) delete ma[k]; });
        ma[date.slice(0, 7)] = n;
        await save('home', { ...rest, rentAmount: n, monthAmounts: ma, rentHistory: history.slice(-40) }, { id: home.id });
        if (rentDue) { const { id: dId, kind: k2, owner_id: o2, private: p2, created_at: c2, updated_at: u2, ...dd } = rentDue; await save('due', { ...dd, amount: n }, { id: rentDue.id }); }
        showToast('Monto actualizado'); setAmount(''); onClose();
      }}>Guardar nuevo monto</button>
    </Sheet>
  );
}

export function HomeForm({ params }) {
  const { homes, save, remove, showToast, cats, dues } = useStore();
  const confirm = useConfirm();
  const ex = params.id ? homes.find(h => h.id === params.id) : null;
  const [f, setF] = useState(() => ex ? { ...ex, rentAmount: String(ex.rentAmount ?? ''), deposit: String(ex.deposit ?? '') } : {
    name: 'Mi casa', address: '', type: 'alquiler', rentAmount: '', currency: 'ARS', payDay: 10, contractStart: '', contractEnd: '', adjustEvery: 3, adjustIndex: 'ICL', adjustPct: '',
    deposit: '', depositCurrency: 'ARS', landlord: '', agency: '', contact: '', attachments: [], note: '', createDue: true,
  });
  const set = (k) => (v) => setF(s => ({ ...s, [k]: v?.target ? v.target.value : v }));
  const alquilerCat = cats.find(c => c.type === 'gasto' && c.homeGroup === 'alquiler');
  const hasRentDue = dues.some(d => d.categoryId === alquilerCat?.id && d.active !== false);
  const plus3 = (iso, years) => { if (!iso) return ''; const [y, mo, d] = iso.split('-'); return `${Number(y) + years}-${mo}-${d}`; };

  const submit = async () => {
    if (!parseAmount(f.rentAmount)) return showToast('Poné el monto del alquiler', 'error');
    const { id, kind, owner_id, private: p, created_at, updated_at, createDue, ...rest } = f;
    const data = { ...rest, rentAmount: parseAmount(f.rentAmount), deposit: parseAmount(f.deposit) || '', adjustEvery: Number(f.adjustEvery) || '', payDay: Number(f.payDay) || '' };
    if (!ex && data.rentAmount) data.rentHistory = [{ date: data.contractStart || todayISO(), amount: data.rentAmount }];
    const saved = await save('home', data, { id: ex?.id });
    // Vencimiento mensual del alquiler, si todavía no existe
    if (!ex && createDue && alquilerCat && !hasRentDue) {
      const t = new Date(); const day = Math.min(Number(f.payDay) || 10, 28);
      let d = new Date(t.getFullYear(), t.getMonth(), day); if (d < t) d = new Date(t.getFullYear(), t.getMonth() + 1, day);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      await save('due', { name: 'Alquiler', amount: data.rentAmount, currency: data.currency, categoryId: alquilerCat.id, nextDate: iso, day, recurrence: 'mensual', remindDays: 3, attachments: [], active: true });
    }
    showToast('Datos de la casa guardados'); go('casa', {}, { replace: true });
  };

  return (
    <div className="page no-nav">
      <Topbar title={ex ? 'Editar casa' : 'Datos del alquiler'} backTo={null}
        right={ex && <button className="icon-btn" aria-label="Borrar" onClick={async () => { if (await confirm({ title: '¿Borrar los datos de la casa?', text: 'Los gastos cargados no se borran.', ok: 'Borrar', danger: true })) { await remove(ex.id); go('casa', {}, { replace: true }); } }}><Trash2 size={19} color="var(--crit)" /></button>} />
      <div className="grid2">
        <Field label="Nombre"><input className="input" value={f.name} onChange={set('name')} placeholder="Ej: Depto de calle San Martín" /></Field>
        <Field label="Dirección"><input className="input" value={f.address} onChange={set('address')} placeholder="Opcional" /></Field>
      </div>
      <div className="grid2">
        <Field label="Alquiler por mes"><AmountInput value={f.rentAmount} onChange={set('rentAmount')} placeholder="0" /></Field>
        <Field label="Moneda"><Seg className="sm" options={[{ value: 'ARS', label: '$' }, { value: 'USD', label: 'US$' }]} value={f.currency} onChange={set('currency')} /></Field>
      </div>
      <div className="grid2">
        <Field label="Inicio del contrato"><input className="input" type="date" value={f.contractStart} onChange={e => setF(s => ({ ...s, contractStart: e.target.value, contractEnd: s.contractEnd || plus3(e.target.value, 3) }))} /></Field>
        <Field label="Fin del contrato"><input className="input" type="date" value={f.contractEnd} onChange={set('contractEnd')} /></Field>
      </div>
      <div className="grid2">
        <Field label="Aumenta cada"><select className="select" value={f.adjustEvery} onChange={set('adjustEvery')}>{[0, 1, 2, 3, 4, 6, 12].map(n => <option key={n} value={n}>{n ? `${n} ${n === 1 ? 'mes' : 'meses'}` : 'No aumenta'}</option>)}</select></Field>
        <Field label="Se paga hasta el día"><input className="input" inputMode="numeric" value={f.payDay} onChange={set('payDay')} /></Field>
      </div>
      {Number(f.adjustEvery) > 0 && (
        <div className="grid2">
          <Field label="Índice de ajuste"><select className="select" value={f.adjustIndex} onChange={set('adjustIndex')}>{ADJUST_INDEX.map(i => <option key={i.id} value={i.id}>{i.label}</option>)}</select></Field>
          {f.adjustIndex === 'fijo' && <Field label="Porcentaje"><input className="input" inputMode="decimal" value={f.adjustPct} onChange={set('adjustPct')} placeholder="Ej: 10" /></Field>}
        </div>
      )}
      <div className="grid2">
        <Field label="Depósito"><AmountInput value={f.deposit} onChange={set('deposit')} placeholder="Opcional" /></Field>
        <Field label="Moneda del depósito"><Seg className="sm" options={[{ value: 'ARS', label: '$' }, { value: 'USD', label: 'US$' }]} value={f.depositCurrency} onChange={set('depositCurrency')} /></Field>
      </div>
      <div className="grid2">
        <Field label="Inmobiliaria"><input className="input" value={f.agency} onChange={set('agency')} placeholder="Opcional" /></Field>
        <Field label="Propietario"><input className="input" value={f.landlord} onChange={set('landlord')} placeholder="Opcional" /></Field>
      </div>
      <Field label="Teléfono o contacto"><input className="input" value={f.contact} onChange={set('contact')} placeholder="Opcional" /></Field>
      <Attachments value={f.attachments} onChange={set('attachments')} prefix="casa" label="Contrato y documentos (foto o PDF)" />
      <Field label="Notas"><textarea className="textarea" value={f.note} onChange={set('note')} placeholder="Ej: incluye cochera; el ABL lo paga el propietario" /></Field>
      {!ex && alquilerCat && !hasRentDue && (
        <label className="card row" style={{ marginBottom: 14, cursor: 'pointer' }}>
          <input type="checkbox" checked={f.createDue} onChange={e => set('createDue')(e.target.checked)} style={{ width: 20, height: 20, accentColor: 'var(--accent)' }} />
          <div className="grow"><div className="bold">Crear el vencimiento mensual del alquiler</div><div className="small muted">Te aviso antes de cada pago.</div></div>
        </label>
      )}
      <div className="footer-bar"><button className="btn primary block" onClick={submit}>Guardar</button></div>
    </div>
  );
}

// ---------- Alquiler: tarjeta del mes ----------
const shortDate = (iso) => { const d = Number(iso.slice(8, 10)); return `${d} ${monthName(iso.slice(0, 7), true)}`; };
const stripMeta = ({ id, kind, owner_id, private: p, created_at, updated_at, ...rest }) => rest;

function RentCard({ home, mk, alquilerCat, onEdit, onRaise }) {
  const { movs, save, showToast } = useStore();
  const [contract, setContract] = useState(false);
  const active = rentActive(home, mk);
  const { amount, confirmed } = rentForMonth(home, mk);
  const { close, due } = rentDates(home, mk);
  const paidMov = movs.find(x => x.categoryId === alquilerCat?.id && x.date?.slice(0, 7) === mk);
  const today = todayISO();
  const dd = daysUntil(due);
  const left = monthsLeft(home, mk);
  const isFirst = rentStartMonth(home) && mk <= rentStartMonth(home);
  const ask = active && home.askEachMonth !== false && !confirmed && !paidMov && !isFirst && mk <= addMonths(currentMonth(), 1);
  const adj = nextAdjustment(home);
  const cp = contractProgress(home);
  const hasContract = home.contractStart || home.adjustEvery || home.agency || home.landlord || home.deposit;

  // posición de "hoy" en la línea cierre → vencimiento
  const pos = today <= close ? 0 : today >= due ? 1 : (daysUntil(close) * -1) / Math.max(1, (daysUntil(close) * -1) + dd);

  const keep = async () => {
    await save('home', { ...stripMeta(home), monthAmounts: { ...(home.monthAmounts || {}), [mk]: amount } }, { id: home.id });
    showToast(`${monthName(mk)}: se mantiene ${fmtMoney(amount, home.currency)}`);
  };

  if (!active) return (
    <div className="card">
      <Empty emoji="📭" title={`Sin alquiler en ${monthName(mk).toLowerCase()}`} text={home.repeatUntil && mk > home.repeatUntil ? `Se repetía hasta ${monthName(home.repeatUntil).toLowerCase()}. Si renovaste, extendelo.` : 'Este mes es anterior al inicio del alquiler.'}
        action={<button className="btn primary sm" onClick={onEdit}>{home.repeatUntil && mk > home.repeatUntil ? 'Extender alquiler' : 'Editar'}</button>} />
    </div>
  );

  const st = paidMov ? { cls: 'ok', t: 'Pagado' } : dd < 0 ? { cls: 'crit', t: 'Vencido' } : dd <= 3 ? { cls: 'warn', t: dd === 0 ? 'Vence hoy' : `Vence en ${dd} día${dd > 1 ? 's' : ''}` } : { cls: 'idle', t: 'Pendiente' };

  return (
    <div className="card rent-card">
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <div className="card-title">Alquiler de {monthName(mk).toLowerCase()}</div>
          <div style={{ fontSize: 28, fontWeight: 800 }} className="num">{fmtMoney(amount, home.currency)}</div>
        </div>
        <span className={cls('pill', st.cls)}>{paidMov && <Check size={13} />}{st.t}</span>
      </div>

      <div className="rent-line">
        <div className="track"><i style={{ width: `${(paidMov ? 1 : pos) * 100}%` }} /></div>
        <div className="pt a"><span className="dot" /><b>Cierre</b><span>{shortDate(close)}</span></div>
        <div className="pt b"><span className="dot" /><b>Vence</b><span>{shortDate(due)}</span></div>
      </div>

      {ask && (
        <div className="rent-ask">
          <div className="q">¿{monthName(mk, false).split(' ')[0]} sigue siendo <b className="num">{fmtMoney(amount, home.currency)}</b>?</div>
          <div className="tiny muted">Repetí el monto del mes anterior. Confirmalo o cambialo{today < close ? ` antes del cierre (${shortDate(close)})` : ''}.</div>
          <div className="row mt12">
            <button className="btn sm grow" onClick={onRaise}>Cambió el monto</button>
            <button className="btn sm primary grow" onClick={keep}><Check size={15} /> Sí, se mantiene</button>
          </div>
        </div>
      )}

      <div className="rent-repeat">
        <Repeat size={15} />
        <span>{home.repeatUntil ? <>Se repite todos los meses hasta <b>{monthName(home.repeatUntil).toLowerCase()}</b>{left != null && left >= 0 ? ` · ${left === 0 ? 'último mes' : `quedan ${left}`}` : ''}</> : <>Se repite todos los meses, sin fecha de fin</>}</span>
      </div>
      {left != null && left >= 0 && left <= 1 && <div className="small status-warn mt8">Se termina pronto. ¿Renovaste? <button className="link" onClick={onEdit}>Extender</button></div>}

      <div className="row mt12">
        {!paidMov
          ? <button className="btn primary grow" onClick={() => go('nuevo', { cat: alquilerCat?.id, monto: amount })}>Pagar {fmtMoney(amount, home.currency)}</button>
          : <button className="btn grow" onClick={() => go('nuevo', { id: paidMov.id })}>Ver pago del {fmtDate(paidMov.date)}</button>}
        <button className="btn" onClick={onRaise} aria-label="Cambió el monto"><TrendingUp size={16} /></button>
      </div>

      <div className="divider" />
      <button className="rent-more" onClick={() => hasContract ? setContract(c => !c) : go('casa-editar', { id: home.id })}>
        <FileText size={16} />
        <span className="grow">{hasContract ? 'Datos del contrato' : 'Agregar datos del contrato (opcional)'}</span>
        {hasContract ? <ChevronDown size={16} style={{ transform: contract ? 'rotate(180deg)' : 'none', transition: '.2s' }} /> : <ChevronRight size={16} />}
      </button>
      {contract && hasContract && (
        <div className="mt8">
          {adj && <div className="kv"><span>Próximo aumento</span><span className={adj.days <= 15 ? 'status-warn' : ''}>{fmtDate(adj.date, { year: true })} · en {adj.days} días</span></div>}
          {home.adjustEvery ? <div className="kv"><span>Ajuste</span><span>Cada {home.adjustEvery} meses · {home.adjustIndex === 'fijo' ? `${home.adjustPct || '?'}% fijo` : home.adjustIndex}</span></div> : null}
          {cp && <div className="kv"><span>Contrato</span><span>{fmtDate(home.contractStart, { year: true })} → {fmtDate(home.contractEnd, { year: true })}</span></div>}
          {home.deposit ? <div className="kv"><span>Depósito</span><span className="num">{fmtMoney(home.deposit, home.depositCurrency || home.currency)}</span></div> : null}
          {(home.landlord || home.agency) && <div className="kv"><span>{home.agency ? 'Inmobiliaria' : 'Propietario'}</span><span>{home.agency || home.landlord}{home.contact ? ` · ${home.contact}` : ''}</span></div>}
          {home.rentHistory?.length > 1 && <div className="kv"><span>Historial</span><span className="num">{home.rentHistory.slice(-3).map(h => fmtMoney(h.amount, home.currency, { compact: true })).join(' → ')}</span></div>}
          <button className="btn sm block mt12" onClick={() => go('casa-editar', { id: home.id })}><Pencil size={14} /> Editar contrato</button>
        </div>
      )}
    </div>
  );
}

// ---------- Alquiler: configuración paso a paso ----------
function DayGrid({ value, other, onChange }) {
  return (
    <div className="day-grid">
      {Array.from({ length: 31 }, (_, i) => i + 1).map(d => (
        <button type="button" key={d} className={cls(value === d && 'on', other === d && 'other')} onClick={() => onChange(d)}>{d}</button>
      ))}
    </div>
  );
}

function RentWizard({ open, onClose, home, alquilerCat }) {
  const { save, dues, showToast } = useStore();
  const init = () => ({
    amount: home ? amountToInput(rentForMonth(home, currentMonth()).amount || home.rentAmount) : '',
    currency: home?.currency || 'ARS',
    closeDay: home ? rentCloseDay(home) : 1, dueDay: home ? rentDueDay(home) : 10,
    start: home ? (rentStartMonth(home) || currentMonth()) : currentMonth(),
    mode: home?.repeatUntil ? 'hasta' : 'siempre',
    until: home?.repeatUntil || (home?.contractEnd ? home.contractEnd.slice(0, 7) : addMonths(currentMonth(), 11)),
    ask: home ? home.askEachMonth !== false : true,
  });
  const [f, setF] = useState(init);
  const [step, setStep] = useState(0);
  const [which, setWhich] = useState('dueDay');
  React.useEffect(() => { if (open) { setF(init()); setStep(0); setWhich('dueDay'); } }, [open]);
  const set = (k) => (v) => setF(s => ({ ...s, [k]: v?.target ? v.target.value : v }));
  const n = parseAmount(f.amount);
  const steps = ['Monto', 'Fechas', 'Repetición'];
  const exMk = f.start < currentMonth() ? currentMonth() : f.start;
  const example = rentDates({ closeDay: f.closeDay, dueDay: f.dueDay }, exMk);
  const total = f.mode === 'hasta' ? monthsLeft({ repeatUntil: f.until }, f.start) + 1 : null;

  const submit = async () => {
    const base = home ? stripMeta(home) : { name: 'Mi casa', type: 'alquiler', attachments: [] };
    const data = { ...base, rentAmount: n, currency: f.currency, closeDay: f.closeDay, dueDay: f.dueDay, payDay: f.dueDay, rentStart: `${f.start}-01`,
      repeatUntil: f.mode === 'hasta' ? f.until : '', askEachMonth: f.ask,
      monthAmounts: { ...(home?.monthAmounts || {}), [f.start < currentMonth() ? currentMonth() : f.start]: n } };
    if (!home) data.rentHistory = [{ date: `${f.start}-01`, amount: n }];
    else if (n !== Number(home.rentAmount)) data.rentHistory = [...(home.rentHistory || []), { date: todayISO(), amount: n }].slice(-40);
    const saved = await save('home', data, { id: home?.id });
    // Vencimiento mensual sincronizado con el alquiler
    if (alquilerCat) {
      let m = f.start < currentMonth() ? currentMonth() : f.start;
      let next = rentDates(data, m).due; if (next < todayISO()) next = rentDates(data, addMonths(m, 1)).due;
      const ex = dues.find(d => d.categoryId === alquilerCat.id);
      const due = { ...(ex ? stripMeta(ex) : { remindDays: 3, attachments: [] }), name: 'Alquiler', amount: n, currency: f.currency, categoryId: alquilerCat.id, nextDate: next, day: f.dueDay, recurrence: 'mensual', until: data.repeatUntil, active: !data.repeatUntil || next.slice(0, 7) <= data.repeatUntil };
      await save('due', due, { id: ex?.id });
    }
    showToast('Alquiler guardado'); onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title={home ? 'Editar alquiler' : 'Configurar alquiler'}>
      <div className="steps">{steps.map((t, i) => <button type="button" key={t} className={cls(i === step && 'on', i < step && 'done')} onClick={() => (i < step || n) && setStep(i)}><span>{i < step ? <Check size={12} /> : i + 1}</span>{t}</button>)}</div>

      {step === 0 && <>
        <div className="amount-box">
          <AmountInput className="input amount-input num" placeholder="0" value={f.amount} onChange={set('amount')} autoFocus aria-label="Monto del alquiler" />
          <div className="row" style={{ justifyContent: 'center' }}><Seg className="sm" options={[{ value: 'ARS', label: '$ Pesos' }, { value: 'USD', label: 'US$ Dólares' }]} value={f.currency} onChange={set('currency')} /></div>
        </div>
        <Field label="¿Desde qué mes?"><input className="input" type="month" value={f.start} onChange={set('start')} /></Field>
        <button className="btn primary block" disabled={!n} onClick={() => setStep(1)}>Siguiente</button>
      </>}

      {step === 1 && <>
        <div className="grid2">
          <button type="button" className={cls('date-pick', which === 'closeDay' && 'on')} onClick={() => setWhich('closeDay')}><span className="k">📋 Día de cierre</span><b>{f.closeDay}</b><span className="tiny muted">Te pasan el monto</span></button>
          <button type="button" className={cls('date-pick due', which === 'dueDay' && 'on')} onClick={() => setWhich('dueDay')}><span className="k">⏰ Día de vencimiento</span><b>{f.dueDay}</b><span className="tiny muted">Último día para pagar</span></button>
        </div>
        <div className="mt12"><DayGrid value={f[which]} other={which === 'dueDay' ? f.closeDay : f.dueDay} onChange={(d) => { set(which)(d); if (which === 'closeDay') setWhich('dueDay'); }} /></div>
        <div className="card small mt12" style={{ padding: 12 }}>
          Ejemplo en {monthName(exMk).toLowerCase()}: cierra el <b>{shortDate(example.close)}</b> y vence el <b>{shortDate(example.due)}</b>. Te aviso 3 días antes del vencimiento.
        </div>
        <div className="row mt16"><button className="btn grow" onClick={() => setStep(0)}>Atrás</button><button className="btn primary grow" onClick={() => setStep(2)}>Siguiente</button></div>
      </>}

      {step === 2 && <>
        <div className="field"><label>¿Hasta cuándo se repite?</label>
          <div className="col" style={{ gap: 8 }}>
            <button type="button" className={cls('radio-card', f.mode === 'siempre' && 'on')} onClick={() => set('mode')('siempre')}><i /><div><b>Todos los meses</b><div className="tiny muted">Sin fecha de fin, hasta que lo cambies</div></div></button>
            <button type="button" className={cls('radio-card', f.mode === 'hasta' && 'on')} onClick={() => set('mode')('hasta')}><i /><div className="grow"><b>Hasta un mes puntual</b><div className="tiny muted">Por ejemplo, el fin del contrato</div></div></button>
          </div>
        </div>
        {f.mode === 'hasta' && <>
          <Field label="Último mes" hint={total > 0 ? `${total} ${total === 1 ? 'mes' : 'meses'} de ${fmtMoney(n, f.currency, { compact: true })}` : 'Tiene que ser después del mes de inicio'}>
            <input className="input" type="month" value={f.until} min={f.start} onChange={set('until')} />
          </Field>
          <div className="chips" style={{ marginTop: -6, marginBottom: 14 }}>
            {[6, 12, 24, 36].map(k => <button type="button" key={k} className={cls('chip', f.until === addMonths(f.start, k - 1) && 'on')} onClick={() => set('until')(addMonths(f.start, k - 1))}>{k} meses</button>)}
            {home?.contractEnd && <button type="button" className={cls('chip', f.until === home.contractEnd.slice(0, 7) && 'on')} onClick={() => set('until')(home.contractEnd.slice(0, 7))}>Fin del contrato</button>}
          </div>
        </>}
        <div className="card row" style={{ marginBottom: 14 }}>
          <div className="grow"><div className="bold">Consultarme cada mes</div><div className="small muted">Al empezar el mes te pregunto: “¿sigue siendo {fmtMoney(n, f.currency, { compact: true })}?”. Si no respondés, uso el mismo monto.</div></div>
          <Toggle on={f.ask} onChange={set('ask')} label="Consultar" />
        </div>
        <div className="card rent-summary">
          <div className="kv"><span>Monto</span><b className="num">{fmtMoney(n, f.currency)}</b></div>
          <div className="kv"><span>Cierre / vence</span><span>día {f.closeDay} / día {f.dueDay}</span></div>
          <div className="kv"><span>Se repite</span><span>{f.mode === 'siempre' ? `desde ${monthName(f.start).toLowerCase()}, sin fin` : `${monthName(exMk).toLowerCase()} → ${monthName(f.until).toLowerCase()}`}</span></div>
        </div>
        <div className="row mt16"><button className="btn grow" onClick={() => setStep(1)}>Atrás</button><button className="btn primary grow" disabled={!n || (f.mode === 'hasta' && f.until < f.start)} onClick={submit}>Guardar alquiler</button></div>
      </>}
    </Sheet>
  );
}
