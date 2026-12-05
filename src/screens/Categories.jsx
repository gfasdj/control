import React, { useMemo, useState } from 'react';
import { Plus, Trash2, Pencil } from 'lucide-react';
import { useStore } from '../store.jsx';
import { Topbar, Field, Seg, Empty, Ico, Sheet, Toggle, Progress, MonthNav, useConfirm, AmountInput } from '../components/ui.jsx';
import { AreaTrend } from '../components/charts.jsx';
import { monthEntries, byCategory } from '../lib/analytics.js';
import { PALETTE, EXTRA_COLORS } from '../lib/defaults.js';
import { fmtMoney, parseAmount, currentMonth, addMonths, monthName, sum, cls } from '../lib/util.js';
import { go } from '../router.js';
import { MovementRow } from './Dashboard.jsx';

const ICONS = ['🛒', '🛵', '🍔', '🍕', '☕', '🍺', '🎮', '🕹️', '📺', '🎬', '🎵', '⛽', '🚗', '🏍️', '🔧', '🅿️', '🚌', '✈️', '🏠', '🏢', '💡', '🔥', '💧', '📶', '📱', '💻', '🩺', '💊', '🏋️', '⚽', '👕', '👟', '💇', '📚', '🎓', '🐾', '👶', '🧽', '🛠️', '🎁', '🎉', '🧾', '🏦', '💳', '💼', '🧑‍💻', '🏷️', '📈', '💰', '🪙', '🧺', '🛋️', '📦', '❤️', '⭐'];
const COLORS = [...PALETTE, ...EXTRA_COLORS];

export function Categories({ params }) {
  const { cats, movs, rate } = useStore();
  const [type, setType] = useState(params.tipo || 'gasto');
  const [edit, setEdit] = useState(null);
  const spent = useMemo(() => byCategory(monthEntries(movs, currentMonth(), rate), type === 'ingreso' ? 'ingreso' : 'gasto'), [movs, rate, type]);
  const list = cats.filter(c => c.type === type);
  return (
    <div className="page">
      <Topbar title="Categorías" sub="Tocá una para ver el detalle o ponerle límite" backTo={null} right={<button className="icon-btn" aria-label="Nueva categoría" onClick={() => setEdit({ type, name: '', icon: '📦', color: COLORS[list.length % COLORS.length], budget: '', watch: false })}><Plus size={20} /></button>} />
      <Seg options={[{ value: 'gasto', label: 'Gastos' }, { value: 'ingreso', label: 'Ingresos' }, { value: 'bien', label: 'Bienes' }]} value={type} onChange={setType} />
      <div className="list mt16">
        {list.map(c => {
          const s = spent[c.id] || 0; const b = Number(c.budget) || 0;
          return (
            <div key={c.id} className="item" style={{ opacity: c.archived ? .5 : 1 }}>
              <button className="row grow" style={{ textAlign: 'left', minWidth: 0 }} onClick={() => type === 'bien' ? setEdit({ ...c, budget: c.budget ? String(c.budget) : '' }) : go('categoria', { id: c.id })}>
                <Ico icon={c.icon} color={c.color} />
                <div className="grow" style={{ minWidth: 0 }}>
                  <div className="t ellipsis">{c.name}</div>
                  {type !== 'bien' && <div className="s num">{fmtMoney(s)} este mes{b ? ` · límite ${fmtMoney(b)}` : ''}{c.watch ? ' · 👀' : ''}</div>}
                  {b > 0 && <div className="mt8"><Progress value={s / b} height={5} /></div>}
                </div>
              </button>
              <button className="icon-btn" style={{ width: 36, height: 36 }} aria-label="Editar" onClick={() => setEdit({ ...c, budget: c.budget ? String(c.budget) : '' })}><Pencil size={15} /></button>
            </div>
          );
        })}
      </div>
      <Sheet open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Editar categoría' : 'Nueva categoría'}>
        {edit && <CategoryForm c={edit} onClose={() => setEdit(null)} />}
      </Sheet>
    </div>
  );
}

