import React, { useState } from 'react';
import { ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, AreaChart, Area } from 'recharts';
import { fmtMoney, monthName } from '../lib/util.js';
import { CountUp } from './ui.jsx';

const axis = { stroke: 'var(--text-3)', fontSize: 11, tickLine: false, axisLine: false };

function Tip({ active, payload, label, labelFmt }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="tt">
      <div className="h">{labelFmt ? labelFmt(label) : label}</div>
      {payload.map(p => (
        <div key={p.dataKey} className="row" style={{ gap: 6 }}>
          <i style={{ width: 8, height: 8, borderRadius: 2, background: p.color || p.fill, display: 'inline-block' }} />
          <span className="muted">{p.name}</span><span className="bold num" style={{ marginLeft: 'auto' }}>{fmtMoney(p.value)}</span>
        </div>
      ))}
    </div>
  );
}

// Dona de gastos por categoría: las 5 principales + "Otros"
export function Donut({ data, total, height = 210, centerLabel = 'Gastado' }) {
  const [active, setActive] = useState(null);
  const top = data.slice(0, 5);
  const rest = data.slice(5).reduce((s, x) => s + x.value, 0);
  const rows = rest > 0 ? [...top, { name: 'Otros', value: rest, color: '#64748b', icon: '📦' }] : top;
  const a = active != null ? rows[active] : null;
  if (!rows.length) return null;
  return (
    <div>
      <div className="donut-wrap" style={{ height }}>
        <ResponsiveContainer>
          <PieChart>
            <Pie data={rows} dataKey="value" nameKey="name" innerRadius="68%" outerRadius="94%" paddingAngle={2} cornerRadius={6} stroke="var(--card)" strokeWidth={2}
              animationDuration={900} onMouseEnter={(_, i) => setActive(i)} onMouseLeave={() => setActive(null)} onClick={(_, i) => setActive(active === i ? null : i)}>
              {rows.map((r, i) => <Cell key={i} fill={r.color} opacity={active == null || active === i ? 1 : 0.35} />)}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="donut-center">
          <div>
            <div className="small muted">{a ? `${a.icon || ''} ${a.name}` : centerLabel}</div>
            <div style={{ fontSize: 22, fontWeight: 800 }}>{a ? <span className="num">{fmtMoney(a.value, 'ARS', { compact: true })}</span> : <CountUp value={total} format={v => fmtMoney(v, 'ARS', { compact: true })} />}</div>
            {a && total > 0 && <div className="small faint num">{Math.round(a.value / total * 100)}%</div>}
          </div>
        </div>
      </div>
      <div className="chart-legend" style={{ justifyContent: 'center' }}>
        {rows.map((r, i) => <span key={i}><i style={{ background: r.color }} />{r.name}</span>)}
      </div>
    </div>
  );
}

// Ingresos vs gastos por mes
export function IncomeExpenseBars({ series, height = 200 }) {
  const data = series.map(s => ({ ...s, label: monthName(s.mk, true) }));
  return (
    <div>
      <div style={{ height }}>
        <ResponsiveContainer>
          <BarChart data={data} barGap={2} barCategoryGap="28%">
            <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="3 4" />
            <XAxis dataKey="label" {...axis} />
            <YAxis {...axis} width={44} tickFormatter={v => fmtMoney(v, 'ARS', { compact: true }).replace('$ ', '')} />
            <Tooltip content={<Tip labelFmt={(l) => data.find(d => d.label === l) ? monthName(data.find(d => d.label === l).mk) : l} />} cursor={{ fill: 'var(--card-2)' }} />
            <Bar dataKey="income" name="Ingresos" fill="#0aac23" radius={[4, 4, 0, 0]} animationDuration={900} />
            <Bar dataKey="expense" name="Gastos" fill="#e76624" radius={[4, 4, 0, 0]} animationDuration={900} animationBegin={150} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="chart-legend"><span><i style={{ background: '#0aac23' }} />Ingresos</span><span><i style={{ background: '#e76624' }} />Gastos</span></div>
    </div>
  );
}

// Área simple (ahorro acumulado, gasto de una categoría, etc.)
export function AreaTrend({ data, dataKey = 'value', name = 'Valor', color = '#338ced', height = 160, labelKey = 'label' }) {
  const id = 'a' + color.slice(1);
  return (
    <div style={{ height }}>
      <ResponsiveContainer>
        <AreaChart data={data} margin={{ left: 0, right: 6, top: 6 }}>
          <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".35" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
          <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="3 4" />
          <XAxis dataKey={labelKey} {...axis} />
          <YAxis {...axis} width={44} tickFormatter={v => fmtMoney(v, 'ARS', { compact: true }).replace('$ ', '')} />
          <Tooltip content={<Tip />} cursor={{ stroke: 'var(--text-3)', strokeDasharray: '3 3' }} />
          <Area type="monotone" dataKey={dataKey} name={name} stroke={color} strokeWidth={2} fill={`url(#${id})`} animationDuration={1000} activeDot={{ r: 5, stroke: 'var(--card)', strokeWidth: 2 }} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SimpleBars({ data, color = '#338ced', name = 'Monto', height = 160 }) {
  return (
    <div style={{ height }}>
      <ResponsiveContainer>
        <BarChart data={data}>
          <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="3 4" />
          <XAxis dataKey="label" {...axis} />
          <YAxis {...axis} width={44} tickFormatter={v => fmtMoney(v, 'ARS', { compact: true }).replace('$ ', '')} />
          <Tooltip content={<Tip />} cursor={{ fill: 'var(--card-2)' }} />
          <Bar dataKey="value" name={name} fill={color} radius={[4, 4, 0, 0]} animationDuration={900} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
