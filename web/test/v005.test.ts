// v0.0.5: hesaplar (scrypt, kodlar, hiz siniri, oturum), Market/Saman (sunucuda), lobi kostum dogrulamasi, oyun sonu gecisi, harita esyalari + vent 2.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { CATALOG, EARN, ANON, CUBE_POINTS, applyReward, buyItem, buyOffer, buyCubeItem, setActiveCube, equipAllowed, matchReward, newWallet, parseKey, sanitizeWallet, xpToNext, levelItems, type Catalog, type Wallet } from '../src/shared/economy.js';
import { checkCosmetics } from '../src/shared/costume-check.js';
import { existsSync } from 'node:fs';
import { DEFAULT_COS, COS_ITEMS } from '../src/shared/cosmetics.js';
import { Accounts, Limiter, hashPassword, verifyPassword, CODE_TTL_MS, CODE_MAX_TRIES, LOGIN_LIMIT } from '../src/server/accounts/service.js';
import { MemoryKV } from '../src/server/accounts/store.js';
import { mailerFromEnv, type Mail } from '../src/server/accounts/mail.js';
import { localGate } from '../src/server/accounts/http.js';
import { startServer, clientIp, netKeyOf } from '../src/server/server.js';
import { findPath } from '../src/shared/botpath.js';
import { Room, DEFAULT_TIMINGS } from '../src/server/room.js';
import { END_FX, USE_DIST, EMERGENCY_DIST } from '../src/shared/constants.js';
import { MAPS, walkable, VENTS, spawnPoint, moveWithCollision } from '../src/shared/map.js';
import { STATIONS } from '../src/shared/tasks.js';
import { FARM_PROPS, FARM } from '../src/shared/maps/farm.js';
import { VERSION, NOTES } from '../src/shared/version.js';
import type { ServerMsg } from '../src/shared/protocol.js';
import { Bot } from './bot.js';

const rd = (f: string) => readFileSync(join(process.cwd(), f), 'utf8');
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

function svc() {
  let now = 1_800_000_000_000; const mails: Mail[] = [];
  const kv = new MemoryKV();
  const acc = new Accounts(kv, async m => { mails.push(m); return true; }, () => now); acc.awaitMail = true;
  return { acc, kv, mails, tick: (ms: number) => { now += ms; }, now: () => now };
}
async function verified(s: ReturnType<typeof svc>, email = 'a@b.co', pw = 'sifre1234') {
  assert.equal((await s.acc.register(email, pw, '1.1.1.1')).ok, true);
  const code = s.mails.at(-1)!.devCode!; const v = await s.acc.verify(email, code); assert.ok(v.ok);
  return (v as { token: string }).token;
}

test('surum 0.0.5 ve TR/EN notlar', () => {
  // v0.0.6: 0.0.5 notlari korunur (ustte artik 0.0.6 var; surum/paket denetimi v006.test.ts'te)
  const i = NOTES.findIndex(n => n.version === '0.0.5'); assert.ok(i >= 1 && VERSION !== '0.0.5');
  assert.equal(NOTES[i].part, 4); assert.equal(NOTES[i + 1].part, 3); assert.equal(NOTES[i + 2].part, 2); assert.equal(NOTES[i + 3].version, '0.0.5'); assert.equal(NOTES[i + 3].part, 1); assert.equal(NOTES[i + 4].version, '0.0.4');
  assert.equal(NOTES[i].tr.length, NOTES[i].en.length);
});

// kucuk test katalogu (yeni sema: offers = bundle | cube); gercek katalogdan bagimsiz
const TC: Catalog = { currency: { id: 'saman', start: 0 }, items: [
  { id: 'hat.cap' }, { id: 'hat.straw' }, { id: 'glasses.round' }, { id: 'pants.jeans' }, { id: 'hat.crown', unlockLevel: 25 }, { id: 'pet.sprout', unlockLevel: 50 },
], offers: [
  { id: 'b1', type: 'bundle', priceSaman: 1000, items: ['hat.cap', 'glasses.round'] },
  { id: 'c1', type: 'cube', priceSaman: 2000, pointsCurrency: { id: 'c1-pts' }, items: [{ id: 'hat.straw', pointsPrice: 150 }, { id: 'pants.jeans', pointsPrice: 600 }] },
  { id: 'c2', type: 'cube', priceSaman: 3000, pointsCurrency: { id: 'c2-pts' }, pointsPerMatch: 80, pointsWinBonus: 40, items: [{ id: 'hat.cap', pointsPrice: 100 }] },
] };
const W = (o: Partial<Wallet> = {}): Wallet => ({ ...newWallet(TC), ...o });

