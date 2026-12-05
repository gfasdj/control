// Paleta categórica validada (modo oscuro) — orden fijo
export const PALETTE = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'];
export const EXTRA_COLORS = ['#14b8a6', '#f59e0b', '#64748b', '#a855f7', '#06b6d4', '#84cc16', '#f43f5e', '#78716c'];

const c = (name, icon, color, extra = {}) => ({ name, icon, color, ...extra });

// Categorías iniciales de gasto. "group" sirve para los avisos y los filtros.
export const DEFAULT_EXPENSE_CATS = [
  c('Supermercado', '🛒', PALETTE[0], { group: 'Hogar' }),
  c('Comida pedida', '🛵', PALETTE[1], { group: 'Comida', watch: true }),
  c('Restaurantes y salidas', '🍽️', PALETTE[4], { group: 'Comida', watch: true }),
  c('Videojuegos', '🎮', PALETTE[6], { group: 'Ocio', watch: true }),
  c('Streaming y suscripciones', '📺', EXTRA_COLORS[3], { group: 'Ocio', watch: true }),
  c('Nafta', '⛽', PALETTE[3], { group: 'Vehículos', vehicle: true, fuel: true, watch: true }),
  c('Mantenimiento vehículo', '🔧', EXTRA_COLORS[2], { group: 'Vehículos', vehicle: true }),
  c('Seguro vehículo', '🛡️', EXTRA_COLORS[4], { group: 'Vehículos', vehicle: true }),
  c('Patente y VTV', '📋', EXTRA_COLORS[7], { group: 'Vehículos', vehicle: true }),
  c('Peajes y estacionamiento', '🅿️', EXTRA_COLORS[5], { group: 'Vehículos', vehicle: true }),
  c('Alquiler', '🏠', PALETTE[2], { group: 'Vivienda' }),
  c('Expensas', '🏢', EXTRA_COLORS[0], { group: 'Vivienda' }),
  c('Luz', '💡', EXTRA_COLORS[1], { group: 'Servicios' }),
  c('Gas', '🔥', PALETTE[7], { group: 'Servicios' }),
  c('Agua', '💧', '#38bdf8', { group: 'Servicios' }),
  c('Internet y telefonía', '📶', '#6366f1', { group: 'Servicios' }),
  c('Salud', '🩺', PALETTE[5], { group: 'Personal' }),
  c('Ropa', '👕', '#ec4899', { group: 'Personal' }),
  c('Educación', '📚', '#0ea5e9', { group: 'Personal' }),
  c('Mascotas', '🐾', '#a16207', { group: 'Hogar' }),
  c('Hogar y limpieza', '🧽', '#22c55e', { group: 'Hogar' }),
  c('Transporte', '🚌', '#94a3b8', { group: 'Personal' }),
  c('Regalos', '🎁', '#f472b6', { group: 'Ocio' }),
  c('Impuestos', '🧾', '#71717a', { group: 'Otros' }),
  c('Otros gastos', '📦', '#64748b', { group: 'Otros' }),
];

export const DEFAULT_INCOME_CATS = [
  c('Sueldo', '💼', PALETTE[5]),
  c('Trabajo extra / freelance', '🧑‍💻', PALETTE[0]),
  c('Ventas', '🏷️', PALETTE[3]),
  c('Intereses y rendimientos', '📈', PALETTE[2]),
  c('Aguinaldo y bonos', '🎉', PALETTE[6]),
  c('Otros ingresos', '💰', '#64748b'),
];

export const DEFAULT_ASSET_CATS = [
  c('Electrodomésticos', '🧺', PALETTE[0]),
  c('Gaming', '🕹️', PALETTE[6]),
  c('Muebles', '🛋️', PALETTE[3]),
  c('Tecnología', '💻', PALETTE[2]),
  c('Herramientas', '🧰', PALETTE[1]),
  c('Deporte', '🚲', PALETTE[5]),
  c('Otros bienes', '📦', '#64748b'),
];

