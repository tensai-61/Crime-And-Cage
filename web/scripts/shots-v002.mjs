// v0.0.2 hizli ekran goruntuleri: intro, menu (katmanlar), lobi/oyun ici HD karakterler, gorev ekranlari.
// Kullanim: npm run build && node scripts/shots-v002.mjs  (SHOTS_DIR, CHROME_PATH)
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { startServer } from '../out/src/server/server.js';
import { Bot } from '../out/test/bot.js';
const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.SHOTS_DIR || join(here, '..', '..', '..', 'web-shots-v002'); mkdirSync(outDir, { recursive: true });
const srv = await startServer({ port: 0, staticDir: join(here, '..', 'dist', 'client'), timings: { countdownS: 1, revealMs: 2500, firstKillCdS: 0, taskMinScale: 0 } });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const errors = [], bots = [];
try {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 })).newPage();
  page.on('pageerror', e => errors.push(String(e)));
  const shot = n => page.screenshot({ path: join(outDir, n) });
  await page.goto(`http://127.0.0.1:${srv.port}`); await sleep(800);
  await shot('01-intro-tap.png');
  await page.mouse.click(640, 360); await sleep(9500); await shot('02-intro-playing.png');
  await page.keyboard.press('Space'); await sleep(1500);
  console.log('intro gizli:', await page.evaluate(() => document.getElementById('intro').hidden), 'seen:', await page.evaluate(() => localStorage.getItem('cc.introSeen')));
  await shot('03-menu.png');
  await page.click('#btnStart'); await sleep(100); await page.click('[data-go="create"]'); await sleep(100); await page.click('#btnCreate');
  await page.waitForFunction(() => window.__uu.room && window.__uu.loadedMap === 'lobby');
  const code = await page.evaluate(() => window.__uu.room.code);
  const COS = [{ hat: 1, glasses: 1 }, { hat: 2, pants: 1, pet: 1 }, { hat: 4, glasses: 3, skin: 1 }, { pants: 3, pet: 2 }];
  for (let i = 0; i < 4; i++) { const b = new Bot(`ws://127.0.0.1:${srv.port}/ws`, 'Bot' + i); await b.open(); b.send({ t: 'join', name: 'Bot' + i, code, cos: COS[i] }); await b.wait(m => m.t === 'joined'); bots.push(b); }
  bots[2].send({ t: 'color', color: 16 }); bots[3].send({ t: 'color', color: 23 });
  await sleep(600); await page.evaluate(() => { window.__uu.panel = null; for (const id of ['custom', 'settings']) document.getElementById(id).hidden = true; });
  await shot('04-lobby.png');
  await page.evaluate(() => window.__uuDbg.net.send({ t: 'start' }));
  await page.waitForFunction(() => window.__uu.phase === 'reveal', null, { timeout: 15000 }); await sleep(800); await shot('05-reveal.png');
  await page.waitForFunction(() => window.__uu.phase === 'playing', null, { timeout: 15000 }); await sleep(500);
  await page.keyboard.down('ArrowRight'); await sleep(250); await shot('06-ingame-walk.png'); await page.keyboard.up('ArrowRight'); await sleep(300);
  await shot('07-ingame.png');
  for (const id of ['kitchen-stove', 'medical-scanner', 'wiring-panel', 'tractor-repair']) {
    await page.evaluate(i => window.__uuDbg.openTask(i), id); await sleep(1500); await shot(`08-task-${id}.png`);
    await page.mouse.click(1280 * (1842 / 1920), 720 * (72 / 1080)); await sleep(200);
  }
  console.log('task panel kapandi:', await page.evaluate(() => document.getElementById('task').hidden));
} finally {
  console.log('errors', errors);
  for (const b of bots) b.close(); await browser.close(); await srv.close();
}
