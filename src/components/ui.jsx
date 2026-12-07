import React, { useEffect, useRef, useState, createContext, useContext } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, X, Paperclip, FileText, Camera } from 'lucide-react';
import { fmtMoney, monthName, addMonths, cls } from '../lib/util.js';
import { prepareFile } from '../lib/images.js';
import { useStore } from '../store.jsx';
import { go, back } from '../router.js';
import { Avatar } from './Avatar.jsx';

export function CountUp({ value, format = (v) => fmtMoney(v), duration = 900, className }) {
  const [v, setV] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const start = performance.now(); const a = from.current; const b = Number(value) || 0;
    let raf;
    const tick = (t) => {
      const p = Math.min(1, (t - start) / duration); const e = 1 - Math.pow(1 - p, 3);
      setV(a + (b - a) * e);
      if (p < 1) raf = requestAnimationFrame(tick); else from.current = b;
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); from.current = b; };
  }, [value, duration]);
  return <span className={cls('num', className)}>{format(v)}</span>;
}

// "1500000,5" -> "1.500.000,5" (para inputs de montos)
export function formatAmountInput(raw) {
  let t = String(raw ?? '').replace(/[^\d,]/g, '');
  const i = t.indexOf(',');
  let int = i >= 0 ? t.slice(0, i) : t; let dec = i >= 0 ? t.slice(i + 1).replace(/,/g, '').slice(0, 2) : null;
  int = int.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return dec !== null ? `${int || '0'},${dec}` : int;
}
export const amountToInput = (n) => (n === '' || n == null ? '' : formatAmountInput(String(n).replace('.', ',')));

// Input de montos con separador de miles automático
export function AmountInput({ value, onChange, className = 'input num', ...rest }) {
  return (
    <input {...rest} className={className} inputMode="decimal" value={formatAmountInput(value)}
      onChange={(e) => {
        let v = e.target.value; const prev = formatAmountInput(value);
        if (v.length > prev.length && v.endsWith('.')) v = v.slice(0, -1) + ',';   // teclados que solo tienen punto
        onChange(formatAmountInput(v));
      }} />
  );
}

export const Money = ({ v, cur = 'ARS', sign, compact, className, colored }) => (
  <span className={cls('num', className, colored && (v < 0 ? 'neg' : v > 0 ? 'pos' : ''))}>{fmtMoney(v, cur, { sign, compact })}</span>
);

export function Topbar({ title, sub, backTo, right, onBack }) {
  return (
    <div className="topbar">
      {(backTo !== undefined || onBack) && (
        <button className="icon-btn" aria-label="Volver" onClick={onBack || (() => (backTo ? go(backTo) : back()))}><ChevronLeft size={22} /></button>
      )}
      <div className="grow">
        <h1 className="ellipsis">{title}</h1>
        {sub && <div className="sub">{sub}</div>}
      </div>
      {right}
    </div>
  );
}

export function Sheet({ open, onClose, title, children }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [open, onClose]);
  if (!open) return null;
  // En un portal: así ningún contenedor (vidrio, transformaciones) recorta ni mueve la hoja
  return createPortal(
    <>
      <div className="overlay" onClick={onClose} />
      <div className="sheet" role="dialog" aria-label={title}>
        <div className="grab" />
        {title && <h2>{title}</h2>}
        {children}
      </div>
    </>, document.body
  );
}

export const Field = ({ label, hint, children }) => (
  <div className="field">{label && <label>{label}</label>}{children}{hint && <div className="hint">{hint}</div>}</div>
);

