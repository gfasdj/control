import React, { useMemo, useState } from 'react';
import { Pencil, Trash2, Fuel, Wrench, Plus, Camera } from 'lucide-react';
import { useStore } from '../store.jsx';
import { Topbar, Field, Seg, Empty, Progress, Attachments, useConfirm, AmountInput } from '../components/ui.jsx';
import { SimpleBars } from '../components/charts.jsx';
import { vehicleStats, monthEntries, byCategory } from '../lib/analytics.js';
import { VehicleCard } from './Patrimonio.jsx';
import { MovementRow } from './Dashboard.jsx';
import { fmtMoney, fmtDate, daysUntil, relDay, parseAmount, currentMonth, addMonths, monthName, sum, cls } from '../lib/util.js';
import { prepareFile } from '../lib/images.js';
import { go, back } from '../router.js';

const DOCS = [['insuranceDue', 'Seguro', '🛡️'], ['vtvDue', 'VTV', '📋'], ['patenteDue', 'Patente', '🧾']];

export function VehicleDetail({ params }) {
  const { vehicles, movs, rate, cats, catById, save, showToast } = useStore();
  const v = vehicles.find(x => x.id === params.id);
  const vm = useMemo(() => movs.filter(m => m.vehicleId === params.id), [movs, params.id]);
  if (!v) return <div className="page"><Topbar title="Vehículo" backTo="patrimonio" /><Empty title="No encontrado" /></div>;
  const st = vehicleStats(v, movs, rate);
  const cm = currentMonth();
  const monthly = Array.from({ length: 6 }, (_, i) => { const mk = addMonths(cm, i - 5); return { label: monthName(mk, true), value: sum(monthEntries(vm, mk, rate), e => e.ars) }; });
  const byCat = Object.entries(byCategory(vm.map(m => ({ m, ars: m.currency === 'USD' ? m.amount * (m.rate || rate) : Number(m.amount) }))))
    .map(([id, value]) => ({ c: catById[id], value })).sort((a, b) => b.value - a.value);
  const maint = cats.find(c => c.vehicle && !c.fuel && /manten/i.test(c.name))?.id;
  const svcPct = v.serviceEveryKm && st.km ? (st.km - (Number(v.lastServiceKm) || 0)) / Number(v.serviceEveryKm) : null;

  return (
    <div className="page">
      <Topbar title={v.name} backTo="patrimonio?tab=vehiculos" right={<button className="icon-btn" aria-label="Editar" onClick={() => go('vehiculo-editar', { id: v.id })}><Pencil size={18} /></button>} />
      <VehicleCard v={v} />
      <div className="grid2 mt12">
        <button className="btn primary" onClick={() => go('nuevo', { vehiculo: v.id })}><Fuel size={18} /> Cargar nafta</button>
        <button className="btn" onClick={() => go('nuevo', { vehiculo: v.id, cat: maint })}><Plus size={18} /> Otro gasto</button>
      </div>

      <div className="stagger">
        <div className="grid2 kpis mt16">
          <div className="kpi"><div className="k">⛽ Consumo</div><div className="v num">{st.kmPerL ? `${st.kmPerL.toFixed(1)} km/l` : '—'}</div><div className="d muted">{st.kmPerL ? '' : 'Cargá km y litros en 2 cargas'}</div></div>
          <div className="kpi"><div className="k">💸 Costo por km</div><div className="v num">{st.costPerKm ? fmtMoney(st.costPerKm, 'ARS', { decimals: 0 }) : '—'}</div><div className="d muted">solo nafta</div></div>
          <div className="kpi"><div className="k">📅 Este mes</div><div className="v num">{fmtMoney(st.thisMonth, 'ARS', { compact: true })}</div></div>
          <div className="kpi"><div className="k">🧮 Total gastado</div><div className="v num">{fmtMoney(st.total, 'ARS', { compact: true })}</div><div className="d muted">{st.count} registros</div></div>
        </div>

        <div>
          <div className="section-title"><h3>Papeles y service</h3></div>
          <div className="list">
            {DOCS.map(([k, label, icon]) => {
              const d = v[k]; const n = d ? daysUntil(d) : null;
              return (
                <button key={k} className="item" onClick={() => go('vehiculo-editar', { id: v.id })}>
                  <div className="ico sm" style={{ background: 'var(--card-2)' }}>{icon}</div>
                  <div className="grow"><div className="t">{label}</div><div className="s">{d ? `Vence ${fmtDate(d, { year: true })}` : 'Sin fecha cargada'}</div></div>
                  {d && <span className={cls('small bold', n < 0 ? 'status-crit' : n <= 30 ? 'status-warn' : 'status-ok')}>{n < 0 ? 'Vencido' : relDay(d)}</span>}
                </button>
              );
            })}
            <div className="item" style={{ display: 'block' }}>
              <div className="row"><div className="ico sm" style={{ background: 'var(--card-2)' }}>🔧</div>
                <div className="grow"><div className="t">Service</div><div className="s">{v.serviceEveryKm ? (st.kmToService > 0 ? `Faltan ${Math.round(st.kmToService).toLocaleString('es-AR')} km` : 'Ya toca hacerlo') : 'Configurá cada cuántos km'}</div></div>
                <button className="btn sm" onClick={async () => {
                  const { id, kind, owner_id, private: p, created_at, updated_at, ...rest } = v;
                  await save('vehicle', { ...rest, lastServiceKm: st.km, lastServiceDate: new Date().toISOString().slice(0, 10) }, { id: v.id });
                  showToast('Service registrado a los ' + st.km.toLocaleString('es-AR') + ' km');
                  go('nuevo', { vehiculo: v.id, cat: maint });
                }}><Wrench size={14} /> Hice el service</button>
              </div>
              {svcPct != null && <div className="mt12"><Progress value={svcPct} /></div>}
            </div>
          </div>
        </div>

        {vm.length > 0 && <>
          <div>
            <div className="section-title"><h3>Gasto por mes</h3></div>
            <div className="card"><SimpleBars data={monthly} color={v.color || '#338ced'} name="Gasto" /></div>
          </div>
          <div>
            <div className="section-title"><h3>En qué se va</h3></div>
            <div className="card">
              {byCat.map(({ c, value }) => (
                <div key={c?.id || 'x'} style={{ padding: '7px 0' }}>
                  <div className="row" style={{ justifyContent: 'space-between' }}><span className="small bold">{c?.icon} {c?.name || 'Otros'}</span><span className="small num">{fmtMoney(value)}</span></div>
                  <div className="progress mt8" style={{ height: 6 }}><div style={{ width: `${value / (st.total || 1) * 100}%`, background: c?.color || '#64748b' }} /></div>
                </div>
              ))}
            </div>
          </div>
          <div>
            <div className="section-title"><h3>Historial</h3></div>
            <div className="list">{vm.slice(0, 30).map(m => <MovementRow key={m.id} m={m} showDate />)}</div>
          </div>
        </>}
      </div>
    </div>
  );
}

