import React, { useState } from 'react';
import { Copy, Share2, MessageCircle, Check } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { useStore } from '../store.jsx';
import { Sheet } from './ui.jsx';
import { PUBLIC_URL } from '../lib/config.js';

// Link que abre la app y une al hogar automáticamente
export function inviteLink(code) {
  const onWeb = !Capacitor.isNativePlatform() && location.protocol.startsWith('http') && !location.hostname.includes('localhost');
  const base = onWeb ? location.origin + location.pathname : PUBLIC_URL;
  return `${base}#/unirse?codigo=${encodeURIComponent(code)}`;
}

export function inviteText(household) {
  return `¡Hola! Te invito a "${household.name}" en Control, para llevar juntos las finanzas de la casa 🏠💸\n\nEntrá acá y creá tu cuenta (o iniciá sesión): ${inviteLink(household.invite_code)}\n\nSi te pide un código: ${household.invite_code}`;
}

// Botones para mandar la invitación (WhatsApp, compartir, copiar)
export function InviteActions({ household, compact }) {
  const { showToast } = useStore();
  const [copied, setCopied] = useState(false);
  if (!household) return null;
  const text = inviteText(household);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setCopied(true); showToast('Invitación copiada'); setTimeout(() => setCopied(false), 2000); }
    catch { showToast('No se pudo copiar', 'error'); }
  };
  const share = async () => { try { await navigator.share({ text }); } catch {} };
  return (
    <div className={compact ? 'row' : 'col'} style={{ gap: 8, flexWrap: 'wrap' }}>
      <a className="btn primary" style={{ flex: 1, textDecoration: 'none', background: '#25d366', color: '#05230f' }}
        href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">
        <MessageCircle size={18} /> Enviar por WhatsApp
      </a>
      <div className="row" style={{ gap: 8, flex: 1 }}>
        {typeof navigator !== 'undefined' && navigator.share && <button type="button" className="btn grow" onClick={share}><Share2 size={16} /> Compartir</button>}
        <button type="button" className="btn grow" onClick={copy}>{copied ? <Check size={16} /> : <Copy size={16} />} Copiar invitación</button>
      </div>
    </div>
  );
}

export function InviteSheet({ open, onClose }) {
  const { household } = useStore();
  if (!household) return null;
  return (
    <Sheet open={open} onClose={onClose} title="Sumá a tu pareja o familia">
      <p className="muted small" style={{ marginTop: -6 }}>
        Mandale la invitación. Cuando cree su cuenta o inicie sesión con el link, entra directo a <b style={{ color: 'var(--text)' }}>{household.name}</b> y van a ver los mismos ingresos y gastos.
      </p>
      <div className="card" style={{ textAlign: 'center', margin: '6px 0 14px' }}>
        <div className="small muted">Código del hogar</div>
        <div style={{ fontSize: 30, fontWeight: 800, letterSpacing: '.22em' }}>{household.invite_code}</div>
      </div>
      <InviteActions household={household} />
      <div className="tiny faint mt12">Los gastos marcados como "Solo lo veo yo" no se comparten.</div>
    </Sheet>
  );
}
