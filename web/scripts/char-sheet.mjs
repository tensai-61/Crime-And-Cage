// Karakter sayfasi: tavuk / horoz / civciv / hayalet, yurume kareleri, tum renkler ve kostumler tek PNG'de (QA icin).
// Kullanim: node scripts/char-sheet.mjs [cikti.png]
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const out = process.argv[2] || join(here, '..', '..', '..', 'char-sheet.png');
const entry = `import { drawChicken } from './src/client/chicken.ts';
import { COLORS } from './src/shared/constants.ts';
import { COS_ITEMS, DEFAULT_COS } from './src/shared/cosmetics.ts';
window.sheet = () => {
  const cv = document.createElement('canvas'); cv.width = 1900; cv.height = 1240; const c = cv.getContext('2d');
  c.fillStyle = '#8fc96a'; c.fillRect(0, 0, cv.width, cv.height);
  c.font = '700 26px sans-serif'; c.fillStyle = '#123';
  const kinds = ['hen', 'rooster', 'chick', 'ghost'], walks = [0, Math.PI / 2, Math.PI, 3 * Math.PI / 2];
  kinds.forEach((k, r) => walks.forEach((w, i) => {
    const x = 110 + i * 170, y = 190 + r * 190;
    drawChicken(c, x, y, COLORS[r * 3 % COLORS.length].hex, i % 2 ? -1 : 1, w, 1, k === 'ghost', undefined, k === 'ghost' ? 'hen' : k);
    if (i === 0) c.fillText(k, 20, y - 150);
  }));
  c.fillText('walk: 0 / 1/4 / 1/2 / 3/4', 120, 30);
  COLORS.forEach((col, i) => { const x = 790 + (i % 9) * 122, y = 170 + Math.floor(i / 9) * 190; drawChicken(c, x, y, col.hex, 1, 0, 0.85); c.fillText(col.id, x - 50, y + 26); });
  const slots = ['hat', 'glasses', 'pants', 'skin', 'pet'];
  let n = 0;
  for (const s of slots) COS_ITEMS[s].forEach((id, j) => { if (!j) return; const x = 110 + (n % 12) * 150, y = 880 + Math.floor(n / 12) * 190; n++;
    drawChicken(c, x, y, COLORS[(n * 5) % COLORS.length].hex, 1, 0, 0.9, false, { ...DEFAULT_COS, [s]: j }); c.fillText(s + ':' + id, x - 60, y + 26); });
  return cv.toDataURL('image/png');
};`;
const res = await build({ stdin: { contents: entry, resolveDir: join(here, '..'), loader: 'ts' }, bundle: true, write: false, format: 'iife' });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setContent('<html><body></body></html>');
await page.addScriptTag({ content: res.outputFiles[0].text });
const data = await page.evaluate(() => window.sheet());
await browser.close();
writeFileSync(out, Buffer.from(data.split(',')[1], 'base64'));
console.log('yazildi:', out);
