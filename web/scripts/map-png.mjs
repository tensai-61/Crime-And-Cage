// Gelistirici araci: tum haritayi (sis yok, oda adlariyla) tek PNG olarak cizer. Oyuna dahil degil.
// Kullanim: node scripts/map-png.mjs [cikti.png]
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const out = process.argv[2] || join(here, '..', '..', '..', 'shots', 'harita-tepeden.png');
const entry = `import { drawMap } from './src/client/draw.ts'; import { MAPS, MAP_NAME, MAP_BOUNDS } from './src/shared/map.ts';
window.render = () => { const B = MAP_BOUNDS, pad = 160, sc = 0.25, top = 150;
  const w = Math.round((B.x1 - B.x0 + pad * 2) * sc), h = Math.round((B.y1 - B.y0 + pad * 2) * sc) + top;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d');
  c.fillStyle = '#05070d'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#ffd34d'; c.font = '800 64px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText(MAP_NAME, w / 2, 95);
  c.save(); c.translate(0, top); c.scale(sc, sc); c.translate(-B.x0 + pad, -B.y0 + pad);
  const m = MAPS.skeld; drawMap(c, m, { x0: -1e9, y0: -1e9, x1: 1e9, y1: 1e9 }, false);
  c.font = '800 110px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 18; c.strokeStyle = '#000c';
  for (const r of m.rooms) { const x = (r.x0 + r.x1) / 2, y = (r.y0 + r.y1) / 2; c.strokeText(r.label, x, y); c.fillStyle = '#fff'; c.fillText(r.label, x, y); }
  c.restore(); return cv.toDataURL('image/png'); };`;
const res = await build({ stdin: { contents: entry, resolveDir: join(here, '..'), loader: 'ts' }, bundle: true, write: false, format: 'iife' });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setContent('<html><body></body></html>');
await page.addScriptTag({ content: res.outputFiles[0].text });
const url = await page.evaluate(() => window.render());
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
await browser.close();
console.log('yazildi:', out);
