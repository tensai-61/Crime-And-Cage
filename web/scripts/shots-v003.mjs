// v0.0.3 hizli ekran goruntuleri: kostum secici, (opsiyonel) antrenman. Kullanim: npm run build && node scripts/shots-v003.mjs
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { startServer } from '../out/src/server/server.js';
const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.SHOTS_DIR || '/workspace/cc-v003-work/shots'; mkdirSync(outDir, { recursive: true });
const srv = await startServer({ port: 0, staticDir: join(here, '..', 'dist', 'client') });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript(() => { try { localStorage.setItem('cc.introBypass', '1'); localStorage.setItem('cc.name', 'Zeyd'); } catch {} });
  const pg = await ctx.newPage(); pg.on('pageerror', e => errors.push(String(e)));
  await pg.goto(`http://127.0.0.1:${srv.port}/`, { waitUntil: 'load' }); await sleep(1500);
  await pg.screenshot({ path: join(outDir, 'v003-menu.png') });
  await pg.evaluate(() => document.querySelector('#btnCustomize')?.click()); await sleep(1500);
  await pg.screenshot({ path: join(outDir, 'v003-costume-hat.png') });
  for (const slot of ['glasses', 'pants', 'skin']) { await pg.evaluate(s => document.querySelector(`#cosTabs [data-slot=${s}]`)?.click(), slot); await sleep(900); await pg.screenshot({ path: join(outDir, `v003-costume-${slot}.png`) }); }
  if (process.env.TRAIN) { await pg.evaluate(() => document.querySelector('[data-mclose]')?.click()); await sleep(300);
    await pg.click('#btnStart'); await sleep(500); await pg.screenshot({ path: join(outDir, 'v003-play-panel.png') });
    await pg.click('[data-go=train]'); await sleep(2500); await pg.screenshot({ path: join(outDir, 'v003-train-lobby.png') });
    // rol gosterimi: tum ozel tavuk/civciv rolleri acik -> oyuncuya buyuk olasilikla ozel rol duser
    await pg.evaluate(() => { const g = window.__uuDbg.net.local; for (const k of Object.keys(g.room.settings)) if (k.startsWith('rc_')) g.room.settings[k] = 1; g.room.settings.impostors = 2; window.__uuDbg.net.send({ t: 'start' }); });
    for (let i = 0; i < 40; i++) { await sleep(300); if (await pg.evaluate(() => window.__uu?.phase === 'reveal' || !!window.__uu?.role)) break; }
    await sleep(700); await pg.screenshot({ path: join(outDir, 'v003-train-role-reveal.png') });
    await sleep(6000);
    await pg.screenshot({ path: join(outDir, 'v003-train-reveal-or-play.png') }); await sleep(8000);
    await pg.screenshot({ path: join(outDir, 'v003-train-play-1.png') }); await sleep(12000);
    await pg.screenshot({ path: join(outDir, 'v003-train-play-2.png') });
    const info = await pg.evaluate(() => ({ phase: window.__uu?.phase, role: window.__uu?.role, n: window.__uu?.room?.players?.length }));
    console.log('train', JSON.stringify(info)); }
} finally { console.log('pageerrors:', errors.length, errors.slice(0, 3)); await browser.close(); await srv.close(); }
