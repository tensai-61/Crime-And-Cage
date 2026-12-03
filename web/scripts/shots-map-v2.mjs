// v0.0.3 harita hizalama kontrolu: Antrenman'da oyuncuyu gorev/vent noktalarina isinlar, ekran goruntusu alir.
// Kullanim: npm run build && node scripts/shots-map-v2.mjs   (cikti: /workspace/cc-v003-work/shots/map-*.png)
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { startServer } from '../out/src/server/server.js';
import { STATIONS } from '../out/src/shared/tasks.js';
import { VENTS } from '../out/src/shared/map.js';
const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.SHOTS_DIR || '/workspace/cc-v003-work/shots'; mkdirSync(outDir, { recursive: true });
const srv = await startServer({ port: 0, staticDir: join(here, '..', 'dist', 'client') });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
const spots = process.env.SPOTS ? JSON.parse(process.env.SPOTS) : [...['kitchen-stove', 'camera-monitors', 'water-pump', 'egg-basket', 'trophy-polish'].map(id => ({ name: id, ...STATIONS.find(s => s.id === id) })), ...[2, 10, 0].map(i => ({ name: 'vent' + i, x: VENTS[i].x, y: VENTS[i].y }))];
try {
  for (const [label, vp] of (process.env.HI_ONLY ? [['hi', { width: 1920, height: 1080 }]] : [['hi', { width: 1920, height: 1080 }], ['lo', { width: 1280, height: 720 }]])) {
    const ctx = await browser.newContext({ viewport: vp });
    await ctx.addInitScript(() => { try { localStorage.setItem('cc.introBypass', '1'); localStorage.setItem('cc.name', 'Zeyd'); } catch {} });
    const pg = await ctx.newPage(); pg.on('pageerror', e => errors.push(String(e)));
    await pg.goto(`http://127.0.0.1:${srv.port}/`, { waitUntil: 'load' }); await sleep(1200);
    await pg.click('#btnStart'); await sleep(300); await pg.click('[data-go=train]'); await sleep(1500);
    await pg.evaluate(() => { const g = window.__uuDbg.net.local; g.room.settings.crewVision = 3; g.room.settings.impostorVision = 3; window.__uuDbg.net.send({ t: 'start' }); });
    for (let i = 0; i < 40 && (await pg.evaluate(() => window.__uuDbg.net.local.room.phase)) !== 'playing'; i++) await sleep(500);
    await sleep(2500);
    for (const s of (label === 'hi' ? spots : spots.slice(0, 3))) {
      await pg.evaluate(({ x, y, dy }) => { const g = window.__uuDbg.net.local, p = g.room.players.get(g.me.id); g.room.meeting = null; p.x = x; p.y = y + (dy ?? 90); p.inputs = []; p.send({ t: 'tp', x: p.x, y: p.y }); }, s);
      await sleep(1600);
      if (s.walk) { await pg.keyboard.down(s.walk); await sleep(s.walkMs ?? 2000); await pg.keyboard.up(s.walk); await sleep(400); }
      await pg.screenshot({ path: join(outDir, `${process.env.PREFIX || 'map'}-${label}-${s.name}.png`) });
    }
    await ctx.close();
  }
} finally { console.log('pageerrors:', errors.length, errors.slice(0, 3)); await browser.close(); await srv.close(); }
