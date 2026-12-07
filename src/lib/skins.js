// Skins de apariencia. "force" fija el modo claro/oscuro porque el skin tiene su propio estilo.
export const SKINS = [
  { id: 'control', name: 'Control', desc: 'El de siempre', force: null },
  { id: 'glass', name: 'Liquid Glass', desc: 'Vidrio líquido, translúcido y con refracción', force: null },
  { id: 'vista', name: 'Windows Vista', desc: 'Aero: vidrio brillante sobre aurora', force: 'dark' },
  { id: 'xp', name: 'Windows XP', desc: 'Luna: ventanas azules y botón verde', force: 'light' },
  { id: 'neon', name: 'Neón', desc: 'Synthwave de los 80: rosa y cian', force: 'dark', isNew: true },
  { id: 'terminal', name: 'Terminal', desc: 'Monitor de fósforo verde', force: 'dark', isNew: true },
  { id: 'papel', name: 'Papel', desc: 'Minimal en blanco y negro, para leer cómodo', force: 'light', isNew: true },
];
export const skinById = (id) => SKINS.find(s => s.id === id) || SKINS[0];

// Color de la barra del navegador / estado según skin y modo
export const SKIN_BAR = {
  glass: { dark: '#0b1026', light: '#e9eefc' }, vista: { dark: '#04121c' }, xp: { light: '#245edc' },
  neon: { dark: '#0d0221' }, terminal: { dark: '#020702' }, papel: { light: '#ffffff' },
};
