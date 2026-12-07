import { addMonths, currentMonth, monthKey, monthDiff, daysInMonth, todayISO, daysUntil, sum, parseISO, fmtMoney } from './util.js';
import { toARS } from './rates.js';
import { nextAdjustment, contractProgress } from './home.js';

// ---------- Movimientos y cuotas ----------
export const isInstallments = (m) => m.type === 'gasto' && Number(m.cuotas) > 1;
export const firstMonthOf = (m) => m.firstInstallment || monthKey(m.date);

// Parte de un movimiento que cae en el mes mk (en su moneda). Devuelve null si no cae.
export function portionInMonth(m, mk) {
  if (isInstallments(m)) {
    const n = Number(m.cuotas); const idx = monthDiff(firstMonthOf(m), mk);
    if (idx < 0 || idx >= n) return null;
    return { amount: Number(m.amount) / n, cuota: idx + 1, of: n };
  }
  return monthKey(m.date) === mk ? { amount: Number(m.amount), cuota: 0, of: 0 } : null;
}

export const movARS = (m, amount, rate) => toARS(amount ?? Number(m.amount), m.currency || 'ARS', m.currency === 'USD' ? (m.rate || rate) : rate);

// Todas las porciones del mes ya convertidas a pesos
export function monthEntries(movs, mk, rate) {
  const out = [];
  for (const m of movs) {
    const p = portionInMonth(m, mk);
    if (p) out.push({ m, ...p, ars: movARS(m, p.amount, rate) });
  }
  return out;
}

export function monthTotals(movs, mk, rate) {
  const e = monthEntries(movs, mk, rate);
  const income = sum(e.filter(x => x.m.type === 'ingreso'), x => x.ars);
  const expense = sum(e.filter(x => x.m.type === 'gasto'), x => x.ars);
  return { income, expense, balance: income - expense, entries: e };
}

export function byCategory(entries, type = 'gasto') {
  const map = {};
  entries.filter(x => x.m.type === type).forEach(x => { map[x.m.categoryId || '_'] = (map[x.m.categoryId || '_'] || 0) + x.ars; });
  return map;
}

export function monthlySeries(movs, months, rate, endMk = currentMonth()) {
  const out = [];
  for (let i = months - 1; i >= 0; i--) {
    const mk = addMonths(endMk, -i);
    const t = monthTotals(movs, mk, rate);
    out.push({ mk, income: t.income, expense: t.expense, balance: t.balance });
  }
  return out;
}

// Financiación en cuotas: total, cuánto de más y tasa efectiva mensual/anual (sistema francés)
export function financing(cash, cuota, n) {
  const total = cuota * n; const extra = total - cash;
  let tem = 0;
  if (extra > 0.5 && cash > 0) {
    let lo = 0, hi = 1;   // bisección: cash = cuota * (1 - (1+i)^-n) / i
    for (let k = 0; k < 80; k++) { const i = (lo + hi) / 2; const pv = cuota * (1 - Math.pow(1 + i, -n)) / i; if (pv > cash) lo = i; else hi = i; }
    tem = (lo + hi) / 2;
  }
  return { cuota, total, extra, pct: cash ? extra / cash * 100 : 0, tem: tem * 100, tea: (Math.pow(1 + tem, 12) - 1) * 100 };
}

// Cuotas pendientes: compromisos futuros por mes
export function installmentPlans(movs) {
  const cm = currentMonth();
  return movs.filter(isInstallments).map(m => {
    const n = Number(m.cuotas); const first = firstMonthOf(m);
    const paid = Math.min(n, Math.max(0, monthDiff(first, cm) + 1));   // cuotas cuyo mes ya llegó (incluye el actual)
    const last = addMonths(first, n - 1);
    return { m, n, first, last, paid, remaining: n - paid, per: Number(m.amount) / n, done: monthDiff(last, cm) > 0 };
  });
}
export function futureCommitments(movs, rate, months = 12) {
  const cm = currentMonth(); const out = [];
  for (let i = 1; i <= months; i++) {
    const mk = addMonths(cm, i);
    const e = monthEntries(movs.filter(isInstallments), mk, rate);
    out.push({ mk, amount: sum(e, x => x.ars) });
  }
  return out;
}

