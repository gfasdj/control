import React, { useState } from 'react';
import { Plus, Trash2, Check, Lock } from 'lucide-react';
import { useStore } from '../store.jsx';
import { Topbar, Field, Seg, Empty, Ico, Sheet, CategoryPicker, Toggle, Attachments, useConfirm, Progress, AmountInput } from '../components/ui.jsx';
import { SimpleBars } from '../components/charts.jsx';
import { installmentPlans, futureCommitments, advanceDue } from '../lib/analytics.js';
import { DUE_RECURRENCE } from '../lib/defaults.js';
import { fmtMoney, fmtDate, relDay, daysUntil, parseAmount, todayISO, monthName, sum, cls } from '../lib/util.js';
import { go } from '../router.js';

export function Dues() {
  const { dues, catById, save, remove, showToast } = useStore();
  const confirm = useConfirm();
  const [edit, setEdit] = useState(null);
  const active = dues.filter(d => d.active !== false);
  const done = dues.filter(d => d.active === false);
  const monthTotal = sum(active.filter(d => daysUntil(d.nextDate) <= 31), d => Number(d.amount) || 0);
  const empty = { name: '', amount: '', currency: 'ARS', categoryId: '', nextDate: todayISO(), recurrence: 'mensual', remindDays: 3, note: '', attachments: [] };

  const skip = async (d) => {
    const { id, kind, owner_id, private: p, created_at, updated_at, ...rest } = d;
    await save('due', advanceDue(rest, null), { id }); showToast('Pasado al próximo período');
  };

  return (
    <div className="page">
      <Topbar title="Vencimientos" sub="Alquiler, expensas, servicios, seguros…" backTo={null} right={<button className="icon-btn" aria-label="Nuevo vencimiento" onClick={() => setEdit(empty)}><Plus size={20} /></button>} />
      {active.length > 0 && <div className="kpi"><div className="k">A pagar en los próximos 30 días</div><div className="v num">{fmtMoney(monthTotal)}</div></div>}
      {!dues.length && <div className="card"><Empty emoji="📅" title="Sin vencimientos" text="Cargá alquiler, expensas, luz, gas, internet, seguro… y te aviso antes de que venzan." action={<button className="btn primary" onClick={() => setEdit(empty)}>Agregar vencimiento</button>} /></div>}

      <div className="col stagger mt16 cards-grid" style={{ gap: 10 }}>
        {active.map(d => {
          const c = catById[d.categoryId]; const n = daysUntil(d.nextDate);
          const st = n < 0 ? 'crit' : n <= (Number(d.remindDays) || 3) ? 'warn' : 'ok';
          return (
            <div key={d.id} className="card" style={{ padding: 14 }}>
              <button className="row" style={{ width: '100%', textAlign: 'left' }} onClick={() => setEdit({ ...d, amount: d.amount ? String(d.amount) : '' })}>
                <Ico icon={c?.icon || '📅'} color={c?.color} />
                <div className="grow" style={{ minWidth: 0 }}>
                  <div className="bold ellipsis">{d.name}{d.private && <Lock size={12} style={{ marginLeft: 6 }} className="status-warn" />}</div>
                  <div className={cls('small', `status-${st}`)}>{n < 0 ? `Venció ${relDay(d.nextDate)}` : `Vence ${relDay(d.nextDate)}`} · <span className="muted">{DUE_RECURRENCE.find(r => r.id === d.recurrence)?.label}</span></div>
                </div>
                <div className="bold num">{d.amount ? fmtMoney(d.amount, d.currency) : ''}</div>
              </button>
              <div className="row mt12">
                {d.recurrence !== 'unico' && <button className="btn sm grow" onClick={() => skip(d)}>Saltear</button>}
                <button className="btn sm primary grow" onClick={() => go('nuevo', { dueId: d.id })}><Check size={15} /> Pagado</button>
              </div>
            </div>
          );
        })}
      </div>

      {done.length > 0 && <>
        <div className="section-title"><h3>Finalizados</h3></div>
        <div className="list">{done.map(d => <button key={d.id} className="item" style={{ opacity: .6 }} onClick={() => setEdit({ ...d, amount: d.amount ? String(d.amount) : '' })}><div className="grow t">{d.name}</div><span className="small muted">{fmtDate(d.nextDate)}</span></button>)}</div>
      </>}

      <Sheet open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Editar vencimiento' : 'Nuevo vencimiento'}>
        {edit && <DueForm d={edit} onClose={() => setEdit(null)} onDelete={async () => { if (await confirm({ title: '¿Borrar vencimiento?', ok: 'Borrar', danger: true })) { await remove(edit.id); setEdit(null); } }} />}
      </Sheet>
    </div>
  );
}

