import React, { useMemo, useState } from 'react';
import { Pencil, Plus, TrendingUp, FileText, Trash2 } from 'lucide-react';
import { useStore } from '../store.jsx';
import { Topbar, Field, Seg, Empty, Ico, Sheet, Progress, CountUp, Attachments, AmountInput, MonthNav, useConfirm, formatAmountInput } from '../components/ui.jsx';
import { SimpleBars } from '../components/charts.jsx';
import { MovementRow } from './Dashboard.jsx';
import { HOME_GROUPS, ADJUST_INDEX, homeCats, homeMonth, homeSeries, nextAdjustment, contractProgress } from '../lib/home.js';
import { monthTotals } from '../lib/analytics.js';
import { fmtMoney, fmtDate, relDay, todayISO, parseAmount, currentMonth, monthName, sum, cls, monthKey } from '../lib/util.js';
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
        <button className="btn primary" onClick={() => go('nuevo', { cat: alquilerCat?.id, monto: home?.rentAmount || '' })}>🏠 Pagar alquiler</button>
        <button className="btn" onClick={() => go('nuevo', { cat: cat('Expensas')?.id })}>🏢 Cargar expensas</button>
      </div>

      <div className="stagger dash-grid">
        {/* Contrato */}
        <div>
          <div className="section-title"><h3>📄 Contrato de alquiler</h3>{home && <button onClick={() => go('casa-editar', { id: home.id })}>Editar</button>}</div>
          {!home ? (
            <div className="card"><Empty emoji="🏠" title="Cargá los datos del alquiler" text="Monto, fecha de inicio y fin del contrato, cada cuántos meses aumenta y por qué índice. Te aviso antes de cada aumento y del fin del contrato."
              action={<button className="btn primary" onClick={() => go('casa-editar')}>Cargar contrato</button>} /></div>
          ) : (
            <div className="card">
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
                <div><div className="card-title">Alquiler actual</div><div style={{ fontSize: 26, fontWeight: 800 }} className="num">{fmtMoney(home.rentAmount, home.currency)}</div></div>
                <button className="btn sm" onClick={() => setRaise(true)}><TrendingUp size={15} /> Registrar aumento</button>
              </div>
              <div className="divider" />
              {adj && <div className="kv"><span>Próximo aumento</span><span className={adj.days <= 15 ? 'status-warn' : ''}>{fmtDate(adj.date, { year: true })} · {adj.days === 0 ? 'hoy' : adj.days === 1 ? 'mañana' : `en ${adj.days} días`}</span></div>}
              <div className="kv"><span>Ajuste</span><span>{home.adjustEvery ? `Cada ${home.adjustEvery} meses · ${home.adjustIndex === 'fijo' ? `${home.adjustPct || '?'}% fijo` : home.adjustIndex || '—'}` : '—'}</span></div>
              {home.payDay && <div className="kv"><span>Se paga</span><span>Del 1 al {home.payDay} de cada mes</span></div>}
              {home.deposit && <div className="kv"><span>Depósito</span><span className="num">{fmtMoney(home.deposit, home.depositCurrency || home.currency)}</span></div>}
              {(home.landlord || home.agency) && <div className="kv"><span>{home.agency ? 'Inmobiliaria' : 'Propietario'}</span><span>{home.agency || home.landlord}{home.contact ? ` · ${home.contact}` : ''}</span></div>}
              {cp && <>
                <div className="kv"><span>Contrato</span><span>{fmtDate(home.contractStart, { year: true })} → {fmtDate(home.contractEnd, { year: true })}</span></div>
                <div className="mt8"><Progress value={cp.p * 0.999} color="var(--accent)" /></div>
                <div className={cls('tiny mt8', cp.daysLeft <= 90 ? 'status-warn' : 'muted')}>{cp.daysLeft < 0 ? 'Contrato vencido' : `Faltan ${cp.monthsLeft} meses (${cp.daysLeft} días)`}</div>
              </>}
              {home.rentHistory?.length > 0 && <>
                <div className="divider" />
                <div className="card-title">Historial del alquiler</div>
                {[...home.rentHistory].reverse().slice(0, 6).map((h, i, arr) => {
                  const prev = arr[i + 1];
                  return <div key={h.date + i} className="kv"><span>{fmtDate(h.date, { year: true })}</span><span className="num">{fmtMoney(h.amount, home.currency)}{prev ? <span className="pos tiny"> +{Math.round((h.amount / prev.amount - 1) * 100)}%</span> : ''}</span></div>;
                })}
              </>}
              {home.attachments?.length > 0 && <div className="mt12"><Attachments value={home.attachments} readOnly label="Contrato y documentos" /></div>}
            </div>
          )}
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

      {home && <RaiseSheet open={raise} onClose={() => setRaise(false)} home={home} />}
    </div>
  );
}

function RaiseSheet({ open, onClose, home }) {
  const { save, dues, showToast, catById } = useStore();
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayISO());
  const n = parseAmount(amount); const cur = Number(home.rentAmount) || 0;
  const rentDue = dues.find(d => catById[d.categoryId]?.homeGroup === 'alquiler' && d.active !== false);
  return (
    <Sheet open={open} onClose={onClose} title="Registrar aumento del alquiler">
      <p className="muted small" style={{ marginTop: -6 }}>Hoy pagás {fmtMoney(cur, home.currency)}. Poné el monto nuevo que te pasó {home.agency ? 'la inmobiliaria' : 'el propietario'}.</p>
      <div className="grid2">
        <Field label="Nuevo alquiler"><AmountInput value={amount} onChange={setAmount} placeholder={formatAmountInput(String(cur))} autoFocus /></Field>
        <Field label="Desde"><input className="input" type="date" value={date} onChange={e => setDate(e.target.value)} /></Field>
      </div>
      {n > 0 && cur > 0 && <div className="card" style={{ marginBottom: 14 }}><div className="kv"><span>Aumento</span><span className="num">{fmtMoney(n - cur, home.currency, { sign: true })} ({Math.round((n / cur - 1) * 100)}%)</span></div></div>}
      {rentDue && <div className="small muted" style={{ marginBottom: 12 }}>También actualizo el vencimiento "{rentDue.name}" con el monto nuevo.</div>}
      <button className="btn primary block" disabled={!n} onClick={async () => {
        const { id, kind, owner_id, private: p, created_at, updated_at, ...rest } = home;
        const history = [...(home.rentHistory || [])];
        if (!history.length && cur) history.push({ date: home.contractStart || date, amount: cur });
        history.push({ date, amount: n });
        await save('home', { ...rest, rentAmount: n, rentHistory: history.slice(-40) }, { id: home.id });
        if (rentDue) { const { id: dId, kind: k2, owner_id: o2, private: p2, created_at: c2, updated_at: u2, ...dd } = rentDue; await save('due', { ...dd, amount: n }, { id: rentDue.id }); }
        showToast('Aumento registrado'); setAmount(''); onClose();
      }}>Guardar aumento</button>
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
