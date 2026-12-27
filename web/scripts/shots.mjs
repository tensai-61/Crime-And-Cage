// Tarayici testi + ekran goruntuleri (Playwright, sistemdeki Chrome ile).
// Kullanim: npm run shots  (CHROME_PATH ile tarayici yolu degistirilebilir)
import { chromium, devices } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { startServer } from '../out/src/server/server.js';
import { Bot } from '../out/test/bot.js';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.SHOTS_DIR || join(here, '..', '..', '..', 'web-shots');
mkdirSync(outDir, { recursive: true });
const srv = await startServer({ port: 0, staticDir: join(here, '..', 'dist', 'client'), timings: { countdownS: 2, revealMs: 2500, voteResultMs: 2500, ejectMs: 4500, endMs: 8000, firstKillCdS: 0, sabCdMs: 0 } });
const base = `http://127.0.0.1:${srv.port}`;
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const fails = [];
const check = (ok, what) => { console.log((ok ? 'OK   ' : 'FAIL ') + what); if (!ok) fails.push(what); };
const shot = (page, name) => page.screenshot({ path: join(outDir, name) });
const sleep = ms => new Promise(r => setTimeout(r, ms));
try {
  // v0.0.3: intro artik gecilemez; YALNIZCA test/ekran goruntusu icin localStorage bayragiyla atlanir
  const bypass = ctx => ctx.addInitScript(() => { try { localStorage.setItem('cc.introBypass', '1'); } catch {} });
  const deskCtx = await browser.newContext({ viewport: { width: 1280, height: 720 } }); await bypass(deskCtx);
  const desk = await deskCtx.newPage();
  const errors = [];
  desk.on('pageerror', e => errors.push(String(e)));
  await desk.goto(base);
  await desk.waitForSelector('#bootPlay:not([hidden])', { timeout: 60000 });
  await desk.click('#bootPlay');
  await desk.waitForSelector('#menu:not([hidden])');
  await sleep(300);
  await shot(desk, 'desktop-1-menu.png');
  check(await desk.title() === 'Crime and Cage', 'sekme basligi Crime and Cage');
  check(await desk.isVisible('#btnStart') && await desk.isVisible('#btnCustomize') && await desk.isVisible('#btnSettings') && await desk.isVisible('#langToggle'), 'ana menu: Baslat/Kostum/Ayarlar/EN-TR');
  // profil ayarlari: takma ad
  await desk.click('#btnSettings'); await sleep(150);
  await desk.fill('#pName', 'Zeyd'); await desk.dispatchEvent('#pName', 'change');
  await shot(desk, 'desktop-1b-settings.png');
  await desk.click('#profPanel .x');
  check(await desk.textContent('#mName') === 'Zeyd', 'takma ad menude');
  // kostum: sapka + gozluk
  await desk.click('#btnCustomize'); await sleep(150);
  await desk.click('#cosTabs [data-slot="hat"]'); await desk.click('#cosItems [data-item="1"]');
  await desk.click('#cosTabs [data-slot="glasses"]'); await desk.click('#cosItems [data-item="2"]');
  await shot(desk, 'desktop-1c-customize.png');
  check(await desk.evaluate(() => JSON.parse(localStorage.getItem('cc.cos')).hat) === 1, 'kostum localStorage');
  await desk.click('#cosPanel .x');
  await shot(desk, 'desktop-1-menu.png');
  // Baslat -> 5 secenek (v0.0.3: + Antrenman); Lobi bul (bos), Lobi olustur (once ayarlar, herkese acik)
  await desk.click('#btnStart'); await sleep(100);
  check(await desk.locator('#sp-home [data-go]').count() === 5, 'Baslat: 5 secenek (Antrenman dahil)');
  await shot(desk, 'desktop-1d-start.png');
  await desk.click('[data-go="find"]'); await sleep(400);
  await shot(desk, 'desktop-1e-find.png');
  await desk.click('#sp-find [data-back]');
  await desk.click('[data-go="create"]'); await sleep(100);
  await desk.click('#createRows [data-key="publicLobby"] button:last-child');
  await shot(desk, 'desktop-1f-create.png');
  await desk.click('#btnCreate');
  await desk.waitForFunction(() => window.__uu.room && window.__uu.loadedMap === 'lobby');
  const code = await desk.evaluate(() => window.__uu.room.code);
  check(/^[A-Z]{6}$/.test(code), `oda kuruldu: ${code}`);
  check(new URL(desk.url()).searchParams.get('room') === code, 'adres cubugunda davet linki');

  const mobCtx = await browser.newContext({ ...devices['Pixel 7'], viewport: { width: 915, height: 412 }, screen: { width: 915, height: 412 } }); await bypass(mobCtx);
  const mob = await mobCtx.newPage();
  mob.on('pageerror', e => errors.push('mobil: ' + e));
  await mob.goto(`${base}/?room=${code}`);
  await mob.waitForSelector('#bootPlay:not([hidden])', { timeout: 60000 });
  await mob.click('#bootPlay');
  await mob.waitForSelector('#menu:not([hidden])');
  await sleep(300);
  check(await mob.inputValue('#code') === code && await mob.isVisible('#sp-code'), 'link ile kod dolu geldi (Kod gir acik)');
  await shot(mob, 'mobile-1-code.png');
  await mob.click('#startPanel .x');
  await shot(mob, 'mobile-1-menu.png');
  await mob.tap('#langToggle'); await sleep(150);
  check(await mob.textContent('#btnStart') === 'START' && await mob.evaluate(() => localStorage.getItem('cc.lang')) === 'en', 'dil: English');
  await shot(mob, 'mobile-1b-menu-en.png');
  await mob.tap('#langToggle'); await sleep(150);
  check(await mob.textContent('#btnStart') === 'BAŞLAT', 'dil: Türkçe geri');
  await mob.tap('#btnSettings'); await mob.fill('#pName', 'Kuzen'); await mob.dispatchEvent('#pName', 'change'); await mob.tap('#profPanel .x');
  // Lobi bul: masaustunun herkese acik lobisi listede, tikla -> katil
  await mob.tap('#btnStart'); await mob.tap('[data-go="find"]');
  await mob.waitForSelector(`.lrow[data-code="${code}"]`, { timeout: 3000 });
  await shot(mob, 'mobile-1c-find.png');
  check(true, 'Lobi bul: acik lobi listede');
  await mob.tap(`.lrow[data-code="${code}"]`);
  await mob.waitForFunction(() => window.__uu.room && window.__uu.loadedMap === 'lobby');

  const bots = [];
  // lobide farkli kostumler (sapka/gozluk/pantolon/evcil) gorunsun
  const BOT_COS = { Ali: { hat: 2, pants: 3 }, Ayse: { hat: 4, glasses: 3, pet: 1 }, Can: { hat: 3, glasses: 2, skin: 1 } };
  for (const n of ['Ali', 'Ayse', 'Can']) {
    const b = new Bot(`ws://127.0.0.1:${srv.port}/ws`, n); await b.open();
    b.send({ t: 'join', name: n, code, cos: BOT_COS[n] }); await b.wait(m => m.t === 'joined'); bots.push(b);
  }
  await desk.waitForFunction(() => window.__uu.room.players.length === 5);
  const colors = await desk.evaluate(() => window.__uu.room.players.map(p => p.color));
  check(new Set(colors).size === 5 && colors.join() === '0,1,2,3,4', `renkler benzersiz: ${colors}`);
  // masaustu klavye ile lobide yurur
  const x0 = await desk.evaluate(() => window.__uu.pred.x);
  await desk.keyboard.down('KeyD'); await sleep(500); await desk.keyboard.up('KeyD'); await sleep(400);
  const x1 = await desk.evaluate(() => window.__uu.pred.x);
  const seen = bots[0].snaps.at(-1).players.find(p => p.id === 1)?.x;
  check(x1 > x0 + 100 && Math.abs(seen - x1) < 5, `klavye hareketi + sunucu esitligi (${x0}->${x1}, sunucu ${seen})`);
  // mobil joystick ile yurur (dokunma)
  const mx0 = await mob.evaluate(() => window.__uu.pred.y);
  const cdp = await mobCtx.newCDPSession(mob);
  const tp = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  await tp('touchStart', 150, 300); for (let i = 1; i <= 6; i++) { await tp('touchMove', 150, 300 - i * 10); await sleep(60); }
  await sleep(300); await shot(mob, 'mobile-3-joystick.png'); await tp('touchEnd'); await sleep(300);
  const mx1 = await mob.evaluate(() => window.__uu.pred.y);
  check(mx1 < mx0 - 50, `dokunmatik joystick hareketi (${mx0}->${mx1})`);
  await shot(desk, 'desktop-2-lobby.png');
  await shot(mob, 'mobile-2-lobby.png');
  // renk paneli: mobil Lime secer
  await mob.evaluate(() => { window.__uu.panel = null; });
  await mob.keyboard.press('Escape'); await sleep(100); await mob.keyboard.press('Escape');
  await desk.mouse.click(1280 * 0.935, 720 * 0.89); // Renk dugmesi (masaustu)
  await sleep(200);
  check(await desk.isVisible('#custom'), 'renk paneli acildi');
  await desk.click('.sw[data-color="1"]'); await sleep(200);
  check(await desk.evaluate(() => window.__uu.room.players.find(p => p.id === window.__uu.you).color) === 0, 'alinmis renk secilemedi');
  await desk.click('.sw[data-color="11"]');
  await desk.waitForFunction(() => window.__uu.room.players.find(p => p.id === window.__uu.you).color === 11);
  await sleep(150);
  await shot(desk, 'desktop-3-customize.png');
  await desk.click('#custom .x');
  // ayar paneli (host)
  await desk.mouse.click(100, 200); await sleep(200);
  check(await desk.isVisible('#settings'), 'host ayar paneli acildi');
  await shot(desk, 'desktop-4-settings.png');
  await desk.click('#settings .x');
  // mobil (host degil) baslatamaz: Baslat dugmesi yok
  // baslat (toplanti ekranlari icin bekleme/tartisma 0)
  await desk.evaluate(() => { const n = window.__uuDbg.net; n.send({ t: 'setting', key: 'emergencyCooldown', value: 0 }); n.send({ t: 'setting', key: 'discussionTime', value: 0 }); });
  await sleep(200);
  await desk.mouse.click(1280 * 0.535, 720 * 0.92);
  await desk.waitForFunction(() => window.__uu.phase === 'countdown');
  await sleep(300); await shot(desk, 'desktop-5-countdown.png');
  await desk.waitForFunction(() => window.__uu.phase === 'reveal', null, { timeout: 15000 });
  await mob.waitForFunction(() => window.__uu.phase === 'reveal');
  await sleep(400);
  await shot(desk, 'desktop-6-reveal.png'); await shot(mob, 'mobile-4-reveal.png');
  const deskRole = await desk.evaluate(() => window.__uu.role);
  const mobRole = await mob.evaluate(() => window.__uu.role);
  const roles = [deskRole.role, mobRole.role, ...bots.map(b => b.role.role)];
  check(roles.filter(r => r === 'rooster').length === 1, `roller: ${roles}`);
  await desk.waitForFunction(() => window.__uu.phase === 'playing', null, { timeout: 8000 });
  await mob.waitForFunction(() => window.__uu.phase === 'playing');
  await desk.keyboard.down('KeyS'); await sleep(350); await desk.keyboard.up('KeyS');
  await sleep(500);
  await shot(desk, 'desktop-7-ingame.png'); await shot(mob, 'mobile-5-ingame.png');
  await desk.keyboard.press('KeyM'); await sleep(200);
  await shot(desk, 'desktop-8-map.png');
  await desk.keyboard.press('KeyM');
  // oyun ici yeniden baglanma: mobil sayfa yenilenir, ayni oyuncu/rolle doner
  const mobId = await mob.evaluate(() => window.__uu.you);
  await mob.reload();
  await mob.waitForFunction(() => window.__uu.role && window.__uu.phase === 'playing' && window.__uu.loadedMap === 'skeld', null, { timeout: 8000 });
  const after = await mob.evaluate(() => ({ id: window.__uu.you, role: window.__uu.role.role }));
  check(after.id === mobId && after.role === mobRole.role, 'sayfa yenilenince ayni oyuncu ve rol');
  // gorev mini oyunu
  const myTask = await desk.evaluate(() => window.__uu.me.tasks[0].id);
  await desk.evaluate(id => window.__uuDbg.openTask(id), myTask); await sleep(300);
  check(await desk.isVisible('#task'), 'gorev paneli acildi: ' + myTask);
  await shot(desk, 'desktop-9-task.png');
  { const b = await desk.locator('#task').boundingBox(); await desk.mouse.click(b.x + b.width * (1842 / 1920), b.y + b.height * (72 / 1080)); } // v0.0.3: gorev ekrani canvas; kapat dugmesi (1780,10,124,124)
  // ceset gorseli (yalnizca cizim): yaninda kemikli Tavuk + kemiksiz Horoz cesedi, tuy patlamasi
  await desk.evaluate(() => { const u = window.__uu, ids = u.room.players.filter(p => p.id !== u.you).map(p => p.id);
    const fake = [{ id: ids[0], x: u.pred.x - 170, y: u.pred.y + 40, bone: true }, { id: ids[1], x: u.pred.x + 190, y: u.pred.y + 40, bone: false }];
    Object.defineProperty(u, 'bodies', { get: () => fake, set() {}, configurable: true }); });
  await sleep(450); await shot(desk, 'desktop-9b-burst.png'); await sleep(900); await shot(desk, 'desktop-9c-corpses.png');
  check(await desk.evaluate(() => ['corpse.hen.mask', 'corpse.rooster.fx', 'fx.feather'].every(k => window.__uuArt.sprites.get(k)?.img)), 'ceset sprite\'lari yuklendi');
  await desk.evaluate(() => { const u = window.__uu; delete u.bodies; u.bodies = []; u.burst.clear(); });
  // acil toplanti zili -> toplanti
  { const { walkTo } = await import('../out/test/util.js'); const { MAPS } = await import('../out/src/shared/map.js');
    await walkTo(bots[0], MAPS.skeld.emergency, 150); bots[0].send({ t: 'emergency' }); } // zil (Kupa Odasi)
  await desk.waitForFunction(() => window.__uu.phase === 'meeting' && window.__uu.meeting, null, { timeout: 5000 });
  await mob.waitForFunction(() => window.__uu.meeting);
  await mob.evaluate(() => window.__uuDbg.net.send({ t: 'chat', text: 'Ben Revir’deydim!' }));
  await sleep(300);
  { const r = await mob.evaluate(() => { const b = document.getElementById('cv').getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; }); await mob.mouse.click(r.x + r.w * 0.915, r.y + r.h * 0.75); } await sleep(300); // toplanti sohbet kutusu (sag alt)
  check(await mob.isVisible('#chat'), 'toplanti sohbeti acildi');
  await shot(desk, 'desktop-10-meeting.png'); await shot(mob, 'mobile-6-meeting-chat.png');
  const impId = [{ id: await desk.evaluate(() => window.__uu.you), r: deskRole.role }, { id: mobId, r: mobRole.role }, ...bots.map(b => ({ id: b.id, r: b.role.role }))].find(x => x.r === 'rooster').id;
  const voteFor = async (page, me) => page.evaluate(([t]) => window.__uuDbg.net.send({ t: 'vote', target: t }), [me === impId ? -1 : impId]);
  await voteFor(desk, await desk.evaluate(() => window.__uu.you)); await voteFor(mob, mobId);
  for (const b of bots) b.send({ t: 'vote', target: b.id === impId ? -1 : impId });
  await desk.waitForFunction(() => window.__uu.meeting?.stage === 'results', null, { timeout: 5000 });
  await sleep(300); await shot(desk, 'desktop-11-results.png');
  await desk.waitForFunction(() => window.__uu.phase === 'eject', null, { timeout: 5000 });
  await sleep(2800); await shot(desk, 'desktop-12-eject.png'); await shot(mob, 'mobile-7-eject.png');
  await desk.waitForFunction(() => window.__uu.phase === 'ended' && window.__uu.end, null, { timeout: 8000 });
  await sleep(300); await shot(desk, 'desktop-13-end.png'); await shot(mob, 'mobile-8-end.png');
  check(await desk.evaluate(() => window.__uu.end.winner) === 'hen', 'Horoz atildi -> Tavuk zaferi');
  await desk.waitForFunction(() => window.__uu.phase === 'lobby', null, { timeout: 12000 });
  check(true, 'oyun sonu -> lobiye donus');
  check(errors.length === 0, 'sayfa hatasi yok ' + errors.join(' | '));
  // ---- varlik degistirme / yedek cizim ----
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }); await bypass(ctx);
    const pg = await ctx.newPage(); pg.on('pageerror', e => errors.push('art: ' + e));
    const { readFileSync } = await import('node:fs');
    const swap = readFileSync(join(here, '..', 'public', 'art', 'prop-crate.png'));
    await pg.route('**/art/prop-table.png', r => r.fulfill({ contentType: 'image/png', body: swap })); // ayni isimle degistir
    await pg.route('**/art/icon-use.png', r => r.fulfill({ status: 404, body: '' }));                 // eksik -> yedek cizim
    await pg.goto(base);
    await pg.waitForSelector('#bootPlay:not([hidden])', { timeout: 60000 });
    await pg.click('#bootPlay');
    await pg.waitForFunction(() => window.__uuArt.ready);
    const a = await pg.evaluate(() => ({ missing: window.__uuArt.missing, tableW: window.__uuArt.sprites.get('prop.table').img?.naturalWidth, n: window.__uuArt.loaded }));
    const crateW = (await import('node:zlib'), swap.readUInt32BE(16));
    check(a.tableW === crateW, `ayni isimli dosya degisince oyunda degisir (genislik ${a.tableW})`);
    check(a.missing.length === 1 && a.missing[0] === 'icon.use' && a.n >= 26, `eksik dosya -> yedek cizim (${a.missing})`);
    await pg.click('#btnStart'); await pg.click('[data-go="create"]'); await pg.click('#btnCreate');
    await pg.waitForFunction(() => window.__uu.loadedMap === 'lobby'); await sleep(400);
    await shot(pg, 'desktop-14-art-swap.png');
    await ctx.close();
  }
  // ---- ozel roller: lobi ayarlari + ekranlar ----
  {
    await desk.evaluate(() => window.__uuDbg.net.send({ t: 'setting', key: 'rc_souler', value: 1 }));
    await desk.waitForFunction(() => window.__uu.room.settings.rc_souler === 1);
    await desk.mouse.click(100, 200); await sleep(250);
    await shot(desk, 'desktop-15-lobby-roles.png');
    await desk.click('#settings .x');
    const extra = [];
    for (const n of ['Ece']) { const b = new Bot(`ws://127.0.0.1:${srv.port}/ws`, n); await b.open(); b.send({ t: 'join', name: n, code }); await b.wait(m => m.t === 'joined'); extra.push(b); }
    await desk.evaluate(() => window.__uuDbg.net.send({ t: 'start' }));
    await desk.waitForFunction(() => window.__uu.phase === 'reveal', null, { timeout: 15000 });
    await mob.waitForFunction(() => window.__uu.phase === 'reveal'); await sleep(400);
    await shot(desk, 'desktop-16-role-reveal.png'); await shot(mob, 'mobile-9-role-reveal.png');
    const kinds = [await desk.evaluate(() => window.__uu.role.kind), await mob.evaluate(() => window.__uu.role.kind), ...bots.map(b => b.role.kind), ...extra.map(b => b.role.kind)];
    check(kinds.filter(x => x === 'souler').length === 1 && !kinds.includes('rooster'), `Souler horoz slotunu doldurdu: ${kinds}`);
    await desk.waitForFunction(() => window.__uu.phase === 'playing', null, { timeout: 8000 });
    await mob.waitForFunction(() => window.__uu.phase === 'playing');
    const all = [{ k: kinds[0], page: desk }, { k: kinds[1], page: mob }, ...bots.map((b, i) => ({ k: kinds[2 + i], bot: b })), ...extra.map((b, i) => ({ k: kinds[2 + bots.length + i], bot: b }))];
    const ids = [await desk.evaluate(() => window.__uu.you), await mob.evaluate(() => window.__uu.you), ...bots.map(b => b.id), ...extra.map(b => b.id)];
    all.forEach((x, i) => { x.id = ids[i]; });
    const doc = all.find(x => x.k === 'souler'), vic = all.find(x => x.k === 'hen' && x.bot);
    await sleep(500);
    const send = (x, m) => x.bot ? x.bot.send(m) : x.page.evaluate(mm => window.__uuDbg.net.send(mm), m);
    const force = (page, kind, extraState) => page.evaluate(([k, e]) => { const u = window.__uu; u.role.kind = k; u.role.role = k === 'souler' || k === 'rooster' ? 'rooster' : 'hen'; u.role.teammates = []; u.abilityAt = 0; Object.assign(u, e); }, [kind, extraState]);
    // iletisim sabotaji: Crewmate gorev listesi gizli, onarinca geri gelir
    {
      const crewPage = [desk, mob].find((pg, i) => all[i].k !== 'souler');
      send(doc, { t: 'sabotage', kind: 'comms' });
      await crewPage.waitForFunction(() => window.__uu.sab.kind === 'comms', null, { timeout: 3000 });
      check(await crewPage.evaluate(() => window.__uuDbg.tasksHidden()), 'iletisim sabotajinda gorev listesi gizli');
      await shot(crewPage, crewPage === desk ? 'desktop-22-comms.png' : 'mobile-15-comms.png');
      const fixer = all.find(x => x.bot && x.k !== 'souler' && x !== vic && x.bot.msgs.at(-1) && !x.bot.msgs.some(m => m.t === 'killed'));
      const { walkTo } = await import('../out/test/util.js');
      const { SAB_FIX } = await import('../out/src/shared/sabotage.js');
      await walkTo(fixer.bot, SAB_FIX.comms[0], 80);
      fixer.bot.send({ t: 'fix', id: 'comms' });
      await crewPage.waitForFunction(() => window.__uu.sab.kind === null, null, { timeout: 3000 });
      check(!(await crewPage.evaluate(() => window.__uuDbg.tasksHidden())), 'onarinca gorev listesi geri geldi');
    }
    // sabotaj: gercek isik sabotaji (Souler horoz) -> herkeste bant; Horoz menusu
    send(doc, { t: 'sabotage', kind: 'lights' });
    await desk.waitForFunction(() => window.__uu.sab.kind === 'lights', null, { timeout: 3000 });
    await mob.waitForFunction(() => window.__uu.sab.kind === 'lights', null, { timeout: 3000 });
    check(true, 'isik sabotaji iki istemcide de gorundu');
    await force(desk, 'hen', {}); await force(mob, 'hen', {}); await sleep(300);
    await shot(desk, 'desktop-20-lights-out.png'); await shot(mob, 'mobile-13-lights-out.png');
    await force(desk, 'rooster', { sabPanel: true }); await desk.evaluate(() => { window.__uu.role.role = 'rooster'; });
    await force(mob, 'rooster', { sabPanel: true }); await mob.evaluate(() => { window.__uu.role.role = 'rooster'; });
    await sleep(300); await shot(desk, 'desktop-21-sabotage-menu.png'); await shot(mob, 'mobile-14-sabotage-menu.png');
    for (const b of extra) b.close();
  }
  check(errors.length === 0, 'sayfa hatasi yok (roller) ' + errors.join(' | '));
  for (const b of bots) b.close();
} catch (e) { console.error(e); fails.push(String(e)); }
await browser.close(); await srv.close();
console.log(fails.length ? `\n${fails.length} HATA` : '\nTum tarayici kontrolleri gecti');
process.exit(fails.length ? 1 : 0);
