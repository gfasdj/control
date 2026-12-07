import { SKINS, skinById } from '../lib/skins.js';
import React, { useState } from 'react';
import { ChevronRight, Copy, RefreshCw, LogOut, UserMinus, Plus, Download, Upload, Cloud, Smartphone, Moon, Sun, Bell, Share2 } from 'lucide-react';
import { useStore } from '../store.jsx';
import { Topbar, Field, Seg, Toggle, Empty, Sheet, useConfirm } from '../components/ui.jsx';
import { Avatar } from '../components/Avatar.jsx';
import { AvatarEditor } from '../components/AvatarEditor.jsx';
import { AlertCard } from './Dashboard.jsx';
import { DOLAR_TYPES, USER_COLORS } from '../lib/defaults.js';
import { fmtMoney, cls, parseAmount, todayISO, uid } from '../lib/util.js';
import { getCloudConfig, setCloudConfig, setMode } from '../lib/config.js';
import { requestNotifPermission } from '../lib/notify.js';
import { InviteActions } from '../components/Invite.jsx';
import { widgetsAvailable, widgetHidden, setWidgetHidden } from '../lib/widgets.js';
import { go } from '../router.js';

export function More() {
  const { profile, household, alerts, dues, members, backend, user } = useStore();
  const confirm = useConfirm();
  const Row = ({ icon, title, sub, to, badge }) => (
    <button className="item" onClick={() => go(to)}>
      <div className="ico sm" style={{ background: 'var(--card-2)' }}>{icon}</div>
      <div className="grow"><div className="t">{title}</div>{sub && <div className="s">{sub}</div>}</div>
      {badge ? <span className="tag" style={{ color: 'var(--crit)' }}>{badge}</span> : null}
      <ChevronRight size={18} className="faint" />
    </button>
  );
  return (
    <div className="page">
      <Topbar title="Más" />
      <button className="card row" style={{ width: '100%', textAlign: 'left' }} onClick={() => go('perfil')}>
        <Avatar avatar={profile?.avatar} name={profile?.name} color={profile?.color} size={56} ring />
        <div className="grow"><div className="bold" style={{ fontSize: 17 }}>{profile?.name}</div><div className="small muted">{user?.email}</div></div>
        <ChevronRight size={18} className="faint" />
      </button>
      <div className="section-title"><h3>Control</h3></div>
      <div className="list">
        <Row icon="🔔" title="Avisos" sub="Gastos altos, vencimientos, vehículos" to="avisos" badge={alerts.length || null} />
        <Row icon="🏠" title="Casa" sub="Alquiler, expensas, servicios y arreglos" to="casa" />
        <Row icon="📅" title="Vencimientos" sub="Alquiler, expensas, servicios" to="vencimientos" badge={dues.filter(d => d.active !== false && d.nextDate < todayISO()).length || null} />
        <Row icon="💳" title="Cuotas" sub="Compras con tarjeta en cuotas" to="cuotas" />
        <Row icon="🏷️" title="Categorías y límites" sub="Crear categorías y presupuestos" to="categorias" />
        <Row icon="🚗" title="Vehículos" to="patrimonio?tab=vehiculos" />
        <Row icon="🛋️" title="Bienes" to="patrimonio?tab=bienes" />
        <Row icon="🎯" title="Metas de ahorro" to="patrimonio?tab=metas" />
      </div>
      <div className="section-title"><h3>Hogar y cuenta</h3></div>
      <div className="list">
        <Row icon="🏠" title={household?.name || 'Hogar'} sub={`${members.length} miembro${members.length === 1 ? '' : 's'} · invitar a tu pareja o familia`} to="hogar" />
        <Row icon="⚙️" title="Ajustes" sub="Dólar, tema, notificaciones, nube, copia de seguridad" to="ajustes" />
      </div>
      <button className="btn danger block mt24" onClick={async () => { if (await confirm({ title: '¿Cerrar sesión?', ok: 'Cerrar sesión', danger: true })) backend.signOut(); }}><LogOut size={18} /> Cerrar sesión</button>
      <div className="tiny faint mt16" style={{ textAlign: 'center' }}>Control v1.0 · {backend.mode === 'cloud' ? 'sincronizado en la nube' : 'guardado en este dispositivo'}</div>
    </div>
  );
}