test('katalog: yeni sema (paket/kup teklifleri), 10-15 teklif 1000-10000 Saman, gecerli esyalar, gercek para yok', () => {
  const r = checkCosmetics(CATALOG, JSON.parse(rd('public/art/chars/characters.json')), (p, b) => existsSync(join(process.cwd(), 'public/art', b, p)));
  assert.deepEqual(r.errors, []);
  assert.ok(CATALOG.offers.length >= 10 && CATALOG.offers.length <= 15);
  assert.ok(CATALOG.offers.some(o => o.type === 'bundle') && CATALOG.offers.some(o => o.type === 'cube'));
  for (const o of CATALOG.offers) {
    assert.ok(o.priceSaman >= 1000 && o.priceSaman <= 10000, o.id);
    for (const k of o.type === 'bundle' ? o.items : o.items.map(i => i.id)) { const p = parseKey(k); assert.ok(p && p.i > 0, k); assert.ok(!CATALOG.items.find(i => i.id === k)?.unlockLevel, `${k} seviye odulu satilmaz`); }
    if (o.type === 'cube') { assert.ok(o.pointsCurrency.id); for (const i of o.items) assert.ok(Number.isInteger(i.pointsPrice) && i.pointsPrice > 0); }
  }
  assert.ok(!('box' in CATALOG) && !rd('src/shared/economy.ts').includes('buyBox'), 'Saman Sandigi kaldirildi');
  // bozuk katalog yakalanir
  const bad = checkCosmetics({ ...TC, offers: [{ id: 'x', type: 'cube', priceSaman: 5, items: [{ id: 'hat.crown', pointsPrice: 0 }] }] }, { overlays: {} }, () => true);
  assert.ok(bad.errors.some(e => /pointsCurrency/.test(e)) && bad.errors.some(e => /seviye odulu/.test(e)) && bad.errors.some(e => /pointsPrice/.test(e)));
  assert.equal(CATALOG.currency.id, 'saman');
  const files = (d: string): string[] => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? files(p) : [p]; });
  for (const f of [...files('src/client'), ...files('src/shared'), ...files('src/server'), 'index.html']) {
    const src = readFileSync(f, 'utf8');
    assert.ok(!/\bstripe\b|paypal|iyzico|in-app|\binapp\b|checkout|billing|credit card|kredi kart/i.test(src) && !/[$€₺]\d|\b(USD|EUR)\b/.test(src), f);
  }
});

test('market: paket bir kez + tum esyalar, yetersiz Saman, bilinmeyen teklif', () => {
  assert.deepEqual(buyOffer(W({ saman: 999 }), 'b1', TC), { ok: false, err: 'funds' });
  assert.deepEqual(buyOffer(W({ saman: 5000 }), 'yok', TC), { ok: false, err: 'unknown' });
  const r = buyOffer(W({ saman: 1500 }), 'b1', TC); assert.ok(r.ok);
  assert.equal(r.w.saman, 500); assert.deepEqual(r.got.sort(), ['glasses.round', 'hat.cap']); assert.deepEqual(r.w.offers, ['b1']);
  assert.deepEqual(buyOffer({ ...r.w, saman: 9999 }, 'b1', TC), { ok: false, err: 'owned' }, 'paket bir kez');
});

test('market: kup Saman ile acilir, aktif kup sadece sahip olunan, esyalar sadece o kupun puaniyla', () => {
  let w = W({ saman: 6000 });
  assert.deepEqual(setActiveCube(w, 'c1', TC), { ok: false, err: 'locked' }, 'sahip olunmayan kup aktif olamaz');
  assert.deepEqual(setActiveCube(w, 'b1', TC), { ok: false, err: 'unknown' }, 'paket kup degil');
  assert.deepEqual(buyCubeItem(w, 'c1', 'hat.straw', TC), { ok: false, err: 'locked' });
  let r = buyOffer(w, 'c1', TC); assert.ok(r.ok); w = r.w;
  assert.equal(w.saman, 4000); assert.equal(w.points.c1, 0); assert.equal(w.active, 'c1', 'ilk kup otomatik aktif'); assert.deepEqual(r.got, []);
  assert.deepEqual(buyCubeItem(w, 'c1', 'hat.straw', TC), { ok: false, err: 'points' }, 'Saman ile degil, puanla');
  assert.deepEqual(buyCubeItem(w, 'c1', 'hat.cap', TC), { ok: false, err: 'unknown' }, 'kupte olmayan esya');
  r = buyOffer(w, 'c2', TC); assert.ok(r.ok); w = r.w; assert.equal(w.active, 'c1', 'ikinci kup aktifi degistirmez');
  // puan sadece aktif kupa
  const won = matchReward({ won: true, tasksDone: 0, training: false, connected: true });
  let a = applyReward(w, won, TC); w = a.w;
  assert.deepEqual(a.cube, { id: 'c1', gained: CUBE_POINTS.perMatch + CUBE_POINTS.winBonus, points: 150 }); assert.equal(w.points.c2, 0);
  r = setActiveCube(w, 'c2', TC); assert.ok(r.ok); w = r.w;
  a = applyReward(w, matchReward({ won: false, tasksDone: 0, training: false, connected: true }), TC); w = a.w;
  assert.equal(w.points.c2, 80, 'veriden pointsPerMatch'); assert.equal(w.points.c1, 150);
  a = applyReward(w, won, TC); w = a.w; assert.equal(w.points.c2, 80 + 120, 'veriden pointsWinBonus');
  // esya puanla, istenen sirada; yetersiz puan; sahip olunan
  const saman = w.saman;
  r = buyCubeItem(w, 'c1', 'hat.straw', TC); assert.ok(r.ok); w = r.w; assert.equal(w.points.c1, 0); assert.equal(w.saman, saman, 'Saman harcanmaz'); assert.ok(w.owned.includes('hat.straw'));
  assert.deepEqual(buyCubeItem(w, 'c1', 'pants.jeans', TC), { ok: false, err: 'points' });
  assert.deepEqual(buyCubeItem({ ...w, points: { ...w.points, c1: 999 } }, 'c1', 'hat.straw', TC), { ok: false, err: 'owned' });
  // bozuk kayit: sahip olunmayan kupun puani / aktifligi atilir
  const sw = sanitizeWallet({ offers: ['c1', 'zz'], points: { c1: 50, c2: 500 }, active: 'c2', owned: ['hat.none', 'x.y', 'hat.cap'] }, TC);
  assert.deepEqual(sw.offers, ['c1']); assert.deepEqual(sw.points, { c1: 50 }); assert.equal(sw.active, ''); assert.equal(sw.owned.join(), 'hat.cap');
  const cos = { ...DEFAULT_COS, hat: COS_ITEMS.hat.indexOf('crown'), glasses: COS_ITEMS.glasses.indexOf('star') };
  assert.deepEqual(equipAllowed(cos, ['hat.crown']), { ...cos, glasses: 0 });
});

