import React, { useMemo, useState } from 'react';
import { Lock, Trash2 } from 'lucide-react';
import { useStore } from '../store.jsx';
import { Topbar, Field, Seg, Toggle, CategoryPicker, Attachments, MemberPicker, useConfirm, AmountInput } from '../components/ui.jsx';
import { PAY_METHODS } from '../lib/defaults.js';
import { todayISO, parseAmount, fmtMoney, monthKey, addMonths, monthName, cls, fmtNum } from '../lib/util.js';
import { back } from '../router.js';
import { advanceDue } from '../lib/analytics.js';

const CUOTAS = [1, 3, 6, 9, 12, 18, 24];

export default function Entry({ params }) {
  const { allMovs, cats, catById, vehicles, user, save, remove, rate, showToast, dues } = useStore();
  const confirm = useConfirm();
  const existing = params.id ? allMovs.find(m => m.id === params.id) : null;
  const due = params.dueId ? dues.find(d => d.id === params.dueId) : null;

  const [f, setF] = useState(() => existing ? {
    ...existing, amount: existing.amount ? String(existing.amount).replace('.', ',') : '', km: existing.km ? String(existing.km) : '', litros: existing.litros ? String(existing.litros).replace('.', ',') : '',
  } : {
    type: params.tipo === 'ingreso' ? 'ingreso' : 'gasto',
    amount: due?.amount ? String(due.amount).replace('.', ',') : params.monto ? String(params.monto).replace('.', ',') : '',
    currency: due?.currency || 'ARS',
    categoryId: params.cat || due?.categoryId || (params.vehiculo ? cats.find(c => c.fuel)?.id : '') || '',
    date: todayISO(), note: due ? due.name : '', method: 'debito', cuotas: 1, firstInstallment: '',
    userId: user.id, vehicleId: params.vehiculo || '', km: '', litros: '', attachments: [], dueId: due?.id || '',
  });
  const [isPrivate, setPrivate] = useState(existing?.private || false);
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setF(s => ({ ...s, [k]: v?.target ? v.target.value : v }));

  const cat = catById[f.categoryId];
  const amount = parseAmount(f.amount);
  const isCredit = f.type === 'gasto' && f.method === 'credito';
  const showVehicle = f.type === 'gasto' && vehicles.length > 0 && (cat?.vehicle || f.vehicleId);
  const isFuel = cat?.fuel;
  const nextMonth = addMonths(monthKey(f.date), 1);

  const submit = async () => {
    if (!amount) return showToast('Poné un monto', 'error');
    if (!f.categoryId) return showToast('Elegí una categoría', 'error');
    setBusy(true);
    const data = {
      type: f.type, amount, currency: f.currency, categoryId: f.categoryId, date: f.date, note: f.note.trim(),
      method: f.type === 'gasto' ? f.method : 'transferencia', userId: f.userId || user.id,
      cuotas: isCredit ? Number(f.cuotas) || 1 : 1,
      firstInstallment: isCredit && Number(f.cuotas) > 1 ? (f.firstInstallment || monthKey(f.date)) : '',
      vehicleId: showVehicle ? f.vehicleId : '', km: showVehicle ? parseAmount(f.km) || '' : '', litros: showVehicle && isFuel ? parseAmount(f.litros) || '' : '',
      attachments: f.attachments || [], dueId: f.dueId || '',
      rate: f.currency === 'USD' ? (existing?.rate || rate) : undefined,
    };
    try {
      const savedMov = await save('movement', data, { id: existing?.id, isPrivate });
      if (due && !existing) {
        const { id: dId, kind, owner_id, private: pv, created_at, updated_at, ...dd } = due;
        await save('due', advanceDue(dd, savedMov.id), { id: due.id });
      }
      showToast(existing ? 'Cambios guardados' : f.type === 'gasto' ? 'Gasto cargado' : 'Ingreso cargado');
      back('movimientos');
    } catch { setBusy(false); }
  };

  const del = async () => {
    if (await confirm({ title: '¿Borrar este movimiento?', text: 'También se borran sus fotos y facturas.', ok: 'Borrar', danger: true })) {
      await remove(existing.id); showToast('Movimiento borrado'); back('movimientos');
    }
  };

  const vehicleKm = useMemo(() => {
    const v = vehicles.find(x => x.id === f.vehicleId); if (!v) return null;
    return Math.max(Number(v.km) || 0, ...allMovs.filter(m => m.vehicleId === v.id).map(m => Number(m.km) || 0));
  }, [f.vehicleId, vehicles, allMovs]);

  return (
    <div className="page no-nav">
      <Topbar title={existing ? 'Editar movimiento' : f.type === 'gasto' ? 'Nuevo gasto' : 'Nuevo ingreso'} backTo={null}
        right={existing && <button className="icon-btn" onClick={del} aria-label="Borrar"><Trash2 size={19} color="var(--crit)" /></button>} />

      <Seg className={f.type === 'gasto' ? 'expense' : 'income'} options={[{ value: 'gasto', label: 'Gasto' }, { value: 'ingreso', label: 'Ingreso' }]}
        value={f.type} onChange={(t) => setF(s => ({ ...s, type: t, categoryId: catById[s.categoryId]?.type === t ? s.categoryId : '' }))} />

      <div className="amount-box mt12">
        <AmountInput className={cls('input amount-input num', f.type === 'gasto' ? 'neg' : 'pos')} placeholder="0" value={f.amount}
          onChange={set('amount')} autoFocus={!existing} aria-label="Monto" />
        <div className="row" style={{ justifyContent: 'center' }}>
          <Seg className="sm" options={[{ value: 'ARS', label: '$ Pesos' }, { value: 'USD', label: 'US$ Dólares' }]} value={f.currency} onChange={set('currency')} />
        </div>
        {f.currency === 'USD' && amount > 0 && <div className="small muted mt8 num">≈ {fmtMoney(amount * (existing?.rate || rate))} (dólar a {fmtMoney(existing?.rate || rate)})</div>}
      </div>

      <Field label="Categoría"><CategoryPicker type={f.type} value={f.categoryId} onChange={set('categoryId')} /></Field>

      <div className="grid2">
        <Field label="Fecha"><input className="input" type="date" value={f.date} onChange={set('date')} /></Field>
        {f.type === 'gasto' && (
          <Field label="Medio de pago">
            <select className="select" value={f.method} onChange={set('method')}>
              {PAY_METHODS.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
          </Field>
        )}
      </div>

      {isCredit && (
        <div className="card" style={{ marginBottom: 14 }}>
          <div className="card-title">💳 Cuotas</div>
          <div className="chips">
            {CUOTAS.map(n => <button type="button" key={n} className={cls('chip', Number(f.cuotas) === n && 'on')} onClick={() => set('cuotas')(n)}>{n === 1 ? '1 pago' : `${n} cuotas`}</button>)}
            <input className="input" style={{ width: 80, padding: '8px 10px' }} inputMode="numeric" placeholder="Otra" value={CUOTAS.includes(Number(f.cuotas)) ? '' : f.cuotas}
              onChange={e => set('cuotas')(e.target.value.replace(/\D/g, '').slice(0, 2))} aria-label="Otra cantidad de cuotas" />
          </div>
          {Number(f.cuotas) > 1 && <>
            <div className="mt12 small muted">¿Cuándo se paga la primera cuota?</div>
            <div className="chips mt8">
              {[monthKey(f.date), nextMonth].map(mk => (
                <button type="button" key={mk} className={cls('chip', (f.firstInstallment || monthKey(f.date)) === mk && 'on')} onClick={() => set('firstInstallment')(mk)}>{monthName(mk)}</button>
              ))}
            </div>
            {amount > 0 && <div className="mt12 bold num">{f.cuotas} cuotas de {fmtMoney(amount / Number(f.cuotas), f.currency)}</div>}
          </>}
        </div>
      )}

      {showVehicle && (
        <div className="card" style={{ marginBottom: 14 }}>
          <div className="card-title">🚗 Vehículo</div>
          <div className="chips">
            {vehicles.map(v => <button type="button" key={v.id} className={cls('chip', f.vehicleId === v.id && 'on')} onClick={() => set('vehicleId')(f.vehicleId === v.id ? '' : v.id)}>{v.vtype === 'moto' ? '🏍️' : '🚗'} {v.name}</button>)}
          </div>
          {f.vehicleId && (
            <div className="grid2 mt12">
              <Field label="Kilometraje" hint={vehicleKm ? `Último: ${fmtNum(vehicleKm)} km` : null}><input className="input" inputMode="numeric" value={f.km} onChange={set('km')} placeholder="km" /></Field>
              {isFuel && <Field label="Litros" hint={amount && parseAmount(f.litros) ? `${fmtMoney(amount / parseAmount(f.litros))} por litro` : null}><input className="input" inputMode="decimal" value={f.litros} onChange={set('litros')} placeholder="0" /></Field>}
            </div>
          )}
        </div>
      )}
      {f.type === 'gasto' && vehicles.length > 0 && !showVehicle && (
        <button type="button" className="link small" style={{ marginBottom: 14 }} onClick={() => set('vehicleId')(vehicles[0].id)}>+ Asociar a un vehículo</button>
      )}

      <Field label="Descripción"><input className="input" value={f.note} onChange={set('note')} placeholder={f.type === 'gasto' ? 'Ej: Pedido de pizza' : 'Ej: Sueldo de diciembre'} /></Field>

      <MemberPicker label={f.type === 'gasto' ? '¿Quién lo pagó?' : '¿De quién es el ingreso?'} value={f.userId} onChange={set('userId')} />

      <Attachments value={f.attachments} onChange={set('attachments')} prefix="movimientos" />

      <div className="card row" style={{ marginBottom: 14 }}>
        <Lock size={18} className="muted" />
        <div className="grow"><div className="bold">Solo lo veo yo</div><div className="small muted">Gasto privado: no aparece para el resto del hogar.</div></div>
        <Toggle on={isPrivate} onChange={setPrivate} label="Privado" />
      </div>

      <div className="footer-bar">
        <button className="btn primary block" onClick={submit} disabled={busy}>{busy ? 'Guardando…' : existing ? 'Guardar cambios' : 'Guardar'}</button>
      </div>
    </div>
  );
}
