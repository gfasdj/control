import React, { useMemo, useState } from 'react';
import { Bell, TrendingUp, TrendingDown, ChevronRight, Lock } from 'lucide-react';
import { useStore } from '../store.jsx';
import { CountUp, MonthNav, Progress, Ico, Seg, Empty, levelLabel } from '../components/ui.jsx';
import { Avatar } from '../components/Avatar.jsx';
import { Donut, IncomeExpenseBars, AreaTrend, SimpleBars } from '../components/charts.jsx';
import { monthTotals, byCategory, monthlySeries, futureCommitments, investmentValue, vehicleStats, installmentPlans } from '../lib/analytics.js';
import { toARS } from '../lib/rates.js';
import { currentMonth, fmtMoney, monthName, relDay, sum, daysUntil, cls } from '../lib/util.js';
import { investType, DOLAR_TYPES } from '../lib/defaults.js';
import { InviteSheet } from '../components/Invite.jsx';
import { UserPlus } from 'lucide-react';
import { HomeCostCard } from './Casa.jsx';
import { go } from '../router.js';

export function AlertCard({ a, onDismiss }) {
  return (
    <div className={cls('alert', a.level)} role="button" onClick={() => a.go && go(a.go.screen, a.go.id ? { id: a.go.id } : {})}>
      <div className="lvl" />
      <div style={{ fontSize: 22 }}>{a.icon}</div>
      <div className="grow">
        <div className="badge-lvl">{levelLabel[a.level]}</div>
        <div className="at">{a.title}</div>
        <div className="ax">{a.text}</div>
      </div>
      {onDismiss && <button className="faint" aria-label="Descartar aviso" onClick={(e) => { e.stopPropagation(); onDismiss(a.id); }} style={{ fontSize: 18, padding: 2 }}>×</button>}
    </div>
  );
}

