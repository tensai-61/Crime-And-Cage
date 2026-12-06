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
const mails = []; const kv = new MemoryKV(); const acc = new Accounts(kv, async m => { mails.push(m); return true; });
const srv = await startServer({ port: 0, staticDir: join(here, '..', 'dist', 'client'), gate: localGate(acc) });
const base = `http://127.0.0.1:${srv.port}`;
await acc.register('zeyd@example.com', 'ornek-sifre-1', 'x'); const v = await acc.verify('zeyd@example.com', mails.at(-1).devCode);
const a = await kv.get('acct', 'zeyd@example.com'); a.wallet.saman = 420; await kv.put('acct', a.email, a);
await acc.buy(v.token, 'cube', 'barn1'); await acc.buy(v.token, 'cube', 'barn1'); await acc.buy(v.token, 'item', 'hat.straw');
await acc.setProfile(v.token, 'Zeyd', { skin: 0, pet: 0, plate: 0, pants: 0, hat: 2, glasses: 1 });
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
    await pg.click('#btnMarket'); await sleep(800); await pg.screenshot({ path: join(out, 'market-bundles.png') });
    await pg.click('#mkTabs [data-tab=cube]'); await sleep(600); await pg.screenshot({ path: join(out, 'market.png') });
    await pg.click('#mkTabs [data-tab=items]'); await sleep(600); await pg.screenshot({ path: join(out, 'market-items.png') });
    await pg.click('#marketPanel [data-mclose]'); await sleep(200);
    await pg.click('#btnStart'); await sleep(300); await pg.click('[data-go=create]'); await sleep(400); await pg.click('#btnCreate'); await sleep(2500);
    await pg.evaluate(() => document.getElementById('btnLobbyCos')?.click()); await sleep(1200);
    await pg.screenshot({ path: join(out, 'lobby-customise.png') });
    await ctx.close(); }
  { const { ctx, pg } = await page('');
    await pg.click('#btnSettings'); await sleep(300); await pg.click('#btnAccCreate'); await sleep(400); await pg.screenshot({ path: join(out, 'account-register.png') });
    await pg.click('#accPanel [data-mclose]'); await sleep(200);
    await pg.click('#btnStart'); await sleep(300); await pg.click('[data-go=train]'); await sleep(1500);
    await pg.evaluate(() => window.__uuDbg.net.send({ t: 'start' }));
    for (let i = 0; i < 40 && (await pg.evaluate(() => window.__uuDbg.net.local.room.phase)) !== 'playing'; i++) await sleep(500);
    await sleep(2500);
    await pg.evaluate(() => window.__uuDbg.net.local.room.endGame('hen', 'win.tasks'));
    await sleep(1050); await pg.screenshot({ path: join(out, 'end-fade.png') });
    await sleep(1500); await pg.screenshot({ path: join(out, 'end-screen.png') });
    await ctx.close(); }
} finally { console.log('pageerrors:', errors.length, errors.slice(0, 3)); await browser.close(); await srv.close(); }
