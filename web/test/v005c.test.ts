// v0.0.5 (3): yazi tasmasi/kaydirma/tiklama duzeltmeleri, ADMIN rozeti yeniden yayin, sifre goster, Antrenman sayisi,
// lobi ozellestirme, ses ayarlari, horoz takim adlari kirmizi (bilgi sadece horozlara).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Accounts, ADMIN_LEVEL, hashPassword } from '../src/server/accounts/service.js';
import { MemoryKV } from '../src/server/accounts/store.js';
import { startServer } from '../src/server/server.js';
import { localGate } from '../src/server/accounts/http.js';
import { LocalGame } from '../src/server/local.js';
import { MIN_PLAYERS, MAX_PLAYERS } from '../src/shared/constants.js';
import { NOTES } from '../src/shared/version.js';
import { TR as tr } from '../src/shared/i18n/tr.js';
import { EN as en } from '../src/shared/i18n/en.js';
import { Bot } from './bot.js';
import { game, bots, setUrl, sleep } from './util.js';

const rd = (f: string) => readFileSync(join(process.cwd(), f), 'utf8');
const EMAIL = 'admin@test.example', PW = 'test-admin-pw-1';

test('ADMIN rozeti: admin SONRADAN katilinca odadaki herkes rozeti gorur; profil degisiminde yeniden turetilir', async () => {
  const acc = new Accounts(new MemoryKV(), async () => true); await acc.seedAdmin(EMAIL, await hashPassword(PW));
  const srv = await startServer({ port: 0, gate: localGate(acc), timings: { splashMs: 0, countdownS: 1, revealMs: 50 } });
  const url = `ws://127.0.0.1:${srv.port}/ws`; const bs: Bot[] = [];
  try {
    const b = new Bot(url, 'misafir'); bs.push(b); await b.open(); b.send({ t: 'create' } as never); await b.wait(m => m.t === 'joined');
    const tok = ((await acc.login(EMAIL, PW, '1.1.1.1')) as { token: string }).token;
    const a = new Bot(url, 'adm'); bs.push(a); await a.open(); a.send({ t: 'join', code: b.code, auth: tok } as never); await a.wait(m => m.t === 'joined');
    const room = await b.waitRoom(r => r.players.some(p => p.id === a.id && p.admin === true));
    assert.equal(room.players.find(p => p.id === a.id)!.lvl, ADMIN_LEVEL);
    const mine = await a.waitRoom(r => r.players.some(p => p.id === a.id && p.admin === true)); assert.ok(mine, 'kendi rozeti');
    const srvP = [...(srv.rooms.get(b.code!) as any).players.values()].find((p: any) => p.id === a.id); srvP.admin = false; // bayat durum
    a.send({ t: 'profile', cos: {} } as never); await sleep(400);
    assert.equal(srvP.admin, true, 'profil mesajinda hesaptan yeniden turetildi');
  } finally { for (const x of bs) x.close(); await srv.close(); }
});

test('Antrenman oyuncu sayisi: Ayarlar ayari (yerel), LocalGame MIN..MAX sinirlarinda', () => {
  const n = (bots: number) => { const g = new LocalGame(() => {}, { bots }); g.receive({ t: 'create', name: 'Ben' } as never); const s = g.room.players.size; g.stop(); return s; };
  assert.equal(n(30), MAX_PLAYERS); assert.equal(n(0), MIN_PLAYERS); assert.equal(n(9), 10);
  const menu = rd('src/client/menu.ts'), html = rd('index.html'), tr2 = rd('src/client/training.ts');
  assert.match(html, /id="pTrainDn"/); assert.match(html, /id="pTrainUp"/); assert.match(menu, /bots: profile\.train - 1/); assert.match(tr2, /bots: typeof bots === 'number'/);
  assert.match(menu, /clampTrain = .*MIN_PLAYERS.*MAX_PLAYERS/);
});