export default function Dashboard() {
  const s = useStore();
  const { profile, household, members, movs, cats, catById, alerts, dues, investments, assets, vehicles, goals, rate, rates, settings, updateSettings, dismissAlert, scope, user } = s;
  const [mk, setMk] = useState(currentMonth());
  const [inviteOpen, setInviteOpen] = useState(false);
  const mode = settings.dashboard || 'resumido';

  const t = useMemo(() => monthTotals(movs, mk, rate), [movs, mk, rate]);
  const catData = useMemo(() => {
    const m = byCategory(t.entries);
    return Object.entries(m).map(([id, value]) => ({ id, value, name: catById[id]?.name || 'Sin categoría', color: catById[id]?.color || '#64748b', icon: catById[id]?.icon })).sort((a, b) => b.value - a.value);
  }, [t, catById]);
  const series = useMemo(() => monthlySeries(movs, 6, rate, mk), [movs, rate, mk]);
  const invTotal = sum(investments.filter(i => !i.closed), i => toARS(investmentValue(i), i.currency, rate));
  const assetTotal = sum(assets, a => toARS(Number(a.value) || 0, a.currency || 'ARS', rate));
  const vehTotal = sum(vehicles, v => toARS(Number(v.value) || 0, v.valueCurrency || 'ARS', rate));
  const netWorth = invTotal + assetTotal + vehTotal;
  const upcoming = dues.filter(d => d.active !== false).slice(0, 4);
  const savingsRate = t.income > 0 ? (t.balance / t.income) : null;
  const dolarLabel = settings.manualRate ? 'manual' : (DOLAR_TYPES.find(d => d.id === (settings.dolarType || 'blue'))?.label);
  const greeting = (() => { const h = new Date().getHours(); return h < 13 ? 'Buen día' : h < 20 ? 'Buenas tardes' : 'Buenas noches'; })();
  const hasData = movs.length > 0;

  return (
    <div className="page wide">
      <div className="topbar">
        <button onClick={() => go('perfil')} aria-label="Mi perfil"><Avatar avatar={profile?.avatar} name={profile?.name} color={profile?.color} size={44} ring /></button>
        <div className="grow">
          <div className="sub">{greeting},</div>
          <h1 className="ellipsis" style={{ fontSize: 20 }}>{profile?.name}</h1>
        </div>
        {members.length > 1
          ? <button className="avatar-stack" onClick={() => go('hogar')} aria-label="Hogar">{members.slice(0, 3).map(m => <Avatar key={m.user_id} avatar={m.profile?.avatar} name={m.profile?.name} color={m.profile?.color} size={28} />)}</button>
          : <button className="icon-btn" onClick={() => setInviteOpen(true)} aria-label="Invitar a mi hogar" title="Invitar a mi hogar"><UserPlus size={19} /></button>}
        <button className="icon-btn" onClick={() => go('avisos')} aria-label="Avisos"><Bell size={20} />{alerts.length > 0 && <span className="badge">{alerts.length}</span>}</button>
      </div>

      <div className="hero">
        <div className="orb" />
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <div className="label">{household?.name} · {scope === 'yo' ? 'solo lo mío' : 'todo el hogar'}</div>
          <MonthNav value={mk} onChange={setMk} />
        </div>
        <div className="label mt12">Balance del mes</div>
        <div className="big"><CountUp value={t.balance} format={(v) => fmtMoney(v, 'ARS', { sign: true })} /></div>
        <div className="usd num">≈ {fmtMoney(t.balance / rate, 'USD', { sign: true })} · dólar {dolarLabel} {fmtMoney(rate)}</div>
        <div className="hero-split">
          <div><div className="k"><TrendingUp size={14} /> Ingresos</div><div className="v"><CountUp value={t.income} /></div></div>
          <div><div className="k"><TrendingDown size={14} /> Gastos</div><div className="v"><CountUp value={t.expense} /></div></div>
        </div>
        {hasData && <div className="hero-chart"><div className="label">Últimos 6 meses</div><IncomeExpenseBars series={series} height={190} /></div>}
      </div>

      <div className="row mt16">
        <Seg className="sm grow" options={[{ value: 'resumido', label: 'Resumido' }, { value: 'completo', label: 'Completo' }]} value={mode} onChange={(v) => updateSettings({ dashboard: v })} />
        <Seg className="sm" options={[{ value: 'hogar', label: 'Hogar' }, { value: 'yo', label: 'Yo' }]} value={scope} onChange={(v) => updateSettings({ scope: v })} />
      </div>

      {alerts.length > 0 && (
        <div className="alerts-row">
          {alerts.slice(0, 5).map(a => <AlertCard key={a.id} a={a} onDismiss={dismissAlert} />)}
        </div>
      )}

      {members.length === 1 && (
        <div className="card row mt16 invite-card" style={{ gap: 14 }}>
          <div style={{ fontSize: 30 }}>👫</div>
          <div className="grow">
            <div className="bold">Sumá a tu pareja o familia</div>
            <div className="small muted">Mandale una invitación por WhatsApp y llevan juntos los gastos e ingresos de {household?.name}.</div>
          </div>
          <button className="btn primary sm" onClick={() => setInviteOpen(true)}><UserPlus size={16} /> Invitar</button>
        </div>
      )}
      <InviteSheet open={inviteOpen} onClose={() => setInviteOpen(false)} />

      {!hasData && (
        <div className="card mt16">
          <Empty emoji="👋" title="Empezá cargando tu primer movimiento" text="Tocá Cargar (el botón +) para sumar un ingreso o un gasto. Con unos días de datos, el tablero se llena solo."
            action={<button className="btn primary" onClick={() => go('nuevo', { tipo: 'ingreso' })}>Cargar un ingreso</button>} />
        </div>
      )}

      <div className="stagger dash-grid">
        {catData.length > 0 && (
          <div>
            <div className="section-title"><h3>Gastos por categoría</h3><button onClick={() => go('movimientos', { mes: mk, tipo: 'gasto' })}>Ver todo</button></div>
            <div className="card">
              <Donut data={catData} total={t.expense} />
              <div className="divider" />
              {catData.slice(0, mode === 'completo' ? 8 : 4).map(c => {
                const cat = catById[c.id]; const budget = Number(cat?.budget) || 0;
                return (
                  <button key={c.id} className="item" style={{ padding: '9px 0' }} onClick={() => cat && go('categoria', { id: c.id })}>
                    <Ico icon={c.icon || '📦'} color={c.color} size="sm" />
                    <div className="grow">
                      <div className="row" style={{ justifyContent: 'space-between' }}><span className="t">{c.name}</span><span className="bold num">{fmtMoney(c.value)}</span></div>
                      {budget > 0 ? <div className="mt8"><Progress value={c.value / budget} /><div className="tiny faint mt8 num">{Math.round(c.value / budget * 100)}% de {fmtMoney(budget)}</div></div>
                        : <div className="tiny faint num">{Math.round(c.value / (t.expense || 1) * 100)}% del total</div>}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <HomeCostCard mk={mk} />

        <div>
          <div className="section-title"><h3>Patrimonio</h3><button onClick={() => go('patrimonio')}>Detalle</button></div>
          <button className="card" style={{ width: '100%', textAlign: 'left' }} onClick={() => go('patrimonio')}>
            <div className="card-title">Total estimado</div>
            <div style={{ fontSize: 26, fontWeight: 800 }}><CountUp value={netWorth} /></div>
            <div className="small muted num">≈ {fmtMoney(netWorth / rate, 'USD')}</div>
            <div className="grid3 mt12">
              <div><div className="tiny muted">Inversiones</div><div className="bold small num">{fmtMoney(invTotal, 'ARS', { compact: true })}</div></div>
              <div><div className="tiny muted">Bienes</div><div className="bold small num">{fmtMoney(assetTotal, 'ARS', { compact: true })}</div></div>
              <div><div className="tiny muted">Vehículos</div><div className="bold small num">{fmtMoney(vehTotal, 'ARS', { compact: true })}</div></div>
            </div>
          </button>
        </div>

        {upcoming.length > 0 && (
          <div>
            <div className="section-title"><h3>Próximos vencimientos</h3><button onClick={() => go('vencimientos')}>Ver todos</button></div>
            <div className="list">
              {upcoming.map(d => {
                const c = catById[d.categoryId]; const n = daysUntil(d.nextDate);
                return (
                  <button key={d.id} className="item" onClick={() => go('vencimientos')}>
                    <Ico icon={c?.icon || '📅'} color={c?.color} size="sm" />
                    <div className="grow"><div className="t">{d.name}</div><div className={cls('s', n < 0 ? 'status-crit' : n <= (Number(d.remindDays) || 3) ? 'status-warn' : '')}>{n < 0 ? `Vencido ${relDay(d.nextDate)}` : `Vence ${relDay(d.nextDate)}`}</div></div>
                    {d.amount ? <div className="amt num">{fmtMoney(d.amount, d.currency)}</div> : <ChevronRight size={18} className="faint" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {mode === 'completo' && <FullDashboard {...{ series, movs, rate, t, savingsRate, members, investments, vehicles, goals, catById, mk, user }} />}

        {mode === 'resumido' && hasData && (
          <div>
            <div className="section-title"><h3>Últimos 6 meses</h3></div>
            <div className="card"><IncomeExpenseBars series={series} height={170} /></div>
          </div>
        )}

        {hasData && (
          <div>
            <div className="section-title"><h3>Últimos movimientos</h3><button onClick={() => go('movimientos')}>Ver todos</button></div>
            <div className="list">{movs.slice(0, mode === 'completo' ? 8 : 5).map(m => <MovementRow key={m.id} m={m} />)}</div>
          </div>
        )}
      </div>
    </div>
  );
}

function FullDashboard({ series, movs, rate, t, savingsRate, members, investments, vehicles, goals, catById, mk }) {
  const { memberById, rate: r } = useStore();
  let acc = 0;
  const savings = series.map(s => { acc += s.balance; return { label: monthName(s.mk, true), value: acc }; });
  const future = futureCommitments(movs, rate, 6).map(f => ({ label: monthName(f.mk, true), value: f.amount }));
  const plans = installmentPlans(movs).filter(p => !p.done);
  const byMember = members.map(m => {
    const mine = t.entries.filter(e => e.m.userId === m.user_id);
    return { m, income: sum(mine.filter(e => e.m.type === 'ingreso'), e => e.ars), expense: sum(mine.filter(e => e.m.type === 'gasto'), e => e.ars) };
  });
  const totalIncome = sum(byMember, x => x.income) || 1;
  const invByType = Object.values(investments.filter(i => !i.closed).reduce((m, i) => {
    const ty = investType(i.type); const v = toARS(investmentValue(i), i.currency, rate);
    m[ty.id] = m[ty.id] || { name: ty.label, value: 0, color: ty.color, icon: ty.icon }; m[ty.id].value += v; return m;
  }, {})).sort((a, b) => b.value - a.value);
  const invTotal = sum(invByType, x => x.value);
  const prevExpense = series[series.length - 2]?.expense || 0;
  const diff = prevExpense ? (t.expense - prevExpense) / prevExpense : null;

  return (
    <>
      <div className="span-all">
        <div className="section-title"><h3>Indicadores del mes</h3></div>
        <div className="grid2 kpis">
          <div className="kpi"><div className="k">💰 Tasa de ahorro</div><div className="v num">{savingsRate == null ? '—' : `${Math.round(savingsRate * 100)}%`}</div><div className="d muted">de lo que entró</div></div>
          <div className="kpi"><div className="k">📊 Vs. mes anterior</div><div className={cls('v num', diff > 0 ? 'neg' : 'pos')}>{diff == null ? '—' : `${diff > 0 ? '+' : ''}${Math.round(diff * 100)}%`}</div><div className="d muted">en gastos</div></div>
          <div className="kpi"><div className="k">💳 Cuotas activas</div><div className="v num">{plans.length}</div><div className="d muted num">{fmtMoney(future[0]?.value || 0, 'ARS', { compact: true })} el mes que viene</div></div>
          <div className="kpi"><div className="k">📅 Gasto diario</div><div className="v num">{fmtMoney(t.expense / (mk === currentMonth() ? new Date().getDate() : 30), 'ARS', { compact: true })}</div><div className="d muted">promedio</div></div>
        </div>
      </div>

      <div>
        <div className="section-title"><h3>Ingresos vs. gastos</h3></div>
        <div className="card"><IncomeExpenseBars series={series} /></div>
      </div>

      <div>
        <div className="section-title"><h3>Ahorro acumulado (6 meses)</h3></div>
        <div className="card"><AreaTrend data={savings} name="Ahorro" color="#2dd4a7" /></div>
      </div>

      {members.length > 1 && (
        <div>
          <div className="section-title"><h3>Aportes del hogar</h3></div>
          <div className="card">
            {byMember.map(({ m, income, expense }) => (
              <div key={m.user_id} className="row" style={{ padding: '8px 0' }}>
                <Avatar avatar={m.profile?.avatar} name={m.profile?.name} color={m.profile?.color} size={36} />
                <div className="grow">
                  <div className="row" style={{ justifyContent: 'space-between' }}><span className="bold">{m.profile?.name}</span><span className="small num pos">{fmtMoney(income)}</span></div>
                  <div className="progress mt8" style={{ height: 6 }}><div style={{ width: `${income / totalIncome * 100}%`, background: m.profile?.color || 'var(--accent)' }} /></div>
                  <div className="tiny faint mt8 num">{Math.round(income / totalIncome * 100)}% de los ingresos · cargó {fmtMoney(expense)} en gastos</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {future.some(f => f.value > 0) && (
        <div>
          <div className="section-title"><h3>Cuotas que vienen</h3><button onClick={() => go('cuotas')}>Ver cuotas</button></div>
          <div className="card"><SimpleBars data={future} color="#338ced" name="Cuotas" /></div>
        </div>
      )}

      {invByType.length > 0 && (
        <div>
          <div className="section-title"><h3>Inversiones</h3><button onClick={() => go('patrimonio', { tab: 'inversiones' })}>Ver</button></div>
          <div className="card"><Donut data={invByType} total={invTotal} centerLabel="Invertido" height={190} /></div>
        </div>
      )}

      {goals.length > 0 && (
        <div>
          <div className="section-title"><h3>Metas de ahorro</h3></div>
          <div className="card">
            {goals.map(g => {
              const saved = goalSaved(g, investments, r);
              const target = Number(g.target) || 1;
              return (
                <div key={g.id} style={{ padding: '8px 0' }}>
                  <div className="row" style={{ justifyContent: 'space-between' }}><span className="bold">{g.icon || '🎯'} {g.name}</span><span className="small num">{Math.round(saved / target * 100)}%</span></div>
                  <div className="mt8"><Progress value={Math.min(saved / target, 0.999)} color={g.color || 'var(--accent)'} /></div>
                  <div className="tiny faint mt8 num">{fmtMoney(saved, g.currency)} de {fmtMoney(target, g.currency)}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {vehicles.length > 0 && (
        <div>
          <div className="section-title"><h3>Vehículos este mes</h3></div>
          <div className="list">
            {vehicles.map(v => {
              const st = vehicleStats(v, movs, rate);
              return (
                <button key={v.id} className="item" onClick={() => go('vehiculo', { id: v.id })}>
                  <div className="ico" style={{ background: `${v.color || '#338ced'}26` }}>{v.vtype === 'moto' ? '🏍️' : '🚗'}</div>
                  <div className="grow"><div className="t">{v.name}</div><div className="s num">{st.kmPerL ? `${st.kmPerL.toFixed(1)} km/l · ` : ''}{st.km ? `${st.km.toLocaleString('es-AR')} km` : 'Sin km cargados'}</div></div>
                  <div className="amt num">{fmtMoney(st.thisMonth)}</div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}

export function goalSaved(g, investments, rate) {
  const linked = investments.filter(i => i.goalId === g.id && !i.closed);
  const fromInv = sum(linked, i => {
    const v = investmentValue(i);
    if (g.currency === 'USD') return i.currency === 'USD' ? v : v / rate;
    return toARS(v, i.currency, rate);
  });
  return fromInv + (Number(g.saved) || 0);
}

export function MovementRow({ m, showDate }) {
  const { catById, memberById, members, vehicles } = useStore();
  const c = catById[m.categoryId];
  const who = memberById[m.userId];
  const cuotas = Number(m.cuotas) > 1;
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
          <span>{m.note && m.note !== c?.name ? c?.name : ''}{showDate ? `${m.note && m.note !== c?.name ? ' · ' : ''}${relDay(m.date)}` : ''}</span>
          {cuotas && <span className="tag cuota">{m.cuotas} cuotas</span>}
          {m.private && <span className="tag lock"><Lock size={10} /> privado</span>}
          {v && <span className="tag">{v.vtype === 'moto' ? '🏍️' : '🚗'} {v.name}</span>}
          {m.attachments?.length > 0 && <span className="tag">📎 {m.attachments.length}</span>}
        </div>
      </div>
      <div className="amt num" style={{ color: m.type === 'ingreso' ? 'var(--income)' : 'var(--text)' }}>
        {m.type === 'ingreso' ? '+' : '−'}{fmtMoney(cuotas ? m.amount / m.cuotas : m.amount, m.currency).replace('−', '')}
        {cuotas && <div className="tiny faint" style={{ fontWeight: 600 }}>por mes</div>}
      </div>
    </button>
  );
}
