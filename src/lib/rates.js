// Cotización del dólar (dolarapi.com, gratis y sin clave). Se guarda la última conocida.
const LS = 'control.rates';

export function cachedRates() {
  try { return JSON.parse(localStorage.getItem(LS) || 'null'); } catch { return null; }
}

export async function fetchRates() {
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 8000);
  try {
    const r = await fetch('https://dolarapi.com/v1/dolares', { signal: ctrl.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const arr = await r.json();
    const out = { at: new Date().toISOString(), casas: {} };
    arr.forEach(x => { out.casas[x.casa] = { compra: x.compra, venta: x.venta, nombre: x.nombre, fecha: x.fechaActualizacion }; });
    localStorage.setItem(LS, JSON.stringify(out));
    return out;
  } finally { clearTimeout(t); }
}

// Valor de 1 USD en pesos según la casa elegida y/o valor manual
export function usdRate(rates, settings = {}) {
  if (settings.manualRate) return Number(settings.manualRate);
  const casa = settings.dolarType || 'blue';
  const v = rates?.casas?.[casa]?.venta || rates?.casas?.blue?.venta || rates?.casas?.oficial?.venta;
  return v || Number(settings.lastKnownRate) || 1000;
}

export const toARS = (amount, cur, rate) => (cur === 'USD' ? amount * rate : amount);
export const toUSD = (amount, cur, rate) => (cur === 'USD' ? amount : amount / rate);
