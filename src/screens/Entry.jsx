import React, { useEffect, useMemo, useState } from 'react';
import { Lock, Trash2, Repeat } from 'lucide-react';
import { useStore } from '../store.jsx';
import { Topbar, Field, Seg, Toggle, CategoryPicker, Attachments, MemberPicker, useConfirm, AmountInput } from '../components/ui.jsx';
import { PAY_METHODS } from '../lib/defaults.js';
import { todayISO, parseAmount, fmtMoney, monthKey, addMonths, monthName, cls, fmtNum } from '../lib/util.js';
import { back } from '../router.js';
import { advanceDue, financing } from '../lib/analytics.js';
import { statementOf, closeDate, dueDate, isCreditCard } from '../lib/cards.js';
import { go } from '../router.js';
const fmtDay = (iso) => `${Number(iso.slice(8))} ${monthName(iso.slice(0, 7), true)}`;

const CUOTAS = [1, 3, 6, 9, 12, 18, 24];

export default function Entry({ params }) {
  const { allMovs, cats, catById, vehicles, user, save, remove, rate, showToast, dues, cards } = useStore();
  const confirm = useConfirm();
  const existing = params.id ? allMovs.find(m => m.id === params.id) : null;
  const due = params.dueId ? dues.find(d => d.id === params.dueId) : null;

  const [f, setF] = useState(() => existing ? {
    ...existing, amount: String(existing.cashPrice || existing.amount || '').replace('.', ','), cuotaValue: existing.cuotaValue ? String(existing.cuotaValue).replace('.', ',') : '', km: existing.km ? String(existing.km) : '', litros: existing.litros ? String(existing.litros).replace('.', ',') : '',
  } : {
    type: params.tipo === 'ingreso' ? 'ingreso' : 'gasto',
    amount: due?.amount ? String(due.amount).replace('.', ',') : params.monto ? String(params.monto).replace('.', ',') : '',
    currency: due?.currency || 'ARS',
    categoryId: params.cat || due?.categoryId || (params.vehiculo ? cats.find(c => c.fuel)?.id : '') || '',
    date: todayISO(), note: due ? due.name : '', method: 'debito', cuotas: 1, firstInstallment: '', cuotaValue: '',
    userId: user.id, cardId: '', vehicleId: params.vehiculo || '', km: '', litros: '', attachments: [], dueId: due?.id || '',
  });
  const [isPrivate, setPrivate] = useState(existing?.private || false);
  // Gasto que se repite (suscripciones, servicios fijos)
  const [rep, setRep] = useState({ on: false, mode: 'siempre', until: addMonths(monthKey(todayISO()), 11), auto: true, touched: false });
  const setR = (k) => (v) => setRep(r => ({ ...r, [k]: v, touched: true }));
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setF(s => ({ ...s, [k]: v?.target ? v.target.value : v }));

  const cat = catById[f.categoryId];
  const amount = parseAmount(f.amount);
  const isCredit = f.type === 'gasto' && f.method === 'credito';
  const showVehicle = f.type === 'gasto' && vehicles.length > 0 && (cat?.vehicle || f.vehicleId);
  const isFuel = cat?.fuel;
  const nextMonth = addMonths(monthKey(f.date), 1);
  const creditCards = cards.filter(isCreditCard), debitCards = cards.filter(c => !isCreditCard(c));
  const card = isCredit ? (creditCards.find(c => c.id === f.cardId) || (creditCards.length === 1 ? creditCards[0] : null)) : null;
  const debitCard = f.type === 'gasto' && f.method === 'debito' ? debitCards.find(c => c.id === f.cardId) || null : null;
  const stmt = card && f.date ? statementOf(card, f.date) : null;
  const nCuotas = Number(f.cuotas) || 1;
  const inCuotas = isCredit && nCuotas > 1;
  const cuota = parseAmount(f.cuotaValue);
  const fin = inCuotas && amount > 0 ? financing(amount, cuota || amount / nCuotas, nCuotas) : null;
  const effAmount = amount || (inCuotas && cuota ? cuota * nCuotas : 0);   // sin precio de contado: se usa el total de las cuotas
  const canRepeat = !existing && !due && f.type === 'gasto' && !(isCredit && Number(f.cuotas) > 1);
  const looksRecurring = /stream|suscrip|internet|telef|celular|gimnasio|seguro/i.test(cat?.name || '');
  useEffect(() => { if (canRepeat && !rep.touched) setRep(r => ({ ...r, on: looksRecurring })); }, [f.categoryId]);

  const submit = async () => {
    if (!effAmount) return showToast(inCuotas ? 'Poné el precio de contado o el valor de la cuota' : 'Poné un monto', 'error');
    if (!f.categoryId) return showToast('Elegí una categoría', 'error');
    setBusy(true);
    const data = {
      type: f.type, amount: inCuotas && cuota ? Math.round(cuota * nCuotas * 100) / 100 : amount,
      cashPrice: inCuotas && amount ? amount : '', cuotaValue: inCuotas ? (cuota || Math.round(amount / nCuotas * 100) / 100) : '',
      currency: f.currency, categoryId: f.categoryId, date: f.date, note: f.note.trim(),
      method: f.type === 'gasto' ? f.method : 'transferencia', userId: f.userId || user.id,
      cuotas: isCredit ? Number(f.cuotas) || 1 : 1,
      firstInstallment: isCredit && Number(f.cuotas) > 1 ? (stmt || f.firstInstallment || monthKey(f.date)) : '',
      cardId: card ? card.id : debitCard ? debitCard.id : '',
      vehicleId: showVehicle ? f.vehicleId : '', km: showVehicle ? parseAmount(f.km) || '' : '', litros: showVehicle && isFuel ? parseAmount(f.litros) || '' : '',
      attachments: f.attachments || [], dueId: f.dueId || '',
      rate: f.currency === 'USD' ? (existing?.rate || rate) : undefined,
    };
    try {
      const savedMov = await save('movement', data, { id: existing?.id, isPrivate });
      if (canRepeat && rep.on) {
        const d0 = { name: f.note.trim() || cat?.name || 'Gasto fijo', amount, currency: f.currency, categoryId: f.categoryId, nextDate: f.date, day: Number(f.date.slice(8, 10)),
          recurrence: 'mensual', until: rep.mode === 'hasta' ? rep.until : '', auto: rep.auto, method: data.method, cardId: data.cardId, remindDays: 3, attachments: [], active: true };
        await save('due', advanceDue(d0, savedMov.id), { isPrivate });
      }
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

  const repeatBody = <>
            <div className="mt12"><Seg className="sm" options={[{ value: 'siempre', label: 'Sin fecha de fin' }, { value: 'hasta', label: 'Hasta un mes' }]} value={rep.mode} onChange={setR('mode')} /></div>
            {rep.mode === 'hasta' && <div className="mt12"><input className="input" type="month" value={rep.until} min={monthKey(f.date)} onChange={e => setR('until')(e.target.value)} aria-label="Último mes" /></div>}
            <div className="small muted mt12" style={{ marginBottom: 6 }}>Los meses siguientes:</div>
            <div className="chips" style={{ flexWrap: 'wrap' }}>
              <button type="button" className={cls('chip', rep.auto && 'on')} onClick={() => setR('auto')(true)}>⚡ Cargarlo solo</button>
              <button type="button" className={cls('chip', !rep.auto && 'on')} onClick={() => setR('auto')(false)}>🔔 Avisarme para confirmar</button>
            </div>
            <div className="tiny muted mt8">{rep.auto
              ? `Se carga solo el día ${Number(f.date.slice(8, 10))} de cada mes${amount ? ` por ${fmtMoney(amount, f.currency)}` : ''}. Si cambia el precio, lo editás en Vencimientos.`
              : `El día ${Number(f.date.slice(8, 10))} de cada mes te aparece en Vencimientos para marcarlo pagado.`}</div>
  </>;
  const payMode = rep.on && canRepeat ? 'sus' : nCuotas > 1 ? 'cuotas' : 'unico';
  const setPayMode = (m) => {
    if (m === 'unico') { set('cuotas')(1); setRep(r => ({ ...r, on: false, touched: true })); }
    if (m === 'cuotas') { if (nCuotas < 2) set('cuotas')(3); setRep(r => ({ ...r, on: false, touched: true })); }
    if (m === 'sus') { set('cuotas')(1); setRep(r => ({ ...r, on: true, touched: true })); }
  };

  return (
    <div className="page no-nav">
      <Topbar title={existing ? 'Editar movimiento' : f.type === 'gasto' ? 'Nuevo gasto' : 'Nuevo ingreso'} backTo={null}
        right={existing && <button className="icon-btn" onClick={del} aria-label="Borrar"><Trash2 size={19} color="var(--crit)" /></button>} />

      <Seg className={f.type === 'gasto' ? 'expense' : 'income'} options={[{ value: 'gasto', label: 'Gasto' }, { value: 'ingreso', label: 'Ingreso' }]}
        value={f.type} onChange={(t) => setF(s => ({ ...s, type: t, categoryId: catById[s.categoryId]?.type === t ? s.categoryId : '' }))} />

      <div className="amount-box mt12">
        {inCuotas && <div className="small muted bold" style={{ marginBottom: 2 }}>Precio de contado (sin cuotas)</div>}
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
          {creditCards.length > 0 ? <>
            <div className="card-title">💳 ¿Con qué tarjeta?</div>
            <div className="chips wrap" style={{ marginBottom: 10 }}>
              {creditCards.map(c => <button type="button" key={c.id} className={cls('chip', card?.id === c.id && 'on')} onClick={() => set('cardId')(c.id)}><i className="card-dot" style={{ background: c.color }} />{c.name}{c.last4 ? ` ·${c.last4}` : ''}</button>)}
            </div>
            {stmt && payMode !== 'sus' && <div className="stmt-hint">Entra en el <b>resumen de {monthName(stmt).toLowerCase()}</b> · cierra {fmtDay(closeDate(card, stmt))} · vence {fmtDay(dueDate(card, stmt))}</div>}
          </> : <button type="button" className="link small" style={{ marginBottom: 10 }} onClick={() => go('cuotas', { nueva: 1 })}>+ Cargá tus tarjetas (cierre y vencimiento) para calcular el resumen solo</button>}
          <div className="card-title mt12">¿Cómo se paga?</div>
          <div className="chips wrap">
            <button type="button" className={cls('chip', payMode === 'unico' && 'on')} onClick={() => setPayMode('unico')}>1 pago</button>
            <button type="button" className={cls('chip', payMode === 'cuotas' && 'on')} onClick={() => setPayMode('cuotas')}>En cuotas</button>
            {canRepeat && <button type="button" className={cls('chip', payMode === 'sus' && 'on')} onClick={() => setPayMode('sus')}>🔁 Todos los meses (suscripción)</button>}
          </div>
          {payMode === 'sus' && <div className="mt12">
            <div className="small muted" style={{ marginBottom: 8 }}>Se cobra en la tarjeta todos los meses hasta que lo des de baja (en Vencimientos → Dar de baja). {looksRecurring && !rep.touched ? 'Lo elegí porque es una suscripción.' : ''}</div>
            {repeatBody}
          </div>}
          {payMode === 'cuotas' && <>
          <div className="chips wrap mt12">
            {CUOTAS.filter(n => n > 1).map(n => <button type="button" key={n} className={cls('chip', Number(f.cuotas) === n && 'on')} onClick={() => set('cuotas')(n)}>{n} cuotas</button>)}
            <input className="input" style={{ width: 80, padding: '8px 10px' }} inputMode="numeric" placeholder="Otra" value={CUOTAS.includes(Number(f.cuotas)) ? '' : f.cuotas}
              onChange={e => set('cuotas')(e.target.value.replace(/\D/g, '').slice(0, 2))} aria-label="Otra cantidad de cuotas" />
          </div>
          </>}
          {Number(f.cuotas) > 1 && <>
            {!card && <>
            <div className="mt12 small muted">¿Cuándo se paga la primera cuota?</div>
            <div className="chips mt8">
              {[monthKey(f.date), nextMonth].map(mk => (
                <button type="button" key={mk} className={cls('chip', (f.firstInstallment || monthKey(f.date)) === mk && 'on')} onClick={() => set('firstInstallment')(mk)}>{monthName(mk)}</button>
              ))}
            </div>
            </>}
            <div className="grid2 mt12">
              <Field label="Valor de cada cuota" hint={!cuota && amount ? `Vacío = sin interés (${fmtMoney(amount / nCuotas, f.currency)})` : null}>
                <AmountInput value={f.cuotaValue} onChange={set('cuotaValue')} placeholder={amount ? fmtNum(Math.round(amount / nCuotas)) : '0'} />
              </Field>
              <Field label="Cantidad de cuotas"><input className="input num" inputMode="numeric" value={f.cuotas} onChange={e => set('cuotas')(e.target.value.replace(/\D/g, '').slice(0, 2))} aria-label="Cantidad de cuotas" /></Field>
            </div>
            {!fin && cuota > 0 && (
              <div className="fin-box">
                <div className="fin-row big"><span>Total en cuotas</span><b className="num">{fmtMoney(cuota * nCuotas, f.currency)}</b></div>
                <div className="tiny muted">{nCuotas} × {fmtMoney(cuota, f.currency)}. Poné arriba el precio de contado para ver cuánto pagás de interés.</div>
              </div>
            )}
            {fin && (
              <div className={cls('fin-box', fin.extra > 0.5 ? 'warn' : 'ok')}>
                <div className="fin-row"><span>Contado</span><b className="num">{fmtMoney(amount, f.currency)}</b></div>
                <div className="fin-row"><span>{nCuotas} cuotas de {fmtMoney(fin.cuota, f.currency)}</span><b className="num">{fmtMoney(fin.total, f.currency)}</b></div>
                <div className="fin-bar"><i style={{ width: `${Math.min(100, amount / fin.total * 100)}%` }} /></div>
                {fin.extra > 0.5 ? <>
                  <div className="fin-row big"><span>Pagás de más</span><b className="num neg">+{fmtMoney(fin.extra, f.currency)} ({fin.pct.toFixed(1).replace('.', ',')}%)</b></div>
                  <div className="tiny muted">Tasa aprox.: {fin.tem.toFixed(2).replace('.', ',')}% mensual · {Math.round(fin.tea)}% anual (TEA). Cada mes se cuenta la cuota como gasto.</div>
                </> : fin.extra < -0.5 ? <div className="fin-row big"><span>Te sale más barato en cuotas</span><b className="num pos">{fmtMoney(fin.extra, f.currency)}</b></div>
                  : <div className="fin-row big"><span>✅ Sin interés</span><b className="num pos">$ 0 de más</b></div>}
              </div>
            )}
          </>}
        </div>
      )}

      {debitCards.length > 0 && f.type === 'gasto' && f.method === 'debito' && (
        <div className="card" style={{ marginBottom: 14 }}>
          <div className="card-title">💳 ¿Con qué tarjeta de débito?</div>
          <div className="chips wrap">{debitCards.map(c => <button type="button" key={c.id} className={cls('chip', f.cardId === c.id && 'on')} onClick={() => set('cardId')(f.cardId === c.id ? '' : c.id)}><i className="card-dot" style={{ background: c.color }} />{c.name}{c.last4 ? ` ·${c.last4}` : ''}</button>)}</div>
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

      {canRepeat && !isCredit && (
        <div className={cls('card repeat-card', rep.on && 'on')} style={{ marginBottom: 14 }}>
          <div className="row">
            <Repeat size={18} className={rep.on ? '' : 'muted'} style={rep.on ? { color: 'var(--accent)' } : undefined} />
            <div className="grow"><div className="bold">Se repite todos los meses</div><div className="small muted">{looksRecurring && !rep.touched ? 'Las suscripciones suelen repetirse: lo dejé activado.' : 'Netflix, Spotify, gimnasio, internet…'}</div></div>
            <Toggle on={rep.on} onChange={setR('on')} label="Se repite" />
          </div>
          {rep.on && repeatBody}
        </div>
      )}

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