export function Alerts() {
  const { alerts, allAlerts, dismissAlert } = useStore();
  const hidden = allAlerts.length - alerts.length;
  return (
    <div className="page">
      <Topbar title="Avisos" sub={alerts.length ? `${alerts.length} activo${alerts.length > 1 ? 's' : ''}` : null} backTo={null} />
      {!alerts.length ? <div className="card"><Empty emoji="✅" title="Todo en orden" text="Cuando gastes de más en alguna categoría, se acerque un vencimiento o toque el service, aparece acá." /></div> :
        <div className="alerts-col stagger">{alerts.map(a => <AlertCard key={a.id} a={a} onDismiss={dismissAlert} />)}</div>}
      {hidden > 0 && <button className="btn ghost block" onClick={() => { localStorage.removeItem('control.dismissed'); location.reload(); }}>Mostrar {hidden} descartado{hidden > 1 ? 's' : ''}</button>}
      <div className="card mt16 small muted">
        Tip: en <b>Categorías</b> podés ponerle un límite mensual a cada una (ej: comida pedida) y marcar cuáles vigilar. También aviso cuando gastás bastante más que tu promedio de los últimos meses.
      </div>
    </div>
  );
}

export function Household() {
  const { household, households, members, user, setHhId, createHousehold, joinHousehold, backend, loadHouseholds, showToast, hhId } = useStore();
  const confirm = useConfirm();
  const [sheet, setSheet] = useState(null);
  const [val, setVal] = useState('');
  const isAdmin = household?.role === 'admin';
  return (
    <div className="page">
      <Topbar title="Hogar" sub="Las finanzas de la casa, compartidas" backTo={null} />
      {household && <>
        <div className="hero" style={{ textAlign: 'center' }}>
          <div className="orb" />
          <div className="label">{household.name}</div>
          <div className="small" style={{ opacity: .75, marginTop: 10 }}>Código del hogar</div>
          <div style={{ fontSize: 36, fontWeight: 800, letterSpacing: '.2em', margin: '4px 0 12px' }}>{household.invite_code}</div>
          <div className="row" style={{ justifyContent: 'center' }}>
            {isAdmin && <button className="btn sm" style={{ background: 'rgba(255,255,255,.15)', color: '#fff', border: 0 }} onClick={async () => { await backend.regenCode(household.id); await loadHouseholds(); showToast('Nuevo código generado'); }}><RefreshCw size={15} /> Nuevo código</button>}
          </div>
          <div className="tiny" style={{ opacity: .7, marginTop: 12 }}>Quien se una ve todos los movimientos compartidos. Los gastos marcados como privados solo los ve quien los cargó.</div>
        </div>
        <div className="section-title"><h3>Invitar a mi pareja o familia</h3></div>
        <InviteActions household={household} />
        <div className="section-title"><h3>Miembros ({members.length})</h3></div>
        <div className="list">
          {members.map(m => (
            <div key={m.user_id} className="item">
              <Avatar avatar={m.profile?.avatar} name={m.profile?.name} color={m.profile?.color} size={42} />
              <div className="grow"><div className="t">{m.profile?.name}{m.user_id === user.id ? ' (vos)' : ''}</div><div className="s">{m.role === 'admin' ? 'Administrador' : 'Miembro'}</div></div>
              {isAdmin && m.user_id !== user.id && <button className="icon-btn" aria-label="Quitar" onClick={async () => { if (await confirm({ title: `¿Quitar a ${m.profile?.name}?`, text: 'Sus movimientos quedan cargados.', ok: 'Quitar', danger: true })) { await backend.removeMember(household.id, m.user_id); showToast('Miembro quitado'); } }}><UserMinus size={17} /></button>}
            </div>
          ))}
        </div>
        {isAdmin && <div className="mt12"><button className="btn block" onClick={() => { setVal(household.name); setSheet('rename'); }}>Cambiar nombre</button></div>}
      </>}
      <div className="section-title"><h3>Mis hogares</h3></div>
      <div className="list">
        {households.map(h => (
          <button key={h.id} className="item" onClick={() => setHhId(h.id)}>
            <div className="ico sm" style={{ background: h.id === hhId ? 'var(--accent-soft)' : 'var(--card-2)' }}>🏠</div>
            <div className="grow t">{h.name}</div>{h.id === hhId && <span className="tag" style={{ color: 'var(--accent)' }}>activa</span>}
          </button>
        ))}
      </div>
      <div className="grid2 mt12">
        <button className="btn" onClick={() => { setVal(''); setSheet('create'); }}><Plus size={16} /> Crear otro hogar</button>
        <button className="btn" onClick={() => { setVal(''); setSheet('join'); }}>Unirme con código</button>
      </div>
      {household && members.length > 1 && <button className="btn ghost block mt12" style={{ color: 'var(--crit)' }} onClick={async () => {
        if (await confirm({ title: `¿Salir de "${household.name}"?`, text: 'Dejás de ver sus datos. Podés volver con el código.', ok: 'Salir', danger: true })) { await backend.removeMember(household.id, user.id); await loadHouseholds(); }
      }}>Salir de este hogar</button>}

      <Sheet open={!!sheet} onClose={() => setSheet(null)} title={sheet === 'create' ? 'Nuevo hogar' : sheet === 'join' ? 'Unirme a un hogar' : 'Cambiar nombre'}>
        <Field hint={sheet === 'create' ? 'Ej: Personal, Casa de la playa. Cada hogar tiene sus propios movimientos y miembros.' : null}>
          <input className="input" value={val} onChange={e => setVal(sheet === 'join' ? e.target.value.toUpperCase() : e.target.value)} placeholder={sheet === 'join' ? 'Código' : 'Nombre'} autoFocus />
        </Field>
        <button className="btn primary block" onClick={async () => {
          try {
            if (sheet === 'create') await createHousehold(val.trim());
            else if (sheet === 'join') await joinHousehold(val.trim());
            else { await backend.renameHousehold(household.id, val.trim()); await loadHouseholds(); }
            setSheet(null);
          } catch (e) { showToast(e.message, 'error'); }
        }} disabled={!val.trim()}>Listo</button>
      </Sheet>
    </div>
  );
}