export function Seg({ options, value, onChange, className }) {
  return (
    <div className={cls('seg', className)}>
      {options.map(o => (
        <button type="button" key={o.value} className={value === o.value ? 'on' : ''} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

export const Toggle = ({ on, onChange, label }) => (
  <button type="button" role="switch" aria-checked={!!on} aria-label={label} className={cls('toggle', on && 'on')} onClick={() => onChange(!on)} />
);

export function Empty({ emoji = '🌱', title, text, action }) {
  return (
    <div className="empty">
      <div className="e">{emoji}</div>
      <div className="bold" style={{ color: 'var(--text)' }}>{title}</div>
      {text && <div className="small mt8">{text}</div>}
      {action && <div className="mt16">{action}</div>}
    </div>
  );
}

export function Progress({ value, color = 'var(--accent)', height = 8 }) {
  const p = Math.max(0, Math.min(1, value));
  const c = value >= 1 ? 'var(--crit)' : value >= 0.8 ? 'var(--warn)' : color;
  return <div className="progress" style={{ height }}><div style={{ width: `${p * 100}%`, background: c }} /></div>;
}

export function MonthNav({ value, onChange, light }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={cls('month-nav', light && 'page-month')}>
      <button aria-label="Mes anterior" onClick={() => onChange(addMonths(value, -1))}><ChevronLeft size={18} /></button>
      <span role="button" tabIndex={0} className="mn-label" title="Elegir mes" onClick={() => setOpen(true)} onKeyDown={e => e.key === 'Enter' && setOpen(true)}>{monthName(value)}</span>
      <button aria-label="Mes siguiente" onClick={() => onChange(addMonths(value, 1))}><ChevronRight size={18} /></button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Elegir mes">
        <MonthPicker value={value} onPick={(mk) => { onChange(mk); setOpen(false); }} />
      </Sheet>
    </div>
  );
}

// Calendario de meses: año arriba, 12 meses en grilla
export function MonthPicker({ value, onPick }) {
  const now = new Date(); const cur = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const [year, setYear] = useState(Number(value.slice(0, 4)));
  return (
    <div className="mpick">
      <div className="mpick-year">
        <button className="icon-btn" aria-label="Año anterior" onClick={() => setYear(y => y - 1)}><ChevronLeft size={18} /></button>
        <b className="num">{year}</b>
        <button className="icon-btn" aria-label="Año siguiente" onClick={() => setYear(y => y + 1)}><ChevronRight size={18} /></button>
      </div>
      <div className="mpick-grid">
        {Array.from({ length: 12 }, (_, i) => { const mk = `${year}-${String(i + 1).padStart(2, '0')}`; return (
          <button key={mk} className={cls(mk === value && 'on', mk === cur && 'today')} onClick={() => onPick(mk)}>{monthName(mk, true)}</button>
        ); })}
      </div>
      <button className="btn block mt16" onClick={() => onPick(cur)}>Ir al mes actual</button>
    </div>
  );
}

export const Ico = ({ icon, color = '#64748b', size }) => (
  <div className={cls('ico', size)} style={{ background: `${color}26`, color }}><span className="emo">{icon}</span></div>
);

// ---------- Confirmación ----------
const ConfirmCtx = createContext(null);
export function ConfirmProvider({ children }) {
  const [state, setState] = useState(null);
  const ask = (opts) => new Promise(res => setState({ ...opts, res }));
  const close = (v) => { state?.res(v); setState(null); };
  return (
    <ConfirmCtx.Provider value={ask}>
      {children}
      <Sheet open={!!state} onClose={() => close(false)} title={state?.title}>
        {state?.text && <p className="muted" style={{ marginTop: -6 }}>{state.text}</p>}
        <div className="row mt16">
          <button className="btn grow" onClick={() => close(false)}>Cancelar</button>
          <button className={cls('btn grow', state?.danger ? 'danger' : 'primary')} onClick={() => close(true)}>{state?.ok || 'Aceptar'}</button>
        </div>
      </Sheet>
    </ConfirmCtx.Provider>
  );
}
export const useConfirm = () => useContext(ConfirmCtx);

// ---------- Selector de categoría ----------
export function CategoryPicker({ type = 'gasto', value, onChange, filter }) {
  const { cats } = useStore();
  const [open, setOpen] = useState(false);
  const list = cats.filter(c => c.type === type && !c.archived && (!filter || filter(c)));
  const cur = cats.find(c => c.id === value);
  return (
    <>
      <button type="button" className="picker-btn" onClick={() => setOpen(true)}>
        {cur ? <Ico icon={cur.icon} color={cur.color} size="sm" /> : <div className="ico sm" style={{ background: 'var(--card-2)' }}>＋</div>}
        <div className="grow bold">{cur ? cur.name : 'Elegir categoría'}</div>
        <ChevronRight size={18} className="faint" />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Categoría">
        <div className="cat-grid">
          {list.map(c => (
            <button type="button" key={c.id} className={value === c.id ? 'on' : ''} onClick={() => { onChange(c.id); setOpen(false); }}>
              <Ico icon={c.icon} color={c.color} />{c.name}
            </button>
          ))}
        </div>
        <button className="btn block mt16" onClick={() => { setOpen(false); go('categorias', { tipo: type }); }}>Administrar categorías</button>
      </Sheet>
    </>
  );
}

// ---------- Adjuntos: fotos y facturas ----------
export function useFileUrl(path) {
  const { backend } = useStore();
  const [url, setUrl] = useState(null);
  useEffect(() => { let a = true; if (path) backend.fileUrl(path).then(u => a && setUrl(u)); return () => { a = false; }; }, [path, backend]);
  return url;
}

function Thumb({ a, onOpen, onRemove }) {
  const url = useFileUrl(a.path);
  const isImg = a.type?.startsWith('image/');
  return (
    <div className="attach" onClick={() => onOpen(a, url)}>
      {isImg && url ? <img src={url} alt={a.name} /> : <div className="col" style={{ alignItems: 'center', padding: 6 }}><FileText size={22} /><span className="ellipsis" style={{ maxWidth: '100%' }}>{a.name}</span></div>}
      {onRemove && <button type="button" className="x" aria-label="Quitar" onClick={(e) => { e.stopPropagation(); onRemove(a); }}><X size={13} /></button>}
    </div>
  );
}

export function Attachments({ value = [], onChange, prefix, readOnly, label = 'Fotos y facturas' }) {
  const { backend, hhId, showToast } = useStore();
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState(null);
  const input = useRef(); const cam = useRef();
  const add = async (files) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      const out = [];
      for (const f of files) {
        if (f.size > 15 * 1024 * 1024) { showToast(`${f.name} supera 15 MB`, 'error'); continue; }
        const p = await prepareFile(f);
        out.push(await backend.uploadFile(`${hhId}/${prefix || 'general'}`, p, p.name));
      }
      onChange([...value, ...out]);
    } catch (e) { showToast('No se pudo subir: ' + e.message, 'error'); }
    setBusy(false);
  };
  const open = async (a, url) => {
    const u = url || await backend.fileUrl(a.path);
    if (a.type?.startsWith('image/')) setView({ url: u, img: true });
    else if (u) window.open(u, '_blank');
  };
  return (
    <div className="field">
      {label && <label>{label}</label>}
      <div className="attach-grid">
        {value.map(a => <Thumb key={a.path} a={a} onOpen={open} onRemove={readOnly ? null : (x) => onChange(value.filter(v => v.path !== x.path))} />)}
        {!readOnly && <>
          <button type="button" className="attach add" onClick={() => cam.current.click()} disabled={busy}><Camera size={20} /><span>Foto</span></button>
          <button type="button" className="attach add" onClick={() => input.current.click()} disabled={busy}><Paperclip size={20} /><span>{busy ? 'Subiendo…' : 'Archivo'}</span></button>
        </>}
      </div>
      <input ref={input} type="file" hidden multiple accept="image/*,application/pdf" onChange={e => { add([...e.target.files]); e.target.value = ''; }} />
      <input ref={cam} type="file" hidden accept="image/*" capture="environment" onChange={e => { add([...e.target.files]); e.target.value = ''; }} />
      {view && <div className="viewer" onClick={() => setView(null)}><img src={view.url} alt="" /></div>}
    </div>
  );
}

export function MemberPicker({ value, onChange, label }) {
  const { members } = useStore();
  if (members.length < 2) return null;
  return (
    <Field label={label}><div className="chips">
      {members.map(m => (
        <button type="button" key={m.user_id} className={cls('chip', value === m.user_id && 'on')} onClick={() => onChange(m.user_id)}>
          <Avatar avatar={m.profile?.avatar} name={m.profile?.name} color={m.profile?.color} size={22} />{m.profile?.name || 'Miembro'}
        </button>
      ))}
    </div></Field>
  );
}

export const levelLabel = { critical: 'Urgente', warning: 'Atención', info: 'Aviso' };
