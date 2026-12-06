// v0.0.5 (2) ekran goruntuleri: map-v4 derinlik siralamasi + gorev paneli v4 (Antrenman, sunucusuz). Cikti: SHOTS_DIR.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { startServer } from '../out/src/server/server.js';
const here = dirname(fileURLToPath(import.meta.url));
const out = process.env.SHOTS_DIR || '/workspace/cc-v005-work/shots-hotfix'; mkdirSync(out, { recursive: true });
const srv = await startServer({ port: 0, staticDir: join(here, '..', 'dist', 'client') });
const base = `http://127.0.0.1:${srv.port}`;
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const sleep = ms => new Promise(r => setTimeout(r, ms)); const errors = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  await ctx.addInitScript(() => { try { localStorage.setItem('cc.introBypass', '1'); } catch {} });
  const pg = await ctx.newPage(); pg.on('pageerror', e => errors.push(String(e)));
  await pg.goto(base + '/', { waitUntil: 'load' }); await sleep(1500);
  await pg.click('#btnStart'); await sleep(300); await pg.click('[data-go=train]'); await sleep(1500);
  await pg.evaluate(() => window.__uuDbg.net.send({ t: 'start' }));
  for (let i = 0; i < 40 && (await pg.evaluate(() => window.__uuDbg.net.local.room.phase)) !== 'playing'; i++) await sleep(500);
  await sleep(4000); // rol ekrani gecsin
  const place = async (meXY, botXY) => pg.evaluate(([a, b]) => {
    const g = window.__uuDbg.net.local; g.bots.step = () => {};
    const me = g.me; me.x = a[0]; me.y = a[1];
    const bots = [...g.room.players.values()].filter(p => p !== me && p.alive);
    bots.forEach((p, i) => { if (i === 0 && b) { p.x = b[0]; p.y = b[1]; } else { p.x = 400 + i * 60; p.y = 300; } });
  }, [meXY, botXY]);
  // Kupa toplanti masasi (sortY 2063): ben masanin ARKASINDA (kuzey), bot ONUNDE (zil noktasi)
  await place([5225, 1968], [5300, 2110]); await sleep(2500);
  await pg.screenshot({ path: join(out, 'map-depth-kupa.png') });
  // Yemek: yemek masasi (sortY 1322) arkasi + onu
  await place([6765, 1262], [6800, 1370]); await sleep(2500);
  await pg.screenshot({ path: join(out, 'map-depth-yemek.png') });
  await pg.evaluate(() => window.__uuDbg.openTask('kitchen-stove')); await sleep(1500);
  await pg.screenshot({ path: join(out, 'task-panel-kitchen-stove.png') });
  await pg.evaluate(() => window.__uuDbg.openPanel('task') && 0);
  await pg.keyboard.press('Escape'); await sleep(300);
  await pg.evaluate(() => window.__uuDbg.openTask('wiring-panel')); await sleep(1500);
  await pg.screenshot({ path: join(out, 'task-panel-wiring.png') });
  await ctx.close();
} finally { console.log('pageerrors:', errors.length, errors.slice(0, 3)); await browser.close(); await srv.close?.(); }
process.exit(0);
