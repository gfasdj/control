import React, { useEffect, useState } from 'react';
import { Home, ListOrdered, Plus, Landmark, Menu, CheckCircle2, AlertCircle, Wallet, CalendarClock, CreditCard, Bell, Tags, Users, Settings as SettingsIcon, House, RefreshCw } from 'lucide-react';
import { useStore } from './store.jsx';
import { SKINS, skinById, SKIN_BAR } from './lib/skins.js';
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { consumeWidgetRoute } from './lib/widgets.js';
import { useRoute, go } from './router.js';
import { Sheet } from './components/ui.jsx';
import Auth from './screens/Auth.jsx';
import Onboarding from './screens/Onboarding.jsx';
import Dashboard from './screens/Dashboard.jsx';
import Movements from './screens/Movements.jsx';
import Entry from './screens/Entry.jsx';
import Patrimonio, { InvestmentForm, AssetForm } from './screens/Patrimonio.jsx';
import { VehicleDetail, VehicleForm } from './screens/Vehicles.jsx';
import { Dues, Cuotas } from './screens/Dues.jsx';
import { Categories, CategoryDetail } from './screens/Categories.jsx';
import { More, Alerts, Household, Profile, Settings } from './screens/Account.jsx';
import Casa, { HomeForm } from './screens/Casa.jsx';

const ROUTES = {
  inicio: Dashboard, movimientos: Movements, nuevo: Entry, patrimonio: Patrimonio,
  inversion: InvestmentForm, bien: AssetForm, vehiculo: VehicleDetail, 'vehiculo-editar': VehicleForm,
  vencimientos: Dues, cuotas: Cuotas, categorias: Categories, categoria: CategoryDetail,
  casa: Casa, 'casa-editar': HomeForm,
  mas: More, avisos: Alerts, hogar: Household, perfil: Profile, ajustes: Settings,
};
const inFrame = (() => { try { return window.self !== window.top; } catch { return true; } })();
const NO_NAV = ['nuevo', 'inversion', 'bien', 'vehiculo-editar', 'perfil', 'casa-editar'];
const TAB_OF = { inicio: 'inicio', movimientos: 'movimientos', patrimonio: 'patrimonio', inversion: 'patrimonio', bien: 'patrimonio', vehiculo: 'patrimonio' };

// Tirar la pantalla para abajo (estando arriba de todo) actualiza los datos
function usePullToRefresh(onRefresh) {
  const [pull, setPull] = useState(0); const [busy, setBusy] = useState(false);
  useEffect(() => {
    let y0 = null, d = 0;
    const start = (e) => { if (window.scrollY <= 0 && !document.querySelector('.sheet') && e.touches.length === 1) { y0 = e.touches[0].clientY; d = 0; } else y0 = null; };
    const move = (e) => { if (y0 == null) return; d = e.touches[0].clientY - y0; if (d > 0 && window.scrollY <= 0) setPull(Math.min(d, 140)); else { setPull(0); } };
    const end = async () => {
      if (y0 == null) return; y0 = null;
      if (d > 90) { setBusy(true); setPull(70); try { await onRefresh(); } finally { setBusy(false); setPull(0); } } else setPull(0);
    };
    window.addEventListener('touchstart', start, { passive: true }); window.addEventListener('touchmove', move, { passive: true }); window.addEventListener('touchend', end);
    return () => { window.removeEventListener('touchstart', start); window.removeEventListener('touchmove', move); window.removeEventListener('touchend', end); };
  }, [onRefresh]);
  return { pull, busy };
}

function useTheme(theme, skin) {
  useEffect(() => {
    const apply = () => {
      const sk = skinById(skin);
      const t = sk.force || (theme === 'auto' ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : theme || 'dark');
      document.documentElement.dataset.theme = t;
      document.documentElement.dataset.skin = sk.id;
      document.querySelector('meta[name=theme-color]')?.setAttribute('content', SKIN_BAR[sk.id]?.[t] || (t === 'light' ? '#f3f5f9' : '#0b0f17'));
      // En el APK: íconos de la barra de estado claros u oscuros según el tema
      if (Capacitor.isNativePlatform()) SystemBars.setStyle({ style: t === 'light' ? SystemBarsStyle.Light : SystemBarsStyle.Dark }).catch(() => {});
    };
    apply();
    const mq = matchMedia('(prefers-color-scheme: light)'); mq.addEventListener?.('change', apply);
    return () => mq.removeEventListener?.('change', apply);
  }, [theme, skin]);
}

