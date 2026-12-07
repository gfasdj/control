import React, { createContext, useContext, useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { getBackend, resetBackend } from './lib/backend.js';
import { uid } from './lib/util.js';
import { cachedRates, fetchRates, usdRate } from './lib/rates.js';
import { DEFAULT_EXPENSE_CATS, DEFAULT_INCOME_CATS, DEFAULT_ASSET_CATS } from './lib/defaults.js';
import { computeAlerts, advanceDue } from './lib/analytics.js';
import { notifyNew, scheduleDueNotifications, requestNotifPermission } from './lib/notify.js';
import { buildSnapshot, pushWidgets, widgetsAvailable } from './lib/widgets.js';
import { Capacitor } from '@capacitor/core';
import { getPendingInvite, clearPendingInvite } from './lib/config.js';
import { HOME_CATS, matchHomeCat } from './lib/home.js';

const Ctx = createContext(null);
// Se lee al cargar, antes de que Supabase limpie la dirección del link del email
const RECOVERY_AT_LOAD = /type=recovery/.test(location.hash);
export const useStore = () => useContext(Ctx);

const flat = (r) => ({ ...r.data, id: r.id, kind: r.kind, owner_id: r.owner_id, private: r.private, created_at: r.created_at, updated_at: r.updated_at });

export function StoreProvider({ children }) {
  const [backend, setBackend] = useState(() => getBackend());
  const [user, setUser] = useState(undefined);         // undefined = cargando
  const [profile, setProfile] = useState(null);
  const [households, setHouseholds] = useState([]);
  const [hhId, setHhId] = useState(null);
  const [members, setMembers] = useState([]);
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [rates, setRates] = useState(cachedRates());
  const [toast, setToast] = useState(null);
  const [online, setOnline] = useState(navigator.onLine);
  // Para no mostrar pantallas a medio cargar: hogares leídos y datos del hogar leídos al menos una vez
  const [householdsLoaded, setHouseholdsLoaded] = useState(false);
  const [loadedHh, setLoadedHh] = useState(null);
  const [recovery, setRecovery] = useState(RECOVERY_AT_LOAD);
  const toastT = useRef();

  const showToast = useCallback((msg, type = 'ok') => {
    clearTimeout(toastT.current); setToast({ msg, type, k: Date.now() });
    toastT.current = setTimeout(() => setToast(null), 2600);
  }, []);

  // ---- Sesión
  useEffect(() => {
    let alive = true;
    backend.getUser().then(u => alive && setUser(u)).catch(() => alive && setUser(null));
    const off = backend.onAuth((u, ev) => {
      if (ev === 'PASSWORD_RECOVERY') setRecovery(true);
      if (!u) history.replaceState(null, '', '#/inicio');
      setUser(prev => (prev?.id === u?.id && prev !== undefined ? prev : u));
    });
    return () => { alive = false; off?.(); };
  }, [backend]);

  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false);
    window.addEventListener('online', on); window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);

  // ---- Perfil y hogares
  const loadHouseholds = useCallback(async () => {
    if (!user) return [];
    const list = await backend.myHouseholds();
    setHouseholds(list);
    const saved = localStorage.getItem('control.hh.' + user.id);
    const pick = list.find(h => h.id === saved) || list[0];
    setHhId(pick?.id || null);
    return list;
  }, [backend, user]);

  useEffect(() => {
    setHouseholdsLoaded(false); setLoadedHh(null);
    if (!user) { setProfile(null); setHouseholds([]); setHhId(null); setRecords([]); return; }
    (async () => {
      let p = null;
      try { [p] = await backend.getProfiles([user.id]); }
      catch (e) { showToast('No se pudo leer tu perfil: ' + e.message, 'error'); }
      setProfile(p || { id: user.id, name: user.email.split('@')[0], settings: {} });
      const list = await loadHouseholds();
      // Si entró con un link de invitación, se une solo al hogar
      const code = getPendingInvite();
      if (code) {
        clearPendingInvite();
        try {
          const id = await backend.joinHousehold(code);
          const updated = await loadHouseholds();
          setHhId(id);
          const h = updated.find(x => x.id === id);
          const already = list.some(x => x.id === id);
          showToast(already ? `Ya sos parte de ${h?.name || 'este hogar'}` : `¡Te uniste a ${h?.name || 'el hogar'}!`);
        } catch (e) { showToast('No se pudo usar la invitación: ' + e.message, 'error'); }
        history.replaceState(null, '', '#/inicio');
      }
      setHouseholdsLoaded(true);
    })().catch(e => { showToast(e.message, 'error'); setProfile(pr => pr || { id: user.id, name: user.email.split('@')[0], settings: {} }); setHouseholdsLoaded(true); });
  }, [user, backend, loadHouseholds, showToast]);

  // ---- Registros del hogar activo
  const loadRecords = useCallback(async () => {
    if (!hhId) return;
    setLoading(true);
    try {
      const [recs, mem] = await Promise.all([backend.listRecords(hhId), backend.members(hhId)]);
      setRecords(recs); setMembers(mem);
    } catch (e) { showToast(e.message, 'error'); }
    setLoading(false);
    setLoadedHh(hhId);
  }, [backend, hhId, showToast]);

  // Actualización rápida (sin pantalla de carga): tirar para abajo, o al volver a la app
  const lastSync = useRef(0);
  const refresh = useCallback(async () => {
    if (!hhId) return;
    lastSync.current = Date.now();
    const [recs, mem] = await Promise.all([backend.listRecords(hhId), backend.members(hhId)]);
    setRecords(recs); setMembers(mem);
  }, [backend, hhId]);
  useEffect(() => {
    const f = () => { if (document.visibilityState === 'visible' && Date.now() - lastSync.current > 15000) refresh().catch(() => {}); };
    document.addEventListener('visibilitychange', f); window.addEventListener('focus', f);
    return () => { document.removeEventListener('visibilitychange', f); window.removeEventListener('focus', f); };
  }, [refresh]);

  useEffect(() => {
    if (!hhId || !user) return;
    localStorage.setItem('control.hh.' + user.id, hhId);
    lastSync.current = Date.now();
    loadRecords();
    const off = backend.subscribe(hhId, (ev) => {
      if (ev.type === 'upsert') setRecords(rs => [...rs.filter(r => r.id !== ev.record.id), ev.record]);
      else if (ev.type === 'delete') setRecords(rs => rs.filter(r => r.id !== ev.id));
      else if (ev.type === 'members' || ev.type === 'profile') backend.members(hhId).then(setMembers);
      else if (ev.type === 'reload') loadRecords();
    });
    return () => off?.();
  }, [hhId, user, backend, loadRecords]);

  // ---- Cotización
  useEffect(() => {
    const go = () => fetchRates().then(setRates).catch(() => {});
    go(); const t = setInterval(go, 30 * 60 * 1000);
    return () => clearInterval(t);
  }, []);

  // ---- Datos derivados
  const settings = profile?.settings || {};
  const rate = usdRate(rates, settings);
  const data = useMemo(() => {
    const all = records.map(flat);
    const by = (k) => all.filter(r => r.kind === k);
    const cats = by('category').sort((a, b) => (a.order ?? 999) - (b.order ?? 999) || a.name.localeCompare(b.name));
    const catById = Object.fromEntries(cats.map(c => [c.id, c]));
    const allMovs = by('movement').map(m => ({ ...m, userId: m.userId || m.owner_id })).sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.created_at || '').localeCompare(a.created_at || ''));
    return {
      cats, catById, allMovs,
      dues: by('due').sort((a, b) => (a.nextDate || '').localeCompare(b.nextDate || '')),
      vehicles: by('vehicle'), assets: by('asset'), investments: by('investment'), goals: by('goal'), homes: by('home'), cards: by('card'),
    };
  }, [records]);

  const scope = settings.scope || 'hogar';
  const movs = useMemo(() => scope === 'yo' && user ? data.allMovs.filter(m => m.userId === user.id) : data.allMovs, [data.allMovs, scope, user]);

  const alerts = useMemo(() => {
    if (!records.length) return [];
    return computeAlerts({ movs, cats: data.cats, dues: data.dues, vehicles: data.vehicles, investments: data.investments, homes: data.homes, rate, catById: data.catById });
  }, [movs, data, rate, records.length]);

  const [dismissed, setDismissed] = useState(() => { try { return JSON.parse(localStorage.getItem('control.dismissed') || '[]'); } catch { return []; } });
  const visibleAlerts = useMemo(() => alerts.filter(a => !dismissed.includes(a.id)), [alerts, dismissed]);
  const dismissAlert = (id) => { const d = [...dismissed, id].slice(-300); setDismissed(d); localStorage.setItem('control.dismissed', JSON.stringify(d)); };

  useEffect(() => { if (visibleAlerts.length && settings.notifications !== false) notifyNew(visibleAlerts); }, [visibleAlerts, settings.notifications]);
  // Notificaciones programadas (APK). La primera vez pide el permiso solo.
  const [notifReady, setNotifReady] = useState(0);
  useEffect(() => {
    if (!user || !Capacitor.isNativePlatform() || settings.notifications === false) return;
    if (localStorage.getItem('control.notifAsked')) return;
    localStorage.setItem('control.notifAsked', '1');
    requestNotifPermission().then(() => setNotifReady(n => n + 1));
  }, [user, settings.notifications]);
  useEffect(() => { if (settings.notifications !== false) scheduleDueNotifications(data.dues, data.vehicles, data.homes); }, [data.dues, data.vehicles, data.homes, settings.notifications, notifReady]);

  // Widgets de Android: se actualizan cuando cambian los datos
  const [widgetTick, setWidgetTick] = useState(0);
  useEffect(() => {
    if (!widgetsAvailable()) return;
    if (!user) { pushWidgets({ ready: false }); return; }
    if (!hhId || loading) return;
    const t = setTimeout(() => pushWidgets(buildSnapshot({ household: households.find(h => h.id === hhId), movs: data.allMovs, dues: data.dues, homes: data.homes, cats: data.cats, catById: data.catById, rate })), 800);
    return () => clearTimeout(t);
  }, [user, hhId, loading, data, households, rate, widgetTick]);
  useEffect(() => {
    const f = () => document.visibilityState === 'visible' && setWidgetTick(n => n + 1);
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, []);

  // ---- Acciones
  const memberById = useMemo(() => Object.fromEntries(members.map(m => [m.user_id, { ...m.profile, role: m.role, id: m.user_id }])), [members]);

  const save = useCallback(async (kind, values, { id, isPrivate } = {}) => {
    const existing = id ? records.find(r => r.id === id) : null;
    const { id: _i, kind: _k, owner_id, private: _p, created_at, updated_at, ...clean } = values;
    const rec = {
      id: id || uid(), household_id: hhId, kind,
      owner_id: existing?.owner_id || user.id,
      private: isPrivate ?? existing?.private ?? false,
      data: clean,
    };
    setRecords(rs => [...rs.filter(r => r.id !== rec.id), { ...existing, ...rec, created_at: existing?.created_at || new Date().toISOString() }]);
    try { const saved = await backend.upsertRecord(rec); setRecords(rs => [...rs.filter(r => r.id !== rec.id), saved]); return flat(saved); }
    catch (e) { showToast('No se pudo guardar: ' + e.message, 'error'); loadRecords(); throw e; }
  }, [records, hhId, user, backend, showToast, loadRecords]);

  const remove = useCallback(async (id) => {
    const r = records.find(x => x.id === id);
    setRecords(rs => rs.filter(x => x.id !== id));
    try {
      await backend.removeRecord(id);
      (r?.data?.attachments || []).forEach(a => backend.removeFile(a.path).catch(() => {}));
    } catch (e) { showToast('No se pudo borrar: ' + e.message, 'error'); loadRecords(); }
  }, [records, backend, showToast, loadRecords]);

  const seedHousehold = useCallback(async (id) => {
    const mk = (type, list) => list.map((c, i) => ({ id: uid(), household_id: id, kind: 'category', owner_id: user.id, private: false, data: { ...c, type, order: i } }));
    // Gastos: las de siempre + las de la casa (marcadas con su grupo)
    const exp = DEFAULT_EXPENSE_CATS.map(c => { const h = HOME_CATS.find(x => x.name === c.name); return h ? { ...c, ...h } : c; });
    HOME_CATS.forEach(h => { if (!exp.some(c => c.name === h.name)) exp.push(h); });
    await backend.upsertMany([...mk('gasto', exp), ...mk('ingreso', DEFAULT_INCOME_CATS), ...mk('bien', DEFAULT_ASSET_CATS)]);
  }, [backend, user]);

  // Hogares creados antes de la sección Casa: completar sus categorías de la vivienda (una sola vez)
  const homeChecked = useRef({});
  useEffect(() => {
    if (!hhId || !user || loading || !data.cats.length || homeChecked.current[hhId]) return;
    homeChecked.current[hhId] = true;
    const now = new Date().toISOString();
    const fixes = [];
    HOME_CATS.forEach((h, i) => {
      const ex = matchHomeCat(data.cats, h);
      const raw = ex && records.find(r => r.id === ex.id);
      if (raw && !raw.data.homeGroup) fixes.push({ ...raw, data: { ...raw.data, homeGroup: h.homeGroup, ...(h.expensas ? { expensas: h.expensas } : {}) } });
      else if (!ex) fixes.push({ id: uid(), household_id: hhId, kind: 'category', owner_id: user.id, private: false, data: { ...h, type: 'gasto', order: 100 + i }, created_at: now });
    });
    if (fixes.length) backend.upsertMany(fixes).then(loadRecords).catch(() => { homeChecked.current[hhId] = false; });
  }, [hhId, user, loading, data.cats, records, backend, loadRecords]);

  // Gastos que se repiten solos (suscripciones): al llegar la fecha se cargan y el vencimiento avanza.
  // Lo hace solo el dueño del vencimiento, para que no se duplique entre celulares.
  const autoRan = useRef(false);
  useEffect(() => {
    if (!hhId || !user || loading || autoRan.current || !records.length) return;
    autoRan.current = true;
    const today = new Date(); const tISO = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    (async () => {
      let n = 0;
      for (const d0 of data.dues.filter(d => d.auto && d.active !== false && d.owner_id === user.id && d.nextDate <= tISO)) {
        let d = d0; let guard = 0;
        const { id, kind, owner_id, private: p, created_at, updated_at, ...dd } = d0; d = dd;
        while (d.active !== false && d.nextDate <= tISO && guard++ < 12) {
          const dup = data.allMovs.find(m => m.dueId === id && m.date === d.nextDate);
          const mv = dup || await save('movement', { type: 'gasto', amount: Number(d.amount) || 0, currency: d.currency || 'ARS', categoryId: d.categoryId, date: d.nextDate, note: d.name, method: d.method || 'debito', cardId: d.cardId || '', cuotas: 1, userId: user.id, attachments: [], dueId: id, auto: true }, { isPrivate: p });
          if (!dup) n++;
          d = advanceDue(d, mv.id);
        }
        await save('due', d, { id });
      }
      if (n) showToast(`Se cargaron ${n} gasto${n > 1 ? 's' : ''} que se repiten`);
    })().catch(() => {});
  }, [hhId, user, loading, records.length]);

  const createHousehold = useCallback(async (name) => {
    const id = await backend.createHousehold(name);
    await seedHousehold(id);
    await loadHouseholds(); setHhId(id);
    return id;
  }, [backend, seedHousehold, loadHouseholds]);

  const joinHousehold = useCallback(async (code) => {
    const id = await backend.joinHousehold(code);
    await loadHouseholds(); setHhId(id);
    return id;
  }, [backend, loadHouseholds]);

  const updateProfile = useCallback(async (patch) => {
    const p = await backend.updateProfile(patch);
    setProfile(p); if (hhId) backend.members(hhId).then(setMembers);
    return p;
  }, [backend, hhId]);

  const updateSettings = useCallback((patch) => updateProfile({ settings: { ...settings, ...patch } }), [updateProfile, settings]);

  const switchBackend = useCallback(() => { resetBackend(); setRecords([]); setUser(undefined); setBackend(getBackend()); }, []);

  const value = {
    backend, user, profile, households, hhId, setHhId, household: households.find(h => h.id === hhId), members, memberById,
    records, loading, rates, rate, settings, scope, movs, ...data, alerts: visibleAlerts, allAlerts: alerts, dismissAlert,
    save, remove, refresh, createHousehold, joinHousehold, loadHouseholds, loadRecords, updateProfile, updateSettings, switchBackend,
    toast, showToast, online, recovery, setRecovery, householdsLoaded, hhReady: !!hhId && loadedHh === hhId, refreshWidgets: () => setWidgetTick(n => n + 1),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
