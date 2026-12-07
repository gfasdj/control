import React from 'react';
import { createRoot } from 'react-dom/client';
import { Capacitor } from '@capacitor/core';
import './styles.css';
import './skins.css';
import App from './App.jsx';
import { StoreProvider } from './store.jsx';
import { ConfirmProvider } from './components/ui.jsx';

// Demo en un archivo: si cambian los datos de ejemplo, se recargan desde cero
const DEMO_VERSION = '3';
if (typeof __DEMO__ !== 'undefined' && __DEMO__ && localStorage.getItem('control.demoVersion') !== DEMO_VERSION) {
  try { indexedDB.deleteDatabase('keyval-store'); } catch {}
  Object.keys(localStorage).filter(k => k.startsWith('control.')).forEach(k => localStorage.removeItem(k));
  localStorage.setItem('control.demoVersion', DEMO_VERSION);
}

createRoot(document.getElementById('root')).render(
  <StoreProvider>
    <ConfirmProvider>
      <App />
    </ConfirmProvider>
  </StoreProvider>
);

// PWA (iPhone y navegador): funciona sin conexión y se instala en la pantalla de inicio
if ('serviceWorker' in navigator && !Capacitor.isNativePlatform() && location.protocol === 'https:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
