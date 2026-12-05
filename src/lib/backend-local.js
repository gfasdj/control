// Backend local: todo queda guardado en este dispositivo (IndexedDB).
// Permite varios usuarios en el mismo celular y hogares compartidos entre ellos.
import { get, set, del } from 'idb-keyval';
import { uid } from './util.js';

const K = { users: 'l.users', profiles: 'l.profiles', hh: 'l.households', mem: 'l.members', rec: 'l.records' };
const SESSION = 'control.local.session';

async function hash(s) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('control:' + s));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}
const load = async (k, d) => (await get(k)) ?? d;
const code = () => Array.from({ length: 6 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('');

const chan = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('control-local') : null;
const subs = new Set();
const emit = (ev) => { subs.forEach(f => f(ev)); chan?.postMessage(ev); };
chan && (chan.onmessage = (e) => subs.forEach(f => f(e.data)));

let authCbs = new Set();
const me = () => localStorage.getItem(SESSION);

export const localBackend = {
  mode: 'local',
  async getUser() {
    const id = me(); if (!id) return null;
    const users = await load(K.users, []);
    const u = users.find(x => x.id === id);
    return u ? { id: u.id, email: u.email } : null;
  },
  onAuth(cb) { authCbs.add(cb); return () => authCbs.delete(cb); },
  async listLocalUsers() {
    const users = await load(K.users, []); const profiles = await load(K.profiles, {});
    return users.map(u => ({ id: u.id, email: u.email, ...profiles[u.id] }));
  },
  async signUp({ email, password, name, avatar, color }) {
    email = email.trim().toLowerCase();
    const users = await load(K.users, []);
    if (users.some(u => u.email === email)) throw new Error('Ya existe un usuario con ese email');
    if ((password || '').length < 4) throw new Error('La contraseña debe tener al menos 4 caracteres');
    const u = { id: uid(), email, pass: await hash(password) };
    users.push(u); await set(K.users, users);
    const profiles = await load(K.profiles, {});
    profiles[u.id] = { id: u.id, name: name || email.split('@')[0], avatar, color, settings: {} };
    await set(K.profiles, profiles);
    localStorage.setItem(SESSION, u.id);
    authCbs.forEach(f => f({ id: u.id, email }));
    return { id: u.id, email };
  },
  async signIn({ email, password }) {
    email = email.trim().toLowerCase();
    const users = await load(K.users, []);
    const u = users.find(x => x.email === email);
    if (!u || u.pass !== (await hash(password))) throw new Error('Email o contraseña incorrectos');
    localStorage.setItem(SESSION, u.id);
    authCbs.forEach(f => f({ id: u.id, email }));
    return { id: u.id, email };
  },
  async signOut() { localStorage.removeItem(SESSION); authCbs.forEach(f => f(null)); },
  async changePassword(pw) {
    const users = await load(K.users, []); const u = users.find(x => x.id === me());
    if (u) { u.pass = await hash(pw); await set(K.users, users); }
  },

  async getProfiles(ids) {
    const p = await load(K.profiles, {});
    return ids.map(id => p[id]).filter(Boolean);
  },
  async updateProfile(patch) {
    const p = await load(K.profiles, {});
    p[me()] = { ...p[me()], ...patch }; await set(K.profiles, p);
    emit({ type: 'profile' });
    return p[me()];
  },

  async myHouseholds() {
    const mem = (await load(K.mem, [])).filter(m => m.user_id === me());
    const hh = await load(K.hh, []);
    return mem.map(m => ({ ...hh.find(h => h.id === m.household_id), role: m.role })).filter(h => h.id);
  },
  async createHousehold(name) {
    const hh = await load(K.hh, []); const mem = await load(K.mem, []);
    const h = { id: uid(), name, invite_code: code(), created_by: me(), created_at: new Date().toISOString() };
    hh.push(h); mem.push({ household_id: h.id, user_id: me(), role: 'admin' });
    await set(K.hh, hh); await set(K.mem, mem);
    return h.id;
  },
  async joinHousehold(c) {
    const hh = await load(K.hh, []); const h = hh.find(x => x.invite_code === c.trim().toUpperCase());
    if (!h) throw new Error('Código inválido');
    const mem = await load(K.mem, []);
    if (!mem.some(m => m.household_id === h.id && m.user_id === me())) {
      mem.push({ household_id: h.id, user_id: me(), role: 'miembro' }); await set(K.mem, mem);
    }
    emit({ type: 'members', household_id: h.id });
    return h.id;
  },
  async members(hhId) {
    const mem = (await load(K.mem, [])).filter(m => m.household_id === hhId);
    const p = await load(K.profiles, {});
    return mem.map(m => ({ ...m, profile: p[m.user_id] }));
  },
  async removeMember(hhId, userId) {
    const mem = (await load(K.mem, [])).filter(m => !(m.household_id === hhId && m.user_id === userId));
    await set(K.mem, mem); emit({ type: 'members', household_id: hhId });
  },
  async renameHousehold(hhId, name) {
    const hh = await load(K.hh, []); const h = hh.find(x => x.id === hhId); if (h) h.name = name; await set(K.hh, hh);
  },
  async regenCode(hhId) {
    const hh = await load(K.hh, []); const h = hh.find(x => x.id === hhId); h.invite_code = code(); await set(K.hh, hh);
    return h.invite_code;
  },

  async listRecords(hhId) {
    const all = await load(K.rec, {});
    return Object.values(all).filter(r => r.household_id === hhId && (!r.private || r.owner_id === me()));
  },
  async upsertRecord(r) {
    const all = await load(K.rec, {});
    const now = new Date().toISOString();
    const rec = { created_at: now, ...all[r.id], ...r, updated_at: now };
    all[r.id] = rec; await set(K.rec, all);
    emit({ type: 'upsert', record: rec });
    return rec;
  },
  async upsertMany(list) {
    const all = await load(K.rec, {}); const now = new Date().toISOString();
    list.forEach(r => { all[r.id] = { created_at: now, ...r, updated_at: now }; });
    await set(K.rec, all);
    emit({ type: 'reload' });
  },
  async removeRecord(id) {
    const all = await load(K.rec, {}); const r = all[id]; delete all[id]; await set(K.rec, all);
    emit({ type: 'delete', id, record: r });
  },
  subscribe(hhId, cb) {
    const f = (ev) => { if (!ev.record || ev.record.household_id === hhId) cb(ev); };
    subs.add(f); return () => subs.delete(f);
  },

  async uploadFile(prefix, blob, name) {
    const path = `${prefix}/${uid()}-${name.replace(/[^\w.\-]+/g, '_')}`;
    await set('l.file:' + path, blob);
    return { path, name, type: blob.type, size: blob.size };
  },
  _urls: new Map(),
  async fileUrl(path) {
    if (!path) return null;
    if (path.startsWith('data:') || path.startsWith('http')) return path;
    if (this._urls.has(path)) return this._urls.get(path);
    const b = await get('l.file:' + path); if (!b) return null;
    const u = URL.createObjectURL(b); this._urls.set(path, u); return u;
  },
  async removeFile(path) { await del('l.file:' + path); },
};
