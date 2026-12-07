// Datos de ejemplo para probar la app sin cargar nada (solo modo local).
import { set } from 'idb-keyval';
import { uid } from './util.js';
import { DEFAULT_EXPENSE_CATS, DEFAULT_INCOME_CATS, DEFAULT_ASSET_CATS } from './defaults.js';
import { HOME_CATS } from './home.js';

async function hash(s) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('control:' + s));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export async function loadDemo() {
  const now = new Date();
  const ym = (back) => { const d = new Date(now.getFullYear(), now.getMonth() - back, 1); return iso(d).slice(0, 7); };
  const day = (offset) => { const d = new Date(now); d.setDate(d.getDate() + offset); return iso(d); };
  const A = uid(), B = uid(), hh = uid();
  const pass = await hash('demo');
  await set('l.users', [{ id: A, email: 'demo@control.app', pass }, { id: B, email: 'pareja@control.app', pass }]);
  await set('l.profiles', {
    [A]: { id: A, name: 'Vos (demo)', avatar: 'svg:1,0,1,1,0,1', color: '#2dd4a7', settings: { dashboard: 'completo' } },
    [B]: { id: B, name: 'Pareja (demo)', avatar: 'emoji:🦊|#e24d8b', color: '#e24d8b', settings: {} },
  });
  await set('l.households', [{ id: hh, name: 'Casa (demo)', invite_code: 'DEMO24', created_by: A, created_at: now.toISOString() }]);
  await set('l.members', [{ household_id: hh, user_id: A, role: 'admin' }, { household_id: hh, user_id: B, role: 'miembro' }]);

  const recs = {};
  const add = (kind, data, { owner = A, priv = false } = {}) => {
    const id = uid(); recs[id] = { id, household_id: hh, owner_id: owner, kind, private: priv, data, created_at: now.toISOString(), updated_at: now.toISOString() }; return id;
  };
  const cat = {};
  const mk = (type, list) => list.forEach((c, i) => { cat[c.name] = add('category', { ...c, type, order: i }); });
  const exp = DEFAULT_EXPENSE_CATS.map(c => { const h = HOME_CATS.find(x => x.name === c.name); return h ? { ...c, ...h } : c; });
  HOME_CATS.forEach(h => { if (!exp.some(c => c.name === h.name)) exp.push(h); });
  mk('gasto', exp); mk('ingreso', DEFAULT_INCOME_CATS); mk('bien', DEFAULT_ASSET_CATS);
  recs[cat['Comida pedida']].data.budget = 90000;
  recs[cat['Videojuegos']].data.budget = 60000;
  recs[cat['Supermercado']].data.budget = 450000;

  const gol = add('vehicle', { vtype: 'auto', name: 'El Gol', brand: 'Volkswagen', model: 'Gol Trend', year: 2017, plate: 'AB123CD', fuel: 'Nafta', km: 96500, value: 9500000, serviceEveryKm: 10000, lastServiceKm: 90000, insurer: 'La Segunda', insuranceDue: day(18), vtvDue: day(40), patenteDue: day(6), color: '#338ced' });
  const moto = add('vehicle', { vtype: 'moto', name: 'La moto', brand: 'Honda', model: 'XR 250 Tornado', year: 2020, fuel: 'Nafta', km: 21000, value: 4800000, serviceEveryKm: 5000, lastServiceKm: 17000, color: '#9887ef' });

  const mov = (d, owner) => add('movement', { currency: 'ARS', method: 'debito', cuotas: 1, attachments: [], ...d }, { owner: owner || d.userId || A });
  let kmGol = 96500, kmMoto = 21000;
  for (let b = 5; b >= 0; b--) {
    const m = ym(b); const last = b === 0 ? now.getDate() : 28;
    const dt = (d) => `${m}-${String(Math.min(d, last)).padStart(2, '0')}`;
    const inMonth = (d) => d <= last;
    mov({ type: 'ingreso', amount: 1450000 + (5 - b) * 40000, date: dt(1), categoryId: cat['Sueldo'], note: 'Sueldo', method: 'transferencia', userId: A });
    mov({ type: 'ingreso', amount: 1100000 + (5 - b) * 30000, date: dt(1), categoryId: cat['Sueldo'], note: 'Sueldo', method: 'transferencia', userId: B }, B);
    if (b % 2 === 0) mov({ type: 'ingreso', amount: 180000, date: dt(15), categoryId: cat['Trabajo extra / freelance'], note: 'Trabajo extra', method: 'transferencia', userId: A });
    if (b > 0 && inMonth(5)) mov({ type: 'gasto', amount: 420000 + (5 - b) * 15000, date: dt(5), categoryId: cat['Alquiler'], note: 'Alquiler', method: 'transferencia', userId: A });
    if (inMonth(8)) mov({ type: 'gasto', amount: 85000, date: dt(8), categoryId: cat['Expensas'], note: 'Expensas', method: 'transferencia', userId: B });
    if (inMonth(10)) mov({ type: 'gasto', amount: 32000 + b * 1500, date: dt(10), categoryId: cat['Luz'], note: 'Luz', userId: A });
    if (inMonth(12)) mov({ type: 'gasto', amount: 21000, date: dt(12), categoryId: cat['Gas'], note: 'Gas', userId: B });
    if (inMonth(14)) mov({ type: 'gasto', amount: 28000, date: dt(14), categoryId: cat['Internet y telefonía'], note: 'Internet', userId: A });
    if (b > 0 && inMonth(2)) mov({ type: 'gasto', amount: 15500, date: dt(2), categoryId: cat['Streaming y suscripciones'], note: 'Netflix + Spotify', method: 'credito', userId: B });
    for (let d = 2; d <= last; d += 4) mov({ type: 'gasto', amount: 22000 + (d * 1931 + b * 777) % 38000, date: dt(d), categoryId: cat['Supermercado'], note: d % 8 === 2 ? 'Súper mensual' : 'Súper', userId: d % 3 ? A : B });
    const deliveries = b === 0 ? Math.min(7, Math.ceil(last / 1.2)) : 4 + (b % 2);
    for (let i = 0; i < deliveries; i++) { const d = 1 + i * (b === 0 ? 1 : 6); if (inMonth(d)) mov({ type: 'gasto', amount: 14000 + i * 1300, date: dt(d), categoryId: cat['Comida pedida'], note: ['PedidosYa', 'Rappi', 'Pizzería', 'Sushi'][i % 4], method: 'credito', userId: i % 2 ? B : A }); }
    for (let d = 6; d <= last; d += 10) mov({ type: 'gasto', amount: 26000 + (d * 13) % 9000, date: dt(d), categoryId: cat['Restaurantes y salidas'], note: 'Salida', userId: A });
    for (let d = 3; d <= last; d += 8) { kmGol += 380 + (d % 3) * 40; mov({ type: 'gasto', amount: 48000, date: dt(d), categoryId: cat['Nafta'], note: 'YPF', vehicleId: gol, km: kmGol, litros: 38, userId: A }); }
    if (inMonth(9)) { kmMoto += 600; mov({ type: 'gasto', amount: 16000, date: dt(9), categoryId: cat['Nafta'], note: 'Shell', vehicleId: moto, km: kmMoto, litros: 12, userId: A }); }
    if (inMonth(20)) mov({ type: 'gasto', amount: 9000, date: dt(20), categoryId: cat['Peajes y estacionamiento'], note: 'Peajes', vehicleId: gol, userId: A });
    if (inMonth(18) && b % 2) mov({ type: 'gasto', amount: 25000 + b * 3000, date: dt(18), categoryId: cat['Videojuegos'], note: 'Juego en oferta', method: 'credito', userId: A });
    if (inMonth(22)) mov({ type: 'gasto', amount: 34000, date: dt(22), categoryId: cat['Salud'], note: 'Farmacia', userId: B });
    if (inMonth(16) && b % 3 === 0) mov({ type: 'gasto', amount: 65000, date: dt(16), categoryId: cat['Ropa'], note: 'Zapatillas', method: 'credito', userId: B });
    if (inMonth(25)) mov({ type: 'gasto', amount: 18000, date: dt(25), categoryId: cat['Mascotas'], note: 'Alimento del perro', userId: B });
  }
  mov({ type: 'gasto', amount: 135000, date: ym(4) + '-11', categoryId: cat['Mantenimiento vehículo'], note: 'Service 90.000 km', vehicleId: gol, km: 90100, userId: A });
  mov({ type: 'gasto', amount: 64000, date: ym(1) + '-20', categoryId: cat['Seguro vehículo'], note: 'Seguro Gol', vehicleId: gol, userId: A });
  mov({ type: 'gasto', amount: 1200000, date: ym(3) + '-18', categoryId: cat['Hogar y limpieza'], note: 'Lavarropas', method: 'credito', cuotas: 12, firstInstallment: ym(2), userId: B });
  mov({ type: 'gasto', amount: 720000, date: ym(1) + '-09', categoryId: cat['Videojuegos'], note: 'Joystick + juego', method: 'credito', cuotas: 6, firstInstallment: ym(0), userId: A });
  mov({ type: 'gasto', amount: 360000, date: ym(0) + '-02', categoryId: cat['Ropa'], note: 'Campera', method: 'credito', cuotas: 3, firstInstallment: ym(-1), userId: B });
  add('movement', { type: 'gasto', amount: 40, currency: 'USD', rate: 1200, date: ym(0) + '-03', categoryId: cat['Videojuegos'], note: 'Steam (privado)', method: 'credito', cuotas: 1, userId: A, attachments: [] }, { priv: true });

  const start = (() => { const d = new Date(now.getFullYear() - 1, now.getMonth() - 2, 1); return iso(d); })();
  const end = (() => { const d = new Date(now.getFullYear() + 1, now.getMonth() - 2, 1); return iso(d); })();
  add('home', { name: 'Depto de la calle San Martín', address: 'San Martín 1234, 3°B', type: 'alquiler', rentAmount: 495000, currency: 'ARS', payDay: 10,
    contractStart: start, contractEnd: end, closeDay: 1, dueDay: 10, payDay: 10, repeatUntil: end.slice(0, 7), askEachMonth: true, monthAmounts: { [ym(1)]: 495000 }, adjustEvery: 3, adjustIndex: 'ICL', deposit: 420000, depositCurrency: 'ARS', agency: 'Inmobiliaria Centro', contact: '379 400-0000',
    rentHistory: [{ date: start, amount: 380000 }, { date: ym(9) + '-01', amount: 420000 }, { date: ym(6) + '-01', amount: 452000 }, { date: ym(3) + '-01', amount: 495000 }], attachments: [] });
  mov({ type: 'gasto', amount: 120000, date: ym(2) + '-08', categoryId: cat['Expensas extraordinarias'], note: 'Arreglo del ascensor', method: 'transferencia', userId: B }, B);
  mov({ type: 'gasto', amount: 45000, date: ym(1) + '-15', categoryId: cat['Arreglos y mantenimiento'], note: 'Plomero (pérdida baño)', method: 'efectivo', userId: A });
  mov({ type: 'gasto', amount: 28000, date: ym(0) + '-03', categoryId: cat['Arreglos y mantenimiento'], note: 'Cerrajero', method: 'efectivo', userId: A });
  for (let b = 5; b >= 0; b--) { const m = ym(b); if (b > 0 || now.getDate() >= 11) mov({ type: 'gasto', amount: 14000 + b * 500, date: m + '-11', categoryId: cat['Agua'], note: 'Aguas', userId: B }, B); }
  add('due', { name: 'Alquiler', amount: 495000, currency: 'ARS', categoryId: cat['Alquiler'], nextDate: ym(0) + '-10', day: 10, recurrence: 'mensual', until: end.slice(0, 7), remindDays: 3 });
  add('due', { name: 'Netflix + Spotify', amount: 15500, currency: 'ARS', categoryId: cat['Streaming y suscripciones'], nextDate: ym(0) + '-02', day: 2, recurrence: 'mensual', auto: true, method: 'credito', remindDays: 1 });
  add('due', { name: 'Expensas', amount: 85000, currency: 'ARS', categoryId: cat['Expensas'], nextDate: day(9), day: Number(day(9).slice(8)), recurrence: 'mensual', remindDays: 5 });
  add('due', { name: 'Luz', amount: 33000, currency: 'ARS', categoryId: cat['Luz'], nextDate: day(-1), day: Number(day(-1).slice(8)), recurrence: 'bimestral', remindDays: 3 });
  add('due', { name: 'Internet', amount: 28000, currency: 'ARS', categoryId: cat['Internet y telefonía'], nextDate: day(12), day: Number(day(12).slice(8)), recurrence: 'mensual', remindDays: 3 });
  add('due', { name: 'Seguro del Gol', amount: 64000, currency: 'ARS', categoryId: cat['Seguro vehículo'], nextDate: day(18), day: Number(day(18).slice(8)), recurrence: 'mensual', remindDays: 5 });

  const visa = add('card', { name: 'Visa Galicia', brand: 'visa', last4: '4417', color: '#1e3a8a', closeDay: 26, dueDay: 5, paid: {} });
  const master = add('card', { name: 'Master Santander', brand: 'master', last4: '8820', color: '#7c2d12', closeDay: 3, dueDay: 12, paid: {} });
  // Las compras con tarjeta de la demo se reparten entre las dos tarjetas
  let flip = 0;
  Object.values(recs).forEach(r => { if (r.kind === 'movement' && r.data.method === 'credito') r.data.cardId = (flip++ % 3 === 2) ? master : visa; });
  const viaje = add('goal', { name: 'Vacaciones', target: 3000, currency: 'USD', deadline: ym(-7) + '-01', icon: '🏖️', color: '#00a888', saved: 300 });
  add('goal', { name: 'Fondo de emergencia', target: 3000000, currency: 'ARS', deadline: '', icon: '🛟', color: '#338ced', saved: 600000 });
  add('investment', { type: 'plazo_fijo', name: 'Plazo fijo Banco Nación', currency: 'ARS', amount: 2000000, date: day(-27), tna: 33, days: 30, platform: 'Banco Nación' });
  add('investment', { type: 'remunerada', name: 'Cuenta remunerada', currency: 'ARS', amount: 750000, date: day(-40), tna: 29, platform: 'Mercado Pago' }, { owner: B });
  add('investment', { type: 'ahorro', name: 'Dólares ahorrados', currency: 'USD', amount: 1500, date: ym(5) + '-01', goalId: viaje });
  add('investment', { type: 'cedear', name: 'SPY', currency: 'ARS', amount: 800000, quantity: 20, currentValue: 912000, date: ym(3) + '-10', platform: 'IOL' });
  add('investment', { type: 'fci', name: 'FCI Money Market', currency: 'ARS', amount: 400000, currentValue: 431000, date: ym(2) + '-01', platform: 'Banco' }, { owner: B });
  add('investment', { type: 'cripto', name: 'USDT', currency: 'USD', amount: 300, currentValue: 302, date: ym(1) + '-10', platform: 'Binance' }, { priv: true });

  add('asset', { name: 'PlayStation 5', categoryId: cat['Gaming'], value: 1100000, currency: 'ARS', brand: 'Sony', model: 'Slim', date: ym(7) + '-10', warrantyUntil: day(45), attachments: [] });
  add('asset', { name: 'Heladera No Frost', categoryId: cat['Electrodomésticos'], value: 1300000, currency: 'ARS', brand: 'Samsung', date: ym(10) + '-01', warrantyUntil: day(200), attachments: [] });
  add('asset', { name: 'Lavarropas', categoryId: cat['Electrodomésticos'], value: 1200000, currency: 'ARS', brand: 'Drean', date: ym(3) + '-18', warrantyUntil: day(300), attachments: [] });
  add('asset', { name: 'Sillón 3 cuerpos', categoryId: cat['Muebles'], value: 650000, currency: 'ARS', date: ym(11) + '-01', attachments: [] });
  add('asset', { name: 'Notebook', categoryId: cat['Tecnología'], value: 1050000, currency: 'ARS', brand: 'Lenovo', date: ym(9) + '-01', attachments: [] });

  await set('l.records', recs);
  localStorage.setItem('control.mode', 'local');
  localStorage.setItem('control.hh.' + A, hh);
  localStorage.setItem('control.local.session', A);
}
