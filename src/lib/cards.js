// Tarjetas de crédito: cierre, vencimiento y resúmenes mensuales.
// Un "resumen de M" es el que VENCE en el mes M. Cierra el día closeDay de M (si cierra antes de vencer)
// o del mes anterior (lo habitual: cierra el 26 y vence el 5 del mes siguiente).
import { addMonths, monthKey, monthDiff, sum } from './util.js';
import { isInstallments } from './analytics.js';

export const CARD_BRANDS = [
  { id: 'visa', label: 'Visa' }, { id: 'master', label: 'Mastercard' }, { id: 'amex', label: 'American Express' },
  { id: 'naranja', label: 'Naranja X' }, { id: 'cabal', label: 'Cabal' }, { id: 'otra', label: 'Otra' },
];
// Tipo de tarjeta: crédito (con cierre, vencimiento y resumen) o débito (solo para identificar el pago)
export const isCreditCard = (c) => (c?.cardType || 'credito') === 'credito';

export const CARD_COLORS = ['#1e3a8a', '#7c2d12', '#065f46', '#4c1d95', '#831843', '#334155', '#b45309', '#155e75'];

const dayIn = (mk, day) => { const [y, m] = mk.split('-').map(Number); const last = new Date(y, m, 0).getDate(); return `${mk}-${String(Math.min(Number(day) || 1, last)).padStart(2, '0')}`; };
export const closeDate = (card, mk) => Number(card.closeDay) < Number(card.dueDay) ? dayIn(mk, card.closeDay) : dayIn(addMonths(mk, -1), card.closeDay);
export const dueDate = (card, mk) => dayIn(mk, card.dueDay);

// ¿En qué resumen (mes de vencimiento) entra una compra de la fecha iso?
export function statementOf(card, iso) {
  let mk = addMonths(monthKey(iso), -1);
  for (let k = 0; k < 4; k++, mk = addMonths(mk, 1)) if (iso <= closeDate(card, mk)) return mk;
  return mk;
}

// Primer resumen en el que cae una compra (cuota 1)
export const firstStatement = (card, m) => m.firstInstallment || statementOf(card, m.date);

// Lo que trae el resumen de la tarjeta para el mes mk
export function statement(card, movs, mk) {
  const items = [];
  for (const m of movs) {
    if (m.cardId !== card.id || m.type !== 'gasto') continue;
    const s = firstStatement(card, m);
    if (isInstallments(m)) {
      const n = Number(m.cuotas); const idx = monthDiff(s, mk);
      if (idx >= 0 && idx < n) items.push({ m, amount: Number(m.amount) / n, cuota: idx + 1, of: n });
    } else if (s === mk) items.push({ m, amount: Number(m.amount), cuota: 0, of: 0 });
  }
  items.sort((a, b) => (a.m.date || '').localeCompare(b.m.date || ''));
  const total = sum(items, i => i.m.currency === 'USD' ? 0 : i.amount);
  const usd = sum(items, i => i.m.currency === 'USD' ? i.amount : 0);
  return { mk, items, total, usd, close: closeDate(card, mk), due: dueDate(card, mk), paid: card.paid?.[mk] || null };
}

// Resumen "actual": el próximo a vencer que todavía no se pagó (o el que está abierto)
export function currentStatementMonth(card, today) {
  const open = statementOf(card, today);                 // el que se está armando
  const prev = addMonths(open, -1);                      // ya cerró, puede estar por vencer
  if (today <= dueDate(card, prev) && !card.paid?.[prev]) return prev;
  return open;
}

// Estado del resumen
export function statementStatus(st, today) {
  if (st.paid) return { id: 'pagado', label: Number(st.paid.amount) < st.total - 0.5 ? 'Pago parcial' : 'Pagado', cls: Number(st.paid.amount) < st.total - 0.5 ? 'warn' : 'ok' };
  if (today <= st.close) return { id: 'abierto', label: 'Abierto', cls: 'idle' };
  if (today > st.due) return { id: 'vencido', label: 'Vencido', cls: 'crit' };
  return { id: 'cerrado', label: 'A pagar', cls: 'warn' };
}
