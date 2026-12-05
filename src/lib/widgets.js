// Puente con los widgets de Android: la app les manda un resumen ya formateado
import { Capacitor, registerPlugin } from '@capacitor/core';
import { monthTotals } from './analytics.js';
import { homeMonth, nextAdjustment } from './home.js';
import { fmtMoney, currentMonth, monthName, daysUntil, relDay } from './util.js';

const WidgetBridge = registerPlugin('WidgetBridge');
export const widgetsAvailable = () => Capacitor.getPlatform() === 'android';

const HIDE = 'control.widgetHide';
export const widgetHidden = () => { try { return localStorage.getItem(HIDE) === '1'; } catch { return false; } };
export const setWidgetHidden = (v) => { try { localStorage.setItem(HIDE, v ? '1' : '0'); } catch {} };

export function buildSnapshot({ household, movs, dues, homes, cats, catById, rate }) {
  const hide = widgetHidden();
  const money = (v, cur = 'ARS', o = {}) => (hide ? (cur === 'USD' ? 'US$ ••••' : '$ ••••') : fmtMoney(v, cur, o));
  const mk = currentMonth();
  const t = monthTotals(movs, mk, rate);
  const list = dues.filter(d => d.active !== false && d.nextDate).slice(0, 4).map(d => {
    const n = daysUntil(d.nextDate);
    const c = catById[d.categoryId];
    return {
      name: d.name, icon: c?.icon || '📅', amount: d.amount ? money(d.amount, d.currency) : '',
      when: n < 0 ? `Vencido ${relDay(d.nextDate)}` : n === 0 ? 'Vence hoy' : n === 1 ? 'Vence mañana' : n < 7 ? `En ${n} días` : relDay(d.nextDate),
      status: n < 0 ? 'crit' : n <= (Number(d.remindDays) || 3) ? 'warn' : 'ok',
    };
  });
  const h = homes[0];
  const hm = homeMonth(movs, cats, mk, rate);
  let home = null;
  if (h || hm.total) {
    const adj = h && nextAdjustment(h);
    const rentDue = dues.find(d => d.active !== false && catById[d.categoryId]?.homeGroup === 'alquiler');
    let next = '', nextStatus = 'ok';
    if (rentDue) { const n = daysUntil(rentDue.nextDate); next = n < 0 ? 'Alquiler vencido' : n === 0 ? 'El alquiler vence hoy' : `Alquiler vence ${n === 1 ? 'mañana' : `en ${n} días`}`; nextStatus = n < 0 ? 'crit' : n <= 3 ? 'warn' : 'ok'; }
    if (adj && adj.days <= 15) { next = `Aumento del alquiler en ${adj.days} días`; nextStatus = 'warn'; }
    home = {
      total: money(hm.total), pct: t.income && !hide ? `${Math.round(hm.total / t.income * 100)}% ingresos` : '',
      rent: h ? `Alquiler ${money(h.rentAmount, h.currency)}` : '', next, nextStatus,
    };
  }
  return {
    ready: true, household: household?.name || 'Control', month: monthName(mk).split(' ')[0],
    balance: money(t.balance, 'ARS', { sign: true }), negative: t.balance < 0,
    income: money(t.income), expense: money(t.expense), dues: list, home,
    updated: new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }),
  };
}

let last = '';
export async function pushWidgets(snapshot) {
  if (!widgetsAvailable()) return;
  const json = JSON.stringify(snapshot);
  if (json === last) return;
  last = json;
  try { await WidgetBridge.update({ data: json }); } catch {}
}

export async function consumeWidgetRoute() {
  if (!widgetsAvailable()) return '';
  try { const r = await WidgetBridge.consumeRoute(); return r?.route || ''; } catch { return ''; }
}
