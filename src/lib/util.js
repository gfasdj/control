export const uid = () =>
  (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = (Math.random() * 16) | 0; return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  }));

export const todayISO = () => {
  const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
};
export const monthKey = (iso) => (iso || todayISO()).slice(0, 7);          // "2026-12"
export const currentMonth = () => monthKey(todayISO());
export const addMonths = (mk, n) => {
  const [y, m] = mk.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};
export const monthDiff = (a, b) => {   // b - a en meses
  const [ya, ma] = a.split('-').map(Number); const [yb, mb] = b.split('-').map(Number);
  return (yb - ya) * 12 + (mb - ma);
};
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const monthName = (mk, short = false) => {
  const [y, m] = mk.split('-').map(Number);
  const n = MESES[m - 1];
  return short ? n.slice(0, 3) : `${n[0].toUpperCase()}${n.slice(1)} ${y}`;
};
export const daysInMonth = (mk) => { const [y, m] = mk.split('-').map(Number); return new Date(y, m, 0).getDate(); };
export const parseISO = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
export const daysUntil = (iso) => {
  const t = parseISO(todayISO()); const d = parseISO(iso);
  return Math.round((d - t) / 86400000);
};
export const fmtDate = (iso, opts = {}) => {
  if (!iso) return '';
  const d = parseISO(iso);
  return d.toLocaleDateString('es-AR', { day: 'numeric', month: 'short', ...(opts.year ? { year: 'numeric' } : {}) });
};
export const relDay = (iso) => {
  const n = daysUntil(iso);
  if (n === 0) return 'hoy';
  if (n === 1) return 'mañana';
  if (n === -1) return 'ayer';
  if (n > 1 && n < 7) return `en ${n} días`;
  if (n < -1 && n > -7) return `hace ${-n} días`;
  return fmtDate(iso, { year: Math.abs(n) > 300 });
};

export function fmtMoney(v, cur = 'ARS', { compact = false, sign = false, decimals } = {}) {
  const n = Number(v) || 0;
  const abs = Math.abs(n);
  let str;
  if (compact && abs >= 1e6) str = (abs / 1e6).toLocaleString('es-AR', { maximumFractionDigits: abs >= 1e8 ? 0 : 1 }) + ' M';
  else if (compact && abs >= 1e4) str = (abs / 1e3).toLocaleString('es-AR', { maximumFractionDigits: 0 }) + ' k';
  else {
    const d = decimals ?? (cur === 'USD' ? (abs < 1000 ? 2 : 0) : 0);
    str = abs.toLocaleString('es-AR', { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  const sym = cur === 'USD' ? 'US$ ' : '$ ';
  const s = n < 0 ? '−' : sign && n > 0 ? '+' : '';
  return `${s}${sym}${str}`;
}
export const fmtNum = (v, d = 0) => (Number(v) || 0).toLocaleString('es-AR', { maximumFractionDigits: d });
export const parseAmount = (s) => {
  if (typeof s === 'number') return s;
  if (!s) return 0;
  // acepta "12.500,50" o "12500.5"
  let t = String(s).trim().replace(/\s|\$|US/g, '');
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  return Number(t) || 0;
};
export const pct = (a, b) => (b ? (a / b) * 100 : 0);
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const groupBy = (arr, fn) => arr.reduce((m, x) => { const k = fn(x); (m[k] ||= []).push(x); return m; }, {});
export const sum = (arr, fn = (x) => x) => arr.reduce((s, x) => s + (Number(fn(x)) || 0), 0);
export const cls = (...a) => a.filter(Boolean).join(' ');
export const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
