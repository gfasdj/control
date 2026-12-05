import React, { useMemo, useState } from 'react';
import { Search, Lock } from 'lucide-react';
import { useStore } from '../store.jsx';
import { Topbar, MonthNav, Empty, Ico } from '../components/ui.jsx';
import { Avatar } from '../components/Avatar.jsx';
import { monthEntries } from '../lib/analytics.js';
import { currentMonth, fmtMoney, groupBy, sum, parseISO, monthKey, cls } from '../lib/util.js';
import { go } from '../router.js';

const dayLabel = (iso) => parseISO(iso).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });

export default function Movements({ params }) {
  const { movs, cats, catById, members, memberById, rate, vehicles } = useStore();
  const [mk, setMk] = useState(params.mes || currentMonth());
  const [type, setType] = useState(params.tipo || 'todos');
  const [cat, setCat] = useState(params.cat || '');
  const [who, setWho] = useState('');
  const [q, setQ] = useState('');

  const entries = useMemo(() => {
    let e = monthEntries(movs, mk, rate);
    if (type !== 'todos') e = e.filter(x => x.m.type === type);
    if (cat) e = e.filter(x => x.m.categoryId === cat);
    if (who) e = e.filter(x => x.m.userId === who);
    if (q.trim()) {
      const t = q.trim().toLowerCase();
      e = e.filter(x => (x.m.note || '').toLowerCase().includes(t) || (catById[x.m.categoryId]?.name || '').toLowerCase().includes(t));
    }
    return e.sort((a, b) => (b.m.date || '').localeCompare(a.m.date || ''));
  }, [movs, mk, rate, type, cat, who, q, catById]);

  const inMonth = entries.filter(e => monthKey(e.m.date) === mk);
  const oldCuotas = entries.filter(e => monthKey(e.m.date) !== mk);
  const groups = groupBy(inMonth, e => e.m.date);
  const income = sum(entries.filter(e => e.m.type === 'ingreso'), e => e.ars);
  const expense = sum(entries.filter(e => e.m.type === 'gasto'), e => e.ars);
  const usedCats = [...new Set(monthEntries(movs, mk, rate).map(e => e.m.categoryId))].map(id => catById[id]).filter(Boolean);

  return (
    <div className="page">
      <Topbar title="Movimientos" right={<MonthNav value={mk} onChange={setMk} light />} />

      <div className="grid2">
        <div className="kpi"><div className="k">Ingresos</div><div className="v pos num">{fmtMoney(income)}</div></div>
        <div className="kpi"><div className="k">Gastos</div><div className="v neg num">{fmtMoney(expense)}</div></div>
      </div>

      <div className="input-wrap mt12">
        <Search size={18} className="prefix" />
        <input className="input" placeholder="Buscar" value={q} onChange={e => setQ(e.target.value)} aria-label="Buscar movimientos" />
      </div>
      <div className="chips mt12">
        {[['todos', 'Todos'], ['gasto', 'Gastos'], ['ingreso', 'Ingresos']].map(([v, l]) => <button key={v} className={cls('chip', type === v && 'on')} onClick={() => setType(v)}>{l}</button>)}
        {members.length > 1 && members.map(m => (
          <button key={m.user_id} className={cls('chip', who === m.user_id && 'on')} onClick={() => setWho(who === m.user_id ? '' : m.user_id)}>
            <Avatar avatar={m.profile?.avatar} name={m.profile?.name} color={m.profile?.color} size={20} />{m.profile?.name}
          </button>
        ))}
      </div>
      {usedCats.length > 1 && (
        <div className="chips mt8">
          {usedCats.map(c => <button key={c.id} className={cls('chip', cat === c.id && 'on')} onClick={() => setCat(cat === c.id ? '' : c.id)}>{c.icon} {c.name}</button>)}
        </div>
      )}

      {!entries.length && <div className="card mt16"><Empty emoji="🧾" title="No hay movimientos" text="Probá con otro mes o filtro, o cargá uno con el botón +." /></div>}

      {Object.entries(groups).map(([date, list]) => (
        <div key={date}>
          <div className="day-head"><span>{dayLabel(date)}</span><span className="num">{fmtMoney(sum(list, e => e.m.type === 'ingreso' ? e.ars : -e.ars), 'ARS', { sign: true })}</span></div>
          <div className="list">{list.map(e => <EntryRow key={e.m.id} e={e} />)}</div>
        </div>
      ))}

      {oldCuotas.length > 0 && (
        <div>
          <div className="day-head"><span>Cuotas de compras anteriores</span><span className="num">−{fmtMoney(sum(oldCuotas, e => e.ars)).replace('−', '')}</span></div>
          <div className="list">{oldCuotas.map(e => <EntryRow key={e.m.id} e={e} />)}</div>
        </div>
      )}
    </div>
  );
}

function EntryRow({ e }) {
  const { catById, memberById, members, vehicles } = useStore();
  const m = e.m; const c = catById[m.categoryId]; const who = memberById[m.userId];
  const v = m.vehicleId && vehicles.find(x => x.id === m.vehicleId);
  return (
    <button className="item" onClick={() => go('nuevo', { id: m.id })}>
      <div style={{ position: 'relative' }}>
        <Ico icon={c?.icon || '❔'} color={c?.color} />
        {members.length > 1 && who && <div style={{ position: 'absolute', right: -4, bottom: -4 }}><Avatar avatar={who.avatar} name={who.name} color={who.color} size={18} /></div>}
      </div>
      <div className="grow" style={{ minWidth: 0 }}>
        <div className="t ellipsis">{m.note || c?.name || 'Movimiento'}</div>
        <div className="s row" style={{ gap: 6, flexWrap: 'wrap' }}>
          {m.note && m.note !== c?.name && <span>{c?.name}</span>}
          {e.of > 0 && <span className="tag cuota">cuota {e.cuota}/{e.of}</span>}
          {m.private && <span className="tag lock"><Lock size={10} /> privado</span>}
          {v && <span className="tag">{v.vtype === 'moto' ? '🏍️' : '🚗'} {v.name}</span>}
          {m.attachments?.length > 0 && <span className="tag">📎 {m.attachments.length}</span>}
        </div>
      </div>
      <div className="amt num" style={{ color: m.type === 'ingreso' ? 'var(--income)' : 'var(--text)' }}>
        {m.type === 'ingreso' ? '+' : '−'}{fmtMoney(e.amount, m.currency).replace('−', '')}
      </div>
    </button>
  );
}