// ---------- Vehículos ----------
export function vehicleStats(v, movs, rate) {
  const vm = movs.filter(m => m.vehicleId === v.id && m.type === 'gasto');
  const kms = vm.map(m => Number(m.km) || 0).filter(Boolean);
  const km = Math.max(Number(v.km) || 0, ...kms, 0);
  const fuel = vm.filter(m => Number(m.litros) > 0 && Number(m.km) > 0).sort((a, b) => a.km - b.km);
  let kmPerL = null, costPerKm = null;
  if (fuel.length >= 2) {
    const dist = fuel[fuel.length - 1].km - fuel[0].km;
    const liters = sum(fuel.slice(1), x => x.litros);        // litros cargados después del primer registro
    const cost = sum(fuel.slice(1), x => movARS(x, null, rate));
    if (dist > 0 && liters > 0) { kmPerL = dist / liters; costPerKm = cost / dist; }
  }
  const total = sum(vm, m => movARS(m, null, rate));
  const thisMonth = sum(monthEntries(vm, currentMonth(), rate), x => x.ars);
  const nextServiceKm = v.serviceEveryKm ? (Number(v.lastServiceKm) || 0) + Number(v.serviceEveryKm) : null;
  return { km, kmPerL, costPerKm, total, thisMonth, count: vm.length, nextServiceKm, kmToService: nextServiceKm ? nextServiceKm - km : null };
}

// ---------- Inversiones ----------
export function investmentValue(inv, today = todayISO()) {
  const amount = Number(inv.amount) || 0;
  if (inv.closed && inv.finalValue != null) return Number(inv.finalValue);
  if (inv.type === 'plazo_fijo' || inv.type === 'remunerada') {
    const tna = Number(inv.tna) || 0;
    const start = inv.date || today;
    let days = Math.max(0, Math.round((parseISO(today) - parseISO(start)) / 86400000));
    if (inv.type === 'plazo_fijo' && inv.days) days = Math.min(days, Number(inv.days));
    return amount * (1 + (tna / 100) * days / 365);
  }
  if (inv.currentValue != null && inv.currentValue !== '') return Number(inv.currentValue);
  if (inv.quantity && inv.currentPrice) return Number(inv.quantity) * Number(inv.currentPrice);
  return amount;
}
export function plazoFijoEnd(inv) {
  if (inv.type !== 'plazo_fijo' || !inv.date || !inv.days) return null;
  const d = parseISO(inv.date); d.setDate(d.getDate() + Number(inv.days));
  return d.toISOString().slice(0, 10);
}
export function plazoFijoFinal(inv) {
  return (Number(inv.amount) || 0) * (1 + (Number(inv.tna) || 0) / 100 * (Number(inv.days) || 0) / 365);
}

// ---------- Vencimientos ----------
export function dueStatus(d) {
  if (!d.active && d.active !== undefined) return 'inactivo';
  const n = daysUntil(d.nextDate);
  if (n < 0) return 'vencido';
  if (n <= (Number(d.remindDays) || 3)) return 'pronto';
  return 'ok';
}

// Marca el vencimiento actual como pagado y pasa al siguiente período
export function advanceDue(d, movementId) {
  const months = { mensual: 1, bimestral: 2, trimestral: 3, semestral: 6, anual: 12, unico: 0 }[d.recurrence || 'mensual'];
  const history = [...(d.history || []), { date: d.nextDate, paidOn: todayISO(), movementId }].slice(-36);
  if (!months) return { ...d, history, active: false };
  const base = parseISO(d.nextDate); const day = Number(d.day) || base.getDate();
  const n = new Date(base.getFullYear(), base.getMonth() + months, 1);
  const last = new Date(n.getFullYear(), n.getMonth() + 1, 0).getDate();
  n.setDate(Math.min(day, last));
  const iso = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
  // "Se repite hasta": pasado ese mes, el vencimiento termina
  if (d.until && iso.slice(0, 7) > d.until) return { ...d, history, active: false };
  return { ...d, history, nextDate: iso, day };
}

