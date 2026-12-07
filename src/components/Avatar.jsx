import React, { useEffect, useState } from 'react';
import { SKIN, HAIR_COLORS, HAIR_STYLES, ACCESSORIES, MOUTHS, BG_COLORS } from '../lib/defaults.js';
import { useStore } from '../store.jsx';

export function parseSvgAvatar(s) {
  const [skin, hair, hairColor, acc, mouth, bg] = s.slice(4).split(',').map(Number);
  return { skin: skin || 0, hair: hair || 0, hairColor: hairColor || 0, acc: acc || 0, mouth: mouth || 0, bg: bg || 0 };
}
export const svgAvatarString = (o) => `svg:${o.skin},${o.hair},${o.hairColor},${o.acc},${o.mouth},${o.bg}`;

// Avatar ilustrado dibujado en SVG (sin imágenes externas)
export function AvatarArt({ o }) {
  const skin = SKIN[o.skin % SKIN.length], hc = HAIR_COLORS[o.hairColor % HAIR_COLORS.length], bg = BG_COLORS[o.bg % BG_COLORS.length];
  const style = HAIR_STYLES[o.hair % HAIR_STYLES.length], acc = ACCESSORIES[o.acc % ACCESSORIES.length], mouth = MOUTHS[o.mouth % MOUTHS.length];
  return (
    <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id={`g${bg.slice(1)}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={bg} /><stop offset="1" stopColor={bg} stopOpacity=".65" /></linearGradient></defs>
      <rect width="100" height="100" fill={`url(#g${bg.slice(1)})`} />
      {style === 'largo' && <path d="M22 50 Q20 20 50 18 Q80 20 78 50 L80 92 L20 92 Z" fill={hc} />}
      {style === 'rodete' && <circle cx="50" cy="16" r="11" fill={hc} />}
      {/* cuerpo */}
      <path d="M18 100 Q20 76 50 74 Q80 76 82 100 Z" fill="#ffffff" opacity=".92" />
      <path d="M42 70 h16 v8 q-8 6 -16 0 z" fill={skin} />
      {/* cabeza */}
      <ellipse cx="50" cy="48" rx="22" ry="25" fill={skin} />
      <ellipse cx="28.5" cy="50" rx="4" ry="6" fill={skin} /><ellipse cx="71.5" cy="50" rx="4" ry="6" fill={skin} />
      {/* pelo */}
      {style === 'corto' && <path d="M27 45 Q26 22 50 21 Q75 22 73 45 Q70 32 50 31 Q32 31 27 45 Z" fill={hc} />}
      {style === 'largo' && <path d="M27 48 Q25 22 50 21 Q76 22 73 48 Q68 30 52 30 Q38 34 27 48 Z" fill={hc} />}
      {style === 'rulos' && <g fill={hc}>{[[30, 34], [38, 26], [48, 23], [58, 24], [67, 29], [72, 38], [28, 43], [44, 28], [62, 31]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="8" />)}</g>}
      {style === 'rapado' && <path d="M28 42 Q28 23 50 23 Q72 23 72 42 Q66 30 50 30 Q34 30 28 42 Z" fill={hc} opacity=".55" />}
      {style === 'rodete' && <path d="M27 46 Q26 23 50 22 Q74 23 73 46 Q68 31 50 30 Q32 31 27 46 Z" fill={hc} />}
      {style === 'flequillo' && <path d="M26 50 Q24 21 50 20 Q77 21 74 50 Q72 36 66 33 Q50 42 30 34 Q27 40 26 50 Z" fill={hc} />}
      {/* ojos */}
      <circle cx="41" cy="49" r="2.8" fill="#1f2937" /><circle cx="59" cy="49" r="2.8" fill="#1f2937" />
      <circle cx="42" cy="48" r=".9" fill="#fff" /><circle cx="60" cy="48" r=".9" fill="#fff" />
      <path d="M36 43 q5 -3 10 0 M54 43 q5 -3 10 0" stroke={style === 'pelado' ? '#6b4f3a' : hc} strokeWidth="2" fill="none" strokeLinecap="round" />
      <ellipse cx="35" cy="57" rx="4" ry="2.4" fill="#f87171" opacity=".25" /><ellipse cx="65" cy="57" rx="4" ry="2.4" fill="#f87171" opacity=".25" />
      {/* boca */}
      {mouth === 'sonrisa' && <path d="M42 60 Q50 67 58 60" stroke="#7c2d12" strokeWidth="2.4" fill="none" strokeLinecap="round" />}
      {mouth === 'risa' && <path d="M41 59 Q50 71 59 59 Z" fill="#7c2d12" />}
      {mouth === 'neutral' && <path d="M44 62 H56" stroke="#7c2d12" strokeWidth="2.4" strokeLinecap="round" />}
      {mouth === 'sorpresa' && <ellipse cx="50" cy="62" rx="3.4" ry="4" fill="#7c2d12" />}
      {/* accesorios */}
      {acc === 'barba' && <path d="M29 52 Q30 76 50 78 Q70 76 71 52 Q66 66 50 67 Q34 66 29 52 Z" fill={hc} opacity=".9" />}
      {acc === 'barba' && mouth !== 'neutral' && <path d="M43 61 Q50 65 57 61" stroke="#7c2d12" strokeWidth="2" fill="none" strokeLinecap="round" />}
      {acc === 'anteojos' && <g stroke="#111827" strokeWidth="2" fill="rgba(255,255,255,.18)"><circle cx="41" cy="49" r="7" /><circle cx="59" cy="49" r="7" /><path d="M48 49 h4" /></g>}
      {acc === 'lentes de sol' && <g fill="#111827"><rect x="32" y="44" width="16" height="10" rx="4" /><rect x="52" y="44" width="16" height="10" rx="4" /><rect x="47" y="47" width="6" height="2" /></g>}
      {acc === 'auriculares' && <g><path d="M26 50 Q26 18 50 18 Q74 18 74 50" stroke="#111827" strokeWidth="4" fill="none" /><rect x="21" y="44" width="9" height="15" rx="4" fill="#111827" /><rect x="70" y="44" width="9" height="15" rx="4" fill="#111827" /></g>}
      {acc === 'gorra' && <g><path d="M26 40 Q27 19 50 19 Q73 19 74 40 Z" fill="#ef4444" /><path d="M50 38 Q72 36 86 42 Q72 44 50 42 Z" fill="#b91c1c" /></g>}
    </svg>
  );
}

function usePhotoUrl(path) {
  const { backend } = useStore() || {};
  const [url, setUrl] = useState(path?.startsWith('data:') ? path : null);
  useEffect(() => {
    let alive = true;
    if (path && backend && !path.startsWith('data:')) backend.fileUrl(path).then(u => alive && setUrl(u));
    return () => { alive = false; };
  }, [path, backend]);
  return url;
}

export function Avatar({ avatar, name = '?', color = '#2dd4a7', size = 40, ring }) {
  const style = { width: size, height: size, fontSize: size * 0.42, background: color, boxShadow: ring ? `0 0 0 2px var(--bg), 0 0 0 4px ${color}` : undefined };
  const isPhoto = avatar?.startsWith('photo:');
  const url = usePhotoUrl(isPhoto ? avatar.slice(6) : null);
  if (avatar?.startsWith('svg:')) return <div className="avatar" style={style}><AvatarArt o={parseSvgAvatar(avatar)} /></div>;
  if (avatar?.startsWith('emoji:')) {
    const [e, bg] = avatar.slice(6).split('|');
    return <div className="avatar emoji" style={{ ...style, background: bg || color, fontSize: size * 0.52 }}><span className="emo">{e}</span></div>;
  }
  if (isPhoto && url) return <div className="avatar" style={style}><img src={url} alt={name} /></div>;
  const initials = name.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
  return <div className="avatar" style={style}>{initials}</div>;
}
