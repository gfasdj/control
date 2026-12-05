// ============================================================
//  Conexión a la nube (Supabase)
//  Pegá acá la Project URL y la anon public key de tu proyecto
//  (Supabase > Project Settings > API). La anon key es pública:
//  la seguridad la dan las reglas RLS del archivo supabase/schema.sql.
// ============================================================
export const SUPABASE_URL = 'https://wneownlzpwpzseyfrnrx.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_TYjWkqjF0Lf7FfKi3MdGmg_GEDYiE1M';

// Dirección pública de la web (para los links de invitación que se mandan desde el APK)
export const PUBLIC_URL = 'https://control-fm.netlify.app/';

// Invitación pendiente: si se abrió un link #/unirse?codigo=XXXX, se guarda hasta que la persona inicie sesión
const INV = 'control.invite';
(() => {
  try {
    const m = location.hash.match(/^#\/unirse\?(.*)$/);
    const code = m && new URLSearchParams(m[1]).get('codigo');
    if (code) localStorage.setItem(INV, code.trim().toUpperCase());
  } catch {}
})();
export const getPendingInvite = () => { try { return localStorage.getItem(INV) || ''; } catch { return ''; } };
export const clearPendingInvite = () => { try { localStorage.removeItem(INV); } catch {} };

const LS = 'control.cloud';
export function getCloudConfig() {
  if (typeof __DEMO__ !== 'undefined' && __DEMO__) return null;   // la demo en un archivo siempre es local
  try {
    const o = JSON.parse(localStorage.getItem(LS) || 'null');
    if (o?.url && o?.key) return o;
  } catch {}
  if (SUPABASE_URL && SUPABASE_ANON_KEY) return { url: SUPABASE_URL, key: SUPABASE_ANON_KEY };
  return null;
}
export function setCloudConfig(cfg) {
  if (cfg) localStorage.setItem(LS, JSON.stringify(cfg)); else localStorage.removeItem(LS);
}
export function getMode() {
  const m = localStorage.getItem('control.mode');
  if (m === 'local') return 'local';
  return getCloudConfig() ? 'cloud' : (m === 'cloud' ? 'cloud' : 'local');
}
export function setMode(m) { localStorage.setItem('control.mode', m); }