export function Profile() {
  const { profile, updateProfile, backend, user, showToast } = useStore();
  const [f, setF] = useState({ name: profile?.name || '', avatar: profile?.avatar || '', color: profile?.color || USER_COLORS[0] });
  const [pw, setPw] = useState('');
  return (
    <div className="page no-nav">
      <Topbar title="Mi perfil" backTo={null} />
      <AvatarEditor value={f.avatar} onChange={(a) => setF({ ...f, avatar: a })} name={f.name} color={f.color}
        onPhoto={async (file) => { const up = await backend.uploadFile(`avatars/${user.id}`, file, file.name); return 'photo:' + up.path; }} />
      <div className="mt16" />
      <Field label="Nombre"><input className="input" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></Field>
      <Field label="Tu color"><div className="swatches">{USER_COLORS.map(c => <button key={c} aria-label={c} className={cls('swatch', f.color === c && 'on')} style={{ background: c }} onClick={() => setF({ ...f, color: c })} />)}</div></Field>
      <Field label="Cambiar contraseña"><div className="row"><input className="input grow" type="password" value={pw} onChange={e => setPw(e.target.value)} placeholder="Nueva contraseña" autoComplete="new-password" />
        <button className="btn" disabled={pw.length < 6} onClick={async () => { try { await backend.changePassword(pw); setPw(''); showToast('Contraseña actualizada'); } catch (e) { showToast(e.message, 'error'); } }}>Cambiar</button></div></Field>
      <div className="footer-bar"><button className="btn primary block" onClick={async () => { await updateProfile({ name: f.name.trim() || profile.name, avatar: f.avatar, color: f.color }); showToast('Perfil guardado'); history.back(); }}>Guardar</button></div>
    </div>
  );
}