// Pantalla de carga con el logo de Control (misma que la de index.html, sin saltos)
function Splash() {
  return (
    <div className="splash" role="status" aria-label="Cargando">
      <div className="splash-logo"><span className="splash-ring" /><span className="splash-ring r2" /><Wallet size={40} color="#fff" /></div>
      <div className="splash-name">Control</div>
      <div className="splash-bar"><i /></div>
    </div>
  );
}

export default function App() {
  const { user, profile, households, hhId, household, settings, toast, online, vehicles, backend, recovery, setRecovery, showToast, householdsLoaded, hhReady, refresh } = useStore();
  const [newPw, setNewPw] = useState('');
  const { screen, params } = useRoute();
  const [quick, setQuick] = useState(false);
  useTheme(settings.theme, settings.skin);
  const onPull = React.useCallback(async () => { try { await refresh(); showToast('Actualizado'); } catch (e) { showToast('No se pudo actualizar: ' + e.message, 'error'); } }, [refresh, showToast]);
  const { pull, busy } = usePullToRefresh(onPull);

  // Al tocar un widget de Android, la app abre en la pantalla elegida
  useEffect(() => {
    if (!user || !hhId) return;
    const run = async () => {
      const r = await consumeWidgetRoute();
      if (!r) return;
      if (r === 'nafta') { if (vehicles.length) go('nuevo', { vehiculo: vehicles[0].id }); else go('vehiculo-editar'); return; }
      const [s, q] = r.split('?');
      go(s, Object.fromEntries(new URLSearchParams(q || '')));
    };
    window.__controlRoute = run;
    run();
    const f = () => document.visibilityState === 'visible' && run();
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, [user, hhId, vehicles]);

  let body;
  if (user === undefined || (user && (!profile || !householdsLoaded)) || (user && hhId && !hhReady)) body = <Splash />;
  else if (!user) body = <Auth />;
  else if (!households.length || !hhId) body = <Onboarding />;
  else {
    const Screen = ROUTES[screen] || Dashboard;
    const tab = TAB_OF[screen] || (['mas', 'avisos', 'hogar', 'ajustes', 'vencimientos', 'cuotas', 'categorias', 'categoria', 'casa', 'casa-editar'].includes(screen) ? 'mas' : 'inicio');
    body = <>
      <Screen key={screen + JSON.stringify(params)} params={params} />
      {(
        <nav className={NO_NAV.includes(screen) ? 'nav mobile-hidden' : 'nav'}>
          <div className="brand"><div className="brand-logo"><Wallet size={20} color="#fff" /></div><div><div className="bold">Control</div><div className="tiny muted ellipsis">{household?.name}</div></div></div>
          <button className={tab === 'inicio' ? 'on' : ''} onClick={() => go('inicio')}><Home size={22} />Inicio</button>
          <button className={tab === 'movimientos' ? 'on' : ''} onClick={() => go('movimientos')}><ListOrdered size={22} />Movimientos</button>
          <button className="fab" aria-label="Cargar" onClick={() => setQuick(true)}><Plus size={28} strokeWidth={2.6} /><span className="fab-label">Cargar</span></button>
          <button className={tab === 'patrimonio' ? 'on' : ''} onClick={() => go('patrimonio')}><Landmark size={22} />Patrimonio</button>
          <button className={tab === 'mas' ? (screen === 'mas' ? 'on' : 'on-m') : ''} onClick={() => go('mas')}><Menu size={22} />Más</button>
          <div className="side-links">
            <button className={screen.startsWith('casa') ? 'on' : ''} onClick={() => go('casa')}><House size={20} />Casa</button>
            <button className={screen === 'vencimientos' ? 'on' : ''} onClick={() => go('vencimientos')}><CalendarClock size={20} />Vencimientos</button>
            <button className={screen === 'cuotas' ? 'on' : ''} onClick={() => go('cuotas')}><CreditCard size={20} />Tarjetas y cuotas</button>
            <button className={screen === 'avisos' ? 'on' : ''} onClick={() => go('avisos')}><Bell size={20} />Avisos</button>
            <button className={screen.startsWith('categ') ? 'on' : ''} onClick={() => go('categorias')}><Tags size={20} />Categorías</button>
            <button className={screen === 'hogar' ? 'on' : ''} onClick={() => go('hogar')}><Users size={20} />Hogar</button>
            <button className={screen === 'ajustes' ? 'on' : ''} onClick={() => go('ajustes')}><SettingsIcon size={20} />Ajustes</button>
          </div>
        </nav>
      )}
      <Sheet open={quick} onClose={() => setQuick(false)} title="¿Qué querés cargar?">
        <div className="quick-grid">
          {[
            ['💸', 'Gasto', '#f87171', () => go('nuevo', { tipo: 'gasto' })],
            ['🏠', 'De la casa', '#00a888', () => go('casa')],
            ['💰', 'Ingreso', '#34d399', () => go('nuevo', { tipo: 'ingreso' })],
            ['⛽', 'Nafta', '#d28e05', () => vehicles.length ? go('nuevo', { vehiculo: vehicles[0].id }) : go('vehiculo-editar')],
            ['📈', 'Inversión', '#338ced', () => go('inversion')],
            ['🛋️', 'Bien', '#9887ef', () => go('bien')],
            ['📅', 'Vencimiento', '#e24d8b', () => go('vencimientos')],
            ['🚗', 'Vehículo', '#00a888', () => go('vehiculo-editar')],
            ['🎯', 'Meta', '#2dd4a7', () => go('patrimonio', { tab: 'metas' })],
            ['🏷️', 'Categoría', '#64748b', () => go('categorias')],
          ].map(([icon, label, color, fn]) => (
            <button key={label} onClick={() => { setQuick(false); fn(); }}>
              <div className="ico" style={{ background: `${color}26` }}>{icon}</div>{label}
            </button>
          ))}
        </div>
      </Sheet>
    </>;
  }

  return (
    <div className={`app${user && hhId && households.length ? ' has-nav' : ''}`}>
      {inFrame && backend.mode === 'local' && <div className="offline" style={{ background: 'var(--info)', color: '#fff' }}>Vista previa · los datos quedan solo en este navegador</div>}
      {!online && <div className="offline">Sin conexión · los cambios pueden no guardarse</div>}
      {body}
      {(pull > 0 || busy) && <div className={`ptr${busy ? ' spin' : ''}`} style={{ transform: `translateY(${Math.min(pull, 110) * 0.6}px)`, opacity: Math.min(1, pull / 90) }}><RefreshCw size={20} style={{ transform: busy ? undefined : `rotate(${pull * 2.5}deg)` }} /></div>}
      {/* Lente para el skin Liquid Glass (refracción del fondo en Chrome/Android) */}
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
        <filter id="lg-refract" x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.006 0.011" numOctaves="2" seed="8" result="noise" />
          <feGaussianBlur in="noise" stdDeviation="2.5" result="soft" />
          <feDisplacementMap in="SourceGraphic" in2="soft" scale="42" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      <Sheet open={!!user && recovery} onClose={() => setRecovery(false)} title="Elegí tu nueva contraseña">
        <p className="muted small" style={{ marginTop: -6 }}>Entraste con el link del email. Poné una contraseña nueva para tu cuenta.</p>
        <input className="input" type="password" autoFocus value={newPw} onChange={e => setNewPw(e.target.value)} placeholder="Nueva contraseña (mínimo 6)" autoComplete="new-password" />
        <button className="btn primary block mt12" disabled={newPw.length < 6} onClick={async () => {
          try { await backend.changePassword(newPw); setNewPw(''); setRecovery(false); showToast('Contraseña actualizada'); history.replaceState(null, '', '#/inicio'); }
          catch (e) { showToast(e.message, 'error'); }
        }}>Guardar contraseña</button>
      </Sheet>
      {toast && <div key={toast.k} className={`toast ${toast.type}`}>{toast.type === 'error' ? <AlertCircle size={18} color="var(--crit)" /> : <CheckCircle2 size={18} color="var(--accent)" />}{toast.msg}</div>}
    </div>
  );
}
