// v0.0.5 hotfix ekran goruntuleri: Ayarlar (bilgi yazisiz), Rol Bilgisi, admin 999.999. Bellek ici depo, sahte admin (gercek veri yok).
// Kullanim: npm run build && node scripts/shots-admin.mjs   (cikti: SHOTS_DIR, varsayilan /workspace/cc-v005-work/shots-hotfix)
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { startServer } from '../out/src/server/server.js';
import { Accounts, hashPassword } from '../out/src/server/accounts/service.js';
import { MemoryKV } from '../out/src/server/accounts/store.js';
import { localGate } from '../out/src/server/accounts/http.js';
const here = dirname(fileURLToPath(import.meta.url));
const out = process.env.SHOTS_DIR || '/workspace/cc-v005-work/shots-hotfix'; mkdirSync(out, { recursive: true });
const kv = new MemoryKV(); const acc = new Accounts(kv, async () => true);
await acc.seedAdmin('admin@example.com', await hashPassword('ornek-admin-1'));
const login = await acc.login('admin@example.com', 'ornek-admin-1', 'x');
await acc.buy(login.token, 'offer', 'cube-night'); // harcama: Saman 999.999 kalmali
const srv = await startServer({ port: 0, staticDir: join(here, '..', 'dist', 'client'), gate: localGate(acc) });
const base = `http://127.0.0.1:${srv.port}`;
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const sleep = ms => new Promise(r => setTimeout(r, ms)); const errors = [];
async function page(token) {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  await ctx.addInitScript(t => { try { localStorage.setItem('cc.introBypass', '1'); if (t) localStorage.setItem('cc.auth', t); } catch {} }, token);
  const pg = await ctx.newPage(); pg.on('pageerror', e => errors.push(String(e)));
  await pg.goto(base + '/', { waitUntil: 'load' }); await sleep(1500); return { ctx, pg };
}
try {
  { const { ctx, pg } = await page(null);
    await pg.click('#btnSettings'); await sleep(600); await pg.screenshot({ path: join(out, 'settings.png') });
    await pg.click('#btnRoleInfo'); await sleep(600); await pg.screenshot({ path: join(out, 'role-info.png') });
    await pg.evaluate(() => { document.querySelector('#roleList').scrollTop = 99999; }); await sleep(300); await pg.screenshot({ path: join(out, 'role-info-2.png') });
    await ctx.close(); }
  { const { ctx, pg } = await page(login.token);
    await sleep(800); await pg.screenshot({ path: join(out, 'admin-menu-999999.png') });
    await pg.click('#btnMarket'); await sleep(1200); await pg.screenshot({ path: join(out, 'admin-market-999999.png') });
    await ctx.close(); }
} finally { await browser.close(); srv.close?.(); }
console.log(errors.length ? 'page errors: ' + errors.join(' | ') : 'no page errors', '->', out);
process.exit(0);