function DueForm({ d, onClose, onDelete }) {
  const { save, showToast } = useStore();
  const [f, setF] = useState(d);
  const [isPrivate, setPrivate] = useState(!!d.private);
  const set = (k) => (v) => setF(s => ({ ...s, [k]: v?.target ? v.target.value : v }));
  const quick = ['Alquiler', 'Expensas', 'Luz', 'Gas', 'Agua', 'Internet', 'Celular', 'Tarjeta de crédito', 'Seguro', 'Monotributo'];
  const { cats } = useStore();
  return (
    <>
      {!d.id && <div className="chips" style={{ marginBottom: 12 }}>{quick.map(q => <button key={q} className={cls('chip', f.name === q && 'on')} onClick={() => {
        const cat = cats.find(c => c.type === 'gasto' && c.name.toLowerCase().startsWith(q.toLowerCase().slice(0, 4)));
        setF(s => ({ ...s, name: q, categoryId: cat?.id || s.categoryId }));
      }}>{q}</button>)}</div>}
      <Field label="Nombre"><input className="input" value={f.name} onChange={set('name')} placeholder="Ej: Alquiler" /></Field>
      <div className="grid2">
        <Field label="Monto aprox."><AmountInput value={f.amount} onChange={set('amount')} placeholder="Opcional" /></Field>
        <Field label="Moneda"><Seg className="sm" options={[{ value: 'ARS', label: '$' }, { value: 'USD', label: 'US$' }]} value={f.currency} onChange={set('currency')} /></Field>
      </div>
      <Field label="Categoría"><CategoryPicker type="gasto" value={f.categoryId} onChange={set('categoryId')} /></Field>
      <div className="grid2">
        <Field label="Próximo vencimiento"><input className="input" type="date" value={f.nextDate} onChange={set('nextDate')} /></Field>
        <Field label="Avisar antes"><select className="select" value={f.remindDays} onChange={set('remindDays')}>{[1, 2, 3, 5, 7, 10].map(n => <option key={n} value={n}>{n} día{n > 1 ? 's' : ''}</option>)}</select></Field>
      </div>
      <Field label="Se repite"><select className="select" value={f.recurrence} onChange={set('recurrence')}>{DUE_RECURRENCE.map(r => <option key={r.id} value={r.id}>{r.label}</option>)}</select></Field>
      <Attachments value={f.attachments || []} onChange={set('attachments')} prefix="vencimientos" label="Facturas / contrato" />
      {f.history?.length > 0 && <div className="small muted" style={{ marginBottom: 12 }}>Pagado {f.history.length} {f.history.length === 1 ? 'vez' : 'veces'} · último: {fmtDate(f.history[f.history.length - 1].paidOn, { year: true })}</div>}
      <div className="card row" style={{ marginBottom: 14 }}><Lock size={18} className="muted" /><div className="grow bold">Solo lo veo yo</div><Toggle on={isPrivate} onChange={setPrivate} label="Privado" /></div>
      <div className="row">
        {d.id && <button className="btn danger" onClick={onDelete} aria-label="Borrar"><Trash2 size={18} /></button>}
        <button className="btn primary grow" onClick={async () => {
          if (!f.name.trim() || !f.nextDate) return showToast('Completá nombre y fecha', 'error');
          const { id, kind, owner_id, private: p, created_at, updated_at, ...rest } = f;
          await save('due', { ...rest, name: f.name.trim(), amount: parseAmount(f.amount) || '', remindDays: Number(f.remindDays), day: Number(f.nextDate.slice(8, 10)), active: f.active === false && f.nextDate < todayISO() ? false : true }, { id: d.id, isPrivate });
          showToast('Vencimiento guardado'); onClose();
        }}>Guardar</button>
      </div>
    </>
  );
}