function CategoryForm({ c, onClose }) {
  const { save, remove, allMovs, showToast } = useStore();
  const confirm = useConfirm();
  const [f, setF] = useState(c);
  const set = (k) => (v) => setF(s => ({ ...s, [k]: v?.target ? v.target.value : v }));
  const used = c.id ? allMovs.filter(m => m.categoryId === c.id).length : 0;
  return (
    <>
      <div className="row" style={{ marginBottom: 14 }}>
        <Ico icon={f.icon} color={f.color} size="lg" />
        <input className="input grow" value={f.name} onChange={set('name')} placeholder="Nombre" autoFocus={!c.id} />
      </div>
      <Field label="Ícono"><div className="chips" style={{ flexWrap: 'wrap' }}>{ICONS.map(i => <button key={i} className={cls('chip', f.icon === i && 'on')} style={{ fontSize: 18, padding: '6px 9px' }} onClick={() => set('icon')(i)}>{i}</button>)}</div></Field>
      <Field label="Color"><div className="swatches">{COLORS.map(x => <button key={x} aria-label={x} className={cls('swatch', f.color === x && 'on')} style={{ background: x }} onClick={() => set('color')(x)} />)}</div></Field>
      {f.type === 'gasto' && <>
        <Field label="Límite mensual" hint="Te aviso al llegar al 80% y si te pasás. Dejalo vacío para no tener límite.">
          <div className="input-wrap"><span className="prefix">$</span><AmountInput value={f.budget} onChange={set('budget')} placeholder="Sin límite" /></div>
        </Field>
        <div className="card row" style={{ marginBottom: 10 }}><div className="grow"><div className="bold">Vigilar esta categoría</div><div className="small muted">Aviso si gastás bastante más que tu promedio (ej: delivery, juegos).</div></div><Toggle on={!!f.watch} onChange={set('watch')} label="Vigilar" /></div>
        <div className="card row" style={{ marginBottom: 10 }}><div className="grow"><div className="bold">Es gasto de vehículo</div><div className="small muted">Pide elegir auto o moto y kilometraje.</div></div><Toggle on={!!f.vehicle} onChange={set('vehicle')} label="Vehículo" /></div>
        {f.vehicle && <div className="card row" style={{ marginBottom: 10 }}><div className="grow"><div className="bold">Es combustible</div><div className="small muted">Pide litros para calcular el consumo.</div></div><Toggle on={!!f.fuel} onChange={set('fuel')} label="Combustible" /></div>}
      </>}
      {c.id && <div className="card row" style={{ marginBottom: 14 }}><div className="grow"><div className="bold">Archivada</div><div className="small muted">No aparece al cargar, pero se mantiene el historial.</div></div><Toggle on={!!f.archived} onChange={set('archived')} label="Archivada" /></div>}
      <div className="row mt12">
        {c.id && <button className="btn danger" aria-label="Borrar" onClick={async () => {
          if (used) return showToast(`Tiene ${used} movimientos: archivala en lugar de borrarla`, 'error');
          if (await confirm({ title: '¿Borrar categoría?', ok: 'Borrar', danger: true })) { await remove(c.id); onClose(); }
        }}><Trash2 size={18} /></button>}
        <button className="btn primary grow" onClick={async () => {
          if (!f.name.trim()) return showToast('Poné un nombre', 'error');
          const { id, kind, owner_id, private: p, created_at, updated_at, ...rest } = f;
          await save('category', { ...rest, name: f.name.trim(), budget: parseAmount(f.budget) || '' }, { id: c.id });
          showToast('Categoría guardada'); onClose();
        }}>Guardar</button>
      </div>
    </>
  );
}

export function CategoryDetail({ params }) {
  const { catById, movs, rate } = useStore();
  const c = catById[params.id];
  const [mk, setMk] = useState(currentMonth());
  const [edit, setEdit] = useState(false);
  if (!c) return <div className="page"><Topbar title="Categoría" backTo="categorias" /><Empty title="No encontrada" /></div>;
  const mine = movs.filter(m => m.categoryId === c.id);
  const series = Array.from({ length: 12 }, (_, i) => { const k = addMonths(currentMonth(), i - 11); return { label: monthName(k, true), value: sum(monthEntries(mine, k, rate), e => e.ars) }; });
  const nonZero = series.slice(0, 11).filter(s => s.value > 0);
  const avg = nonZero.length ? sum(nonZero, s => s.value) / nonZero.length : 0;
  const entries = monthEntries(mine, mk, rate);
  const total = sum(entries, e => e.ars); const b = Number(c.budget) || 0;
  return (
    <div className="page">
      <Topbar title={`${c.icon} ${c.name}`} backTo={null} right={<button className="icon-btn" aria-label="Editar" onClick={() => setEdit(true)}><Pencil size={18} /></button>} />
      <div className="row" style={{ justifyContent: 'center' }}><MonthNav value={mk} onChange={setMk} light /></div>
      <div className="grid2 mt12">
        <div className="kpi"><div className="k">Este mes</div><div className="v num">{fmtMoney(total)}</div>{b > 0 && <div className="mt8"><Progress value={total / b} height={5} /></div>}</div>
        <div className="kpi"><div className="k">Promedio mensual</div><div className="v num">{fmtMoney(avg)}</div><div className={cls('d num', total > avg ? 'neg' : 'pos')}>{avg ? `${total > avg ? '+' : ''}${Math.round((total / avg - 1) * 100)}% vs. promedio` : ''}</div></div>
      </div>
      <div className="card mt12"><div className="card-title">Últimos 12 meses</div><AreaTrend data={series} name={c.name} color={c.color} /></div>
      <div className="section-title"><h3>Movimientos de {monthName(mk).toLowerCase()}</h3><button onClick={() => go('nuevo', { cat: c.id, tipo: c.type })}>+ Cargar</button></div>
      {entries.length ? <div className="list">{entries.map(e => <MovementRow key={e.m.id} m={e.m} showDate />)}</div> : <div className="card"><Empty emoji={c.icon} title="Nada este mes" /></div>}
      <Sheet open={edit} onClose={() => setEdit(false)} title="Editar categoría">{edit && <CategoryForm c={{ ...c, budget: c.budget ? String(c.budget) : '' }} onClose={() => setEdit(false)} />}</Sheet>
    </div>
  );
}
