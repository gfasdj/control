// Backend en la nube (Supabase): login real, sincronización entre celulares y archivos.
import { createClient } from '@supabase/supabase-js';
import { uid } from './util.js';

export function makeCloudBackend({ url, key }) {
  const sb = createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } });
  let userId = null;
  const urlCache = new Map();
  const err = (e) => {
    if (!e) return;
    const m = e.message || String(e);
    if (/Invalid login/i.test(m)) throw new Error('Email o contraseña incorrectos');
    if (/Email not confirmed/i.test(m)) throw new Error('Tenés que confirmar el email (revisá tu correo)');
    if (/already registered/i.test(m)) throw new Error('Ya existe un usuario con ese email');
    throw new Error(m);
  };

  return {
    mode: 'cloud',
    client: sb,
    async getUser() {
      const { data } = await sb.auth.getSession();
      const u = data.session?.user; userId = u?.id || null;
      return u ? { id: u.id, email: u.email } : null;
    },
    onAuth(cb) {
      const { data } = sb.auth.onAuthStateChange((ev, session) => {
        const u = session?.user; userId = u?.id || null;
        // Evitar recargar todo cuando solo se renueva el token
        if (ev === 'TOKEN_REFRESHED') return;
        cb(u ? { id: u.id, email: u.email } : null, ev);
      });
      return () => data.subscription.unsubscribe();
    },
    async signUp({ email, password, name, avatar, color }) {
      const { data, error } = await sb.auth.signUp({ email: email.trim(), password, options: { data: { name, avatar, color }, emailRedirectTo: location.origin + location.pathname } });
      err(error);
      if (!data.session) throw new Error('Te mandamos un email para confirmar la cuenta. Confirmalo y después iniciá sesión.');
      userId = data.user.id;
      return { id: data.user.id, email: data.user.email };
    },
    async signIn({ email, password }) {
      const { data, error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
      err(error); userId = data.user.id;
      return { id: data.user.id, email: data.user.email };
    },
    async signOut() { await sb.auth.signOut(); },
    async changePassword(pw) { const { error } = await sb.auth.updateUser({ password: pw }); err(error); },
    async resetPassword(email) { const { error } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: location.origin + location.pathname }); err(error); },

    async getProfiles(ids) {
      if (!ids.length) return [];
      const { data, error } = await sb.from('profiles').select('*').in('id', ids); err(error); return data;
    },
    async updateProfile(patch) {
      const { data, error } = await sb.from('profiles').upsert({ id: userId, ...patch }).select().single(); err(error); return data;
    },

    async myHouseholds() {
      const { data: mem, error } = await sb.from('household_members').select('household_id, role').eq('user_id', userId); err(error);
      if (!mem.length) return [];
      const { data: hh, error: e2 } = await sb.from('households').select('*').in('id', mem.map(m => m.household_id)); err(e2);
      return hh.map(h => ({ ...h, role: mem.find(m => m.household_id === h.id)?.role }));
    },
    async createHousehold(name) { const { data, error } = await sb.rpc('create_household', { hh_name: name }); err(error); return data; },
    async joinHousehold(code) {
      const { data, error } = await sb.rpc('join_household', { code });
      if (error && /inválido/i.test(error.message)) throw new Error('Código inválido');
      err(error); return data;
    },
    async members(hhId) {
      const { data: mem, error } = await sb.from('household_members').select('*').eq('household_id', hhId); err(error);
      const profiles = await this.getProfiles(mem.map(m => m.user_id));
      return mem.map(m => ({ ...m, profile: profiles.find(p => p.id === m.user_id) }));
    },
    async removeMember(hhId, userIdToRemove) {
      const { error } = await sb.from('household_members').delete().eq('household_id', hhId).eq('user_id', userIdToRemove); err(error);
    },
    async renameHousehold(hhId, name) { const { error } = await sb.from('households').update({ name }).eq('id', hhId); err(error); },
    async regenCode(hhId) { const { data, error } = await sb.rpc('regen_invite_code', { hh: hhId }); err(error); return data; },

    async listRecords(hhId) {
      const out = []; let from = 0; const page = 1000;
      for (;;) {
        const { data, error } = await sb.from('records').select('*').eq('household_id', hhId).range(from, from + page - 1); err(error);
        out.push(...data); if (data.length < page) break; from += page;
      }
      return out;
    },
    async upsertRecord(r) {
      const row = { ...r, updated_at: new Date().toISOString() };
      const { data, error } = await sb.from('records').upsert(row).select().single(); err(error); return data;
    },
    async upsertMany(list) {
      const now = new Date().toISOString();
      for (let i = 0; i < list.length; i += 500) {
        const { error } = await sb.from('records').upsert(list.slice(i, i + 500).map(r => ({ ...r, updated_at: now }))); err(error);
      }
    },
    async removeRecord(id) { const { error } = await sb.from('records').delete().eq('id', id); err(error); },
    subscribe(hhId, cb) {
      const ch = sb.channel('records-' + hhId)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'records', filter: `household_id=eq.${hhId}` }, (p) => {
          if (p.eventType === 'DELETE') cb({ type: 'delete', id: p.old.id });
          else if (!p.new.private || p.new.owner_id === userId) cb({ type: 'upsert', record: p.new });
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'household_members', filter: `household_id=eq.${hhId}` }, () => cb({ type: 'members' }))
        .subscribe();
      return () => sb.removeChannel(ch);
    },

    async uploadFile(prefix, blob, name) {
      const path = `${prefix}/${uid()}-${name.replace(/[^\w.\-]+/g, '_')}`;
      const { error } = await sb.storage.from('adjuntos').upload(path, blob, { contentType: blob.type, upsert: false }); err(error);
      return { path, name, type: blob.type, size: blob.size };
    },
    async fileUrl(path) {
      if (!path) return null;
      if (path.startsWith('data:') || path.startsWith('http')) return path;
      const c = urlCache.get(path); if (c && c.exp > Date.now()) return c.url;
      const { data, error } = await sb.storage.from('adjuntos').createSignedUrl(path, 3600 * 6);
      if (error) return null;
      urlCache.set(path, { url: data.signedUrl, exp: Date.now() + 3600 * 5000 });
      return data.signedUrl;
    },
    async removeFile(path) { await sb.storage.from('adjuntos').remove([path]); },
  };
}
