import { chromium } from 'playwright';
import fs from 'fs';
const svg = fs.readFileSync('assets/icon.svg', 'utf8');
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined }); const p = await b.newPage();
await p.setViewportSize({ width: 1024, height: 1024 });
// fondo solo
const bgOnly = svg.replace(/<circle cx="256" cy="262"[\s\S]*<\/svg>/, '</svg>');
await p.setContent(`<body style="margin:0">${bgOnly.replace('<svg', '<svg width="1024" height="1024"')}</body>`);
await p.screenshot({ path: 'assets/bg-1024.png' });
// glifo solo, escalado al 86% (zona segura del ícono adaptativo)
const glyph = svg.replace(/<rect width="512" height="512" fill="url\(#bg\)"\/>/, '').replace(/<circle cx="420"[^>]*\/>/, '');
await p.setContent(`<body style="margin:0;background:transparent"><div style="width:1024px;height:1024px;display:grid;place-items:center"><div style="width:880px;height:880px">${glyph.replace('<svg', '<svg width="100%" height="100%"')}</div></div></body>`);
await p.screenshot({ path: 'assets/glyph-1024.png', omitBackground: true });
await b.close();