test('Saman + seviye: 50..75 Saman, seviye atlanan macta x2, XP egrisi artan, 25/50 seviye esyalari, antrenman/hesapsiz yok', () => {
  const R = (won: boolean, tasksDone: number) => matchReward({ won, tasksDone, training: false, connected: true });
  assert.equal(R(false, 0).saman, 50); assert.equal(R(true, 10).saman, 75); assert.equal(R(true, 99).saman, 75, 'gorev tavani 10');
  for (let t = 0; t <= 12; t++) for (const won of [false, true]) { const x = R(won, t).saman; assert.ok(x >= 50 && x <= 75); }
  assert.equal(R(false, 0).xp, 100); assert.equal(R(true, 10).xp, 250); assert.equal(R(true, 30).xp, 250);
  assert.equal(matchReward({ won: true, tasksDone: 5, training: true, connected: true }).total, 0, 'antrenman');
  assert.equal(matchReward({ won: true, tasksDone: 5, training: false, connected: false }).total, 0);
  assert.equal(xpToNext(1), 100); assert.equal(xpToNext(2), Math.round(100 * 2 ** 1.25));
  for (let l = 1; l < 200; l++) assert.ok(xpToNext(l + 1) > xpToNext(l), `egri artan ${l}`);
  // seviye atlamayan mac: normal Saman
  // ilk mac: 100 XP = seviye 1 -> 2, o macta Saman x2
  let w = W(); let a = applyReward(w, R(false, 0), TC); w = a.w;
  assert.equal(a.level, 2); assert.equal(a.fromLevel, 1); assert.equal(a.doubled, true); assert.equal(a.gained, 100); assert.equal(a.xp, 0);
  // seviye atlamayan mac: normal Saman (seviye 2 -> 3 icin 238 XP)
  assert.equal(xpToNext(2), 238);
  a = applyReward(w, R(false, 0), TC); assert.equal(a.doubled, false); assert.equal(a.gained, 50); assert.equal(a.level, 2); assert.equal(a.xp, 100); w = a.w;
  a = applyReward(w, R(true, 10), TC); assert.equal(a.level, 3); assert.equal(a.doubled, true); assert.equal(a.gained, 150, '75 x2'); assert.equal(a.xp, 112); assert.equal(EARN.levelUpMul, 2);
  // seviye 25 ve 50: unlockLevel esyalari otomatik
  assert.deepEqual(levelItems(24, TC), []); assert.deepEqual(levelItems(25, TC), ['hat.crown']); assert.deepEqual(levelItems(50, TC).sort(), ['hat.crown', 'pet.sprout']);
  a = applyReward(W({ level: 24, xp: xpToNext(24) - 1 }), R(false, 0), TC); assert.equal(a.level, 25); assert.deepEqual(a.unlocked, ['hat.crown']); assert.ok(a.w.owned.includes('hat.crown'));
  a = applyReward(W({ level: 49, xp: xpToNext(49) - 1, owned: ['hat.crown'] }), R(false, 0), TC); assert.deepEqual(a.unlocked, ['pet.sprout']);
  assert.deepEqual(buyCubeItem(W({ offers: ['c1'], points: { c1: 1e6 } }), 'c1', 'hat.crown', TC), { ok: false, err: 'unknown' }, 'seviye esyasi satilmaz');
  // gercek katalog: seviye esyalari teklifte yok, 25/50 tanimli
  const gifts = CATALOG.items.filter(i => i.unlockLevel);
  assert.deepEqual([...new Set(gifts.map(i => i.unlockLevel))].sort((a, b) => a! - b!), [25, 50, 75, 100]);
  for (const g of gifts) assert.equal(g.purchasable, false, g.id);
  assert.deepEqual(levelItems(25), ['hat.laurel']); assert.equal(levelItems(100).length, gifts.length);
  // Muammer'in son paketi: 12 teklif (6 kup + 6 paket), kup esyalari sadece kupte
  assert.equal(CATALOG.offers.filter(o => o.type === 'cube').length, 7); // v0.0.6: + Tux Cosmicube assert.equal(CATALOG.offers.filter(o => o.type === 'bundle').length, 6);
  for (const it of CATALOG.items.filter(i => i.cube)) assert.equal(buyItem(W({ saman: 1e6 }), it.id).ok, false, it.id);
});

test('sifre: scrypt, kullanici basina tuz, dogrulama', async () => {
  const a = await hashPassword('gizli-sifre'), b = await hashPassword('gizli-sifre');
  assert.match(a, /^scrypt\$16384\$8\$1\$/); assert.notEqual(a, b);
  assert.equal(await verifyPassword('gizli-sifre', a), true); assert.equal(await verifyPassword('yanlis-sifre', a), false);
  assert.ok(!a.includes('gizli'));
});

