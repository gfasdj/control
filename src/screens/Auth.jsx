import React, { useEffect, useState } from 'react';
import { Wallet, ChevronLeft, Cloud, Smartphone } from 'lucide-react';
import { useStore } from '../store.jsx';
import { Field, Seg } from '../components/ui.jsx';
import { Avatar } from '../components/Avatar.jsx';
import { AvatarEditor } from '../components/AvatarEditor.jsx';
import { randomAvatar, USER_COLORS } from '../lib/defaults.js';
import { getCloudConfig, setMode, getPendingInvite } from '../lib/config.js';
import { cls } from '../lib/util.js';
import { loadDemo } from '../lib/demo.js';

export default function Auth() {
  const { backend, switchBackend, showToast } = useStore();
  const invite = getPendingInvite();
  const [mode, setModeState] = useState(invite ? 'signup' : 'login');
  const [step, setStep] = useState(1);
  const [f, setF] = useState({ email: '', password: '', name: '', avatar: randomAvatar(Math.random()), color: USER_COLORS[0] });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [localUsers, setLocalUsers] = useState([]);
  const cloudAvailable = !!getCloudConfig();
  const set = (k) => (e) => setF({ ...f, [k]: e?.target ? e.target.value : e });

  useEffect(() => { if (backend.mode === 'local') backend.listLocalUsers().then(async (us) => {
    setLocalUsers(us);
    // Demo en un archivo: entra directo con datos de ejemplo
    if (typeof __DEMO__ !== 'undefined' && __DEMO__ && !us.length) { setBusy(true); await loadDemo(); location.hash = '#/casa'; location.reload(); }
  }); }, [backend]);

  const submit = async (e) => {
    e?.preventDefault(); setError('');
    if (mode === 'signup' && step === 1) {
      if (!f.name.trim()) return setError('Poné tu nombre');
      if (!/^\S+@\S+\.\S+$/.test(f.email)) return setError('Revisá el email');
      if (f.password.length < (backend.mode === 'cloud' ? 6 : 4)) return setError(`La contraseña debe tener al menos ${backend.mode === 'cloud' ? 6 : 4} caracteres`);
      return setStep(2);
    }
    setBusy(true);
    try {
      if (mode === 'login') await backend.signIn(f);
      else await backend.signUp({ ...f, name: f.name.trim() });
    } catch (err) { setError(err.message); if (mode === 'signup') setStep(1); }
    setBusy(false);
  };

  const swap = (m) => { setMode(m); switchBackend(); };

  return (
    <div className={cls('auth-wrap', step === 2 && mode === 'signup' && 'wide')}>
      <aside className="auth-hero">
        <div className="orb" />
        <div className="row" style={{ gap: 12 }}><div className="brand-logo" style={{ width: 46, height: 46, borderRadius: 14 }}><Wallet size={24} color="#fff" /></div><div style={{ fontSize: 22, fontWeight: 800 }}>Control</div></div>
        <div>
          <h2 className="auth-hero-title">Tus finanzas y las de tu casa, en un solo lugar.</h2>
          <ul className="auth-hero-list">
            <li><span>💸</span>Gastos, ingresos y cuotas de tarjeta</li>
            <li><span>🏠</span>Finanzas compartidas con tu hogar</li>
            <li><span>🔔</span>Avisos cuando gastás de más o se acerca un vencimiento</li>
            <li><span>🚗</span>Vehículos, bienes, ahorros e inversiones</li>
            <li><span>💵</span>Pesos y dólares con cotización automática</li>
          </ul>
        </div>
        <div className="small" style={{ opacity: .7 }}>Web, Android y iPhone · los datos se sincronizan</div>
      </aside>
    <div className="auth">
      {step === 2 && mode === 'signup' ? (
        <form onSubmit={submit} style={{ animation: 'pageIn .3s' }}>
          <button type="button" className="icon-btn" onClick={() => setStep(1)} aria-label="Volver"><ChevronLeft /></button>
          <h1 className="mt16" style={{ textAlign: 'left', fontSize: 24 }}>Elegí tu avatar</h1>
          <p className="muted small">Así te van a ver los demás en el hogar. Después podés subir tu propia foto.</p>
          <AvatarEditor value={f.avatar} onChange={set('avatar')} name={f.name} color={f.color}>
            <Field label="Tu color">
              <div className="swatches">{USER_COLORS.map(c => <button type="button" key={c} aria-label={`Color ${c}`} className={cls('swatch', f.color === c && 'on')} style={{ background: c }} onClick={() => set('color')(c)} />)}</div>
            </Field>
            {error && <div className="small" style={{ color: 'var(--crit)', marginBottom: 10 }}>{error}</div>}
            <button className="btn primary block" disabled={busy}>{busy ? 'Creando…' : 'Crear cuenta'}</button>
          </AvatarEditor>
        </form>
      ) : (
        <form onSubmit={submit}>
          <div className="logo"><Wallet size={38} color="#fff" /></div>
          <h1>Control</h1>
          <p className="tagline">Tus finanzas y las de tu casa, en un solo lugar.</p>
          {invite && (
            <div className="card row" style={{ marginBottom: 16, borderColor: 'var(--accent)', background: 'var(--accent-soft)' }}>
              <div style={{ fontSize: 26 }}>🏠</div>
              <div className="grow small"><b>Te invitaron a un hogar.</b><br />Creá tu cuenta (o ingresá si ya tenés) y entrás directo.</div>
            </div>
          )}

          {mode === 'login' && backend.mode === 'local' && localUsers.length > 0 && (
            <div className="mt8" style={{ marginBottom: 14 }}>
              <div className="small muted bold" style={{ marginBottom: 8 }}>Usuarios en este celular</div>
              {localUsers.map(u => (
                <button type="button" key={u.id} className="user-tile" onClick={() => setF({ ...f, email: u.email, password: '' })}>
                  <Avatar avatar={u.avatar} name={u.name} color={u.color} size={40} />
                  <div className="grow"><div className="bold">{u.name}</div><div className="small muted">{u.email}</div></div>
                </button>
              ))}
            </div>
          )}

          <Seg options={[{ value: 'login', label: 'Ingresar' }, { value: 'signup', label: 'Crear cuenta' }]} value={mode} onChange={(m) => { setModeState(m); setError(''); }} />
          <div className="mt16" />
          {mode === 'signup' && <Field label="Nombre"><input className="input" value={f.name} onChange={set('name')} placeholder="Ej: Facundo" autoComplete="given-name" /></Field>}
          <Field label="Email"><input className="input" type="email" inputMode="email" value={f.email} onChange={set('email')} placeholder="tu@email.com" autoComplete="email" /></Field>
          <Field label="Contraseña"><input className="input" type="password" value={f.password} onChange={set('password')} placeholder="••••••" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} /></Field>
          {error && <div className="small" style={{ color: 'var(--crit)', marginBottom: 10 }}>{error}</div>}
          <button className="btn primary block" disabled={busy}>{busy ? 'Un momento…' : mode === 'login' ? 'Ingresar' : 'Siguiente'}</button>
          {mode === 'login' && backend.mode === 'cloud' && (
            <button type="button" className="btn ghost block mt8" onClick={async () => {
              if (!f.email) return setError('Escribí tu email arriba');
              try { await backend.resetPassword(f.email); showToast('Te mandamos un email para cambiarla'); } catch (e) { setError(e.message); }
            }}>Olvidé mi contraseña</button>
          )}

          {backend.mode === 'local' && (
            <button type="button" className="btn block mt12" style={{ borderStyle: 'dashed' }} disabled={busy} onClick={async () => {
              if (localUsers.length && !confirm('Esto reemplaza los datos guardados en este navegador por datos de ejemplo. ¿Seguir?')) return;
              setBusy(true); await loadDemo(); location.hash = '#/inicio'; location.reload();
            }}>✨ Probar con datos de ejemplo</button>
          )}

          <div className="card mt24 small" style={{ padding: 12 }}>
            {backend.mode === 'cloud' ? (
              <div className="row"><Cloud size={18} className="pos" /><div className="grow">Conectado a la nube: los datos se sincronizan entre celulares.</div>
                <button type="button" className="link" onClick={() => swap('local')}>Usar sin nube</button></div>
            ) : (
              <div className="row"><Smartphone size={18} className="muted" /><div className="grow">Modo local: los datos quedan solo en este dispositivo.</div>
                {cloudAvailable && <button type="button" className="link" onClick={() => swap('cloud')}>Usar nube</button>}</div>
            )}
          </div>
        </form>
      )}
    </div>
    </div>
  );
}
