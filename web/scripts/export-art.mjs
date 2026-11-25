// Varsayilan (kendi) placeholder sanatini PNG + manifest olarak public/art/ altina yazar.
// Kullanim: node scripts/export-art.mjs   (var olan dosyalarin USTUNE yazar; kendi cizimin varsa calistirma)
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const outDir = join(here, '..', 'public', 'art');
const entry = `import { DEFAULT_SPRITES, PROC } from './src/client/procart.ts';
window.exportAll = () => Object.entries(DEFAULT_SPRITES).map(([name, d]) => {
  const K = 2, cv = document.createElement('canvas'); cv.width = d.w * K; cv.height = d.h * K;
  const c = cv.getContext('2d'); c.scale(K, K); c.translate(d.ax, d.ay); PROC[name](c, '#ffffff');
  return { name, file: d.file, data: cv.toDataURL('image/png') }; });
window.defs = DEFAULT_SPRITES;`;
const res = await build({ stdin: { contents: entry, resolveDir: join(here, '..'), loader: 'ts' }, bundle: true, write: false, format: 'iife' });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setContent('<html><body></body></html>');
await page.addScriptTag({ content: res.outputFiles[0].text });
const files = await page.evaluate(() => window.exportAll());
const defs = await page.evaluate(() => window.defs);
await browser.close();
mkdirSync(outDir, { recursive: true });
for (const f of files) writeFileSync(join(outDir, f.file), Buffer.from(f.data.split(',')[1], 'base64'));
writeFileSync(join(outDir, 'manifest.json'), JSON.stringify({ version: 1, note: 'w/h = oyundaki cizim boyutu, ax/ay = capa noktasi, tint=mask: gri tonlu renk maskesi', sprites: defs }, null, 1) + '\n');
console.log(`${files.length} dosya yazildi: ${outDir}`);