test('kayit + dogrulama kodu: 6 hane, hashli, 5 deneme, 10 dk, 60 sn yeniden gonderme; genel yanitlar', async () => {
  const s = svc();
  assert.deepEqual(await s.acc.register('Kisi@Ornek.com', 'kisa', 'ip'), { ok: false, err: 'weak_password' });
  assert.equal((await s.acc.register('Kisi@Ornek.com', 'uzunsifre1', 'ip')).ok, true);
  const code = s.mails.at(-1)!.devCode!; assert.match(code, /^\d{6}$/); assert.equal(s.mails.at(-1)!.to, 'kisi@ornek.com');
  assert.ok(!JSON.stringify(await s.kv.get('code', 'verify:kisi@ornek.com')).includes(code), 'kod hashli saklanir');
  assert.deepEqual(await s.acc.resend('kisi@ornek.com', 'verify', 'ip'), { ok: false, err: 'cooldown' });
  const wrong = code === '000000' ? '111111' : '000000';
  for (let i = 0; i < CODE_MAX_TRIES; i++) assert.deepEqual(await s.acc.verify('kisi@ornek.com', wrong), { ok: false, err: 'invalid_code' });
  assert.deepEqual(await s.acc.verify('kisi@ornek.com', code), { ok: false, err: 'invalid_code' }, '5 denemeden sonra dogru kod da reddedilir');
  s.tick(61_000); assert.equal((await s.acc.resend('kisi@ornek.com', 'verify', 'ip')).ok, true);
  const code2 = s.mails.at(-1)!.devCode!;
  s.tick(CODE_TTL_MS + 1); assert.deepEqual(await s.acc.verify('kisi@ornek.com', code2), { ok: false, err: 'invalid_code' }, 'suresi dolan kod');
  s.tick(61_000); await s.acc.resend('kisi@ornek.com', 'verify', 'ip'); const code3 = s.mails.at(-1)!.devCode!;
  const v = await s.acc.verify('kisi@ornek.com', code3); assert.ok(v.ok);
  // dogrulanmis hesaba tekrar kayit: ayni genel yanit, sifre degismez, posta gitmez
  const n = s.mails.length; assert.deepEqual(await s.acc.register('kisi@ornek.com', 'baskasifre9', 'ip'), { ok: true }); assert.equal(s.mails.length, n);
  assert.equal((await s.acc.login('kisi@ornek.com', 'uzunsifre1', 'ip')).ok, true);
  // sifremi unuttum: olmayan hesapta da ayni yanit
  assert.deepEqual(await s.acc.forgot('yok@ornek.com', 'ip'), { ok: true });
});

test('giris: genel hata (hesap varligi sizmaz), IP+e-posta hiz siniri, oturum jetonu hashli, sifre sifirlama eski oturumu bitirir', async () => {
  const s = svc(); const tok = await verified(s);
  assert.deepEqual(await s.acc.login('yok@b.co', 'sifre1234', '9.9.9.9'), { ok: false, err: 'invalid_credentials' });
  for (let i = 0; i < LOGIN_LIMIT.perKey - 1; i++) assert.deepEqual(await s.acc.login('a@b.co', 'yanlis-sifre', '2.2.2.2'), { ok: false, err: 'invalid_credentials' });
  assert.equal((await s.acc.login('a@b.co', 'sifre1234', '2.2.2.2')).ok, true);
  assert.deepEqual(await s.acc.login('a@b.co', 'sifre1234', '2.2.2.2'), { ok: false, err: 'rate' }, 'pencerede 5 denemeden sonra');
  assert.equal((await s.acc.login('a@b.co', 'sifre1234', '3.3.3.3')).ok, true, 'baska IP etkilenmez');
  s.tick(LOGIN_LIMIT.windowMs + 1); assert.equal((await s.acc.login('a@b.co', 'sifre1234', '2.2.2.2')).ok, true);
  assert.ok(await s.acc.session(tok));
  assert.ok(![...(s.kv as any).m.keys()].some((k: string) => k.includes(tok)), 'jeton duz saklanmaz');
  await s.acc.forgot('a@b.co', 'ip'); const rc = s.mails.at(-1)!.devCode!;
  assert.ok((await s.acc.reset('a@b.co', rc, 'yenisifre99')).ok);
  assert.equal(await s.acc.session(tok), null, 'eski oturum gecersiz');
  assert.equal((await s.acc.login('a@b.co', 'yenisifre99', '4.4.4.4')).ok, true);
});