export const PAY_METHODS = [
  { id: 'efectivo', label: 'Efectivo', icon: '💵' },
  { id: 'debito', label: 'Débito', icon: '💳' },
  { id: 'credito', label: 'Tarjeta de crédito', icon: '💳' },
  { id: 'transferencia', label: 'Transferencia / billetera', icon: '📲' },
];

export const INVEST_TYPES = [
  { id: 'plazo_fijo', label: 'Plazo fijo', icon: '🏦', color: PALETTE[0] },
  { id: 'remunerada', label: 'Cuenta remunerada', icon: '💹', color: PALETTE[2] },
  { id: 'ahorro', label: 'Ahorro / efectivo', icon: '💵', color: PALETTE[5] },
  { id: 'fci', label: 'FCI', icon: '📊', color: PALETTE[6] },
  { id: 'accion', label: 'Acciones', icon: '📈', color: PALETTE[1] },
  { id: 'cedear', label: 'CEDEARs', icon: '🌎', color: PALETTE[4] },
  { id: 'bono', label: 'Bonos / ONs', icon: '📜', color: PALETTE[3] },
  { id: 'cripto', label: 'Cripto', icon: '🪙', color: PALETTE[7] },
];
export const investType = (id) => INVEST_TYPES.find(t => t.id === id) || INVEST_TYPES[2];

export const DUE_RECURRENCE = [
  { id: 'mensual', label: 'Todos los meses', months: 1 },
  { id: 'bimestral', label: 'Cada 2 meses', months: 2 },
  { id: 'trimestral', label: 'Cada 3 meses', months: 3 },
  { id: 'semestral', label: 'Cada 6 meses', months: 6 },
  { id: 'anual', label: 'Una vez al año', months: 12 },
  { id: 'unico', label: 'Una sola vez', months: 0 },
];

export const DOLAR_TYPES = [
  { id: 'blue', label: 'Blue' },
  { id: 'bolsa', label: 'MEP' },
  { id: 'oficial', label: 'Oficial' },
  { id: 'tarjeta', label: 'Tarjeta' },
  { id: 'contadoconliqui', label: 'CCL' },
  { id: 'cripto', label: 'Cripto' },
];

// ---------- Avatares ilustrados ----------
export const SKIN = ['#f6d3b3', '#eab38a', '#d39a6a', '#a8714a', '#7a4e30', '#ffdfc4'];
export const HAIR_COLORS = ['#1f1a17', '#4a2f1d', '#8d5a2b', '#d8a84e', '#b8442c', '#9aa0a6', '#6d28d9', '#0ea5e9'];
export const HAIR_STYLES = ['corto', 'largo', 'rulos', 'rapado', 'rodete', 'flequillo', 'pelado'];
export const ACCESSORIES = ['ninguno', 'anteojos', 'lentes de sol', 'auriculares', 'gorra', 'barba'];
export const MOUTHS = ['sonrisa', 'risa', 'neutral', 'sorpresa'];
export const BG_COLORS = ['#2dd4a7', '#338ced', '#9887ef', '#e24d8b', '#e76624', '#d28e05', '#0aac23', '#334155'];
export const EMOJI_AVATARS = ['🦊', '🐼', '🐯', '🐸', '🐙', '🦁', '🐨', '🐶', '🐱', '🦄', '🐵', '🐧', '🦉', '🐲', '👾', '🤖', '👽', '🎃', '🧉', '⚽'];

export const randomAvatar = (seed = Math.random()) => {
  const r = (n, k) => Math.floor(((seed * 9301 + 49297 * (k + 1)) % 233280) / 233280 * n);
  return `svg:${r(SKIN.length, 1)},${r(HAIR_STYLES.length - 1, 2)},${r(HAIR_COLORS.length - 2, 3)},${r(ACCESSORIES.length, 4)},${r(2, 5)},${r(BG_COLORS.length, 6)}`;
};
export const USER_COLORS = ['#2dd4a7', '#338ced', '#9887ef', '#e24d8b', '#e76624', '#d28e05'];