export function Cuotas() {
  const { movs, rate, catById } = useStore();
  const plans = installmentPlans(movs);
  const active = plans.filter(p => !p.done).sort((a, b) => a.last.localeCompare(b.last));
  const finished = plans.filter(p => p.done);
  const future = futureCommitments(movs, rate, 12);
  const totalLeft = sum(active, p => (p.m.currency === 'USD' ? (p.m.rate || rate) : 1) * p.per * p.remaining);
  return (
    <div className="page">
      <Topbar title="Cuotas" sub="Compras en cuotas con tarjeta" backTo={null} />
      {!plans.length ? <div className="card"><Empty emoji="💳" title="No tenés compras en cuotas" text="Al cargar un gasto con tarjeta de crédito elegí la cantidad de cuotas, y acá ves cuánto tenés comprometido." /></div> : <>
        <div className="grid2">
          <div className="kpi"><div className="k">Te falta pagar</div><div className="v num">{fmtMoney(totalLeft, 'ARS', { compact: true })}</div></div>
          <div className="kpi"><div className="k">Mes que viene</div><div className="v num">{fmtMoney(future[0].amount, 'ARS', { compact: true })}</div></div>
        </div>
        {future.some(f => f.amount > 0) && <div className="card mt12"><div className="card-title">Compromiso próximos 12 meses</div><SimpleBars data={future.map(f => ({ label: monthName(f.mk, true), value: f.amount }))} name="Cuotas" /></div>}
        <div className="section-title"><h3>En curso ({active.length})</h3></div>
        <div className="col stagger cards-grid" style={{ gap: 10 }}>
          {active.map(p => {
            const c = catById[p.m.categoryId];
            return (
              <button key={p.m.id} className="card" style={{ textAlign: 'left', width: '100%', padding: 14 }} onClick={() => go('nuevo', { id: p.m.id })}>
                <div className="row">
                  <Ico icon={c?.icon || '💳'} color={c?.color} size="sm" />
                  <div className="grow" style={{ minWidth: 0 }}><div className="bold ellipsis">{p.m.note || c?.name}</div><div className="small muted">Total {fmtMoney(p.m.amount, p.m.currency)} · termina en {monthName(p.last).toLowerCase()}</div></div>
                  <div className="right"><div className="bold num">{fmtMoney(p.per, p.m.currency)}</div><div className="tiny muted">por mes</div></div>
                </div>
                <div className="mt12"><Progress value={p.paid / p.n * 0.999} color="var(--info)" /></div>
                <div className="tiny muted mt8">{p.paid === 0 ? `Primera cuota en ${monthName(p.first).toLowerCase()}` : `Cuota ${p.paid} de ${p.n} · faltan ${p.remaining}`}</div>
              </button>
            );
          })}
        </div>
        {finished.length > 0 && <>
          <div className="section-title"><h3>Terminadas</h3></div>
          <div className="list">{finished.slice(0, 20).map(p => <button key={p.m.id} className="item" style={{ opacity: .6 }} onClick={() => go('nuevo', { id: p.m.id })}><div className="grow t ellipsis">{p.m.note || catById[p.m.categoryId]?.name}</div><span className="small num">{p.n} × {fmtMoney(p.per, p.m.currency)}</span></button>)}</div>
        </>}
      </>}
    </div>
  );
}