test('market sunucuda: hesapsiz alamaz, yetersiz Saman, kup/aktif/puan sunucuda, Saman istemciden verilemez, odul hesaba yazilir', async () => {
  const s = svc(); const tok = await verified(s);
  assert.deepEqual(await s.acc.buy('', 'offer', 'cube-kitchen'), { ok: false, err: 'auth' });
  assert.deepEqual(await s.acc.buy(tok, 'offer', 'cube-kitchen'), { ok: false, err: 'funds' });
  assert.deepEqual(await s.acc.buy(tok, 'active', 'cube-kitchen'), { ok: false, err: 'locked' });
  assert.deepEqual(await s.acc.buy(tok, 'item', 'hat.cap'), { ok: false, err: 'unknown' }, 'kup esyasi Saman ile satilmaz');
  const p = await s.acc.setProfile(tok, 'Zeyd', { ...DEFAULT_COS, hat: COS_ITEMS.hat.indexOf('cap') }); assert.deepEqual(p, { ok: false, err: 'not_owned' });
  const p2 = await s.acc.setProfile(tok, 'Zeyd', { ...DEFAULT_COS, saman: 99999, points: { 'cube-kitchen': 9999 } } as any); assert.ok(p2.ok); assert.equal((p2 as any).account.saman, CATALOG.currency.start ?? 100);
  assert.deepEqual(await s.acc.setProfile(tok, ANON, undefined), { ok: false, err: 'bad_name' });
  // 20 mac: Saman birikir, seviye atlar
  let last: any = null; for (let i = 0; i < 20; i++) last = await s.acc.reward('a@b.co', matchReward({ won: true, tasksDone: 10, training: false, connected: true }));
  assert.ok(last.level > 1 && last.saman >= 100 + 20 * 75);
  const c = await s.acc.buy(tok, 'offer', 'cube-kitchen'); assert.ok(c.ok); assert.equal((c as any).account.active, 'cube-kitchen');
  const r = await s.acc.reward('a@b.co', matchReward({ won: false, tasksDone: 0, training: false, connected: true }));
  assert.deepEqual(r!.cube, { id: 'cube-kitchen', gained: 60, points: 60 }, 'earnPerMatch (Muammer) = pointsPerMatch');
  assert.deepEqual(await s.acc.buy(tok, 'cubeItem', 'cube-kitchen', 'plate.gingham'), { ok: false, err: 'points' });
  assert.deepEqual(await s.acc.buy(tok, 'cubeItem', 'cube-kitchen', 'skin.spots'), { ok: false, err: 'unknown' }, 'kupte olmayan');
  for (let i = 0; i < 6; i++) await s.acc.reward('a@b.co', matchReward({ won: false, tasksDone: 0, training: false, connected: true }));
  const b = await s.acc.buy(tok, 'cubeItem', 'cube-kitchen', 'plate.gingham'); assert.ok(b.ok); assert.deepEqual((b as any).got, ['plate.gingham']); assert.equal((b as any).account.points['cube-kitchen'], 20);
  // tekli Saman satisi: sadece satilik (kup/seviye esyasi degil)
  const si = await s.acc.buy(tok, 'item', 'plate.wood'); assert.ok(si.ok); assert.deepEqual((si as any).got, ['plate.wood']);
  assert.deepEqual(await s.acc.buy(tok, 'item', 'hat.laurel'), { ok: false, err: 'level' });
  assert.equal(await s.acc.reward('a@b.co', matchReward({ won: true, tasksDone: 2, training: true, connected: true })), null, 'antrenman yok');
  assert.equal(await s.acc.reward('yok@b.co', matchReward({ won: true, tasksDone: 2, training: false, connected: true })), null, 'hesapsiz yok');
});

test('posta: Brevo/SMTP yoksa "mail not configured", kod sadece gelistirmede, uretimde asla', async () => {
  const logs: string[] = [];
  const push = (s: string) => { if (!s.startsWith('mail: ')) logs.push(s); }; // v0.0.6: 'mail: WARNING/providers' tani satirlari ayri
  await mailerFromEnv({ RENDER: 'true' }, push)({ to: 'x@y.z', subject: 's', text: 't', devCode: '123456' });
  assert.deepEqual(logs, ['mail not configured']);
  logs.length = 0; await mailerFromEnv({}, push)({ to: 'x@y.z', subject: 's', text: 't', devCode: '123456' });
  assert.equal(logs[0], 'mail not configured'); assert.match(logs[1], /123456/);
  const src = rd('src/server/accounts/mail.ts'); assert.match(src, /api\.brevo\.com\/v3\/smtp\/email/); assert.match(src, /BREVO_API_KEY/);
  const st = rd('src/server/accounts/store.ts'); assert.match(st, /CC_TURSO_URL/); assert.match(st, /CC_TURSO_TOKEN/); assert.doesNotMatch(st, /\bTURSO_AUTH_TOKEN\b|TURSO_DATABASE_URL/);
});

