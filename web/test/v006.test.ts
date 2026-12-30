// v0.0.6 (1): duvar arkasi gorev, Souler 'Soul', Angel, Tux Cosmicube 125 gun, misafir adi, admin TEST lobisi, pet takibi, derinlik, posta zinciri, map-v5 dikis.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { VERSION, NOTES } from '../src/shared/version.js';
import { MAPS, VENTS } from '../src/shared/map.js';
import { open, lineOfSight } from '../src/shared/vision.js';
import { STATIONS } from '../src/shared/tasks.js';
import { USE_DIST, REPORT_DIST, VENT_DIST, COLORS } from '../src/shared/constants.js';
import { canUseStation, canReportBody, ventInRange, abilityUsable, meetingLabel, clampLabelX, separateLabels, SOUL_RANGE, SOUL_WINDOW_MS } from '../src/shared/rules.js';
import { CATALOG, offerActive, offerDaysLeft, buyOffer, newWallet, type CubeOffer } from '../src/shared/economy.js';
import { COS_ITEMS } from '../src/shared/cosmetics.js';
import { guestName, startServer } from '../src/server/server.js';
import { Room, DEFAULT_TIMINGS } from '../src/server/room.js';
import { newPet, stepPet, petTarget } from '../src/shared/petfollow.js';
import { depthSort, occludes } from '../src/shared/depth.js';
import { mailerFromEnv, scrub, mailStatus, clean, parseFrom } from '../src/server/accounts/mail.js';
import { retryDelay, WAKE_BUDGET_MS } from '../src/shared/netretry.js';
import { Accounts, hashPassword } from '../src/server/accounts/service.js';
import { MemoryKV } from '../src/server/accounts/store.js';
import { localGate } from '../src/server/accounts/http.js';
import { Bot } from './bot.js';
import { sleep } from './util.js';
import type { ServerMsg } from '../src/shared/protocol.js';

const rd = (f: string) => readFileSync(join(process.cwd(), f), 'utf8');
const m = MAPS.skeld;

test('surum 0.0.6 (3) notlari korunur (v0.0.7: guncel surum denetimi v007.test.ts), 0.0.6 (1)/(2) ve 0.0.5 notlari, menu etiketi', () => {
  const n63 = NOTES.find(n => n.version === '0.0.6' && n.part === 3)!; assert.ok(n63 && VERSION.split('.').map(Number).reduce((a, n, i) => a + n * 1000 ** (2 - i), 0) >= 6); assert.equal(n63.tr.length, n63.en.length);
  assert.ok(NOTES.some(n => n.version === '0.0.6' && n.part === 1)); assert.ok(NOTES.some(n => n.version === '0.0.6' && n.part === 2));
  assert.ok(NOTES.some(n => n.version === '0.0.5' && n.part === 4));
  assert.equal(JSON.parse(rd('package.json')).version, VERSION); assert.equal(JSON.parse(rd('desktop/package.json')).version, VERSION);
  assert.match(rd('index.html'), /id="mVer">v0\.1\.2 \(1\)</); assert.match(rd('src/client/menu.ts'), /NOTES\[0\]\.part/);
});

