import React from 'react';
import { createRoot } from 'react-dom/client';
import { Capacitor } from '@capacitor/core';
import './styles.css';
import App from './App.jsx';
import { StoreProvider } from './store.jsx';
import { ConfirmProvider } from './components/ui.jsx';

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