// ---------- Avisos ----------
export function computeAlerts({ movs, cats, dues, vehicles, investments, homes = [], rate, catById }) {
  const alerts = [];
  const cm = currentMonth();
  const day = Number(todayISO().slice(8, 10));
  const dim = daysInMonth(cm);
  const cur = byCategory(monthEntries(movs, cm, rate));
  const prev = [1, 2, 3].map(i => byCategory(monthEntries(movs, addMonths(cm, -i), rate)));

  for (const c of cats.filter(c => c.type === 'gasto' && !c.archived)) {
    const spent = cur[c.id] || 0;
    const budget = Number(c.budget) || 0;
    if (budget > 0) {
      const p = spent / budget;
      if (p >= 1) alerts.push({ id: `b100-${c.id}-${cm}`, level: 'critical', icon: c.icon, cat: c.id,
        title: `Te pasaste del límite en ${c.name}`, text: `Llevás ${fmtMoney(spent)} de ${fmtMoney(budget)} (${Math.round(p * 100)}%).`, go: { screen: 'categoria', id: c.id } });
      else if (p >= 0.8) alerts.push({ id: `b80-${c.id}-${cm}`, level: 'warning', icon: c.icon, cat: c.id,
        title: `Cerca del límite en ${c.name}`, text: `Ya usaste el ${Math.round(p * 100)}% (${fmtMoney(spent)} de ${fmtMoney(budget)}).`, go: { screen: 'categoria', id: c.id } });
      if (p >= 0.8) continue;
    }
    const hist = prev.map(p => p[c.id] || 0).filter(v => v > 0);
    if (hist.length < 2 || spent < 5000) continue;
    const avg = sum(hist) / hist.length;
    const projected = spent / day * dim;
    if (spent > avg * 1.1) {
      alerts.push({ id: `avg-${c.id}-${cm}`, level: 'warning', icon: c.icon, cat: c.id,
        title: `Estás gastando mucho en ${c.name.toLowerCase()}`,
        text: `Este mes ya van ${fmtMoney(spent)}, ${Math.round((spent / avg - 1) * 100)}% más que tu promedio (${fmtMoney(avg)}).`, go: { screen: 'categoria', id: c.id } });
    } else if (day >= 7 && projected > avg * 1.35 && (c.watch || projected - avg > 20000)) {
      alerts.push({ id: `proj-${c.id}-${cm}`, level: 'info', icon: c.icon, cat: c.id,
        title: `Ojo con ${c.name.toLowerCase()}`,
        text: `A este ritmo vas a cerrar el mes en ${fmtMoney(projected)}, contra un promedio de ${fmtMoney(avg)}.`, go: { screen: 'categoria', id: c.id } });
    }
  }

  // Balance del mes
  const t = monthTotals(movs, cm, rate);
  if (t.income > 0 && t.expense > t.income) alerts.push({ id: `bal-${cm}`, level: 'critical', icon: '📉',
    title: 'Este mes gastaste más de lo que entró', text: `Gastos ${fmtMoney(t.expense)} contra ingresos ${fmtMoney(t.income)}.`, go: { screen: 'movimientos' } });
  else if (t.income > 0 && t.expense > t.income * 0.9) alerts.push({ id: `bal90-${cm}`, level: 'warning', icon: '⚖️',
    title: 'Se está achicando el margen', text: `Ya gastaste el ${Math.round(t.expense / t.income * 100)}% de los ingresos del mes.`, go: { screen: 'movimientos' } });

  // Vencimientos
  for (const d of dues) {
    if (d.active === false) continue;
    const n = daysUntil(d.nextDate);
    const c = catById[d.categoryId];
    if (n < 0) alerts.push({ id: `due-${d.id}-${d.nextDate}`, level: 'critical', icon: c?.icon || '📅',
      title: `Vencido: ${d.name}`, text: `Venció hace ${-n} día${n === -1 ? '' : 's'}${d.amount ? ` · ${fmtMoney(d.amount, d.currency)}` : ''}.`, go: { screen: 'vencimientos' } });
    else if (n <= (Number(d.remindDays) || 3)) alerts.push({ id: `due-${d.id}-${d.nextDate}`, level: 'warning', icon: c?.icon || '📅',
      title: `${d.name} vence ${n === 0 ? 'hoy' : n === 1 ? 'mañana' : `en ${n} días`}`, text: d.amount ? `Monto: ${fmtMoney(d.amount, d.currency)}` : 'Recordá pagarlo.', go: { screen: 'vencimientos' } });
  }

  // Vehículos
  for (const v of vehicles) {
    const st = vehicleStats(v, movs, rate);
    [['insuranceDue', 'el seguro'], ['vtvDue', 'la VTV'], ['patenteDue', 'la patente']].forEach(([k, label]) => {
      if (!v[k]) return; const n = daysUntil(v[k]);
      if (n < 0) alerts.push({ id: `veh-${v.id}-${k}-${v[k]}`, level: 'critical', icon: v.vtype === 'moto' ? '🏍️' : '🚗',
        title: `${v.name}: venció ${label}`, text: `Venció hace ${-n} días.`, go: { screen: 'vehiculo', id: v.id } });
      else if (n <= 30) alerts.push({ id: `veh-${v.id}-${k}-${v[k]}`, level: n <= 7 ? 'warning' : 'info', icon: v.vtype === 'moto' ? '🏍️' : '🚗',
        title: `${v.name}: ${label} vence ${n === 0 ? 'hoy' : `en ${n} días`}`, text: 'Agendalo para no olvidarte.', go: { screen: 'vehiculo', id: v.id } });
    });
    if (st.kmToService != null && st.kmToService <= 1000) alerts.push({ id: `svc-${v.id}-${st.nextServiceKm}`, level: st.kmToService <= 0 ? 'warning' : 'info', icon: '🔧',
      title: `${v.name}: ${st.kmToService <= 0 ? 'toca hacer el service' : `service en ${Math.round(st.kmToService).toLocaleString('es-AR')} km`}`,
      text: `Próximo service a los ${st.nextServiceKm.toLocaleString('es-AR')} km.`, go: { screen: 'vehiculo', id: v.id } });
  }

  // Plazos fijos
  for (const inv of investments.filter(i => i.type === 'plazo_fijo' && !i.closed)) {
    const end = plazoFijoEnd(inv); if (!end) continue;
    const n = daysUntil(end);
    if (n <= 3) alerts.push({ id: `pf-${inv.id}`, level: 'info', icon: '🏦',
      title: n < 0 ? `Plazo fijo terminado: ${inv.name || 'sin nombre'}` : `Plazo fijo vence ${n === 0 ? 'hoy' : `en ${n} días`}`,
      text: `Cobrás ${fmtMoney(plazoFijoFinal(inv), inv.currency)}. ¿Renovás?`, go: { screen: 'inversion', id: inv.id } });
  }

  // Casa: aumento de alquiler y fin del contrato
  for (const h of homes) {
    const adj = nextAdjustment(h);
    if (adj && adj.days <= 15) alerts.push({ id: `adj-${h.id}-${adj.date}`, level: adj.days <= 5 ? 'warning' : 'info', icon: '📈',
      title: `Aumento del alquiler ${adj.days === 0 ? 'hoy' : `en ${adj.days} días`}`,
      text: `${h.adjustIndex === 'fijo' && h.adjustPct ? `Sube ${h.adjustPct}%` : `Ajusta por ${h.adjustIndex || 'índice'}`}. Cuando sepas el monto nuevo, registralo en Casa.`, go: { screen: 'casa' } });
    const cp = contractProgress(h);
    if (cp && cp.daysLeft <= 90) alerts.push({ id: `end-${h.id}-${h.contractEnd}`, level: cp.daysLeft <= 30 ? 'warning' : 'info', icon: '📄',
      title: cp.daysLeft < 0 ? 'El contrato de alquiler venció' : `El contrato de alquiler termina en ${cp.daysLeft} días`,
      text: 'Es buen momento para hablar la renovación o buscar opciones.', go: { screen: 'casa' } });
  }

  // Cuotas del próximo mes
  const next = futureCommitments(movs, rate, 1)[0];
  if (next.amount > 0) alerts.push({ id: `cuotas-${next.mk}`, level: 'info', icon: '💳',
    title: 'Cuotas del mes que viene', text: `Ya tenés ${fmtMoney(next.amount)} comprometidos en cuotas.`, go: { screen: 'cuotas' } });

  const order = { critical: 0, warning: 1, info: 2, good: 3 };
  return alerts.sort((a, b) => order[a.level] - order[b.level]);
}
