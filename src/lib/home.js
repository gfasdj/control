// Sección Casa: categorías de la vivienda, contrato de alquiler y cálculos
import { addMonths, monthKey, todayISO, parseISO, daysUntil, sum } from './util.js';
import { monthEntries } from './analytics.js';

// Grupos de la casa
export const HOME_GROUPS = [
  { id: 'alquiler', label: 'Alquiler', icon: '🏠', color: '#00a888' },
  { id: 'expensas', label: 'Expensas', icon: '🏢', color: '#338ced' },
  { id: 'servicios', label: 'Servicios', icon: '💡', color: '#d28e05' },
  { id: 'extras', label: 'Arreglos y extras', icon: '🛠️', color: '#9887ef' },
];
export const homeGroup = (id) => HOME_GROUPS.find(g => g.id === id);

// Categorías que tiene que haber para la casa (se crean solas si faltan)
export const HOME_CATS = [
  { name: 'Alquiler', icon: '🏠', color: '#00a888', homeGroup: 'alquiler', group: 'Vivienda' },
  { name: 'Expensas', icon: '🏢', color: '#14b8a6', homeGroup: 'expensas', group: 'Vivienda', expensas: 'ordinarias' },
  { name: 'Expensas extraordinarias', icon: '🏗️', color: '#0ea5e9', homeGroup: 'expensas', group: 'Vivienda', expensas: 'extraordinarias' },
  { name: 'Luz', icon: '💡', color: '#f59e0b', homeGroup: 'servicios', group: 'Servicios' },
  { name: 'Gas', icon: '🔥', color: '#eb6263', homeGroup: 'servicios', group: 'Servicios' },
  { name: 'Agua', icon: '💧', color: '#38bdf8', homeGroup: 'servicios', group: 'Servicios' },
  { name: 'Internet y telefonía', icon: '📶', color: '#6366f1', homeGroup: 'servicios', group: 'Servicios' },
  { name: 'ABL e impuestos de la casa', icon: '🧾', color: '#71717a', homeGroup: 'servicios', group: 'Servicios' },
  { name: 'Arreglos y mantenimiento', icon: '🛠️', color: '#9887ef', homeGroup: 'extras', group: 'Vivienda' },
  { name: 'Depósito, comisiones y mudanza', icon: '📦', color: '#a16207', homeGroup: 'extras', group: 'Vivienda' },
  { name: 'Muebles y mejoras de la casa', icon: '🛋️', color: '#e24d8b', homeGroup: 'extras', group: 'Vivienda' },
];

export const ADJUST_INDEX = [
  { id: 'ICL', label: 'ICL (índice de contratos de locación)' },
  { id: 'IPC', label: 'IPC (inflación)' },
  { id: 'CasaPropia', label: 'Casa Propia' },
  { id: 'fijo', label: 'Porcentaje fijo' },
  { id: 'acuerdo', label: 'Lo acuerdan las partes' },
];

const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();

// Busca una categoría existente que corresponda a una de la casa
export function matchHomeCat(cats, def) {
  return cats.find(c => c.type === 'gasto' && norm(c.name) === norm(def.name));
}

// Categorías de la casa del hogar (por la marca homeGroup)
export const homeCats = (cats) => cats.filter(c => c.type === 'gasto' && c.homeGroup && !c.archived);

const isoOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const plusMonths = (iso, n) => { const d = parseISO(iso); const day = d.getDate(); const r = new Date(d.getFullYear(), d.getMonth() + n, 1); r.setDate(Math.min(day, new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate())); return isoOf(r); };

// Próximo aumento del alquiler según inicio del contrato y cada cuántos meses ajusta
export function nextAdjustment(home, today = todayISO()) {
  const every = Number(home?.adjustEvery) || 0;
  if (!home?.contractStart || !every) return null;
  let k = 1, d = plusMonths(home.contractStart, every);
  while (d <= today && k < 200) { k++; d = plusMonths(home.contractStart, every * k); }
  if (home.contractEnd && d >= home.contractEnd) return null;
  return { date: d, number: k, days: daysUntil(d) };
}

