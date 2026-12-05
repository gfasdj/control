import React, { useRef, useState } from 'react';
import { Shuffle, Camera } from 'lucide-react';
import { Avatar, parseSvgAvatar, svgAvatarString } from './Avatar.jsx';
import { Seg } from './ui.jsx';
import { SKIN, HAIR_COLORS, HAIR_STYLES, ACCESSORIES, MOUTHS, BG_COLORS, EMOJI_AVATARS, randomAvatar } from '../lib/defaults.js';
import { cls } from '../lib/util.js';
import { prepareFile } from '../lib/images.js';

const Opt = ({ label, list, value, onChange, swatch }) => (
  <div className="field">
    <label>{label}</label>
    {swatch ? (
      <div className="swatches">{list.map((c, i) => <button type="button" key={i} aria-label={`${label} ${i + 1}`} className={cls('swatch', value === i && 'on')} style={{ background: c }} onClick={() => onChange(i)} />)}</div>
    ) : (
      <div className="chips">{list.map((t, i) => <button type="button" key={t} className={cls('chip', value === i && 'on')} onClick={() => onChange(i)}>{t}</button>)}</div>
    )}
  </div>
);

// onPhoto(file) => Promise<string avatar> — si no se pasa, no se ofrece la opción de foto
export function AvatarEditor({ value, onChange, name, color, onPhoto, children }) {
  const initialTab = value?.startsWith('emoji:') ? 'emoji' : value?.startsWith('photo:') ? 'foto' : 'ilustrado';
  const [tab, setTab] = useState(initialTab);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef();
  const o = value?.startsWith('svg:') ? parseSvgAvatar(value) : parseSvgAvatar(randomAvatar(0.42));
  const set = (k, v) => onChange(svgAvatarString({ ...o, [k]: v }));
  const [emoji, emojiBg] = value?.startsWith('emoji:') ? value.slice(6).split('|') : ['🦊', BG_COLORS[0]];

  const tabs = [{ value: 'ilustrado', label: 'Ilustrado' }, { value: 'emoji', label: 'Emoji' }];
  if (onPhoto) tabs.push({ value: 'foto', label: 'Mi foto' });

  return (
    <div className="avatar-editor">
      <div className="ae-preview">
        <div style={{ animation: 'logoIn .5s' }} key={value}><Avatar avatar={value} name={name} color={color} size={104} ring /></div>
        {name && <div className="ae-name bold">{name}</div>}
      </div>
      {children && <div className="ae-extra">{children}</div>}
      <div className="ae-options">
      <Seg options={tabs} value={tab} onChange={(t) => {
        setTab(t);
        if (t === 'emoji' && !value?.startsWith('emoji:')) onChange(`emoji:${emoji}|${emojiBg}`);
        if (t === 'ilustrado' && !value?.startsWith('svg:')) onChange(svgAvatarString(o));
      }} />
      <div className="mt16">
        {tab === 'ilustrado' && <>
          <button type="button" className="btn sm block" onClick={() => onChange(randomAvatar(Math.random()))}><Shuffle size={16} /> Al azar</button>
          <div className="mt12" />
          <Opt label="Piel" list={SKIN} value={o.skin} onChange={v => set('skin', v)} swatch />
          <Opt label="Peinado" list={HAIR_STYLES} value={o.hair} onChange={v => set('hair', v)} />
          <Opt label="Color de pelo" list={HAIR_COLORS} value={o.hairColor} onChange={v => set('hairColor', v)} swatch />
          <Opt label="Accesorio" list={ACCESSORIES} value={o.acc} onChange={v => set('acc', v)} />
          <Opt label="Expresión" list={MOUTHS} value={o.mouth} onChange={v => set('mouth', v)} />
          <Opt label="Fondo" list={BG_COLORS} value={o.bg} onChange={v => set('bg', v)} swatch />
        </>}
        {tab === 'emoji' && <>
          <div className="avatar-pick">
            {EMOJI_AVATARS.map(e => (
              <button type="button" key={e} className={emoji === e ? 'on' : ''} onClick={() => onChange(`emoji:${e}|${emojiBg}`)}>
                <Avatar avatar={`emoji:${e}|${emojiBg}`} size={52} />
              </button>
            ))}
          </div>
          <div className="mt16" />
          <Opt label="Fondo" list={BG_COLORS} value={BG_COLORS.indexOf(emojiBg)} onChange={i => onChange(`emoji:${emoji}|${BG_COLORS[i]}`)} swatch />
        </>}
        {tab === 'foto' && <>
          <button type="button" className="btn block" disabled={busy} onClick={() => fileRef.current.click()}><Camera size={18} /> {busy ? 'Subiendo…' : 'Elegir o sacar foto'}</button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={async (e) => {
            const f = e.target.files[0]; e.target.value = ''; if (!f) return;
            setBusy(true);
            try { const small = await prepareFile(f, 512, 0.82); onChange(await onPhoto(small)); } finally { setBusy(false); }
          }} />
        </>}
      </div>
      </div>
    </div>
  );
}
