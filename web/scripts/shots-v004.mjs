// v0.0.4 ekran goruntuleri: DEAD BODY REPORTED / EMERGENCY MEETING duyurulari ve sohbet (en yeni ustte). Antrenman modunda.
// Kullanim: npm run build && node scripts/shots-v004.mjs   (cikti: /workspace/cc-v004-work/shots)
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { startServer } from '../out/src/server/server.js';
import { MAPS } from '../out/src/shared/map.js';
const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.SHOTS_DIR || '/workspace/cc-v004-work/shots'; mkdirSync(outDir, { recursive: true });
const srv = await startServer({ port: 0, staticDir: join(here, '..', 'dist', 'client') });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
const shot = (pg, n) => pg.screenshot({ path: join(outDir, n) });
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript(() => { try { localStorage.setItem('cc.introBypass', '1'); } catch {} });
  const pg = await ctx.newPage(); pg.on('pageerror', e => errors.push(String(e)));
  await pg.goto(`http://127.0.0.1:${srv.port}/`, { waitUntil: 'load' }); await sleep(1200);
  await pg.click('#btnStart'); await sleep(300); await pg.click('[data-go=train]'); await sleep(1500);
  await pg.evaluate(() => { const g = window.__uuDbg.net.local; Object.assign(g.room.settings, { emergencyCooldown: 0, emergencyMeetings: 3, discussionTime: 30, killCooldown: 45 }); window.__uuDbg.net.send({ t: 'start' }); });
  for (let i = 0; i < 40 && (await pg.evaluate(() => window.__uuDbg.net.local.room.phase)) !== 'playing'; i++) await sleep(500);
  await sleep(1500);
  // 1) ceset: bir botu oldur (horoz adina), cesedin yanina isinlan, bildir
  await pg.evaluate(() => { const g = window.__uuDbg.net.local, r = g.room, me = r.players.get(g.me.id);
    for (const p of r.players.values()) if (p.role === 'rooster') p.killReadyAt = Date.now() + 1e9; // botlar bu sahnede oldurmesin
    const roo = [...r.players.values()].find(p => p.role === 'rooster' && p.id !== me.id), v = [...r.players.values()].find(p => p.role !== 'rooster' && p.id !== me.id);
    if (me.role === 'rooster') { me.role = 'hen'; me.kind = 'hen'; }
    r.killPlayer(v, 'kill', roo ? roo.id : -1); me.x = v.x + 80; me.y = v.y; me.inputs = []; me.send({ t: 'tp', x: me.x, y: me.y }); });
  await sleep(600); await pg.evaluate(() => window.__uuDbg.net.send({ t: 'report' }));
  await sleep(250); await shot(pg, 'splash-body-1-slam.png');
  await sleep(700); await shot(pg, 'splash-body-2.png');
  await sleep(900); await shot(pg, 'splash-body-3.png');
  await sleep(1500);
  // 2) sohbet: botlar ve ben yaziyoruz; en yeni ustte
  await pg.evaluate(() => { const g = window.__uuDbg.net.local, r = g.room; const bots = [...r.players.values()].filter(p => p.id !== g.me.id && p.alive);
    r.chat(bots[0], 'Ilk mesaj: ben Kiler\'deydim'); });
  await sleep(300); await pg.evaluate(() => window.__uuDbg.net.send({ t: 'chat', text: 'Ikinci: cesedi ben buldum' })); await sleep(300);
  await pg.evaluate(() => { const g = window.__uuDbg.net.local, r = g.room; const bots = [...r.players.values()].filter(p => p.id !== g.me.id && p.alive); r.chat(bots[1], 'Ucuncu (en yeni): Misir supheli!'); });
  await sleep(400); await shot(pg, 'chat-meeting-box.png');
  await pg.evaluate(() => window.__uuDbg.openPanel('chat')); await sleep(500); await shot(pg, 'chat-panel.png');
  await pg.evaluate(() => { const g = window.__uuDbg.net.local, r = g.room; const bots = [...r.players.values()].filter(p => p.id !== g.me.id && p.alive); r.chat(bots[2], 'Dorduncu: yeni mesaj ustte belirir'); });
  await sleep(120); await shot(pg, 'chat-panel-new.png');
  // 3) toplantiyi bitir, acil durum dugmesi
  await pg.evaluate(() => { const g = window.__uuDbg.net.local, r = g.room; for (const p of r.players.values()) if (p.alive && r.meeting) { r.meeting.stage = 'voting'; r.vote(p, -1); } });
  await pg.click('[data-close=chat]').catch(() => {});
  for (let i = 0; i < 40 && (await pg.evaluate(() => window.__uuDbg.net.local.room.phase)) !== 'playing'; i++) await sleep(300);
  await sleep(1500);
  await pg.evaluate(() => { const r = window.__uuDbg.net.local.room; r.sab = null; r.lastMeetingEnd = 0; for (const p of r.players.values()) p.emergencyUsed = 0; });
  await pg.evaluate(({ x, y }) => { const g = window.__uuDbg.net.local, me = g.room.players.get(g.me.id); me.x = x; me.y = y + 60; me.inputs = []; me.send({ t: 'tp', x: me.x, y: me.y }); }, MAPS.skeld.emergency);
  await sleep(600); await pg.evaluate(() => window.__uuDbg.net.send({ t: 'emergency' })); console.log('phase after emergency', await pg.evaluate(() => window.__uuDbg.net.local.room.meeting?.stage));
  await sleep(250); await shot(pg, 'splash-emergency-1-slam.png');
  await sleep(700); await shot(pg, 'splash-emergency-2.png');
  await sleep(900); await shot(pg, 'splash-emergency-3.png');
  await sleep(1400); await shot(pg, 'after-splash-meeting.png');
} catch (e) { errors.push('script: ' + e); }
finally { console.log('pageerrors:', errors.length, errors.slice(0, 3)); await browser.close(); await srv.close(); }
