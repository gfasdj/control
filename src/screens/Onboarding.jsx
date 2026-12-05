import React, { useState } from 'react';
import { Home, Users } from 'lucide-react';
import { useStore } from '../store.jsx';
import { Field } from '../components/ui.jsx';
import { Avatar } from '../components/Avatar.jsx';

// Primera vez: crear un hogar (finanza) o unirse a uno con código
export default function Onboarding() {
  const { profile, createHousehold, joinHousehold, backend } = useStore();
  const [name, setName] = useState('Mi casa');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async (fn) => { setBusy(true); setError(''); try { await fn(); } catch (e) { setError(e.message); } setBusy(false); };

  return (
    <div className="auth stagger">
      <div style={{ display: 'grid', placeItems: 'center' }}><Avatar avatar={profile?.avatar} name={profile?.name} color={profile?.color} size={84} ring /></div>
      <h1 className="mt16" style={{ fontSize: 26 }}>¡Hola, {profile?.name}!</h1>
      <p className="tagline">Para empezar, creá tu finanza o sumate a la de tu casa.</p>

      <div className="card">
        <div className="row" style={{ marginBottom: 12 }}><div className="ico" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}><Home size={20} /></div>
          <div><div className="bold">Crear una finanza nueva</div><div className="small muted">Después invitás a los demás con un código.</div></div></div>
        <Field><input className="input" value={name} onChange={e => setName(e.target.value)} placeholder="Ej: Casa, Personal" /></Field>
        <button className="btn primary block" disabled={busy || !name.trim()} onClick={() => run(() => createHousehold(name.trim()))}>Crear</button>
      </div>

      <div className="card">
        <div className="row" style={{ marginBottom: 12 }}><div className="ico" style={{ background: 'rgba(152,135,239,.16)', color: '#9887ef' }}><Users size={20} /></div>
          <div><div className="bold">Unirme con un código</div><div className="small muted">Pedíselo a quien creó la finanza (Más → Hogar).</div></div></div>
        <Field><input className="input" value={code} onChange={e => setCode(e.target.value.toUpperCase())} placeholder="ABC123" maxLength={8} style={{ letterSpacing: '.2em', textAlign: 'center', fontWeight: 800 }} /></Field>
        <button className="btn block" disabled={busy || code.length < 6} onClick={() => run(() => joinHousehold(code))}>Unirme</button>
      </div>
      {error && <div className="small mt12" style={{ color: 'var(--crit)', textAlign: 'center' }}>{error}</div>}
      <button className="btn ghost block mt16" onClick={() => backend.signOut()}>Cerrar sesión</button>
    </div>
  );
}