test('oyun sonu: sunucu zamanli gecis (fx herkese ayni), lobiye donus gecisten sonra', async () => {
  assert.deepEqual(END_FX, { holdMs: 500, fadeMs: 1000, inMs: 800 });
  const fx = { holdMs: 120, fadeMs: 120, inMs: 120 };
  const r = new Room('END005', () => {}, { ...DEFAULT_TIMINGS, endMs: 60, endFx: fx });
  const boxes: ServerMsg[][] = [];
  for (const n of ['A', 'B', 'C']) { const b: ServerMsg[] = []; const x = r.addPlayer(n, m => b.push(m)); assert.ok(x.ok); boxes.push(b); }
  for (const p of r.players.values()) p.role = 'hen';
  (r as any).phase = 'playing';
  r.endGame('hen', 'win.tasks');
  for (const b of boxes) { const e = b.find(m => m.t === 'end') as any; assert.deepEqual(e.fx, fx); assert.ok(e.reward); }
  await sleep(60 + 120 + 120 + 60); assert.equal(r.phase, 'ended', 'gecis bitmeden lobiye donmez');
  await sleep(200); assert.equal(r.phase, 'lobby'); r.destroy();
  const m = rd('src/client/main.ts');
  assert.match(m, /endBlack = el <= fx\.holdMs \? 0/); assert.match(m, /drawEnd\(c, fx\.inMs/); assert.match(m, /c\.globalAlpha = a \* a \* \(3 - 2 \* a\)/);
});

test('harita: vent 2 izgaranin ustunde (2565,3300), esyalar veri tabanli ve kati, gorev/ventler yurunur', () => {
  const m = MAPS.skeld;
  assert.deepEqual([VENTS[2].x, VENTS[2].y], [2565, 3300]); assert.ok(walkable(m, 2565, 3300));
  assert.ok(FARM_PROPS.filter(p => p.solid).length >= 40, 'props.json kati esyalari');
  for (const p of FARM_PROPS.filter(p => p.solid)) { const cx = (p.rect.x0 + p.rect.x1) / 2, cy = (p.rect.y0 + p.rect.y1) / 2; assert.equal(walkable(m, cx, cy), false, p.id); }
  assert.ok(!FARM_PROPS.some(p => p.estimated), 'tahmini hitbox kalmadi (kuyu dogrulandi)');
  const bell = FARM_PROPS.find(p => p.id === 'kupa.bell_table')!; assert.ok(bell.solid); assert.equal(walkable(m, 5233, 2028), false, 'zil masasi kati (map-v4)'); assert.ok(walkable(m, m.emergency!.x, m.emergency!.y), 'zil noktasi masanin onunde');
  for (const s of STATIONS) assert.ok(walkable(m, s.x, s.y), s.id);
  for (const v of VENTS) assert.ok(walkable(m, v.x, v.y), `vent ${v.id}`);
  assert.equal(FARM.props.length, FARM_PROPS.filter(p => p.sprite).length, 'yer tutucu zil/vent/konsol cizilmez');
});

test('harita: sikisma cebi yok (oyuncu cemberiyle taşkin doldurma): dogus, vent, gorev, zil ana bolgede; kopuk yurunur cep yok', () => {
  const m = MAPS.skeld, S = 12, B = m.bounds, cols = Math.ceil(B.x1 / S), rows = Math.ceil(B.y1 / S);
  const ok = new Uint8Array(cols * rows); for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) ok[j * cols + i] = walkable(m, i * S + 6, j * S + 6) ? 1 : 0;
  const comp = new Int32Array(cols * rows).fill(-1); const sizes: number[] = [];
  for (let s0 = 0; s0 < ok.length; s0++) { if (!ok[s0] || comp[s0] >= 0) continue; const id = sizes.length; let n = 0; const q = [s0]; comp[s0] = id;
    while (q.length) { const k = q.pop()!; n++; const x = k % cols, y = (k / cols) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue; const q2 = ny * cols + nx; if (ok[q2] && comp[q2] < 0) { comp[q2] = id; q.push(q2); } } } sizes.push(n); }
  const at = (p: { x: number; y: number }) => comp[Math.floor(p.y / S) * cols + Math.floor(p.x / S)];
  const main = at(spawnPoint('skeld', 0, 10));
  assert.deepEqual(sizes.map((n, i) => [i, n]).filter(([i]) => i !== main), [], 'ana bolgeden kopuk yurunur alan yok');
  for (let t = 1; t <= 15; t++) for (let i = 0; i < t; i++) assert.equal(at(spawnPoint('skeld', i, t)), main, `dogus ${i}/${t}`);
  for (const v of VENTS) assert.equal(at(v), main, `vent ${v.id}`);
  const near = (p: { x: number; y: number }, d: number) => { for (let k = 0; k < ok.length; k++) if (comp[k] === main && Math.hypot((k % cols) * S + 6 - p.x, ((k / cols) | 0) * S + 6 - p.y) < d - 4) return true; return false; };
  for (const s of STATIONS) assert.ok(near(s, USE_DIST), s.id);
  assert.ok(near(m.emergency!, EMERGENCY_DIST), 'zil');
});

// ---- sunucu + hesap kapisi (ws): lobi kostum/renk dogrulamasi, hesapsiz kisitlar ----
let srv: Awaited<ReturnType<typeof startServer>>, url = '', base = '';
const S = svc(); const bots: Bot[] = [];
before(async () => {
  srv = await startServer({ port: 0, gate: localGate(S.acc), timings: { splashMs: 0, countdownS: 1, revealMs: 50 } });
  url = `ws://127.0.0.1:${srv.port}/ws`; base = `http://127.0.0.1:${srv.port}`;
});
after(async () => { for (const b of bots) b.close(); await srv.close(); });
async function bot(name: string) { const b = new Bot(url, name); bots.push(b); await b.open(); return b; }

