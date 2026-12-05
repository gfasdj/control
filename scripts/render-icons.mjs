import { chromium } from 'playwright';
import fs from 'fs';
const svg = fs.readFileSync('assets/icon.svg','utf8');
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined }); const p = await b.newPage();
async function r(size, out, {round=false, pad=0}={}) {
  await p.setViewportSize({width:size,height:size});
  const inner = size - pad*2;
  await p.setContent(`<html><body style="margin:0;background:transparent"><div style="width:${size}px;height:${size}px;display:grid;place-items:center;${pad? 'background:linear-gradient(135deg,#2dd4a7,#338ced 55%,#7c5cf0)':''}"><div style="width:${inner}px;height:${inner}px;${round?'border-radius:22%;overflow:hidden':''}">${svg.replace('<svg','<svg width="100%" height="100%"')}</div></div></body></html>`);
  await p.screenshot({path: out, omitBackground: true});
}
await r(512,'public/icons/icon-512.png');
await r(192,'public/icons/icon-192.png');
await r(180,'public/icons/apple-touch-icon.png');
await r(512,'public/icons/maskable-512.png',{pad:52});
await r(1024,'assets/icon-1024.png');
await r(1024,'assets/icon-foreground-1024.png',{pad:0});
await b.close();