export function contractProgress(home) {
  if (!home?.contractStart || !home?.contractEnd) return null;
  const a = parseISO(home.contractStart), b = parseISO(home.contractEnd), t = parseISO(todayISO());
  const p = Math.max(0, Math.min(1, (t - a) / (b - a || 1)));
  const monthsLeft = Math.max(0, Math.round((b - t) / (86400000 * 30.44)));
  return { p, monthsLeft, daysLeft: daysUntil(home.contractEnd) };
}

// Costo de la casa en un mes, por grupo y por categoría (en pesos)
export function homeMonth(movs, cats, mk, rate) {
  const hc = homeCats(cats); const ids = new Set(hc.map(c => c.id));
  const entries = monthEntries(movs.filter(m => m.type === 'gasto' && ids.has(m.categoryId)), mk, rate);
  const byGroup = Object.fromEntries(HOME_GROUPS.map(g => [g.id, 0]));
  const byCat = {};
  for (const e of entries) {
    const c = hc.find(x => x.id === e.m.categoryId);
    byGroup[c.homeGroup] = (byGroup[c.homeGroup] || 0) + e.ars;
    byCat[c.id] = (byCat[c.id] || 0) + e.ars;
  }
  return { total: sum(entries, e => e.ars), byGroup, byCat, entries };
}

export function homeSeries(movs, cats, months, rate, end = monthKey(todayISO())) {
  return Array.from({ length: months }, (_, i) => {
    const mk = addMonths(end, i - (months - 1));
    return { mk, ...homeMonth(movs, cats, mk, rate) };
  });
}

// ---------- Alquiler mes a mes ----------
// Campos nuevos del alquiler: closeDay (día de cierre), dueDay (día de vencimiento),
// repeatUntil ('' = sin fin, o 'YYYY-MM'), askEachMonth (consultar si el monto se mantiene),
// monthAmounts { 'YYYY-MM': monto confirmado para ese mes }
const dayIn = (mk, day) => { const [y, m] = mk.split('-').map(Number); const last = new Date(y, m, 0).getDate(); return `${mk}-${String(Math.min(Number(day) || 1, last)).padStart(2, '0')}`; };
export const rentDueDay = (home) => Number(home?.dueDay || home?.payDay) || 10;
export const rentCloseDay = (home) => Number(home?.closeDay) || 1;
export function rentDates(home, mk) {
  const due = dayIn(mk, rentDueDay(home));
  // Si el cierre es posterior al vencimiento, el cierre es del mes anterior
  const close = rentCloseDay(home) > rentDueDay(home) ? dayIn(addMonths(mk, -1), rentCloseDay(home)) : dayIn(mk, rentCloseDay(home));
  return { close, due };
}
export const rentStartMonth = (home) => (home?.rentStart || home?.contractStart || '').slice(0, 7);
export function rentActive(home, mk) {
  if (!home) return false;
  const s = rentStartMonth(home);
  if (s && mk < s) return false;
  if (home.repeatUntil && mk > home.repeatUntil) return false;
  return true;
}
// Monto del mes: el confirmado para ese mes, o el último confirmado antes, o el monto base
export function rentForMonth(home, mk) {
  const ma = home?.monthAmounts || {};
  if (ma[mk] != null) return { amount: Number(ma[mk]), confirmed: true };
  const prev = Object.keys(ma).filter(k => k < mk).sort().pop();
  return { amount: prev ? Number(ma[prev]) : Number(home?.rentAmount) || 0, confirmed: false };
}
export function monthsLeft(home, mk) {
  if (!home?.repeatUntil) return null;
  const [a, b] = [mk, home.repeatUntil].map(k => k.split('-').map(Number));
  return (b[0] - a[0]) * 12 + (b[1] - a[1]);
}
