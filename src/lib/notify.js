// Notificaciones: en Android (APK) usa notificaciones locales programadas;
// en web/iPhone avisa con notificaciones del navegador cuando la app está abierta.
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { parseISO } from './util.js';

const native = () => Capacitor.isNativePlatform();
const SEEN = 'control.notified';

export async function requestNotifPermission() {
  try {
    if (native()) { const r = await LocalNotifications.requestPermissions(); return r.display === 'granted'; }
    if ('Notification' in window) return (await Notification.requestPermission()) === 'granted';
  } catch {}
  return false;
}

export function notifyNew(alerts) {
  let seen = [];
  try { seen = JSON.parse(localStorage.getItem(SEEN) || '[]'); } catch {}
  const fresh = alerts.filter(a => (a.level === 'critical' || a.level === 'warning') && !seen.includes(a.id));
  if (!fresh.length) return;
  localStorage.setItem(SEEN, JSON.stringify([...seen, ...fresh.map(a => a.id)].slice(-400)));
  const items = fresh.slice(0, 3);
  if (native()) {
    LocalNotifications.schedule({ notifications: items.map((a, i) => ({ id: 100000 + Math.floor(Math.random() * 800000) + i, title: a.title, body: a.text })) }).catch(() => {});
  } else if ('Notification' in window && Notification.permission === 'granted') {
    items.forEach(a => { try { new Notification(a.title, { body: a.text, icon: './icons/icon-192.png', tag: a.id }); } catch {} });
  }
}

// Programa recordatorios futuros (solo APK): vencimientos y fechas de vehículos, a las 9 de la mañana.
export async function scheduleDueNotifications(dues, vehicles) {
  if (!native()) return;
  try {
    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') return;
    const pending = await LocalNotifications.getPending();
    const ours = pending.notifications.filter(n => n.id < 100000);
    if (ours.length) await LocalNotifications.cancel({ notifications: ours.map(n => ({ id: n.id })) });
    const list = []; let id = 1;
    const at = (iso, daysBefore) => { const d = parseISO(iso); d.setDate(d.getDate() - daysBefore); d.setHours(9, 0, 0, 0); return d; };
    const now = new Date();
    for (const d of dues) {
      if (d.active === false || !d.nextDate) continue;
      const before = Number(d.remindDays) || 3;
      [[before, `${d.name} vence en ${before} días`], [0, `${d.name} vence hoy`]].forEach(([b, title]) => {
        const when = at(d.nextDate, b); if (when > now && id < 99000) list.push({ id: id++, title, body: 'Abrí Control para marcarlo como pagado.', schedule: { at: when } });
      });
    }
    for (const v of vehicles) {
      [['insuranceDue', 'el seguro'], ['vtvDue', 'la VTV'], ['patenteDue', 'la patente']].forEach(([k, label]) => {
        if (!v[k]) return;
        const when = at(v[k], 7); if (when > now) list.push({ id: id++, title: `${v.name}: ${label} vence en 7 días`, body: 'Agendalo en Control.', schedule: { at: when } });
      });
    }
    if (list.length) await LocalNotifications.schedule({ notifications: list.slice(0, 60) });
  } catch {}
}
