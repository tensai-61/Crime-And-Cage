// v0.0.5 ekran goruntuleri: lobi kostum, market, oyun sonu kararma. Bellek ici hesap deposu (gercek veri yok).
// Kullanim: npm run build && node scripts/shots-v005.mjs   (cikti: SHOTS_DIR, varsayilan /workspace/cc-v005-work/shots)
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { startServer } from '../out/src/server/server.js';
import { Accounts } from '../out/src/server/accounts/service.js';
import { MemoryKV } from '../out/src/server/accounts/store.js';
import { localGate } from '../out/src/server/accounts/http.js';
const here = dirname(fileURLToPath(import.meta.url));
const out = process.env.SHOTS_DIR || '/workspace/cc-v005-work/shots'; mkdirSync(out, { recursive: true });
const mails = []; const kv = new MemoryKV(); const acc = new Accounts(kv, async m => { mails.push(m); return true; }); acc.awaitMail = true;
const srv = await startServer({ port: 0, staticDir: join(here, '..', 'dist', 'client'), gate: localGate(acc) });
const base = `http://127.0.0.1:${srv.port}`;
await acc.register('zeyd@example.com', 'ornek-sifre-1', 'x'); const v = await acc.verify('zeyd@example.com', mails.at(-1).devCode);
const a = await kv.get('acct', 'zeyd@example.com'); a.wallet.saman = 16000; a.wallet.level = 30; await kv.put('acct', a.email, a);
for (const o of ['cube-night', 'cube-kitchen', 'bundle-kovboy']) await acc.buy(v.token, 'offer', o);
await acc.buy(v.token, 'active', 'cube-night');
{ const x = await kv.get('acct', a.email); x.wallet.points['cube-night'] = 2600; await kv.put('acct', a.email, x); }
for (const it of ['plate.night', 'pants.pajamas', 'hat.beanie']) await acc.buy(v.token, 'cubeItem', 'cube-night', it);
await acc.buy(v.token, 'item', 'glasses.round');
const { idsToCos } = await import('../out/src/shared/cosmetics.js');
await acc.setProfile(v.token, 'Zeyd', idsToCos({ plate: 'night', pants: 'pajamas', hat: 'cowboy', glasses: 'round' }));
const { Bot } = await import('../out/test/bot.js');
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const sleep = ms => new Promise(r => setTimeout(r, ms)); const errors = [];
async function page(token) {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  await ctx.addInitScript(t => { try { localStorage.setItem('cc.introBypass', '1'); if (t) localStorage.setItem('cc.auth', t); } catch {} }, token);
  const pg = await ctx.newPage(); pg.on('pageerror', e => errors.push(String(e)));
  await pg.goto(base + '/', { waitUntil: 'load' }); await sleep(1500); return { ctx, pg };
}
try {
  { const { ctx, pg } = await page(v.token);
    await pg.click('#btnMarket'); await sleep(1200); await pg.screenshot({ path: join(out, 'market-offers.png') });
    await pg.click('#mkTabs [data-tab=cubes]'); await sleep(900); await pg.screenshot({ path: join(out, 'market-cubes.png') });
    await pg.click('#mkTabs [data-tab=shop]'); await sleep(900); await pg.screenshot({ path: join(out, 'market-shop.png') });
    await pg.click('#mkTabs [data-tab=levels]'); await sleep(900); await pg.screenshot({ path: join(out, 'market-levels.png') });
    await pg.click('#marketPanel [data-mclose]'); await sleep(200);
    await pg.click('#btnStart'); await sleep(300); await pg.click('[data-go=create]'); await sleep(400); await pg.click('#btnCreate'); await sleep(2500);
    await pg.screenshot({ path: join(out, 'lobby-nameplate-badge.png') });
    await pg.evaluate(() => document.getElementById('btnLobbyCos')?.click()); await sleep(1500);
    await pg.screenshot({ path: join(out, 'lobby-customise.png') });
    await pg.evaluate(() => document.querySelector('#cosPanel [data-mclose]')?.click()); await sleep(300);
    const code = await pg.evaluate(() => window.__uuDbg.net.session?.code ?? null);
    const bots = [];
    if (code) for (const n of ['B', 'C', 'D', 'E']) { const b = new Bot(`ws://127.0.0.1:${srv.port}/ws`, n); await b.open(); b.send({ t: 'join', name: n, code }); await b.wait(m => m.t === 'joined' || m.t === 'error').catch(() => {}); bots.push(b); console.log('bot', n, b.id); }
    await sleep(1200);
    await pg.evaluate(() => window.__uuDbg.net.send({ t: 'start' }));
    await sleep(12000); await pg.screenshot({ path: join(out, 'ingame-nameplate-badge.png') });
    for (const b of bots) b.close();
    await ctx.close(); }
  { const { ctx, pg } = await page('');
    await pg.click('#btnStart'); await sleep(300); await pg.click('[data-go=train]'); await sleep(1500);
    await pg.evaluate(() => window.__uuDbg.net.send({ t: 'start' }));
    for (let i = 0; i < 40 && (await pg.evaluate(() => window.__uuDbg.net.local.room.phase)) !== 'playing'; i++) await sleep(500);
    await sleep(2500);
    await pg.evaluate(() => window.__uuDbg.net.local.room.endGame('hen', 'win.tasks'));
    await sleep(1050); await pg.screenshot({ path: join(out, 'end-fade.png') });
    await sleep(1500); await pg.screenshot({ path: join(out, 'end-screen.png') });
    await ctx.close(); }
} finally { console.log('pageerrors:', errors.length, errors.slice(0, 3)); await browser.close(); await srv.close(); }
