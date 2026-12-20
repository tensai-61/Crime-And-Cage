// v0.0.9 (2) testleri: Pet sprite, Saman karma lobi, Custodian vent, Chameleon panel + erken donus,
// Ninja dash + 3 rastgele olum animasyonu (Chameleon kilik gizliligi), HUD duzenleyici, dokunmatik joystick sol-yari korumasi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { startServer } from '../src/server/server.js';
import { Room, DEFAULT_TIMINGS } from '../src/server/room.js';
import { Accounts } from '../src/server/accounts/service.js';
import { MemoryKV } from '../src/server/accounts/store.js';
import { localGate, remoteGate } from '../src/server/accounts/http.js';
import { COS_ITEMS } from '../src/shared/cosmetics.js';
import { NOTES } from '../src/shared/version.js';
import { MAPS } from '../src/shared/map.js';
import { DEFAULT_SETTINGS, MIN_PLAYERS, chickLimitFor } from '../src/shared/constants.js';
import { assignRoles, assignKinds, canStart } from '../src/server/logic.js';
import {
  HUD_SLOTS, HUD_MIN_SCALE, HUD_MAX_SCALE,
  defaultHudLayout, hudRect, hudJoyPad, getHudSlot, setHudSlot,
  saveHudLayout, loadHudLayout, resetHudLayout,
} from '../src/client/hudlayout.js';
import type { Mail } from '../src/server/accounts/mail.js';
import { Bot } from './bot.js';
import { sleep } from './util.js';

const rd = (p: string) => readFileSync(join(process.cwd(), p), 'utf8');

