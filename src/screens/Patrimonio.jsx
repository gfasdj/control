import React, { useMemo, useState } from 'react';
import { Plus, Trash2, Lock } from 'lucide-react';
import { useStore } from '../store.jsx';
import { Topbar, Seg, Empty, Ico, Field, Toggle, Attachments, CategoryPicker, Sheet, Progress, CountUp, MemberPicker, useConfirm, AmountInput } from '../components/ui.jsx';
import { Donut } from '../components/charts.jsx';
import { investmentValue, plazoFijoEnd, plazoFijoFinal, vehicleStats } from '../lib/analytics.js';
import { toARS } from '../lib/rates.js';
import { INVEST_TYPES, investType, PALETTE } from '../lib/defaults.js';
import { fmtMoney, fmtDate, todayISO, parseAmount, sum, relDay, daysUntil, cls } from '../lib/util.js';
import { go, back } from '../router.js';
import { goalSaved } from './Dashboard.jsx';

export default function Patrimonio({ params }) {
  const { investments, assets, vehicles, goals, rate, catById, movs } = useStore();
  const [tab, setTab] = useState(params.tab || 'inversiones');
  const active = investments.filter(i => !i.closed);
  const invTotal = sum(active, i => toARS(investmentValue(i), i.currency, rate));
  const invCost = sum(active, i => toARS(Number(i.amount) || 0, i.currency, rate));
  const assetTotal = sum(assets, a => toARS(Number(a.value) || 0, a.currency || 'ARS', rate));
  const vehTotal = sum(vehicles, v => toARS(Number(v.value) || 0, v.valueCurrency || 'ARS', rate));
  const total = invTotal + assetTotal + vehTotal;
  const parts = [
    { name: 'Inversiones', value: invTotal, color: PALETTE[0], icon: '📈' },
    { name: 'Bienes', value: assetTotal, color: PALETTE[3], icon: '🛋️' },
    { name: 'Vehículos', value: vehTotal, color: PALETTE[6], icon: '🚗' },
  ].filter(p => p.value > 0);

  const setT = (t) => { setTab(t); go('patrimonio', { tab: t }, { replace: true }); };

  return (
    <div className="page wide">
      <Topbar title="Patrimonio" sub={`≈ ${fmtMoney(total / rate, 'USD')}`} />
      <div className="card">
        {parts.length ? <Donut data={parts} total={total} centerLabel="Total" height={190} /> : <Empty emoji="🏦" title="Todavía no cargaste nada" text="Sumá tus ahorros, inversiones, bienes y vehículos para ver tu patrimonio." />}
      </div>

      <div className="mt16"><Seg className="sm" options={[{ value: 'inversiones', label: 'Inversiones' }, { value: 'metas', label: 'Metas' }, { value: 'bienes', label: 'Bienes' }, { value: 'vehiculos', label: 'Vehículos' }]} value={tab} onChange={setT} /></div>

      {tab === 'inversiones' && (
        <div className="stagger">
          {active.length > 0 && (
            <div className="grid2 mt16">
              <div className="kpi"><div className="k">Valor actual</div><div className="v num"><CountUp value={invTotal} format={v => fmtMoney(v, 'ARS', { compact: true })} /></div></div>
              <div className="kpi"><div className="k">Ganancia</div><div className={cls('v num', invTotal - invCost >= 0 ? 'pos' : 'neg')}>{fmtMoney(invTotal - invCost, 'ARS', { compact: true, sign: true })}</div>
                <div className="d muted num">{invCost ? `${((invTotal / invCost - 1) * 100).toFixed(1)}%` : ''}</div></div>
            </div>
          )}
          <div className="section-title"><h3>Mis inversiones y ahorros</h3><button onClick={() => go('inversion')}><Plus size={14} /> Agregar</button></div>
          {!investments.length ? <div className="card"><Empty emoji="🌱" title="Sin inversiones" text="Plazo fijo, dólares, FCI, acciones, CEDEARs, bonos o cripto." action={<button className="btn primary" onClick={() => go('inversion')}>Agregar inversión</button>} /></div> : (
            <div className="list">
              {[...active, ...investments.filter(i => i.closed)].map(i => {
                const ty = investType(i.type); const val = investmentValue(i); const gain = val - (Number(i.amount) || 0);
                const end = plazoFijoEnd(i);
                return (
                  <button key={i.id} className="item" onClick={() => go('inversion', { id: i.id })} style={{ opacity: i.closed ? 0.55 : 1 }}>
                    <Ico icon={ty.icon} color={ty.color} />
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="t ellipsis">{i.name || ty.label}{i.private && <Lock size={12} style={{ marginLeft: 6 }} className="status-warn" />}</div>
                      <div className="s">{i.closed ? 'Cerrada' : end ? `${ty.label} · vence ${relDay(end)}` : `${ty.label}${i.platform ? ' · ' + i.platform : ''}`}</div>
                    </div>
                    <div className="right">
                      <div className="amt num">{fmtMoney(val, i.currency)}</div>
                      {Math.abs(gain) > 0.5 && <div className={cls('tiny num bold', gain >= 0 ? 'pos' : 'neg')}>{fmtMoney(gain, i.currency, { sign: true })}</div>}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'metas' && <Goals />}

      {tab === 'bienes' && (
        <div>
          <div className="section-title"><h3>Mis bienes</h3><button onClick={() => go('bien')}><Plus size={14} /> Agregar</button></div>
          {!assets.length ? <div className="card"><Empty emoji="🛋️" title="Sin bienes cargados" text="Electrodomésticos, gaming, muebles, tecnología… con fotos, factura y garantía." action={<button className="btn primary" onClick={() => go('bien')}>Agregar bien</button>} /></div> :
            Object.entries(assets.reduce((m, a) => { (m[a.categoryId] ||= []).push(a); return m; }, {})).map(([cid, list]) => {
              const c = catById[cid];
              return (
                <div key={cid}>
                  <div className="day-head"><span>{c?.icon} {c?.name || 'Sin categoría'}</span><span className="num">{fmtMoney(sum(list, a => toARS(Number(a.value) || 0, a.currency || 'ARS', rate)))}</span></div>
                  <div className="list">
                    {list.map(a => {
                      const w = a.warrantyUntil ? daysUntil(a.warrantyUntil) : null;
                      return (
                        <button key={a.id} className="item" onClick={() => go('bien', { id: a.id })}>
                          <AssetThumb a={a} c={c} />
                          <div className="grow" style={{ minWidth: 0 }}>
                            <div className="t ellipsis">{a.name}</div>
                            <div className="s">{[a.brand, a.model].filter(Boolean).join(' ') || fmtDate(a.date, { year: true })}{w != null && <span className={w < 0 ? 'faint' : w < 60 ? 'status-warn' : 'status-ok'}> · {w < 0 ? 'sin garantía' : `garantía ${relDay(a.warrantyUntil)}`}</span>}</div>
                          </div>
                          <div className="amt num">{a.value ? fmtMoney(a.value, a.currency) : ''}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
        </div>
      )}

      {tab === 'vehiculos' && (
        <div>
          <div className="section-title"><h3>Mis vehículos</h3><button onClick={() => go('vehiculo-editar')}><Plus size={14} /> Agregar</button></div>
          {!vehicles.length ? <div className="card"><Empty emoji="🏍️" title="Sin vehículos" text="Agregá autos y motos para controlar nafta, service, seguro, patente y VTV." action={<button className="btn primary" onClick={() => go('vehiculo-editar')}>Agregar vehículo</button>} /></div> :
            <div className="col stagger cards-grid" style={{ gap: 12 }}>{vehicles.map(v => <VehicleCard key={v.id} v={v} />)}</div>}
        </div>
      )}
    </div>
  );
}

function AssetThumb({ a, c }) {
  const { backend } = useStore();
  const [url, setUrl] = useState(null);
  const img = (a.attachments || []).find(x => x.type?.startsWith('image/'));
  React.useEffect(() => { let ok = true; if (img) backend.fileUrl(img.path).then(u => ok && setUrl(u)); return () => { ok = false; }; }, [img?.path]);
  if (url) return <div className="ico" style={{ overflow: 'hidden', padding: 0 }}><img src={url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /></div>;
  return <Ico icon={c?.icon || '📦'} color={c?.color} />;
}

export function VehicleCard({ v }) {
  const { movs, rate, backend } = useStore();
  const st = vehicleStats(v, movs, rate);
  const [url, setUrl] = useState(null);
  React.useEffect(() => { let ok = true; if (v.photo) backend.fileUrl(v.photo).then(u => ok && setUrl(u)); return () => { ok = false; }; }, [v.photo]);
  const color = v.color || (v.vtype === 'moto' ? '#9887ef' : '#338ced');
  return (
    <button className="vehicle-card" style={{ background: `linear-gradient(135deg, ${color}, ${color}99 60%, #0b0f17)` }} onClick={() => go('vehiculo', { id: v.id })}>
      {url ? <img className="cover" src={url} alt="" /> : <div className="big-emoji">{v.vtype === 'moto' ? '🏍️' : '🚗'}</div>}
      <div>
        <div style={{ fontSize: 19, fontWeight: 800 }}>{v.name}</div>
        <div className="small" style={{ opacity: .85 }}>{[v.brand, v.model, v.year].filter(Boolean).join(' ')}{v.plate ? ` · ${v.plate}` : ''}</div>
      </div>
      <div className="row mt12" style={{ flexWrap: 'wrap', gap: 6 }}>
        <span className="pill">🛣️ {st.km ? `${st.km.toLocaleString('es-AR')} km` : 'sin km'}</span>
        {st.kmPerL && <span className="pill">⛽ {st.kmPerL.toFixed(1)} km/l</span>}
        <span className="pill num">💸 {fmtMoney(st.thisMonth, 'ARS', { compact: true })} este mes</span>
      </div>
    </button>
  );
}

// ---------- Metas de ahorro ----------
function Goals() {
  const { goals, investments, rate, save, remove, showToast } = useStore();
  const confirm = useConfirm();
  const [edit, setEdit] = useState(null);
  const empty = { name: '', target: '', currency: 'USD', deadline: '', icon: '🎯', saved: '', color: PALETTE[2] };
  return (
    <div>
      <div className="section-title"><h3>Metas de ahorro</h3><button onClick={() => setEdit(empty)}><Plus size={14} /> Nueva</button></div>
      {!goals.length ? <div className="card"><Empty emoji="🎯" title="Sin metas" text="Ej: vacaciones, fondo de emergencia, cambiar el auto. Vinculá inversiones para que avance solo." action={<button className="btn primary" onClick={() => setEdit(empty)}>Crear meta</button>} /></div> : (
        <div className="col stagger cards-grid" style={{ gap: 12 }}>
          {goals.map(g => {
            const saved = goalSaved(g, investments, rate); const target = Number(g.target) || 1; const p = saved / target;
            const left = g.deadline ? daysUntil(g.deadline) : null;
            const monthsLeft = left != null ? Math.max(1, Math.ceil(left / 30)) : null;
            return (
              <button key={g.id} className="card" style={{ textAlign: 'left', width: '100%' }} onClick={() => setEdit({ ...g, target: String(g.target), saved: g.saved ? String(g.saved) : '' })}>
                <div className="row">
                  <div className="ico lg" style={{ background: `${g.color}26` }}>{g.icon}</div>
                  <div className="grow"><div className="bold" style={{ fontSize: 16 }}>{g.name}</div>
                    <div className="small muted">{g.deadline ? `Para ${fmtDate(g.deadline, { year: true })}` : 'Sin fecha'}</div></div>
                  <div style={{ fontSize: 20, fontWeight: 800 }} className="num">{Math.round(p * 100)}%</div>
                </div>
                <div className="mt12"><Progress value={Math.min(p, 0.999)} color={g.color} height={10} /></div>
                <div className="row mt8 small" style={{ justifyContent: 'space-between' }}>
                  <span className="num">{fmtMoney(saved, g.currency)} de {fmtMoney(target, g.currency)}</span>
                  {monthsLeft && p < 1 && <span className="muted num">{fmtMoney((target - saved) / monthsLeft, g.currency)}/mes</span>}
                  {p >= 1 && <span className="pos bold">¡Cumplida! 🎉</span>}
                </div>
              </button>
            );
          })}
        </div>
      )}
      <Sheet open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Editar meta' : 'Nueva meta'}>
        {edit && <>
          <div className="row">
            <input className="input" style={{ width: 64, textAlign: 'center', fontSize: 24 }} value={edit.icon} onChange={e => setEdit({ ...edit, icon: e.target.value.slice(-2) })} aria-label="Ícono" />
            <input className="input grow" placeholder="Nombre (ej: Vacaciones)" value={edit.name} onChange={e => setEdit({ ...edit, name: e.target.value })} />
          </div>
          <div className="grid2 mt12">
            <Field label="Objetivo"><AmountInput value={edit.target} onChange={v => setEdit({ ...edit, target: v })} /></Field>
            <Field label="Moneda"><Seg className="sm" options={[{ value: 'ARS', label: '$' }, { value: 'USD', label: 'US$' }]} value={edit.currency} onChange={v => setEdit({ ...edit, currency: v })} /></Field>
          </div>
          <div className="grid2">
            <Field label="Fecha límite"><input className="input" type="date" value={edit.deadline} onChange={e => setEdit({ ...edit, deadline: e.target.value })} /></Field>
            <Field label="Ya ahorrado aparte" hint="Además de inversiones vinculadas"><AmountInput value={edit.saved} onChange={v => setEdit({ ...edit, saved: v })} /></Field>
          </div>
          <Field label="Color"><div className="swatches">{PALETTE.map(c => <button key={c} aria-label={c} className={cls('swatch', edit.color === c && 'on')} style={{ background: c }} onClick={() => setEdit({ ...edit, color: c })} />)}</div></Field>
          <div className="row">
            {edit.id && <button className="btn danger" onClick={async () => { if (await confirm({ title: '¿Borrar la meta?', ok: 'Borrar', danger: true })) { await remove(edit.id); setEdit(null); } }}><Trash2 size={18} /></button>}
            <button className="btn primary grow" onClick={async () => {
              if (!edit.name.trim() || !parseAmount(edit.target)) return showToast('Completá nombre y objetivo', 'error');
              const { id, ...rest } = edit;
              await save('goal', { ...rest, name: edit.name.trim(), target: parseAmount(edit.target), saved: parseAmount(edit.saved) }, { id });
              setEdit(null); showToast('Meta guardada');
            }}>Guardar</button>
          </div>
        </>}
      </Sheet>
    </div>
  );
}

// ---------- Formulario de inversión ----------
export function InvestmentForm({ params }) {
  const { investments, goals, save, remove, showToast, user, rate } = useStore();
  const confirm = useConfirm();
  const ex = params.id ? investments.find(i => i.id === params.id) : null;
  const [f, setF] = useState(() => ex ? { ...ex, amount: String(ex.amount ?? '').replace('.', ','), currentValue: ex.currentValue === '' || ex.currentValue == null ? '' : String(ex.currentValue).replace('.', ','), tna: String(ex.tna ?? '').replace('.', ',') } : { type: params.tipo || 'plazo_fijo', name: '', currency: 'ARS', amount: '', date: todayISO(), tna: '', days: 30, quantity: '', buyPrice: '', currentValue: '', platform: '', goalId: '', note: '', attachments: [], userId: user.id });
  const [isPrivate, setPrivate] = useState(ex?.private || false);
  const set = (k) => (v) => setF(s => ({ ...s, [k]: v?.target ? v.target.value : v }));
  const t = f.type; const ty = investType(t);
  const isRate = t === 'plazo_fijo' || t === 'remunerada';
  const isMarket = ['fci', 'accion', 'cedear', 'bono', 'cripto'].includes(t);
  const preview = { ...f, amount: parseAmount(f.amount), tna: parseAmount(f.tna), currentValue: f.currentValue === '' ? null : parseAmount(f.currentValue) };

  const submit = async () => {
    if (!parseAmount(f.amount)) return showToast('Poné el monto invertido', 'error');
    const { id, kind, owner_id, private: _p, created_at, updated_at, ...rest } = f;
    const data = { ...rest, amount: parseAmount(f.amount), tna: parseAmount(f.tna) || '', days: Number(f.days) || '', quantity: parseAmount(f.quantity) || '', buyPrice: parseAmount(f.buyPrice) || '',
      currentValue: f.currentValue === '' || f.currentValue == null ? '' : parseAmount(f.currentValue) };
    if (isMarket && data.currentValue !== '' && ex?.currentValue !== data.currentValue) data.history = [...(ex?.history || []), { date: todayISO(), value: data.currentValue }].slice(-60);
    await save('investment', data, { id: ex?.id, isPrivate });
    showToast('Inversión guardada'); back('patrimonio');
  };

  return (
    <div className="page no-nav">
      <Topbar title={ex ? (ex.name || ty.label) : 'Nueva inversión'} backTo={null}
        right={ex && <button className="icon-btn" aria-label="Borrar" onClick={async () => { if (await confirm({ title: '¿Borrar inversión?', ok: 'Borrar', danger: true })) { await remove(ex.id); back('patrimonio'); } }}><Trash2 size={19} color="var(--crit)" /></button>} />
      <Field label="Tipo">
        <div className="cat-grid">{INVEST_TYPES.map(x => <button type="button" key={x.id} className={t === x.id ? 'on' : ''} onClick={() => set('type')(x.id)}><Ico icon={x.icon} color={x.color} />{x.label}</button>)}</div>
      </Field>
      <Field label="Nombre o detalle"><input className="input" value={f.name} onChange={set('name')} placeholder={isMarket ? 'Ej: AL30, SPY, BTC, FCI Money Market' : 'Ej: Plazo fijo Banco Nación'} /></Field>
      <div className="grid2">
        <Field label="Monto invertido"><AmountInput value={f.amount} onChange={set('amount')} placeholder="0" /></Field>
        <Field label="Moneda"><Seg className="sm" options={[{ value: 'ARS', label: '$' }, { value: 'USD', label: 'US$' }]} value={f.currency} onChange={set('currency')} /></Field>
      </div>
      <div className="grid2">
        <Field label="Fecha"><input className="input" type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Banco / plataforma"><input className="input" value={f.platform} onChange={set('platform')} placeholder="Ej: Mercado Pago" /></Field>
      </div>
      {isRate && (
        <div className="grid2">
          <Field label="TNA %"><input className="input" inputMode="decimal" value={f.tna} onChange={set('tna')} placeholder="Ej: 32" /></Field>
          {t === 'plazo_fijo' && <Field label="Plazo (días)"><input className="input" inputMode="numeric" value={f.days} onChange={set('days')} /></Field>}
        </div>
      )}
      {t === 'plazo_fijo' && parseAmount(f.amount) > 0 && parseAmount(f.tna) > 0 && (
        <div className="card" style={{ marginBottom: 14 }}>
          <div className="kv"><span>Vence</span><span>{fmtDate(plazoFijoEnd(preview), { year: true })}</span></div>
          <div className="kv"><span>Cobrás</span><span className="pos num">{fmtMoney(plazoFijoFinal(preview), f.currency)}</span></div>
          <div className="kv"><span>Interés</span><span className="num">{fmtMoney(plazoFijoFinal(preview) - parseAmount(f.amount), f.currency)}</span></div>
        </div>
      )}
      {isMarket && <>
        <div className="grid2">
          <Field label="Cantidad"><input className="input" inputMode="decimal" value={f.quantity} onChange={set('quantity')} placeholder="Opcional" /></Field>
          <Field label="Precio de compra"><input className="input" inputMode="decimal" value={f.buyPrice} onChange={set('buyPrice')} placeholder="Opcional" /></Field>
        </div>
        <Field label="Valor actual total" hint="Actualizalo cuando quieras para ver ganancia o pérdida."><AmountInput value={f.currentValue ?? ''} onChange={set('currentValue')} placeholder="Igual al invertido" /></Field>
      </>}
      {ex && <div className="card" style={{ marginBottom: 14 }}>
        <div className="kv"><span>Valor hoy</span><span className="num">{fmtMoney(investmentValue(preview), f.currency)}</span></div>
        <div className="kv"><span>Ganancia</span><span className={cls('num', investmentValue(preview) >= preview.amount ? 'pos' : 'neg')}>{fmtMoney(investmentValue(preview) - preview.amount, f.currency, { sign: true })}</span></div>
        {f.currency === 'USD' && <div className="kv"><span>En pesos</span><span className="num">{fmtMoney(investmentValue(preview) * rate)}</span></div>}
      </div>}
      {goals.length > 0 && (
        <Field label="Meta de ahorro">
          <select className="select" value={f.goalId} onChange={set('goalId')}>
            <option value="">Ninguna</option>{goals.map(g => <option key={g.id} value={g.id}>{g.icon} {g.name}</option>)}
          </select>
        </Field>
      )}
      <MemberPicker label="¿De quién es?" value={f.userId} onChange={set('userId')} />
      <Field label="Notas"><textarea className="textarea" value={f.note} onChange={set('note')} /></Field>
      <Attachments value={f.attachments} onChange={set('attachments')} prefix="inversiones" label="Comprobantes" />
      <div className="card row" style={{ marginBottom: 10 }}><div className="grow"><div className="bold">Inversión cerrada</div><div className="small muted">Ya la rescataste o vendiste.</div></div><Toggle on={!!f.closed} onChange={(v) => setF(s => ({ ...s, closed: v, finalValue: v ? investmentValue(preview) : null }))} label="Cerrada" /></div>
      <div className="card row" style={{ marginBottom: 14 }}><Lock size={18} className="muted" /><div className="grow"><div className="bold">Solo la veo yo</div></div><Toggle on={isPrivate} onChange={setPrivate} label="Privado" /></div>
      <div className="footer-bar"><button className="btn primary block" onClick={submit}>Guardar</button></div>
    </div>
  );
}

// ---------- Formulario de bien ----------
export function AssetForm({ params }) {
  const { assets, cats, save, remove, showToast, user } = useStore();
  const confirm = useConfirm();
  const ex = params.id ? assets.find(a => a.id === params.id) : null;
  const [f, setF] = useState(() => ex ? { ...ex, value: ex.value ? String(ex.value) : '' } : { name: '', categoryId: cats.find(c => c.type === 'bien')?.id || '', value: '', currency: 'ARS', date: todayISO(), brand: '', model: '', serial: '', warrantyUntil: '', store: '', note: '', attachments: [], userId: user.id });
  const [isPrivate, setPrivate] = useState(ex?.private || false);
  const set = (k) => (v) => setF(s => ({ ...s, [k]: v?.target ? v.target.value : v }));
  const submit = async () => {
    if (!f.name.trim()) return showToast('Poné un nombre', 'error');
    const { id, kind, owner_id, private: _p, created_at, updated_at, ...rest } = f;
    await save('asset', { ...rest, name: f.name.trim(), value: parseAmount(f.value) }, { id: ex?.id, isPrivate });
    showToast('Bien guardado'); back('patrimonio');
  };
  return (
    <div className="page no-nav">
      <Topbar title={ex ? ex.name : 'Nuevo bien'} backTo={null}
        right={ex && <button className="icon-btn" aria-label="Borrar" onClick={async () => { if (await confirm({ title: '¿Borrar este bien?', ok: 'Borrar', danger: true })) { await remove(ex.id); back('patrimonio'); } }}><Trash2 size={19} color="var(--crit)" /></button>} />
      <Attachments value={f.attachments} onChange={set('attachments')} prefix="bienes" label="Fotos, factura y garantía" />
      <Field label="Nombre"><input className="input" value={f.name} onChange={set('name')} placeholder="Ej: Heladera, PlayStation 5, Sillón" /></Field>
      <Field label="Categoría"><CategoryPicker type="bien" value={f.categoryId} onChange={set('categoryId')} /></Field>
      <div className="grid2">
        <Field label="Valor"><AmountInput value={f.value} onChange={set('value')} placeholder="0" /></Field>
        <Field label="Moneda"><Seg className="sm" options={[{ value: 'ARS', label: '$' }, { value: 'USD', label: 'US$' }]} value={f.currency} onChange={set('currency')} /></Field>
      </div>
      <div className="grid2">
        <Field label="Marca"><input className="input" value={f.brand} onChange={set('brand')} /></Field>
        <Field label="Modelo"><input className="input" value={f.model} onChange={set('model')} /></Field>
      </div>
      <div className="grid2">
        <Field label="Fecha de compra"><input className="input" type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Garantía hasta"><input className="input" type="date" value={f.warrantyUntil} onChange={set('warrantyUntil')} /></Field>
      </div>
      <div className="grid2">
        <Field label="Comprado en"><input className="input" value={f.store} onChange={set('store')} /></Field>
        <Field label="N° de serie"><input className="input" value={f.serial} onChange={set('serial')} /></Field>
      </div>
      <MemberPicker label="¿De quién es?" value={f.userId} onChange={set('userId')} />
      <Field label="Notas"><textarea className="textarea" value={f.note} onChange={set('note')} /></Field>
      <div className="card row" style={{ marginBottom: 14 }}><Lock size={18} className="muted" /><div className="grow"><div className="bold">Solo lo veo yo</div></div><Toggle on={isPrivate} onChange={setPrivate} label="Privado" /></div>
      <div className="footer-bar"><button className="btn primary block" onClick={submit}>Guardar</button></div>
    </div>
  );
}
