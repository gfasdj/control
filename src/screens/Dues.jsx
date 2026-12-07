import React, { useState } from 'react';
import { Plus, Trash2, Check, Lock } from 'lucide-react';
import { useStore } from '../store.jsx';
import { Topbar, Field, Seg, Empty, Ico, Sheet, CategoryPicker, Toggle, Attachments, useConfirm, Progress, AmountInput, MonthNav } from '../components/ui.jsx';
import { SimpleBars } from '../components/charts.jsx';
import { installmentPlans, futureCommitments, advanceDue } from '../lib/analytics.js';
import { CARD_BRANDS, CARD_COLORS, isCreditCard, statement, currentStatementMonth, statementStatus, closeDate, dueDate } from '../lib/cards.js';
import { DUE_RECURRENCE } from '../lib/defaults.js';
import { fmtMoney, fmtDate, relDay, daysUntil, parseAmount, todayISO, monthName, sum, cls, monthKey, addMonths } from '../lib/util.js';
import { go } from '../router.js';

export function Dues() {
  const { dues, catById, save, remove, showToast, cards, movs } = useStore();
  const confirm = useConfirm();
  const today = todayISO();
  const cardDues = cards.filter(isCreditCard).map(c => { const mk = currentStatementMonth(c, today); const st = statement(c, movs, mk); return { c, st, ss: statementStatus(st, today) }; }).filter(x => x.st.total > 0 && !x.st.paid);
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
        {cardDues.map(({ c, st, ss }) => { const n = daysUntil(st.due); return (
          <div key={'cc' + c.id} className="card" style={{ padding: 14 }}>
            <button className="row" style={{ width: '100%', textAlign: 'left' }} onClick={() => go('cuotas')}>
              <div className="ico" style={{ background: c.color, color: '#fff' }}>💳</div>
              <div className="grow" style={{ minWidth: 0 }}><div className="bold ellipsis">Resumen {c.name}</div>
                <div className={cls('small', ss.id === 'abierto' ? 'muted' : n < 0 ? 'status-crit' : n <= 3 ? 'status-warn' : 'status-ok')}>{ss.id === 'abierto' ? `Abierto · cierra ${relDay(st.close)}` : `Vence ${relDay(st.due)}`} · <span className="muted">{monthName(st.mk)}</span></div></div>
              <div className="bold num">{fmtMoney(st.total)}</div>
            </button>
          </div>); })}
        {active.map(d => {
          const c = catById[d.categoryId]; const n = daysUntil(d.nextDate);
          const st = n < 0 ? 'crit' : n <= (Number(d.remindDays) || 3) ? 'warn' : 'ok';
          return (
            <div key={d.id} className="card" style={{ padding: 14 }}>
              <button className="row" style={{ width: '100%', textAlign: 'left' }} onClick={() => setEdit({ ...d, amount: d.amount ? String(d.amount) : '' })}>
                <Ico icon={c?.icon || '📅'} color={c?.color} />
                <div className="grow" style={{ minWidth: 0 }}>
                  <div className="bold ellipsis">{d.name}{d.private && <Lock size={12} style={{ marginLeft: 6 }} className="status-warn" />}</div>
                  <div className={cls('small', `status-${st}`)}>{n < 0 ? `Venció ${relDay(d.nextDate)}` : `Vence ${relDay(d.nextDate)}`} · <span className="muted">{DUE_RECURRENCE.find(r => r.id === d.recurrence)?.label}{d.until ? ` hasta ${monthName(d.until, true)} ${d.until.slice(2, 4)}` : ''}{d.auto ? ' · ⚡ se carga solo' : ''}</span></div>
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
      <div className="grid2">
        <Field label="Se repite"><select className="select" value={f.recurrence} onChange={set('recurrence')}>{DUE_RECURRENCE.map(r => <option key={r.id} value={r.id}>{r.label}</option>)}</select></Field>
        {f.recurrence !== 'unico' && <Field label="Hasta" hint={f.until ? null : 'Vacío = sin fin'}><input className="input" type="month" value={f.until || ''} onChange={set('until')} /></Field>}
      </div>
      {f.recurrence !== 'unico' && <div className="card row" style={{ marginBottom: 14 }}><div className="grow"><div className="bold">⚡ Cargarlo solo</div><div className="small muted">Al llegar la fecha se carga como gasto, sin preguntar (ideal para suscripciones).</div></div><Toggle on={!!f.auto} onChange={set('auto')} label="Automático" /></div>}
      <Attachments value={f.attachments || []} onChange={set('attachments')} prefix="vencimientos" label="Facturas / contrato" />
      {f.history?.length > 0 && <div className="small muted" style={{ marginBottom: 12 }}>Pagado {f.history.length} {f.history.length === 1 ? 'vez' : 'veces'} · último: {fmtDate(f.history[f.history.length - 1].paidOn, { year: true })}</div>}
      <div className="card row" style={{ marginBottom: 14 }}><Lock size={18} className="muted" /><div className="grow bold">Solo lo veo yo</div><Toggle on={isPrivate} onChange={setPrivate} label="Privado" /></div>
      <div className="row">
        {d.id && <button className="btn danger" onClick={onDelete} aria-label="Borrar"><Trash2 size={18} /></button>}
        {d.id && d.active !== false && d.recurrence !== 'unico' && <button className="btn" onClick={async () => {
          const { id, kind, owner_id, private: p, created_at, updated_at, ...rest } = f;
          await save('due', { ...rest, amount: parseAmount(f.amount) || '', active: false, endedOn: todayISO() }, { id: d.id, isPrivate });
          showToast(`${f.name} dado de baja`); onClose();
        }}>Dar de baja</button>}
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

export function Cuotas({ params = {} }) {
  const { movs, rate, catById, cards } = useStore();
  const [editCard, setEditCard] = useState(params.nueva ? NEW_CARD(0) : null);
  const [openSt, setOpenSt] = useState(null);
  const plans = installmentPlans(movs);
  const active = plans.filter(p => !p.done).sort((a, b) => a.last.localeCompare(b.last));
  const finished = plans.filter(p => p.done);
  const future = futureCommitments(movs, rate, 12);
  const totalLeft = sum(active, p => (p.m.currency === 'USD' ? (p.m.rate || rate) : 1) * p.per * p.remaining);
  return (
    <div className="page">
      <Topbar title="Tarjetas y cuotas" sub="Resúmenes, cuotas y lo que tenés comprometido" backTo={null}
        right={<button className="icon-btn" aria-label="Nueva tarjeta" onClick={() => setEditCard(NEW_CARD(cards.length))}><Plus size={20} /></button>} />
      <CardsSection onEdit={setEditCard} onOpen={setOpenSt} />
      <Sheet open={!!editCard} onClose={() => setEditCard(null)} title={editCard?.id ? 'Editar tarjeta' : 'Nueva tarjeta'}>{editCard && <CardForm c={editCard} onClose={() => setEditCard(null)} />}</Sheet>
      <Sheet open={!!openSt} onClose={() => setOpenSt(null)} title={openSt ? `Resumen ${openSt.card.name}` : ''}>{openSt && <StatementSheet card={cards.find(c => c.id === openSt.card.id) || openSt.card} initial={openSt.mk} onClose={() => setOpenSt(null)} />}</Sheet>
      <div className="section-title"><h3>🧾 Compras en cuotas</h3></div>
      {!plans.length ? <div className="card"><Empty emoji="💳" title="No tenés compras en cuotas" text="Al cargar un gasto con tarjeta de crédito elegí la cantidad de cuotas, y acá ves cuánto tenés comprometido." /></div> : <>
        <div className="grid2">
          <div className="kpi"><div className="k">Te falta pagar</div><div className="v num">{fmtMoney(totalLeft, 'ARS', { compact: true })}</div></div>
          <div className="kpi"><div className="k">Mes que viene</div><div className="v num">{fmtMoney(future[0].amount, 'ARS', { compact: true })}</div></div>
        </div>
        {future.some(f => f.amount > 0) && <div className="card mt12"><div className="card-title">Compromiso próximos 12 meses</div><SimpleBars data={future.map(f => ({ label: monthName(f.mk, true), value: f.amount }))} name="Cuotas" /></div>}
        <div className="section-title"><h3 style={{ fontSize: 15 }}>En curso ({active.length})</h3></div>
        <div className="col stagger cards-grid" style={{ gap: 10 }}>
          {active.map(p => {
            const c = catById[p.m.categoryId];
            return (
              <button key={p.m.id} className="card" style={{ textAlign: 'left', width: '100%', padding: 14 }} onClick={() => go('nuevo', { id: p.m.id })}>
                <div className="row">
                  <Ico icon={c?.icon || '💳'} color={c?.color} size="sm" />
                  <div className="grow" style={{ minWidth: 0 }}><div className="bold ellipsis">{p.m.note || c?.name}</div><div className="small muted">Total {fmtMoney(p.m.amount, p.m.currency)}{p.m.cashPrice && Number(p.m.amount) - Number(p.m.cashPrice) > 0.5 ? <span className="neg"> (+{Math.round((p.m.amount / p.m.cashPrice - 1) * 100)}% vs. contado)</span> : p.m.cashPrice ? <span className="pos"> · sin interés</span> : ''} · termina en {monthName(p.last).toLowerCase()}</div></div>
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

// ---------- Tarjetas ----------
const NEW_CARD = (i) => ({ name: '', cardType: 'credito', brand: 'visa', last4: '', color: CARD_COLORS[i % CARD_COLORS.length], closeDay: 26, dueDay: 5, paid: {} });
const fmtDay = (iso) => `${Number(iso.slice(8))} ${monthName(iso.slice(0, 7), true)}`;
const strip = ({ id, kind, owner_id, private: p, created_at, updated_at, ...r }) => r;

function CardsSection({ onEdit, onOpen }) {
  const { cards: allCards, movs } = useStore();
  const today = todayISO();
  const cards = allCards.filter(isCreditCard), debit = allCards.filter(c => !isCreditCard(c));
  if (!allCards.length) return (
    <div className="card"><Empty emoji="💳" title="Cargá tus tarjetas" text="Con el día de cierre y de vencimiento calculo en qué resumen cae cada compra y cuánto vas a pagar cada mes."
      action={<button className="btn primary" onClick={() => onEdit(NEW_CARD(0))}>Agregar tarjeta</button>} /></div>
  );
  return (<>
    <div className="cc-list">
      {cards.map(c => {
        const mk = currentStatementMonth(c, today);
        const st = statement(c, movs, mk); const ss = statementStatus(st, today);
        const next = statement(c, movs, addMonths(mk, 1));
        const dd = daysUntil(st.due);
        return (
          <div key={c.id} className="cc-wrap">
            <button className="cc" style={{ '--cc': c.color }} onClick={() => onEdit({ ...c })}>
              <div className="cc-top"><b>{c.name}</b><span>{CARD_BRANDS.find(b => b.id === c.brand)?.label}</span></div>
              <div className="cc-chip" />
              <div className="cc-num num">•••• {c.last4 || '0000'}</div>
              <div className="cc-dates"><span>Cierra el {c.closeDay}</span><span>Vence el {c.dueDay}</span></div>
            </button>
            <button className="cc-stmt" onClick={() => onOpen({ card: c, mk })}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <div className="small muted">Resumen de {monthName(mk).toLowerCase()}</div>
                <span className={cls('pill', ss.cls)}>{ss.id === 'cerrado' ? (dd === 0 ? 'Vence hoy' : `Vence en ${dd} día${dd > 1 ? 's' : ''}`) : ss.label}</span>
              </div>
              <div className="num" style={{ fontSize: 24, fontWeight: 800, marginTop: 2 }}>{fmtMoney(st.total)}{st.usd > 0 && <span className="small muted"> + US$ {st.usd}</span>}</div>
              <div className="tiny muted">{ss.id === 'abierto' ? `Se sigue sumando hasta el cierre (${fmtDay(st.close)}) · vence ${fmtDay(st.due)}` : `Cerró ${fmtDay(st.close)} · vence ${fmtDay(st.due)}`} · {st.items.length} consumos</div>
              <div className="tiny muted mt8">Próximo ({monthName(next.mk, true)}): <b className="num" style={{ color: 'var(--text)' }}>{fmtMoney(next.total)}</b> hasta ahora</div>
            </button>
          </div>
        );
      })}
    </div>
    {debit.length > 0 && <>
      <div className="section-title"><h3 style={{ fontSize: 15 }}>Tarjetas de débito</h3></div>
      <div className="list">{debit.map(c => (
        <button key={c.id} className="item" onClick={() => onEdit({ ...c })}>
          <div className="ico sm" style={{ background: c.color, color: '#fff' }}>💳</div>
          <div className="grow"><div className="t">{c.name}{c.last4 ? ` ·${c.last4}` : ''}</div><div className="s">Débito · {CARD_BRANDS.find(b => b.id === c.brand)?.label}</div></div>
          <span className="small muted">{movs.filter(m => m.cardId === c.id && m.date?.slice(0, 7) === today.slice(0, 7)).length} pagos este mes</span>
        </button>))}</div>
    </>}
  </>);
}

function StatementSheet({ card, initial, onClose }) {
  const { movs, save, showToast, catById } = useStore();
  const [mk, setMk] = useState(initial);
  const [pay, setPay] = useState(null);
  const today = todayISO();
  const st = statement(card, movs, mk); const ss = statementStatus(st, today);
  const savePaid = async (paid) => { await save('card', { ...strip(card), paid: { ...(card.paid || {}), [mk]: paid } }, { id: card.id }); };
  return (
    <>
      <div className="row" style={{ justifyContent: 'center', marginBottom: 12 }}><MonthNav value={mk} onChange={(v) => { setMk(v); setPay(null); }} light /></div>
      <div className="card" style={{ marginBottom: 12 }}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <div><div className="card-title">Total a pagar</div><div className="num" style={{ fontSize: 28, fontWeight: 800 }}>{fmtMoney(st.total)}</div>{st.usd > 0 && <div className="small muted num">+ US$ {st.usd}</div>}</div>
          <span className={cls('pill', ss.cls)}>{ss.label}</span>
        </div>
        <div className="kv"><span>Cierre</span><span>{fmtDate(st.close, { year: true })}</span></div>
        <div className="kv"><span>Vencimiento</span><span>{fmtDate(st.due, { year: true })}</span></div>
        {st.paid && <div className="kv"><span>Pagaste</span><span className="num pos">{fmtMoney(st.paid.amount)} el {fmtDate(st.paid.date)}</span></div>}
        {st.paid && Number(st.paid.amount) < st.total - 0.5 && <div className="small status-warn">Quedó un saldo de {fmtMoney(st.total - st.paid.amount)} que pasa al próximo resumen con intereses.</div>}
      </div>
      {st.items.length ? <div className="list" style={{ marginBottom: 12 }}>{st.items.map((it, i) => { const c = catById[it.m.categoryId]; return (
        <div key={it.m.id + i} className="item">
          <Ico icon={c?.icon || '💳'} color={c?.color} size="sm" />
          <div className="grow" style={{ minWidth: 0 }}><div className="t ellipsis">{it.m.note || c?.name}</div><div className="s">{fmtDate(it.m.date)}{it.of ? ` · cuota ${it.cuota} de ${it.of}` : ' · 1 pago'}</div></div>
          <div className="amt num">{fmtMoney(it.amount, it.m.currency)}</div>
        </div>); })}</div> : <div className="card" style={{ marginBottom: 12 }}><Empty emoji="🧾" title="Sin consumos en este resumen" /></div>}
      {!st.paid && st.total > 0 && !pay && <button className="btn primary block" onClick={() => setPay({ amount: String(Math.round(st.total)).replace('.', ','), date: today })}><Check size={16} /> Pagué el resumen</button>}
      {pay && <div className="card">
        <div className="grid2">
          <Field label="¿Cuánto pagaste?"><AmountInput value={pay.amount} onChange={v => setPay(p => ({ ...p, amount: v }))} /></Field>
          <Field label="Fecha"><input className="input" type="date" value={pay.date} onChange={e => setPay(p => ({ ...p, date: e.target.value }))} /></Field>
        </div>
        <div className="chips" style={{ marginTop: -4, marginBottom: 12 }}>
          <button type="button" className="chip" onClick={() => setPay(p => ({ ...p, amount: String(Math.round(st.total)) }))}>Total</button>
          <button type="button" className="chip" onClick={() => setPay(p => ({ ...p, amount: String(Math.round(st.total * 0.1)) }))}>Pago mínimo (aprox. 10%)</button>
        </div>
        <div className="tiny muted" style={{ marginBottom: 12 }}>No se suma como gasto nuevo: los consumos ya están contados en cada mes. Esto solo marca el resumen como pagado.</div>
        <div className="row"><button className="btn grow" onClick={() => setPay(null)}>Cancelar</button>
          <button className="btn primary grow" onClick={async () => { await savePaid({ amount: parseAmount(pay.amount), date: pay.date }); setPay(null); showToast('Resumen marcado como pagado'); }}>Guardar pago</button></div>
      </div>}
      {st.paid && <button className="btn block" onClick={async () => { const p = { ...(card.paid || {}) }; delete p[mk]; await save('card', { ...strip(card), paid: p }, { id: card.id }); showToast('Pago quitado'); }}>Deshacer pago</button>}
    </>
  );
}

function CardForm({ c, onClose }) {
  const { save, remove, showToast, allMovs } = useStore();
  const confirm = useConfirm();
  const [f, setF] = useState(c);
  const set = (k) => (v) => setF(s => ({ ...s, [k]: v?.target ? v.target.value : v }));
  const used = c.id ? allMovs.filter(m => m.cardId === c.id).length : 0;
  const ex = (() => { const mk = monthKey(todayISO()); return { close: closeDate(f, addMonths(mk, 1)), due: dueDate(f, addMonths(mk, 1)) }; })();
  return (
    <>
      <div className="cc" style={{ '--cc': f.color, marginBottom: 14, cursor: 'default' }}>
        <div className="cc-top"><b>{f.name || 'Mi tarjeta'}</b><span>{CARD_BRANDS.find(b => b.id === f.brand)?.label}</span></div>
        <div className="cc-chip" /><div className="cc-num num">•••• {f.last4 || '0000'}</div>
        <div className="cc-dates">{isCreditCard(f) ? <><span>Cierra el {f.closeDay}</span><span>Vence el {f.dueDay}</span></> : <span>Débito</span>}</div>
      </div>
      <div className="grid2">
        <Field label="Nombre"><input className="input" value={f.name} onChange={set('name')} placeholder="Ej: Visa Galicia" autoFocus={!c.id} /></Field>
        <Field label="Últimos 4 números" hint="Opcional, para reconocerla"><input className="input num" inputMode="numeric" value={f.last4} onChange={e => set('last4')(e.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="1234" /></Field>
      </div>
      <Field label="Tipo"><Seg options={[{ value: 'credito', label: '💳 Crédito' }, { value: 'debito', label: '🏦 Débito' }]} value={f.cardType || 'credito'} onChange={set('cardType')} /></Field>
      <Field label="Marca"><div className="chips" style={{ flexWrap: 'wrap' }}>{CARD_BRANDS.map(b => <button type="button" key={b.id} className={cls('chip', f.brand === b.id && 'on')} onClick={() => set('brand')(b.id)}>{b.label}</button>)}</div></Field>
      {isCreditCard(f) && <>
      <div className="grid2">
        <Field label="Día de cierre"><select className="select" value={f.closeDay} onChange={e => set('closeDay')(Number(e.target.value))}>{Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select></Field>
        <Field label="Día de vencimiento"><select className="select" value={f.dueDay} onChange={e => set('dueDay')(Number(e.target.value))}>{Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select></Field>
      </div>
      <div className="small muted" style={{ marginTop: -4, marginBottom: 14 }}>Ej.: el resumen de {monthName(addMonths(monthKey(todayISO()), 1)).toLowerCase()} cierra el {fmtDay(ex.close)} y vence el {fmtDay(ex.due)}. Si el banco mueve las fechas algún mes, cambialas acá.</div>
      </>}
      <Field label="Color"><div className="swatches">{CARD_COLORS.map(x => <button type="button" key={x} aria-label={x} className={cls('swatch', f.color === x && 'on')} style={{ background: x }} onClick={() => set('color')(x)} />)}</div></Field>
      <div className="row mt12">
        {c.id && <button className="btn danger" aria-label="Borrar" onClick={async () => {
          if (used) return showToast(`Tiene ${used} compras cargadas: no se puede borrar`, 'error');
          if (await confirm({ title: '¿Borrar tarjeta?', ok: 'Borrar', danger: true })) { await remove(c.id); onClose(); }
        }}><Trash2 size={18} /></button>}
        <button className="btn primary grow" onClick={async () => {
          if (!f.name.trim()) return showToast('Poné un nombre', 'error');
          await save('card', { ...strip(f), name: f.name.trim() }, { id: c.id }); showToast('Tarjeta guardada'); onClose();
        }}>Guardar</button>
      </div>
    </>
  );
}