test('sifre goster/gizle: her sifre alaninda goz dugmesi, TR/EN erisilebilir etiket', () => {
  const html = rd('index.html'), menu = rd('src/client/menu.ts');
  assert.ok((html.match(/type="password"/g) ?? []).length >= 2);
  assert.match(menu, /querySelectorAll<HTMLInputElement>\('input\[type=password\]'\)/); assert.match(menu, /setAttribute\('aria-label'/);
  assert.equal((tr as Record<string, string>)['acc.showPass'], 'Şifreyi göster'); assert.equal((en as Record<string, string>)['acc.showPass'], 'Show password');
});

test('ses: Sessiz mod + muzik/efekt kaydiricilari, yerel kayit ve aninda uygulama', () => {
  const html = rd('index.html'), menu = rd('src/client/menu.ts'), snd = rd('src/client/sound.ts');
  for (const id of ['pMute', 'pSfx', 'pMusic']) assert.match(html, new RegExp(`id="${id}"`));
  assert.match(menu, /profile\.mute = /); assert.match(menu, /setVolumes\(profile\.sfx, profile\.music, profile\.mute\)/); assert.match(snd, /vol\.sfx = mute \? 0/);
});

test('lobi ozellestirme: Ozellestir dugmesi, hesapsiz "Hesap ac" ipucu; renk sunucuda benzersiz', async () => {
  const main = rd('src/client/main.ts'), html = rd('index.html');
  assert.match(main, /t\('lobby\.customize'\)/); assert.match(html, /id="lobbyCosHint"/); assert.match(main, /\$\('lobbyCosHint'\)\.hidden = !!acct/);
  const srv = await startServer({ port: 0, timings: { splashMs: 0 } }); setUrl(`ws://127.0.0.1:${srv.port}/ws`);
  try {
    const { host, list } = await game(2, 'CU', {}, true); const [, b] = list;
    const r0 = await host.waitRoom(r => r.players.length === 2); const hc = r0.players.find(p => p.id === host.id)!.color;
    b.send({ t: 'color', color: hc } as never); await sleep(150);
    const r1 = await host.waitRoom(r => r.players.length === 2); assert.notEqual(r1.players.find(p => p.id === b.id)!.color, hc, 'alinmis renk reddedilir');
    const free = [0, 1, 2, 3].find(c => !r1.players.some(p => p.color === c))!;
    b.send({ t: 'color', color: free } as never);
    await host.waitRoom(r => r.players.find(p => p.id === b.id)!.color === free); // degisim herkese yayinlanir
  } finally { for (const x of bots) x.close(); bots.length = 0; await srv.close(); }
});

test('horoz takimi: arkadas bilgisi SADECE horozlara gider; adlar istemcide yalniz horozlara kirmizi', async () => {
  const srv = await startServer({ port: 0, timings: { splashMs: 0, countdownS: 1, revealMs: 50, loadTimeoutMs: 3000 } }); setUrl(`ws://127.0.0.1:${srv.port}/ws`);
  try {
    const { list, imp } = await game(8, 'RT', { impostors: 2 });
    assert.equal(imp.length, 2);
    for (const b of list) {
      const role = b.msgs.find(m => m.t === 'role') as any;
      if (b.role!.role === 'rooster') assert.deepEqual(role.teammates, imp.filter(x => x !== b).map(x => x.id));
      else assert.deepEqual(role.teammates, [], 'horoz olmayan hic takim bilgisi almaz');
      const raw = JSON.stringify(b.msgs.filter(m => m.t !== 'role'));
      assert.ok(!/"teammates"|"role":"rooster"/.test(raw) || b.role!.role === 'rooster', 'baska mesajda da horoz kimligi yok');
    }
  } finally { for (const x of bots) x.close(); bots.length = 0; await srv.close(); }
  const main = rd('src/client/main.ts');
  assert.match(main, /mate \|\| \(imp && p\.id === st\.you\) \? '#ff4d4d'/); assert.match(main, /meetingLabel\(p, COLORS, \{ you: st\.you, role: st\.role\?\.role, teammates: st\.role\?\.teammates \}\)/); // v0.0.6: takim isareti ayri etiket (rules.meetingLabel)
});

test('UI: kostum listesi kayar; gorev paneli disi dokunus HUD dugmelerine gecer; v0.0.5 (3) notlari', () => {
  const css = rd('src/client/style.css'), tasks = rd('src/client/tasks.ts'), draw = rd('src/client/draw.ts');
  assert.match(css, /#cosItems \{ flex: 1; min-height: 0; overflow-y: auto;[^}]*touch-action: pan-y/);
  assert.match(tasks, /getElementById\('cv'\)\?\.dispatchEvent\(new PointerEvent\('pointerdown', e\)\)/);
  assert.match(draw, /measureText\(label\)\.width > b\.w \* 0\.9/);
  const n3 = NOTES.find(n => n.version === '0.0.5' && n.part === 3)!; assert.ok(n3 && n3.tr.length >= 6 && n3.tr.length === n3.en.length);
});

test('harita: boyali cit/lahana/rulo/agac/araba/kasa/yalak/cuval kati; ust uste binen esya yok', async () => {
  const { FARM_BAKED_SOLIDS } = await import('../src/shared/maps/farm.js');
  const { MAPS } = await import('../src/shared/map.js');
  const { FARM_PROPS } = await import('../src/shared/maps/farm-props.js');
  const g = MAPS.skeld.grid!;
  for (const k of ['fence', 'cabbages', 'hay_roll', 'tree', 'cart', 'crates', 'trough', 'sacks']) assert.ok(FARM_BAKED_SOLIDS.some(r => r.id.includes(k)), k);
  for (const r of FARM_BAKED_SOLIDS) { const cx = Math.floor((r.x0 + r.x1) / 2 / g.cell), cy = Math.floor((r.y0 + r.y1) / 2 / g.cell); assert.notEqual(g.data[cy * g.cols + cx], 1, r.id + ' kati (yurunmez)'); }
  const dr = (p: typeof FARM_PROPS[number]) => p.draw ? [p.draw.x - p.draw.w / 2, p.draw.y - p.draw.h, p.draw.x + p.draw.w / 2, p.draw.y] : null;
  for (let i = 0; i < FARM_PROPS.length; i++) for (let j = i + 1; j < FARM_PROPS.length; j++) {
    const A = dr(FARM_PROPS[i]), B = dr(FARM_PROPS[j]); if (!A || !B) continue;
    const o = Math.max(0, Math.min(A[2], B[2]) - Math.max(A[0], B[0])) * Math.max(0, Math.min(A[3], B[3]) - Math.max(A[1], B[1]));
    const m = Math.min((A[2] - A[0]) * (A[3] - A[1]), (B[2] - B[0]) * (B[3] - B[1]));
    assert.ok(o <= 0.6 * m, `cakisan cizim: ${FARM_PROPS[i].id} / ${FARM_PROPS[j].id}`);
  }
});