function WidgetSettings() {
  const { refreshWidgets, showToast } = useStore();
  const [hide, setHide] = useState(widgetHidden());
  return <>
    <div className="section-title"><h3>📱 Widgets</h3></div>
    <div className="card">
      <div className="row"><div className="grow"><div className="bold">Ocultar montos en los widgets</div><div className="small muted">Muestran "$ ••••" en la pantalla de inicio del celular.</div></div>
        <Toggle on={hide} onChange={(v) => { setHide(v); setWidgetHidden(v); refreshWidgets(); showToast(v ? 'Montos ocultos en los widgets' : 'Montos visibles en los widgets'); }} label="Ocultar montos" /></div>
      <div className="small muted mt12">Para agregarlos: mantené apretado un espacio vacío de la pantalla de inicio → <b>Widgets</b> → <b>Control</b>. Hay 4: Resumen del mes, Próximos vencimientos, Carga rápida y La casa.</div>
    </div>
  </>;
}

export function Settings() {
  const { settings, updateSettings, rates, rate, backend, switchBackend, records, hhId, user, showToast, loadRecords } = useStore();
  const confirm = useConfirm();
  const cloud = getCloudConfig();
  const [cfg, setCfg] = useState({ url: cloud?.url || '', key: cloud?.key || '' });
  const [manual, setManual] = useState(settings.manualRate ? String(settings.manualRate) : '');
  const theme = settings.theme || 'dark';

  const exportData = () => {
    const blob = new Blob([JSON.stringify({ app: 'control', version: 1, exportedAt: new Date().toISOString(), records }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `control-backup-${todayISO()}.json`; a.click();
  };
  const importData = async (file) => {
    try {
      const json = JSON.parse(await file.text());
      const list = (json.records || []).map(r => ({ id: r.id || uid(), kind: r.kind, data: r.data, private: !!r.private, household_id: hhId, owner_id: user.id }));
      if (!list.length) return showToast('El archivo no tiene datos', 'error');
      if (!(await confirm({ title: `¿Importar ${list.length} registros?`, text: 'Se suman a la finanza activa (los que ya existen se actualizan).', ok: 'Importar' }))) return;
      await backend.upsertMany(list); await loadRecords(); showToast('Datos importados');
    } catch (e) { showToast('Archivo inválido: ' + e.message, 'error'); }
  };

  return (
    <div className="page">
      <Topbar title="Ajustes" backTo={null} />

      <div className="section-title" style={{ marginTop: 4 }}><h3>💵 Dólar</h3></div>
      <div className="card">
        <Field label="Cotización de referencia" hint="Se usa para pasar dólares a pesos en totales y gráficos.">
          <div className="chips" style={{ flexWrap: 'wrap' }}>
            {DOLAR_TYPES.map(d => {
              const v = rates?.casas?.[d.id]?.venta;
              return <button key={d.id} className={cls('chip', !settings.manualRate && (settings.dolarType || 'blue') === d.id && 'on')} onClick={() => { setManual(''); updateSettings({ dolarType: d.id, manualRate: '' }); }}>{d.label}{v ? ` ${fmtMoney(v)}` : ''}</button>;
            })}
          </div>
        </Field>
        <Field label="O un valor fijo a mano"><div className="row"><input className="input grow num" inputMode="decimal" placeholder="Ej: 1250" value={manual} onChange={e => setManual(e.target.value)} />
          <button className="btn" onClick={() => updateSettings({ manualRate: parseAmount(manual) || '' })}>Usar</button></div></Field>
        <div className="small muted">Ahora: <b className="num">{fmtMoney(rate)}</b>{rates?.at ? ` · actualizado ${new Date(rates.at).toLocaleString('es-AR', { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' })}` : ' · sin conexión a la cotización'}</div>
      </div>

      <div className="section-title"><h3>🎨 Apariencia</h3></div>
      <div className="card">
        <div className="card-title">Skin</div>
        <div className="skin-grid">
          {SKINS.map(sk => (
            <button key={sk.id} type="button" className={cls('skin-opt', (settings.skin || 'control') === sk.id && 'on')} onClick={() => updateSettings({ skin: sk.id })}>
              <div className="skin-prev" data-skin={sk.id}><div className="sp-card"><b>$ 571.966</b><i /></div><div className="sp-btn" /><div className="sp-nav" /></div>
              <div className="nm">{sk.name}{sk.isNew && <span className="new">NUEVO</span>}</div>
              <div className="ds">{sk.desc}</div>
            </button>
          ))}
        </div>
        <div className="divider" />
        <div className="card-title">Modo</div>
        {skinById(settings.skin).force
          ? <div className="small muted">{skinById(settings.skin).name} tiene su propio modo {skinById(settings.skin).force === 'light' ? 'claro' : 'oscuro'}.</div>
          : <Seg options={[{ value: 'dark', label: '🌙 Oscuro' }, { value: 'light', label: '☀️ Claro' }, { value: 'auto', label: 'Automático' }]} value={theme} onChange={(v) => updateSettings({ theme: v })} />}
      </div>

      <div className="section-title"><h3>🔔 Notificaciones</h3></div>
      <div className="card">
        <div className="row"><div className="grow"><div className="bold">Avisarme</div><div className="small muted">Gastos altos, límites, vencimientos, papeles del auto.</div></div>
          <Toggle on={settings.notifications !== false} onChange={async (v) => { if (v) await requestNotifPermission(); updateSettings({ notifications: v }); }} label="Notificaciones" /></div>
        <button className="btn sm mt12" onClick={async () => showToast((await requestNotifPermission()) ? 'Notificaciones activadas' : 'El navegador no dio permiso', 'ok')}><Bell size={14} /> Pedir permiso</button>
      </div>

      {widgetsAvailable() && <WidgetSettings />}

      <div className="section-title"><h3>☁️ Nube y sincronización</h3></div>
      <div className="card">
        <div className="row" style={{ marginBottom: 12 }}>{backend.mode === 'cloud' ? <Cloud size={20} className="pos" /> : <Smartphone size={20} className="muted" />}
          <div className="grow bold">{backend.mode === 'cloud' ? 'Conectado a Supabase' : 'Modo local (solo este dispositivo)'}</div></div>
        <Field label="Project URL"><input className="input" value={cfg.url} onChange={e => setCfg({ ...cfg, url: e.target.value.trim() })} placeholder="https://xxxx.supabase.co" /></Field>
        <Field label="Anon public key"><input className="input" value={cfg.key} onChange={e => setCfg({ ...cfg, key: e.target.value.trim() })} placeholder="eyJ…" /></Field>
        <div className="row">
          <button className="btn primary grow" disabled={!cfg.url || !cfg.key} onClick={async () => {
            if (!(await confirm({ title: 'Conectar a la nube', text: 'Vas a tener que iniciar sesión o crear la cuenta en la nube. Tus datos locales no se pierden: podés exportarlos antes e importarlos después.', ok: 'Conectar' }))) return;
            setCloudConfig(cfg); setMode('cloud'); switchBackend();
          }}>Conectar</button>
          {backend.mode === 'cloud' && <button className="btn grow" onClick={async () => { if (await confirm({ title: 'Usar sin nube', text: 'Pasás al modo local de este dispositivo.', ok: 'Cambiar' })) { setMode('local'); switchBackend(); } }}>Usar local</button>}
        </div>
      </div>

      <div className="section-title"><h3>💾 Copia de seguridad</h3></div>
      <div className="card">
        <div className="small muted" style={{ marginBottom: 12 }}>Exportá todos los datos de esta finanza a un archivo (las fotos y facturas quedan en la nube o en el dispositivo).</div>
        <div className="grid2">
          <button className="btn" onClick={exportData}><Download size={16} /> Exportar</button>
          <label className="btn" style={{ cursor: 'pointer' }}><Upload size={16} /> Importar<input type="file" accept="application/json" hidden onChange={e => { const f = e.target.files[0]; e.target.value = ''; if (f) importData(f); }} /></label>
        </div>
      </div>
    </div>
  );
}