export function VehicleForm({ params }) {
  const { vehicles, save, remove, showToast, backend, hhId, allMovs } = useStore();
  const confirm = useConfirm();
  const ex = params.id ? vehicles.find(v => v.id === params.id) : null;
  const [f, setF] = useState(() => ex ? { ...ex } : { vtype: 'auto', name: '', brand: '', model: '', year: '', plate: '', fuel: 'Nafta', km: '', value: '', valueCurrency: 'ARS', insurer: '', insuranceDue: '', vtvDue: '', patenteDue: '', serviceEveryKm: 10000, lastServiceKm: '', color: '#338ced', photo: '', attachments: [], note: '' });
  const set = (k) => (v) => setF(s => ({ ...s, [k]: v?.target ? v.target.value : v }));
  const [busy, setBusy] = useState(false);
  const photoRef = React.useRef();

  const submit = async () => {
    if (!f.name.trim()) return showToast('Poné un nombre (ej: "El Gol")', 'error');
    const { id, kind: _k, owner_id, private: _p, created_at, updated_at, ...rest } = f;
    const data = { ...rest, name: f.name.trim(), km: parseAmount(f.km) || '', value: parseAmount(f.value) || '', serviceEveryKm: parseAmount(f.serviceEveryKm) || '', lastServiceKm: parseAmount(f.lastServiceKm) || '' };
    const saved = await save('vehicle', data, { id: ex?.id });
    showToast('Vehículo guardado'); go('vehiculo', { id: saved.id }, { replace: true });
  };

  return (
    <div className="page no-nav">
      <Topbar title={ex ? 'Editar vehículo' : 'Nuevo vehículo'} backTo={null}
        right={ex && <button className="icon-btn" aria-label="Borrar" onClick={async () => {
          const n = allMovs.filter(m => m.vehicleId === ex.id).length;
          if (await confirm({ title: '¿Borrar vehículo?', text: n ? `Sus ${n} gastos quedan cargados, pero sin vehículo asociado.` : undefined, ok: 'Borrar', danger: true })) { await remove(ex.id); go('patrimonio', { tab: 'vehiculos' }, { replace: true }); }
        }}><Trash2 size={19} color="var(--crit)" /></button>} />
      <Seg options={[{ value: 'auto', label: '🚗 Auto' }, { value: 'moto', label: '🏍️ Moto' }]} value={f.vtype || 'auto'} onChange={set('vtype')} />
      <div className="mt16" />
      <button type="button" className="btn block" style={{ marginBottom: 14 }} disabled={busy} onClick={() => photoRef.current.click()}><Camera size={18} /> {f.photo ? 'Cambiar foto' : 'Agregar foto'}</button>
      <input ref={photoRef} type="file" accept="image/*" hidden onChange={async (e) => {
        const file = e.target.files[0]; e.target.value = ''; if (!file) return; setBusy(true);
        try { const p = await prepareFile(file, 1200); const up = await backend.uploadFile(`${hhId}/vehiculos`, p, p.name); set('photo')(up.path); } catch (err) { showToast(err.message, 'error'); }
        setBusy(false);
      }} />
      <Field label="Nombre"><input className="input" value={f.name} onChange={set('name')} placeholder='Ej: "El Gol", "La moto"' /></Field>
      <div className="grid2">
        <Field label="Marca"><input className="input" value={f.brand} onChange={set('brand')} /></Field>
        <Field label="Modelo"><input className="input" value={f.model} onChange={set('model')} /></Field>
      </div>
      <div className="grid3">
        <Field label="Año"><input className="input" inputMode="numeric" value={f.year} onChange={set('year')} /></Field>
        <Field label="Patente"><input className="input" value={f.plate} onChange={e => set('plate')(e.target.value.toUpperCase())} /></Field>
        <Field label="Combustible"><select className="select" value={f.fuel} onChange={set('fuel')}>{['Nafta', 'Diésel', 'GNC', 'Eléctrico', 'Híbrido'].map(x => <option key={x}>{x}</option>)}</select></Field>
      </div>
      <div className="grid2">
        <Field label="Km actuales"><input className="input" inputMode="numeric" value={f.km} onChange={set('km')} /></Field>
        <Field label="Valor estimado"><AmountInput value={f.value} onChange={set('value')} placeholder="Para el patrimonio" /></Field>
      </div>
      <div className="section-title" style={{ marginTop: 6 }}><h3>Vencimientos</h3></div>
      <div className="grid2">
        <Field label="Seguro vence"><input className="input" type="date" value={f.insuranceDue} onChange={set('insuranceDue')} /></Field>
        <Field label="Aseguradora"><input className="input" value={f.insurer} onChange={set('insurer')} /></Field>
      </div>
      <div className="grid2">
        <Field label="VTV vence"><input className="input" type="date" value={f.vtvDue} onChange={set('vtvDue')} /></Field>
        <Field label="Patente vence"><input className="input" type="date" value={f.patenteDue} onChange={set('patenteDue')} /></Field>
      </div>
      <div className="grid2">
        <Field label="Service cada (km)"><input className="input" inputMode="numeric" value={f.serviceEveryKm} onChange={set('serviceEveryKm')} /></Field>
        <Field label="Último service (km)"><input className="input" inputMode="numeric" value={f.lastServiceKm} onChange={set('lastServiceKm')} /></Field>
      </div>
      <Field label="Color de la tarjeta"><div className="swatches">{['#338ced', '#9887ef', '#e24d8b', '#e76624', '#d28e05', '#0aac23', '#00a888', '#475569'].map(c => <button key={c} aria-label={c} className={cls('swatch', f.color === c && 'on')} style={{ background: c }} onClick={() => set('color')(c)} />)}</div></Field>
      <Attachments value={f.attachments} onChange={set('attachments')} prefix="vehiculos" label="Papeles (cédula, póliza, título…)" />
      <div className="footer-bar"><button className="btn primary block" onClick={submit}>Guardar</button></div>
    </div>
  );
}
