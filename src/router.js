// Router mínimo por hash: #/pantalla?param=valor — el botón "atrás" de Android funciona solo.
import { useEffect, useState } from 'react';

export function parseHash() {
  const h = location.hash.replace(/^#\/?/, '');
  const [path, q] = h.split('?');
  const params = Object.fromEntries(new URLSearchParams(q || ''));
  return { screen: path || 'inicio', params };
}
export function go(screen, params = {}, { replace } = {}) {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString();
  const url = `#/${screen}${q ? '?' + q : ''}`;
  if (replace) history.replaceState(null, '', url); else history.pushState(null, '', url);
  window.dispatchEvent(new Event('hashchange'));
  window.scrollTo(0, 0);
}
export function back(fallback = 'inicio') {
  if (history.length > 1 && sessionStorage.getItem('control.nav') === '1') history.back();
  else go(fallback, {}, { replace: true });
}
export function useRoute() {
  const [r, setR] = useState(parseHash());
  useEffect(() => {
    const f = () => { sessionStorage.setItem('control.nav', '1'); setR(parseHash()); };
    window.addEventListener('hashchange', f); window.addEventListener('popstate', f);
    return () => { window.removeEventListener('hashchange', f); window.removeEventListener('popstate', f); };
  }, []);
  return r;
}