/** istasyona USE_DIST icinde olup duvar arkasinda kalan acik bir nokta bul */
function behindWall() {
  for (const s of STATIONS) for (let a = 0; a < 64; a++) for (const d of [120, 160, 200]) {
    const p = { x: s.x + Math.cos(a / 64 * Math.PI * 2) * d, y: s.y + Math.sin(a / 64 * Math.PI * 2) * d };
    if (!open(m, p.x, p.y) || lineOfSight(m, p, s)) continue;
    // istasyonun etrafindaki hicbir acik noktayi da gormemeli (reachable pad)
    if (!canUseStation(m, p, s, true)) return { s, p };
  }
  return null;
}
test('duvar arkasindan gorev yok (yasayan), hayalet menzil icinde yapar; sunucu ayni kurali kullanir', () => {
  const w = behindWall(); assert.ok(w, 'duvar arkasi ornek nokta bulunmali');
  assert.equal(canUseStation(m, w!.p, w!.s, true), false);
  assert.equal(canUseStation(m, w!.p, w!.s, false), true, 'hayalet duvardan gecer: sadece menzil');
  assert.equal(canUseStation(m, { x: w!.s.x + USE_DIST + 50, y: w!.s.y }, w!.s, false), false, 'hayalet de menzil disinda yapamaz');
  const s0 = STATIONS.find(s => open(m, s.x + 40, s.y))!; assert.equal(canUseStation(m, { x: s0.x + 40, y: s0.y }, s0, true), true);
  const room = rd('src/server/room.ts'); assert.match(room, /canUseStation\(/); assert.match(room, /Duvarın arkasından görev yapılamaz/);
  assert.match(rd('src/client/main.ts'), /canUseStation\(PM\(\), me, q, alive/); // v0.0.7: harita duyarli + cok adimli gorev noktasi
});

test('ceset bildirimi: menzil + gorus hatti; vent dugmesi sadece menzilde', () => {
  const w = behindWall()!; assert.equal(canReportBody(m, w.p, w.s), false, 'duvar arkasindaki ceset bildirilemez');
  const s0 = STATIONS.find(s => open(m, s.x + 40, s.y))!;
  assert.equal(canReportBody(m, { x: s0.x + 40, y: s0.y }, s0), true);
  assert.equal(canReportBody(m, { x: s0.x, y: s0.y }, { x: s0.x + REPORT_DIST + 10, y: s0.y }), false);
  const v = VENTS[0]; assert.equal(ventInRange(VENTS, v), true); assert.equal(ventInRange(VENTS, { x: v.x + VENT_DIST * 6, y: v.y + VENT_DIST * 6 }), VENTS.some(o => Math.hypot(o.x - v.x - VENT_DIST * 6, o.y - v.y - VENT_DIST * 6) <= VENT_DIST));
});

test('Angel/Souler yetenegi sadece olunce; diger roller sadece yasarken', () => {
  assert.equal(abilityUsable('angel', true), false); assert.equal(abilityUsable('angel', false), true);
  assert.equal(abilityUsable('souler', true), false); assert.equal(abilityUsable('police', true), true); assert.equal(abilityUsable('police', false), false);
  assert.match(rd('src/client/main.ts'), /!isGhostAbility\(st\.role\?\.kind \?\? ''\)/);
});

function soulRoom() {
  const r = new Room('SOUL', () => {}, { ...DEFAULT_TIMINGS });
  const mk = (n: string) => { const x = r.addPlayer(n, () => {}); assert.ok(x.ok); return (x as { player: any }).player; };
  const so = mk('Souler'), a = mk('Ali'), b = mk('Veli'), c = mk('Can');
  (r as any).phase = 'playing';
  so.kind = 'souler'; so.role = 'rooster';
  for (const h of [a, b, c]) { h.kind = 'hen'; h.role = 'hen'; }
  for (const [i, p] of [so, a, b, c].entries()) { p.alive = true; p.x = 3000 + i * 1000; p.y = 2000; }
  return { r, so, a, b, c };
}
test('Souler: otomatik gecis yok; 30 sn Soul penceresi; menzil; secilen oyuncu Souler\'in hayaleti olur', () => {
  const { r, so, a, b } = soulRoom();
  r.killPlayer(so, 'kill', a.id);
  assert.equal(so.alive, false); assert.ok(a.alive && b.alive, 'kimse otomatik ele gecirilmedi');
  assert.ok(so.soulUntil > Date.now() && so.soulUntil <= Date.now() + SOUL_WINDOW_MS + 5);
  assert.equal((r as any).phase, 'playing', 'Soul beklenirken oyun bitmez');
  assert.ok(r.soul(so, b.id), 'uzaktan Soul reddedilir');
  so.x = b.x + SOUL_RANGE - 20; so.y = b.y;
  assert.equal(r.soul(a, b.id) !== null, true, 'Souler olmayan basamaz');
  const oldName = so.name, bName = b.name;
  assert.equal(r.soul(so, b.id), null);
  assert.equal(so.alive, true); assert.equal(b.alive, false); assert.equal(so.name, bName); assert.equal(b.name, oldName);
  assert.ok(r.soul(so, a.id), 'Soul bir kez');
});
test('Souler: pencere dolunca Soul olmaz; Angel yasarken yetenek kullanamaz', () => {
  const { r, so, b } = soulRoom();
  r.killPlayer(so, 'kill', b.id); so.soulUntil = Date.now() - 1; so.x = b.x; so.y = b.y;
  assert.ok(r.soul(so, b.id)); assert.equal(b.alive, true);
  const { r: r2, a } = soulRoom(); a.kind = 'angel';
  assert.ok(r2.ability(a, null), 'Angel yasarken reddedilir');
  assert.doesNotMatch(rd('src/server/roles/souler.ts'), /onEject|eject\s*\(/);
});

test('Tux Cosmicube: 6 esya, 125 gun sinirli; suresi dolunca satilmaz/aktiflesmez, katalog indeksleri korunur', () => {
  const cube = CATALOG.offers.find(o => o.id === 'cube-tux') as CubeOffer; assert.ok(cube);
  assert.equal(cube.durationDays, 125); assert.equal(cube.items.length, 6);
  for (const k of ['pet.tux', 'pet.mini-pc', 'plate.tux', 'hat.tux', 'pants.tux', 'glasses.tux']) { assert.ok(CATALOG.items.some(i => i.id === k), k); const [slot, id] = k.split('.'); assert.ok(COS_ITEMS[slot as 'hat'].includes(id), k); }
  const t0 = Date.parse(cube.availableFrom!);
  assert.equal(offerActive(cube, t0 + 1000), true); assert.equal(offerDaysLeft(cube, t0), 125);
  assert.equal(offerActive(cube, t0 + 126 * 864e5), false);
  const w = { ...newWallet(), saman: 1e6 };
  assert.deepEqual(buyOffer(w, 'cube-tux', CATALOG, t0 + 126 * 864e5), { ok: false, err: 'expired' });
  assert.ok(buyOffer(w, 'cube-tux', CATALOG, t0 + 864e5).ok);
  for (const f of ['public/art/pets/pets.json', 'public/art/market/cubes/cube-tux.png', 'public/art/chars/ov/plate_tux.png']) assert.ok(existsSync(f), f);
  const pets = JSON.parse(rd('public/art/pets/pets.json')).pets as { petId: string; sheet: string }[];
  assert.ok(pets.length >= 15); for (const p of pets) assert.ok(existsSync(join('public', p.sheet)), p.sheet);
});

test('misafir takma adi: temizlenir; Anonymous/TEST ayrilmis', () => {
  assert.equal(guestName('Kanka'), 'Kanka'); assert.equal(guestName('Anonymous'), null); assert.equal(guestName('TEST'), null); assert.equal(guestName(''), null); assert.equal(guestName(42), null);
});

test('pet: bagimsiz takip (saga yururken arkada, dururken yaninda), uzaksa isinlanir; derinlik y + katman', () => {
  let p = newPet(0, 0, 1);
  for (let i = 0; i < 240; i++) p = stepPet(p, { x: i * 5, y: 0 }, 300, 0, 1, 1 / 60);
  assert.ok(p.x < 240 * 5 - 30, 'arkada'); assert.ok(p.moving && p.facing === 1);
  const idle = petTarget({ x: 0, y: 0 }, 0, 0, 1, 1); assert.ok(Math.abs(idle.x) > 30, 'dururken yanda');
  p = stepPet(p, { x: 9000, y: 0 }, 0, 0, 1, 1 / 60); assert.ok(Math.abs(p.x - 9000) < 200, 'uzaksa yakina isinlanir');
  const s = depthSort([{ y: 10, layer: 'player' as const, n: 'a' }, { y: 10, layer: 'prop' as const, n: 'b' }, { y: 5, layer: 'pet' as const, n: 'c' }]);
  assert.deepEqual(s.map(x => x.n), ['c', 'b', 'a']);
  assert.equal(occludes({ x: 0, y: 0, w: 200, h: 200, sortY: 100 }, { x: 0, y: 60 }), true);
  assert.equal(occludes({ x: 0, y: 0, w: 200, h: 200, sortY: 100 }, { x: 0, y: 160 }), false);
});

test('isimlik: kenarda kirpilmaz, ust uste binmez; toplanti etiketi koyu ad + ayri takim isareti', () => {
  assert.equal(clampLabelX(5, 100, 1920), 112); assert.equal(clampLabelX(1915, 100, 1920), 1808);
  const out = separateLabels([{ x: 0, y: 100, w: 200, h: 50 }, { x: 10, y: 105, w: 200, h: 50 }]);
  assert.ok(Math.abs(out[0].y - out[1].y) >= 50);
  const L = meetingLabel({ id: 2, name: 'Ali', color: 0 }, COLORS, { you: 1, role: 'rooster', teammates: [2] });
  assert.equal(L.nameColor, '#2d1a0a'); assert.equal(L.team, true); assert.equal(L.colorHex, COLORS[0].hex);
  assert.equal(meetingLabel({ id: 2, name: 'Ali', color: 0 }, COLORS, { you: 1, role: 'hen' }).team, false);
});

test('posta zinciri: Brevo hata -> Resend; zaman asimi; sir/e-posta loglanmaz', async () => {
  const logs: string[] = [], calls: string[] = [];
  const f = (async (url: string) => { calls.push(String(url)); if (String(url).includes('brevo')) return new Response('{"message":"bad key xkeysib_ABCDEFGH1234 for a@b.co"}', { status: 401 }); return new Response('{}', { status: 200 }); }) as unknown as typeof fetch;
  const env = { BREVO_API_KEY: 'xkeysib_ABCDEFGH1234', RESEND_API_KEY: 're_SECRETSECRET', MAIL_FROM: 'Crime and Cage <noreply@cc.example>' };
  assert.equal(await mailerFromEnv(env, s => logs.push(s), f)({ to: 'u@x.co', subject: 's', text: 't' }), true);
  assert.deepEqual(calls.map(u => new URL(u).host), ['api.brevo.com', 'api.resend.com']);
  assert.ok(logs.some(l => /brevo status 401/.test(l)), logs.join('|'));
  assert.ok(!logs.join(' ').includes('xkeysib_ABCDEFGH1234') && !logs.join(' ').includes('a@b.co') && !logs.join(' ').includes('re_SECRET'));
  const hang = ((_u: string, init: RequestInit) => new Promise((_, no) => init.signal!.addEventListener('abort', () => no(Object.assign(new Error('aborted'), { name: 'AbortError' }))))) as unknown as typeof fetch;
  logs.length = 0;
  assert.equal(await mailerFromEnv({ RESEND_API_KEY: 'k1234', MAIL_FROM: 'a@cc.example', MAIL_TIMEOUT_MS: '1000' }, s => logs.push(s), hang)({ to: 'u@x.co', subject: 's', text: 't' }), false);
  assert.ok(logs.some(l => /resend timeout after 1000ms/.test(l))); assert.ok(logs.includes('mail: all providers failed'));
  assert.ok(mailStatus({ BREVO_API_KEY: 'x' }).warnings.some(w => /MAIL_FROM/.test(w)));
  assert.equal(scrub('to a@b.co key re_ABCDEFGHIJ'), 'to <email> key ***');
});

test('posta (v0.0.6 (3)): Brevo yuku dogru, BREVO_FROM takma adi, tirnak/bosluk temizligi, ipuclari, SMTP anahtari uyarisi', async () => {
  const seen: { url: string; headers: Record<string, string>; body: any }[] = [];
  const ok = (async (url: string, init: RequestInit) => { seen.push({ url, headers: init.headers as Record<string, string>, body: JSON.parse(String(init.body)) }); return new Response('{"messageId":"x"}', { status: 201 }); }) as unknown as typeof fetch;
  // Render'a yapistirilan degerler: tirnakli, satir sonlu; MAIL_FROM yok, BREVO_FROM var
  const env = { BREVO_API_KEY: ' "xkeysib-ABCDEF123456"\n', BREVO_FROM: '"Crime and Cage" <noreply@cc.example> ' };
  const logs: string[] = [];
  assert.equal(await mailerFromEnv(env, s => logs.push(s), ok)({ to: 'u@x.co', subject: 'Konu', text: 'Kod 123456' }), true);
  assert.equal(seen[0].url, 'https://api.brevo.com/v3/smtp/email'); assert.equal(seen[0].headers['api-key'], 'xkeysib-ABCDEF123456');
  assert.deepEqual(seen[0].body, { sender: { name: 'Crime and Cage', email: 'noreply@cc.example' }, to: [{ email: 'u@x.co' }], subject: 'Konu', textContent: 'Kod 123456' });
  assert.ok(logs.some(l => l === 'mail: providers brevo'), logs.join('|'));
  assert.ok(!logs.some(l => /WARNING MAIL_FROM/.test(l)));
  assert.equal(clean('  "a b" '), 'a b'); assert.equal(clean('   '), undefined); assert.deepEqual(parseFrom('Crime and Cage <a@b.co>'), { name: 'Crime and Cage', email: 'a@b.co' }); assert.deepEqual(parseFrom('a@b.co'), { name: 'Crime and Cage', email: 'a@b.co' });
  // SMTP anahtari yanlislikla API anahtari yerine girildi -> acik uyari
  assert.ok(mailStatus({ BREVO_API_KEY: 'xsmtpsib-abc', MAIL_FROM: 'a@cc.example' }).warnings.some(w => /SMTP key/.test(w)));
  assert.ok(!mailStatus({ BREVO_API_KEY: 'xkeysib-abc', MAIL_FROM: 'a@cc.example' }).warnings.some(w => /SMTP key/.test(w)));
  // hata ipuclari: 401 anahtar, 400/403 dogrulanmamis gonderen; govde e-posta/anahtar icermez
  for (const [status, re] of [[401, /API key/], [403, /verified|Authorised/], [400, /verified Brevo sender/]] as const) {
    const l2: string[] = []; const bad = (async () => new Response('{"code":"unauthorized","message":"nope u@x.co xkeysib-ABCDEF123456"}', { status })) as unknown as typeof fetch;
    assert.equal(await mailerFromEnv(env, s => l2.push(s), bad)({ to: 'u@x.co', subject: 's', text: 't' }), false);
    const line = l2.find(l => l.includes('brevo status ' + status))!; assert.ok(line && re.test(line), line); assert.ok(!line.includes('u@x.co') && !line.includes('ABCDEF123456'));
  }
  assert.deepEqual(mailStatus({}).providers, []); assert.ok(mailStatus({}).warnings.some(w => /no mail provider/.test(w)));
});

test('posta (v0.0.6 (3)): gonderim basarisizsa tekrar-gonder bekleme suresi dusurulur', async () => {
  const { Accounts } = await import('../src/server/accounts/service.js');
  const { MemoryKV } = await import('../src/server/accounts/store.js');
  let now = 1_800_000_000_000, up = false; const sent: string[] = [];
  const acc = new Accounts(new MemoryKV(), async m => { sent.push(m.to); return up; }, () => now); acc.awaitMail = true;
  assert.deepEqual(await acc.register('kisi@ornek.com', 'sifre1234', 'ip'), { ok: true });
  assert.equal(sent.length, 1, 'ilk deneme basarisiz (saglayici yok)');
  assert.deepEqual(await acc.resend('kisi@ornek.com', 'verify', 'ip'), { ok: true }, 'basarisiz gonderimden sonra bekleme yok'); assert.equal(sent.length, 2);
  up = true; assert.deepEqual(await acc.resend('kisi@ornek.com', 'verify', 'ip'), { ok: true }); assert.equal(sent.length, 3);
  assert.deepEqual(await acc.resend('kisi@ornek.com', 'verify', 'ip'), { ok: false, err: 'cooldown' }, 'basarili gonderimden sonra 60 sn bekleme'); assert.equal(sent.length, 3);
  now += 61_000; assert.deepEqual(await acc.resend('kisi@ornek.com', 'verify', 'ip'), { ok: true }); assert.equal(sent.length, 4);
});

test('ag: soguk baslangic yeniden deneme gecikmesi artar ve sinirli; uyandirma butcesi', () => {
  assert.ok(retryDelay(0) < retryDelay(2)); assert.equal(retryDelay(20), 4000); assert.ok(WAKE_BUDGET_MS >= 60000);
  const main = rd('src/client/main.ts'); assert.match(main, /s !== 'connecting'/); assert.match(main, /s === 'failed'/); assert.match(rd('index.html'), /id="waking"/);
});

test('map-v5 dikis: karolar cihaz pikselinde tam sayi ve 1 px bindirmeli (bosluk yok)', async () => {
  const src = rd('src/client/draw.ts'); assert.match(src, /export function tileDest/);
  // ayni fonksiyonun mantigi (draw.ts DOM'a bagli oldugu icin burada kopya ile dogrulanir)
  const tileDest = (t: { x: number; y: number; w: number; h: number }, a: number, d: number, e: number, f: number) => { const dx = Math.floor(t.x * a + e), dy = Math.floor(t.y * d + f); return { dx, dy, dw: Math.floor((t.x + t.w) * a + e) - dx + 1, dh: Math.floor((t.y + t.h) * d + f) - dy + 1 }; };
  const tiles = JSON.parse(rd('public/art/map-v5/tiles.json')).tiles as { c: number; r: number; x: number; y: number; w: number; h: number }[];
  assert.equal(tiles.length, 12);
  for (const a of [1.1 * 0.7333, 1.1 * 1.6, 1.1 * 2.25]) for (const A of tiles) {
    const B = tiles.find(t => t.r === A.r && t.c === A.c + 1); if (!B) continue;
    const qa = tileDest(A, a, a, -1234.567, -987.654), qb = tileDest(B, a, a, -1234.567, -987.654);
    assert.ok(qa.dx + qa.dw >= qb.dx + 1, 'yatay bosluk yok');
  }
});

test('gorev kesitleri + kostum katmanlari (Muammer v0.0.6)', () => {
  for (const n of ['egg-basket__egg-nest1-1', 'egg-basket__egg-nest1-2', 'egg-basket__egg-nest2-1', 'feed-machine__sack', 'hay-bales__bale-buyuk']) assert.ok(existsSync('public/art/tasks/cut/' + n + '.webp'), n);
  const ch = JSON.parse(rd('public/art/chars/characters.json'));
  for (const kind of Object.keys(ch.overlays)) for (const [k, o] of Object.entries(ch.overlays[kind] as Record<string, { file: string }>)) assert.ok(existsSync(join('public/art/chars', o.file)), kind + ' ' + k);
  for (const [k, p] of Object.entries(ch.plates as Record<string, { file: string }>)) assert.ok(existsSync(join('public/art/chars', p.file)), k);
  assert.equal(ch.plates.tux.textColor, '#14213d');
});

// ---- admin TEST lobisi (sunucu) ----
const EMAIL = 'admin@test.example', PW = 'test-admin-pw-1';
const kv = new MemoryKV(); const acc = new Accounts(kv, async () => true); acc.awaitMail = true;
let srv: Awaited<ReturnType<typeof startServer>> | null = null; const bots: Bot[] = [];
after(async () => { for (const b of bots) b.close(); await srv?.close(); });
async function bot(url: string, n: string) { const b = new Bot(url, n); bots.push(b); await b.open(); return b; }
test('admin TEST lobisi: admin olmayan kuramaz; admin 9 hareketsiz TEST NPC ile hemen baslar; oyunda ayar/rol degisir', async () => {
  await acc.seedAdmin(EMAIL, await hashPassword(PW));
  const tok = ((await acc.login(EMAIL, PW, '1.1.1.1')) as { token: string }).token;
  srv = await startServer({ port: 0, gate: localGate(acc), timings: { splashMs: 0, countdownS: 1, revealMs: 50 } });
  const url = 'ws://127.0.0.1:' + srv.port + '/ws';
  const g = await bot(url, 'misafir'); g.send({ t: 'create', name: 'Misafir', test: true });
  const e = await g.wait<Extract<ServerMsg, { t: 'error' }>>(m => m.t === 'error'); assert.equal(e.code, 'denied');
  const a = await bot(url, 'admin'); a.send({ t: 'create', auth: tok, name: 'x', test: true }); await a.wait(m => m.t === 'joined');
  const room = await a.waitRoom(r => r.players.length === 10);
  assert.equal(room.test, true); assert.equal(room.settings.publicLobby, false);
  const npcs = room.players.filter(p => p.npc); assert.equal(npcs.length, 9); assert.ok(npcs.every(p => p.name === 'TEST'));
  // v0.0.6 (2) N1: admin olmayan biri oda koduyla TEST lobisine GIREMEZ (sunucu reddeder)
  const n = await bot(url, 'n'); n.send({ t: 'join', code: a.code, name: 'Konuk' }); await n.wait(m => m.t === 'error' && m.code === 'denied');
  assert.ok(!n.msgs.some(m => m.t === 'joined'), 'katilamadi');
  assert.equal((await a.waitRoom(r => r.players.length === 10)).players.length, 10);
  a.send({ t: 'start' });
  await a.wait(m => m.t === 'role', 4000, 'role');
  await a.waitRoom(r => r.phase === 'playing', 6000, 'playing');
  await a.wait(m => m.t === 'snap'); const s1 = a.snaps.at(-1)!.players.filter(p => npcs.some(q => q.id === p.id)).map(p => [p.x, p.y]);
  await sleep(400); await a.wait(m => m.t === 'snap'); const s2 = a.snaps.at(-1)!.players.filter(p => npcs.some(q => q.id === p.id)).map(p => [p.x, p.y]);
  assert.deepEqual(s1, s2, 'NPC hareketsiz');
  a.send({ t: 'admin', action: 'setting', key: 'killCooldown', value: 45 }); await a.waitRoom(r => r.settings.killCooldown === 45, 2000, 'ayar');
  a.send({ t: 'admin', action: 'role', target: a.id, kind: 'police' }); await a.wait(m => m.t === 'role' && m.kind === 'police', 2000, 'rol');
  a.errors.length = 0; a.send({ t: 'admin', action: 'kill', target: npcs[0].id }); a.send({ t: 'admin', action: 'revive', target: npcs[0].id }); await sleep(300);
  assert.deepEqual(a.errors.map(e => e.message), [], 'admin oldur/dirilt hatasiz');
});