test('lobi: hesapsiz kendi takma adi (v0.0.6) + varsayilan kostum, kostum degistiremez; hesapli sahip oldugu kostumu giyer; renk benzersiz', async () => {
  const tok = await verified(S, 'lobi@b.co');
  await S.acc.setProfile(tok, 'Lobici', undefined);
  const a = await bot('x'); a.send({ t: 'create', auth: tok, name: 'Sahte', cos: { ...DEFAULT_COS, hat: 4 } } as any); await a.wait(m => m.t === 'joined');
  const n = await bot('y'); n.send({ t: 'join', name: 'Hacker', code: a.code, cos: { ...DEFAULT_COS, hat: 4 } }); await n.wait(m => m.t === 'joined');
  const room = await a.waitRoom(r => r.players.length === 2);
  const pa = room.players.find(p => p.id === a.id)!, pn = room.players.find(p => p.id === n.id)!;
  assert.equal(pa.name, 'Lobici'); assert.deepEqual(pa.cos, DEFAULT_COS);
  assert.equal(pn.name, 'Hacker'); assert.deepEqual(pn.cos, DEFAULT_COS); // v0.0.6: misafir takma adi
  assert.equal(pa.lvl, 1, 'hesapli: seviye adin yaninda'); assert.equal(pn.lvl, undefined, 'hesapsiz: seviye yok');
  // hesapsiz: kostum/isim degistiremez
  n.send({ t: 'profile', name: 'Yeni', cos: { ...DEFAULT_COS, hat: 1 } }); await n.wait(m => m.t === 'error' && m.code === 'denied');
  // hesapli: sahip olmadigi esya reddedilir, kupten aldigi kabul edilir ve herkese gider
  const crown = { ...DEFAULT_COS, hat: COS_ITEMS.hat.indexOf('crown') };
  a.send({ t: 'profile', cos: crown }); await a.wait(m => m.t === 'error' && m.code === 'denied');
  { const acc = await (S.acc as any).get('lobi@b.co'); acc.wallet.owned = ['hat.cap']; await (S.acc as any).save(acc); } // (kupten alinmis gibi)
  const cap = { ...DEFAULT_COS, hat: COS_ITEMS.hat.indexOf('cap') };
  a.send({ t: 'profile', cos: cap });
  await n.waitRoom(r => r.players.find(p => p.id === a.id)!.cos.hat === cap.hat);
  // renk: alinmis renk reddedilir, bos renk herkese yayilir
  n.send({ t: 'color', color: pa.color }); await n.wait(m => m.t === 'error' && m.code === 'color_taken');
  const free = [0, 1, 2, 3].find(c => c !== pa.color && c !== pn.color)!;
  n.send({ t: 'color', color: free }); await a.waitRoom(r => r.players.find(p => p.id === n.id)!.color === free);
});

test('HTTP API: jetonsuz satin alma 401, Saman verme yolu yok, katalog', async () => {
  const r = await fetch(`${base}/api/shop/buy`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind: 'offer', id: 'cube-kitchen' }) });
  assert.equal(r.status, 401);
  for (const p of ['wallet', 'saman', 'grant', 'shop/grant']) { const x = await fetch(`${base}/api/${p}`, { method: 'POST', body: '{"saman":99999}' }); assert.equal(x.status, 404, p); }
  const c = await fetch(`${base}/api/catalog`); assert.equal(c.status, 200); assert.equal(((await c.json()) as any).currency.id, 'saman');
  const l = await fetch(`${base}/api/auth/login`, { method: 'POST', body: JSON.stringify({ email: 'kimse@b.co', password: 'xxxxxxxx' }) });
  assert.deepEqual(await l.json(), { ok: false, err: 'invalid_credentials' });
});

// ---- Halis QA 162dccf duzeltmeleri ----
test('B1: istemci IP: Render disinda sadece soket; Render\'da cf-connecting-ip > true-client-ip > XFF en sag; sahte XFF ile 429 asilmaz', async () => {
  const rq = (headers: Record<string, string>, ra = '10.0.0.9') => ({ headers, socket: { remoteAddress: ra } }) as any;
  assert.equal(clientIp(rq({ 'x-forwarded-for': '1.2.3.4' }), {}), '10.0.0.9', 'Render disi: XFF yok sayilir');
  assert.equal(clientIp(rq({ 'x-forwarded-for': 'sahte, 5.5.5.5' }), { RENDER: 'true' }), '5.5.5.5', 'en sagdaki');
  assert.equal(clientIp(rq({ 'x-forwarded-for': 'sahte, 5.5.5.5', 'true-client-ip': '6.6.6.6' }), { RENDER: 'true' }), '6.6.6.6');
  assert.equal(clientIp(rq({ 'x-forwarded-for': 'sahte, 5.5.5.5', 'true-client-ip': '6.6.6.6', 'cf-connecting-ip': '7.7.7.7' }), { RENDER: 'true' }), '7.7.7.7');
  assert.equal(netKeyOf(rq({ 'x-forwarded-for': '8.8.8.8' }, '192.168.1.5'), {}), 'lan', 'Local gruplama da ayni kaynaktan');
  const old = process.env.RENDER; process.env.RENDER = 'true';
  try {
    const login = (first: string) => fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'x-forwarded-for': `${first}, 9.9.9.9` }, body: JSON.stringify({ email: 'xff@b.co', password: 'yanlis-sifre' }) });
    let st = 0; for (let i = 0; i < LOGIN_LIMIT.perKey + 1; i++) st = (await login(`1.1.1.${i}`)).status;
    assert.equal(st, 429);
    for (const f of ['2.2.2.2', '3.3.3.3', '10.0.0.1']) assert.equal((await login(f)).status, 429, `sahte ilk XFF ${f}`);
  } finally { if (old === undefined) delete process.env.RENDER; else process.env.RENDER = old; }
});

test('B1b: hiz siniri tablosu dolunca once suresi dolanlar atilir, etkin sinirlar sifirlanmaz', () => {
  let t = 0; const L = new Limiter(1, 1000, () => t, 3);
  L.take('e1'); L.take('e2');
  t = 1500; assert.equal(L.take('x'), true); assert.equal(L.take('x'), false);
  t = 2000; L.take('n1'); assert.ok(L.size <= 3 && L.size > 0);
  assert.equal(L.take('x'), false, 'etkin sinir korunur');
  for (let i = 0; i < 10; i++) L.take(`k${i}`); assert.ok(L.size <= 3, 'en eski (LRU) atilir, tablo sinirli');
  assert.ok(!rd('src/server/accounts/service.ts').includes('hits.clear()'));
});

