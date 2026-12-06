// v0.0.5 (3) UI denetimi: her gorunur dugme/etiket icin (1) yazi tasmasi, (2) ustu kapali mi (elementFromPoint), (3) kostum listesi kaydirma.
// Kullanim: npm run build && node scripts/ui-audit.mjs [etiket]   Cikti: AUDIT_DIR/<etiket>-*.png + report.json. Bellek ici depo (gercek veri yok).
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { startServer } from '../out/src/server/server.js';
import { Accounts, hashPassword } from '../out/src/server/accounts/service.js';
import { MemoryKV } from '../out/src/server/accounts/store.js';
import { localGate } from '../out/src/server/accounts/http.js';
const here = dirname(fileURLToPath(import.meta.url)), tag = process.argv[2] || 'after';
const out = process.env.AUDIT_DIR || '/workspace/cc-v005-work/audit'; mkdirSync(out, { recursive: true });
const kv = new MemoryKV(); const acc = new Accounts(kv, async () => true);
await acc.seedAdmin('admin@example.com', await hashPassword('ornek-admin-1'));
const tok = (await acc.login('admin@example.com', 'ornek-admin-1', 'x')).token;
const srv = await startServer({ port: 0, staticDir: join(here, '..', 'dist', 'client'), gate: localGate(acc) });
const base = `http://127.0.0.1:${srv.port}`;
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SIZES = (process.env.SIZES || '1280x720,1366x768,1920x1080,390x844').split(',').map(s => s.split('x').map(Number));
const problems = []; const shots = [];
// sayfadaki gorunur dugmeleri denetle
const AUDIT = () => {
  const res = [];
  const vis = el => { const r = el.getBoundingClientRect(), cs = getComputedStyle(el); return r.width > 2 && r.height > 2 && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0.05 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth; };
  const name = el => (el.id ? '#' + el.id : '') + (el.dataset.go ? `[go=${el.dataset.go}]` : '') + (el.dataset.tab ? `[tab=${el.dataset.tab}]` : '') + ' ' + (el.textContent || el.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 30);
  const els = [...document.querySelectorAll('button, .wbtn, .gbtn, a[href], select, [data-tab], .mkcard, .lbl, .msign, .mcard button')].filter(vis);
  for (const el of els) {
    // tasma: kutu icinde metin kesiliyor mu (scroll boyutu ya da metin araligi disari tasiyor mu)
    const r = el.getBoundingClientRect();
    let over = el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 2;
    if (!over && el.childNodes.length) { const rg = document.createRange(); rg.selectNodeContents(el); const t = rg.getBoundingClientRect(); if (t.width && (t.left < r.left - 2 || t.right > r.right + 2 || t.top < r.top - 2 || t.bottom > r.bottom + 2)) over = true; }
    if (over && !el.matches('.lbl, .mkcard')) res.push({ kind: 'overflow', el: name(el), sw: el.scrollWidth, cw: el.clientWidth, sh: el.scrollHeight, ch: el.clientHeight });
    else if (over && el.matches('.lbl')) res.push({ kind: 'overflow', el: name(el), sw: el.scrollWidth, cw: el.clientWidth });
    if (el.matches('button, .wbtn, .gbtn, a[href], select, [data-tab]')) {
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); const r = el.getBoundingClientRect(); // kayan listede once gorunur yap
      const pts = [[0.5, 0.5], [0.25, 0.5], [0.75, 0.5]]; let ok = 0, by = '';
      for (const [fx, fy] of pts) { const x = r.left + r.width * fx, y = r.top + r.height * fy; if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) { ok++; continue; } const h = document.elementFromPoint(x, y); if (h && (h === el || el.contains(h) || h.contains(el) && h.tagName === 'LABEL')) ok++; else by = h ? (h.id ? '#' + h.id : h.tagName + '.' + h.className) : 'null'; }
      if (ok === 0) res.push({ kind: 'covered', el: name(el), by });
    }
  }
  return res;
};
async function check(pg, state, size) {
  await sleep(350);
  const r = await pg.evaluate(AUDIT);
  for (const p of r) problems.push({ size, state, ...p });
  return r;
}
async function snap(pg, f) { const p = join(out, `${tag}-${f}.png`); await pg.screenshot({ path: p }); shots.push(p); }
try {
  for (const [w, h] of SIZES) for (const lang of ['tr', 'en']) {
    const size = `${w}x${h}-${lang}`, mobile = w < h;
    const ctx = await browser.newContext({ viewport: { width: mobile ? h : w, height: mobile ? w : h }, hasTouch: mobile, isMobile: mobile }); // mobil: yatay
    await ctx.addInitScript(([t, l]) => { try { localStorage.setItem('cc.introBypass', '1'); localStorage.setItem('cc.lang', l); if (t) localStorage.setItem('cc.auth', t); } catch {} }, [tok, lang]);
    const pg = await ctx.newPage(); await pg.goto(base + '/', { waitUntil: 'load' }); await sleep(1500);
    const big = w === 1366 || mobile;
    await check(pg, 'menu', size); if (big) await snap(pg, `${size}-menu`);
    await pg.click('#btnSettings'); await check(pg, 'ayarlar', size); if (big) await snap(pg, `${size}-ayarlar`);
    await pg.click('#btnRoleInfo'); await check(pg, 'rolbilgisi', size);
    await pg.evaluate(() => document.querySelector('#rolePanel [data-mclose]').click());
    await pg.click('#btnStart'); await check(pg, 'start', size);
    for (const v of ['code', 'find', 'create']) { await pg.click(`[data-go=${v}]`); await check(pg, 'start-' + v, size); await pg.evaluate(() => { const b = [...document.querySelectorAll('#startPanel [data-back]')].find(x => x.offsetParent); b?.click(); }); }
    await pg.evaluate(() => document.querySelector('#startPanel [data-mclose]').click());
    await pg.click('#btnMarket'); await sleep(600);
    for (const tb of ['offers', 'cubes', 'shop', 'levels']) { const has = await pg.$(`#mkTabs [data-tab=${tb}]`); if (!has) continue; await has.click(); await check(pg, 'market-' + tb, size); }
    if (big) await snap(pg, `${size}-market`);
    await pg.evaluate(() => document.querySelector('#marketPanel [data-mclose]').click());
    await pg.click('#btnCustomize'); await sleep(800); await check(pg, 'kostum', size);
    // kostum: listenin sonuna ulasilabiliyor mu (tekerlek)
    const sc = await pg.evaluate(() => { const l = document.getElementById('cosItems'); const b = l.getBoundingClientRect(); return { sh: l.scrollHeight, ch: l.clientHeight, x: b.left + b.width / 2, y: b.top + b.height / 2, ov: getComputedStyle(l).overflowY }; });
    await pg.mouse.move(sc.x, sc.y); for (let i = 0; i < 30; i++) await pg.mouse.wheel(0, 400); await sleep(300);
    const end = await pg.evaluate(() => { const l = document.getElementById('cosItems'); const last = l.lastElementChild?.getBoundingClientRect(), b0 = l.getBoundingClientRect(), pp = document.getElementById('cosPanel').getBoundingClientRect(), b = { top: Math.max(b0.top, pp.top), bottom: Math.min(b0.bottom, pp.bottom) }; return { top: l.scrollTop, max: l.scrollHeight - l.clientHeight, lastVisible: !!last && last.bottom <= b.bottom + 2 && last.top >= b.top - 2 }; });
    if (sc.sh > sc.ch + 2 && !end.lastVisible) problems.push({ size, state: 'kostum', kind: 'noscroll', ...sc, ...end });
    if (big) await snap(pg, `${size}-kostum-scrolled`);
    await pg.evaluate(() => document.querySelector('#cosPanel [data-mclose]').click());
    await pg.click('#langToggle'); await sleep(200); await pg.click('#langToggle');
    await pg.click('#btnSettings'); await pg.click('#btnAccLogout').catch(() => {}); await sleep(400);
    await pg.click('#btnAccLogin'); await pg.fill('#aPass', 'ornek-sifre'); await pg.click('#fPass .eye'); await check(pg, 'acc-login', size); if (big) await snap(pg, `${size}-acc-login-eye`);
    await pg.evaluate(() => document.querySelector('#accPanel [data-mclose]').click());
    await ctx.close();
  }
  // oyun ici: lobi + gorev paneli acikken Kullan/Bildir (canvas) tiklanabilir mi
  { const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    await ctx.addInitScript(() => { try { localStorage.setItem('cc.introBypass', '1'); } catch {} });
    const pg = await ctx.newPage(); await pg.goto(base + '/', { waitUntil: 'load' }); await sleep(1500);
    await pg.click('#btnStart'); await sleep(300); await pg.click('[data-go=train]'); await sleep(1500);
    await check(pg, 'lobby', '1366x768-tr'); await snap(pg, 'lobby');
    { const st = await pg.evaluate(() => { const r = document.getElementById('stage').getBoundingClientRect(); return [r.left, r.top, r.width / 1920]; }); await pg.mouse.click(st[0] + 0.935 * 1920 * st[2], st[1] + 0.889 * 1080 * st[2]); await sleep(600); await check(pg, 'lobby-custom', '1366x768-tr'); await snap(pg, 'lobby-custom'); await pg.evaluate(() => document.querySelector('#custom [data-close]')?.click()); }
    await pg.evaluate(() => window.__uuDbg.net.send({ t: 'start' }));
    for (let i = 0; i < 40 && (await pg.evaluate(() => window.__uuDbg.net.local.room.phase)) !== 'playing'; i++) await sleep(500);
    await sleep(4000); await check(pg, 'ingame', '1366x768-tr'); await snap(pg, 'ingame-hud');
    await pg.evaluate(() => window.__uuDbg.openTask(window.__uuDbg.net.local.room.players.get(window.__uuDbg.net.local.me.id).tasks?.[0]?.id ?? 'kitchen-stove'));
    await sleep(1200); await snap(pg, 'task-panel-hud');
    // HUD dugme bolgeleri (sag alt) gorev paneli acikken DOM tarafindan ortuluyor mu: tscreen yalnizca panel dikdortgenini almali
    // islevsel: HUD noktasina gercek tiklama -> oyun tuvali (cv) pointerdown aliyor mu (panel ustte olsa da)
    await pg.evaluate(() => { window.__cvHits = 0; document.getElementById('cv').addEventListener('pointerdown', () => window.__cvHits++); });
    const pts = await pg.evaluate(() => { const st = document.getElementById('stage').getBoundingClientRect(), k = st.width / 1920; return [[1700, 960], [1840, 960], [1700, 820], [1840, 820]].map(([x, y]) => [st.left + x * k, st.top + y * k]); });
    const cov = []; for (const [x, y] of pts) { const n0 = await pg.evaluate(() => window.__cvHits); await pg.mouse.click(x, y); await sleep(150); cov.push((await pg.evaluate(() => window.__cvHits)) > n0 ? 'cv' : 'blocked'); if (!(await pg.evaluate(() => !document.getElementById('task').hidden))) await pg.evaluate(() => window.__uuDbg.openTask('kitchen-stove')); await sleep(300); }
    if (cov.some(c => c !== 'cv')) problems.push({ size: '1366x768-tr', state: 'task-open', kind: 'covered', el: 'HUD Kullan/Bildir/Oldur/Sabotaj (canvas)', by: cov.join(',') });
    await ctx.close(); }
} finally { await browser.close(); await srv.close(); }
writeFileSync(join(out, `${tag}-report.json`), JSON.stringify({ problems, shots }, null, 1));
const uniq = new Map(); for (const p of problems) { const k = `${p.kind} ${p.state} ${p.el ?? ''}`; uniq.set(k, (uniq.get(k) ?? []).concat(p.size)); }
for (const [k, v] of uniq) console.log(k, '|', v.length, 'boyut', p => p);
console.log('TOPLAM', problems.length, 'sorun,', uniq.size, 'benzersiz');
process.exit(0);