test('1. Pet: pets.ts onbellegi d.sheet URL ile arar (siyah oval yedegine dusmez) ve tum pet sheet dosyalari diskte var', () => {
  const src = rd('src/client/pets.ts');
  assert.ok(src.includes('imgs.get(d.sheet)'), 'imgs haritasi d.sheet anahtariyla aranmali');
  assert.ok(!src.includes('imgs.get(id)'), 'imgs.get(id) hatasi geri donmemeli');
  const pj = JSON.parse(rd('public/art/pets/pets.json')) as { pets: { petId: string; sheet: string }[] };
  const byId = new Map(pj.pets.map(p => [p.petId, p.sheet]));
  for (const id of COS_ITEMS.pet) {
    if (id === 'none') continue;
    const sh = byId.get(id);
    assert.ok(sh, `pets.json icinde ${id} bulunmali`);
    assert.ok(existsSync(join(process.cwd(), 'public', sh!.replace(/^\//, ''))), `${sh} dosyasi diskte olmali`);
  }
});

test('2. Saman: karma lobide (giris yapmis + misafir) giris yapmis oyuncu Saman alir, misafir guest uyarisi alir; LAN/remoteGate lan sebebi doner', async () => {
  const kv = new MemoryKV();
  const codes = new Map<string, string>();
  const acc = new Accounts(kv, async (m: Mail) => { const mm = /\b(\d{6})\b/.exec(m.text); if (mm) codes.set(m.to, mm[1]); return true; });
  await acc.register('oyuncu@test.local', 'Sifre1234!', '127.0.0.1');
  const v = await acc.verify('oyuncu@test.local', codes.get('oyuncu@test.local')!);
  assert.ok(v.ok && v.token);
  const tok = v.token!;

  const timings = { ...DEFAULT_TIMINGS, splashMs: 0, countdownS: 1, revealMs: 50, endMs: 200, endFx: { holdMs: 0, fadeMs: 0, inMs: 0 } };
  const srv = await startServer({ port: 0, gate: localGate(acc), timings });
  try {
    const logged = new Bot(`ws://127.0.0.1:${srv.port}/ws`, 'Host');
    const guest = new Bot(`ws://127.0.0.1:${srv.port}/ws`, 'Misafir');
    const guest2 = new Bot(`ws://127.0.0.1:${srv.port}/ws`, 'Misafir2');
    const guest3 = new Bot(`ws://127.0.0.1:${srv.port}/ws`, 'Misafir3');
    await Promise.all([logged.open(), guest.open(), guest2.open(), guest3.open()]);

    logged.send({ t: 'create', auth: tok, name: 'Host' } as any);
    await logged.wait(m => m.t === 'joined');
    for (const g of [guest, guest2, guest3]) {
      g.send({ t: 'join', code: logged.code!, name: g.name } as any);
      await g.wait(m => m.t === 'joined');
    }
    await sleep(80);
    const room = srv.rooms.get(logged.code!)!;
    for (const p of room.players.values()) p.role = 'hen';
    (room as any).phase = 'playing';

    const endLoggedP = logged.wait(m => m.t === 'end') as Promise<any>;
    const walletLoggedP = logged.wait(m => m.t === 'wallet') as Promise<any>;
    const endGuestP = guest.wait(m => m.t === 'end') as Promise<any>;

    room.endGame('hen', 'win.tasks');
    const [endLogged, walletLogged, endGuest] = await Promise.all([endLoggedP, walletLoggedP, endGuestP]);

    assert.ok(endLogged.reward.total > 0, 'giris yapmis oyuncu karma lobide Saman alir');
    assert.equal(endLogged.reward.reason, undefined, 'giris yapmis oyuncuda hata sebebi yok');
    assert.ok(walletLogged.gained > 0 && walletLogged.saman > 0, 'hesaba Saman yazilir');

    assert.equal(endGuest.reward.total, 0, 'misafir Saman almaz');
    assert.equal(endGuest.reward.reason, 'guest', 'misafirde guest sebebi doner');

    // LAN / remoteGate: giris yapmis oyuncu 'lan' sebebi alir ('guest' degil -> 'giris yap' yazisi cikmaz)
    const rLan = new Room('LAN001', () => {}, timings);
    const p1 = rLan.addPlayer('Host', () => {}); assert.ok(p1.ok);
    const p2 = rLan.addPlayer('Guest', () => {}); assert.ok(p2.ok);
    p1.player.acct = { email: 'oyuncu@test.local', token: tok };
    p1.player.role = 'hen'; p2.player.role = 'hen';
    const rg = remoteGate('http://127.0.0.1:1');
    rLan.rewardFor = p => !!p.acct && !!rg.reward;
    rLan.rewardReason = p => !p.acct ? 'guest' : !rg.reward ? 'lan' : null;
    const got: Record<number, any> = {};
    p1.player.send = m => { if (m.t === 'end') got[p1.player.id] = m; };
    p2.player.send = m => { if (m.t === 'end') got[p2.player.id] = m; };
    (rLan as any).phase = 'playing';
    rLan.endGame('hen', 'win.tasks');
    rLan.destroy();
    assert.equal(got[p1.player.id].reward.reason, 'lan', 'LAN hostta girisli oyuncuya lan sebebi doner');
    assert.equal(got[p2.player.id].reward.reason, 'guest', 'LAN hostta misafire guest sebebi doner');

    for (const b of [logged, guest, guest2, guest3]) b.close();
  } finally {
    await srv.close();
  }
});

test('3. Custodian ventleri: Ciftlikte gercek vent izgarasi (farm-vent-sheet 0. kare), Marsta 274x186 kapsul ve kendi noktasinda animasyon', () => {
  const v7 = rd('src/client/v007.ts');
  const main = rd('src/client/main.ts');
  assert.ok(v7.includes('export function drawVentClosed'), 'drawVentClosed ihrac edilmeli');
  assert.ok(v7.includes('export function hasActiveAnimAt'), 'hasActiveAnimAt ihrac edilmeli');
  assert.ok(main.includes("drawSprite(c, 'map.mars.v1.teleport_pod', v.x, v.y, { w: 274, h: 186 })"), 'Mars Custodian kapsulu 274x186 olmali');
  assert.ok(main.includes('if (i >= PM().vents.length) return { x: v.x, y: v.y }'), 'Mars Custodian animasyonu kendi koordinatinda oynamali');
  assert.ok(main.includes("if (hasActiveAnimAt('vent', v.x, v.y)) continue;"), 'Acilma animasyonu oynarken kapali izgara gizlenmeli');
});

test('4. Chameleon: panelden secilen herhangi bir canli hedefe kilik degistirme + erken geri donus (revert) bekleme suresini baslatir', () => {
  const r = new Room('CH0092', () => {}, { ...DEFAULT_TIMINGS, endMs: 50, endFx: { holdMs: 0, fadeMs: 0, inMs: 0 } });
  const a = r.addPlayer('Cham', () => {}); assert.ok(a.ok);
  const b = r.addPlayer('FarHen', () => {}); assert.ok(b.ok);
  const c = r.addPlayer('DeadHen', () => {}); assert.ok(c.ok);
  a.player.role = 'rooster'; a.player.kind = 'chameleon';
  b.player.role = 'hen'; b.player.kind = 'hen';
  c.player.role = 'hen'; c.player.kind = 'hen'; c.player.alive = false;
  (r as any).phase = 'playing';
  // Uzaktaki canli oyuncuyu (350px otesinde) panelden secerek kopyalayabilir
  a.player.x = 100; a.player.y = 100;
  b.player.x = 2500; b.player.y = 1800;
  assert.ok(r.ability(a.player, a.player.id) !== null, 'kendini secemez');
  assert.ok(r.ability(a.player, c.player.id) !== null, 'olu oyuncuyu secemez');
  assert.equal(r.ability(a.player, b.player.id), null, 'uzaktaki canli hedefi panelden secebilir');
  assert.equal((r as any).disguise.get(a.player.id)?.as, b.player.id);
  // Kilitli ve abilityReadyAt gelecekteyken bile erken geri donus calisir
  assert.ok(a.player.abilityReadyAt > Date.now(), 'kilikliyken abilityReadyAt gelecekte');
  assert.equal(r.ability(a.player, undefined, 'revert'), null, 'erken revert basarili');
  assert.equal((r as any).disguise.has(a.player.id), false, 'kilik kalkti');
  assert.ok(a.player.abilityReadyAt > Date.now() + 1000, 'revert sonrasi bekleme suresi basladi');
  assert.ok(r.ability(a.player, undefined, 'revert') !== null, 'kilik yokken revert reddedilir');
  r.destroy();
});

test('5. Animasyonlar: Ninja dashFx yayini (gorunmezken gizli) + 3 rastgele olum animasyonu yalniz kurbana ve Chameleon kiligini sizdirmaz', () => {
  const r = new Room('FX0092', () => {}, { ...DEFAULT_TIMINGS, endMs: 50, endFx: { holdMs: 0, fadeMs: 0, inMs: 0 } });
  const ninja = r.addPlayer('Ninja', () => {}); assert.ok(ninja.ok);
  const cham = r.addPlayer('Cham', () => {}); assert.ok(cham.ok);
  const hen1 = r.addPlayer('Hen1', () => {}); assert.ok(hen1.ok);
  const hen2 = r.addPlayer('Hen2', () => {}); assert.ok(hen2.ok);
  const hen3 = r.addPlayer('Hen3', () => {}); assert.ok(hen3.ok);
  ninja.player.role = 'rooster'; ninja.player.kind = 'ninja';
  cham.player.role = 'rooster'; cham.player.kind = 'chameleon';
  for (const h of [hen1, hen2, hen3]) { h.player.role = 'hen'; h.player.kind = 'hen'; }
  (r as any).phase = 'playing';

  const sp = MAPS.skeld.spawn;
  ninja.player.x = sp.x; ninja.player.y = sp.y;
  const dashSeen: Record<number, any[]> = { [ninja.player.id]: [], [hen1.player.id]: [] };
  ninja.player.send = m => { if (m.t === 'dashFx') dashSeen[ninja.player.id].push(m); };
  hen1.player.send = m => { if (m.t === 'dashFx') dashSeen[hen1.player.id].push(m); };

  // Gorunur Ninja dash -> herkes gorur
  assert.equal(r.ninjaDash(ninja.player), null);
  assert.equal(dashSeen[ninja.player.id].length, 1);
  assert.equal(dashSeen[hen1.player.id].length, 1);

  // Gorunmez Ninja dash -> tavuk gormez, Ninja gorur
  ninja.player.cd2ReadyAt = 0;
  ninja.player.invisUntil = Date.now() + 5000;
  assert.equal(r.ninjaDash(ninja.player), null);
  assert.equal(dashSeen[ninja.player.id].length, 2);
  assert.equal(dashSeen[hen1.player.id].length, 1, 'gorunmez Ninja dash tavuga gitmez');

  // Chameleon kilikliyken oldurunce: killed yalniz kurbana gider, anim 0|1|2, by = kilik gorunumu (Chameleon gercek id degil!)
  assert.equal(r.ability(cham.player, hen2.player.id), null);
  const killedMsgs: Record<number, any[]> = { [hen1.player.id]: [], [hen2.player.id]: [], [hen3.player.id]: [] };
  for (const h of [hen1, hen2, hen3]) h.player.send = m => { if (m.t === 'killed') killedMsgs[h.player.id].push(m); };
  r.killPlayer(hen1.player, 'kill', cham.player.id);
  assert.equal(killedMsgs[hen1.player.id].length, 1, 'killed yalniz kurbana gider');
  assert.equal(killedMsgs[hen2.player.id].length, 0);
  assert.equal(killedMsgs[hen3.player.id].length, 0);
  const km = killedMsgs[hen1.player.id][0];
  assert.equal(km.by, hen2.player.id, 'Chameleon kilikliyken gercek id sizmaz, kopyaladigi gorunum gider');
  assert.ok([0, 1, 2].includes(km.anim), 'anim 0, 1 veya 2 olmali');

  // Rastgele 3 cesidin hepsi uretilebiliyor
  const seenVariants = new Set<number>();
  for (let i = 0; i < 60; i++) {
    const tmp = new Room(`V${i}`, () => {}, { ...DEFAULT_TIMINGS, endMs: 50, endFx: { holdMs: 0, fadeMs: 0, inMs: 0 } });
    const k = tmp.addPlayer('K', () => {}); const v = tmp.addPlayer('V', () => {});
    const e1 = tmp.addPlayer('E1', () => {}); const e2 = tmp.addPlayer('E2', () => {});
    if (!k.ok || !v.ok || !e1.ok || !e2.ok) throw new Error('add failed');
    k.player.role = 'rooster'; v.player.role = 'hen'; e1.player.role = 'hen'; e2.player.role = 'hen';
    (tmp as any).phase = 'playing';
    v.player.send = m => { if (m.t === 'killed' && typeof m.anim === 'number') seenVariants.add(m.anim); };
    tmp.killPlayer(v.player, 'kill', k.player.id);
    tmp.destroy();
  }
  assert.deepEqual([...seenVariants].sort(), [0, 1, 2], '3 cesit olum animasyonu da rastgele secilir');
  r.destroy();
});

test('6. HUD duzenleyici ("Ayarla"): surukleme, olcekleme (0.6..1.6), localStorage kaliciligi ve varsayilana sifirlama', () => {
  const mem = new Map<string, string>();
  const store = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { mem.set(k, v); }, removeItem: (k: string) => { mem.delete(k); } };
  resetHudLayout(store);
  const def = defaultHudLayout();
  assert.equal(HUD_SLOTS.length, 8);
  assert.deepEqual(getHudSlot('use'), def.use);

  // Surukleme ve boyut sinirlandirma
  setHudSlot('use', { cx: 600, cy: 400, scale: 1.4 });
  assert.equal(getHudSlot('use').cx, 600);
  assert.equal(getHudSlot('use').cy, 400);
  assert.equal(getHudSlot('use').scale, 1.4);
  const r = hudRect('use');
  assert.equal(Math.round(r.x + r.w / 2), 600);
  assert.equal(Math.round(r.y + r.h / 2), 400);

  setHudSlot('kill', { cx: -500, cy: 9999, scale: 5 });
  assert.equal(getHudSlot('kill').scale, HUD_MAX_SCALE);
  assert.ok(getHudSlot('kill').cx > 0 && getHudSlot('kill').cy < 1080);

  setHudSlot('joystick', { cx: 350, cy: 700, scale: 0.2 });
  assert.equal(getHudSlot('joystick').scale, HUD_MIN_SCALE);
  assert.equal(hudJoyPad().x, 350);
  assert.equal(hudJoyPad().scale, HUD_MIN_SCALE);

  // Kalicilik + yeniden yukleme
  saveHudLayout(store);
  resetHudLayout();
  assert.deepEqual(getHudSlot('use'), def.use);
  loadHudLayout(store);
  assert.equal(getHudSlot('use').cx, 600);
  assert.equal(getHudSlot('use').scale, 1.4);

  // Varsayilana sifirlama
  resetHudLayout(store);
  assert.deepEqual(getHudSlot('use'), def.use);
  assert.equal(mem.size, 0);
});

test('7 & 8. Dokunmatik joystick sol-yari korumasi ve surum v0.0.9 (2)', () => {
  const main = rd('src/client/main.ts');
  assert.ok(main.includes('!joyEnabled() || !joyPointer(e) || !joyStarts(e, p)'), 'joyStarts dokunmatikte de calismali');
  assert.ok(!main.includes("e.pointerType === 'mouse' && !joyStarts(e, p)"), 'eski yalniz-fare kosulu kaldirilmali');
  assert.equal(NOTES[0].version, '0.0.9');
  assert.equal(NOTES[0].part, 2);
  assert.ok(rd('index.html').includes('v0.0.9 (2)'), 'index.html v0.0.9 (2) etiketi');
});

test('9. 4 kisilik mac: MIN_PLAYERS=4, 4 kisiyle baslar ve civciv acik olsa bile 0 civciv (1 horoz + 3 tavuk); 5+ oyuncuda civciv calisir', async () => {
  assert.equal(MIN_PLAYERS, 4);
  assert.deepEqual(canStart(true, 'lobby', 4), { ok: true });
  assert.equal(canStart(true, 'lobby', 3).ok, false);
  assert.equal(chickLimitFor(1, 4), 0);
  assert.equal(chickLimitFor(1, 5), 1);

  const sWithChicks = { ...DEFAULT_SETTINGS, impostors: 1, rc_joker: 1, rp_joker: 100, rc_psychopath: 1, rp_psychopath: 100, rc_symbiote: 1, rp_symbiote: 100, rc_faker: 1, rp_faker: 100 };
  for (let i = 0; i < 40; i++) {
    const teams4 = assignRoles([1, 2, 3, 4], 1);
    const kinds4 = assignKinds(teams4, sWithChicks);
    const sides4 = [...kinds4.values()].map(v => v.side);
    assert.equal(sides4.filter(x => x === 'chick').length, 0, '4 kiside asla civciv atanmaz');
    assert.equal(sides4.filter(x => x === 'rooster').length, 1);
    assert.equal(sides4.filter(x => x === 'hen').length, 3);
  }
  const teams5 = assignRoles([1, 2, 3, 4, 5], 1);
  const kinds5 = assignKinds(teams5, sWithChicks);
  const sides5 = [...kinds5.values()].map(v => v.side);
  assert.equal(sides5.filter(x => x === 'chick').length, 1, '5 kiside civciv atanmaya devam eder');

  // Canli 4 kisilik oda baslatma testi
  const timings = { ...DEFAULT_TIMINGS, splashMs: 0, countdownS: 1, revealMs: 50, endMs: 200, endFx: { holdMs: 0, fadeMs: 0, inMs: 0 } };
  const srv = await startServer({ port: 0, timings });
  try {
    const list = ['P1', 'P2', 'P3', 'P4'].map(n => new Bot(`ws://127.0.0.1:${srv.port}/ws`, n));
    await Promise.all(list.map(b => b.open()));
    list[0].send({ t: 'create', name: 'P1', settings: { rc_joker: 1, rp_joker: 100 } } as any);
    await list[0].wait(m => m.t === 'joined');
    for (let i = 1; i < 4; i++) {
      list[i].send({ t: 'join', code: list[0].code!, name: list[i].name } as any);
      await list[i].wait(m => m.t === 'joined');
    }
    await sleep(60);
    list[0].send({ t: 'start' });
    await Promise.all(list.map(b => b.wait(m => m.t === 'phase' && m.phase === 'playing', 5000, 'playing4')));
    const roles = list.map(b => b.role!.role);
    assert.equal(roles.filter(x => x === 'chick').length, 0, '4 kisilik canli macta 0 civciv');
    assert.equal(roles.filter(x => x === 'rooster').length, 1);
    assert.equal(roles.filter(x => x === 'hen').length, 3);
    for (const b of list) b.close();
  } finally {
    await srv.close();
  }
});