test('N1: hesap varligi sizmaz: yeniden gonderme ayni yanit + e-posta basina bekleme; dogrulanmis kayit da scrypt yapar', async () => {
  const s = svc(); await verified(s, 'var@b.co');
  assert.equal((await s.acc.register('bekle@b.co', 'sifre1234', 'ip')).ok, true);
  // kayit sonrasi 60 sn: bilinen ve bilinmeyen ayni davranir (ilk istek ok, ikinci cooldown)
  s.tick(61_000);
  for (const e of ['bekle@b.co', 'yok@b.co']) { assert.deepEqual(await s.acc.resend(e, 'verify', 'ip'), { ok: true }, e); assert.deepEqual(await s.acc.resend(e, 'verify', 'ip'), { ok: false, err: 'cooldown' }, e); }
  for (const e of ['var@b.co', 'yok2@b.co']) { assert.deepEqual(await s.acc.forgot(e, 'ip'), { ok: true }); assert.deepEqual(await s.acc.forgot(e, 'ip'), { ok: true }); }
  const t0 = performance.now(); await hashPassword('olcum-sifre'); const h = performance.now() - t0;
  const t1 = performance.now(); assert.deepEqual(await s.acc.register('var@b.co', 'baska-sifre9', 'ip2'), { ok: true }); const r = performance.now() - t1;
  assert.ok(r > h * 0.4, `dogrulanmis hesapta da hash (${r.toFixed(0)} ms / ${h.toFixed(0)} ms)`);
});

test('N2: bir hesap odada tek baglanti (yeni eskisini atar), mac odulu hesap basina bir kez', async () => {
  const tok = await verified(S, 'tek@b.co');
  const a = await bot('t1'); a.send({ t: 'create', auth: tok } as any); await a.wait(m => m.t === 'joined');
  const kicked = a.wait(m => m.t === 'error' && (m as any).code === 'replaced');
  const b = await bot('t2'); b.send({ t: 'join', code: a.code, auth: tok } as any); await b.wait(m => m.t === 'joined');
  await kicked;
  const room = await b.waitRoom(r => r.players.length === 1);
  assert.equal(room.players.length, 1);
  // odul: ayni hesaptan iki oyuncu olsa bile tek odul
  const r = new Room('ONCE05', () => {}, { ...DEFAULT_TIMINGS, endMs: 10, endFx: { holdMs: 0, fadeMs: 0, inMs: 0 } });
  for (const n of ['A', 'B', 'C']) assert.ok(r.addPlayer(n, () => {}).ok);
  const ps = [...r.players.values()]; ps[0].acct = ps[1].acct = { email: 'x@b.co', token: '' }; for (const p of ps) p.role = 'hen';
  const got: string[] = []; r.rewardFor = p => !!p.acct; r.onReward = p => got.push(p.acct!.email);
  (r as any).phase = 'playing'; r.endGame('hen', 'win.tasks'); r.destroy();
  assert.deepEqual(got, ['x@b.co']);
});

test('N2b: bir hesap iki ayri odada ayni anda olamaz (yeni oda eskisinden atar; macta reddedilir)', async () => {
  const tok = await verified(S, 'iki@b.co');
  const a = await bot('i1'); a.send({ t: 'create', auth: tok } as any); await a.wait(m => m.t === 'joined');
  const kicked = a.wait(m => m.t === 'error' && (m as any).code === 'replaced');
  const b = await bot('i2'); b.send({ t: 'create', auth: tok } as any); await b.wait(m => m.t === 'joined');
  await kicked; assert.notEqual(a.code, b.code);
  assert.match(rd('src/server/server.ts'), /for \(const x of rooms\.values\(\)\)[^\n]*acct\.email/);
  assert.match(rd('src/server/server.ts'), /dupRoom!\.phase !== 'lobby'\) return err\('already_in_room'/);
});

test('N3: bot yol bulma oyuncuyla ayni carpisma: dogustan her goreve ve vente yol var ve yurunerek varilir', () => {
  const m = MAPS.skeld, sp = spawnPoint('skeld', 0, 10);
  for (const p of [...STATIONS.map(s => ({ x: s.x, y: s.y, n: s.id })), ...VENTS.map(v => ({ x: v.x, y: v.y, n: `vent ${v.id}` }))]) {
    const path = findPath(m, sp, p); assert.ok(path.length > 1, `${p.n}: yol yok`);
    let x = sp.x, y = sp.y;
    for (const w of path) for (let i = 0; i < 500; i++) { const dx = w.x - x, dy = w.y - y, d = Math.hypot(dx, dy); if (d < 8) break; const st = Math.min(12, d), n = moveWithCollision(m, x, y, dx / d * st, dy / d * st); if (n.x === x && n.y === y) break; x = n.x; y = n.y; }
    assert.ok(Math.hypot(x - p.x, y - p.y) < 60, `${p.n}: takildi (${Math.round(x)},${Math.round(y)})`);
  }
});

test('N4: oyun sonu basligi Kazandin!/Kaybettin! (EN You Win!/You Lose!)', () => {
  assert.match(rd('src/shared/i18n/tr.ts'), /"end\.win": "Kazandın!"/); assert.match(rd('src/shared/i18n/tr.ts'), /"end\.lose": "Kaybettin!"/);
  assert.match(rd('src/shared/i18n/en.ts'), /"end\.win": "You Win!"/); assert.match(rd('src/shared/i18n/en.ts'), /"end\.lose": "You Lose!"/);
});
