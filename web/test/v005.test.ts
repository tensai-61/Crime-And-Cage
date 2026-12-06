// v0.0.5: hesaplar (scrypt, kodlar, hiz siniri, oturum), Market/Saman (sunucuda), lobi kostum dogrulamasi, oyun sonu gecisi, harita esyalari + vent 2.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { CATALOG, EARN, ANON, applyReward, buyBundle, buyCubeStep, buyItem, equipAllowed, matchReward, newWallet, parseKey, sanitizeWallet } from '../src/shared/economy.js';
import { DEFAULT_COS, COS_ITEMS } from '../src/shared/cosmetics.js';
import { Accounts, hashPassword, verifyPassword, CODE_TTL_MS, CODE_MAX_TRIES, LOGIN_LIMIT, todayTR } from '../src/server/accounts/service.js';
import { MemoryKV } from '../src/server/accounts/store.js';
import { mailerFromEnv, type Mail } from '../src/server/accounts/mail.js';
import { localGate } from '../src/server/accounts/http.js';
import { startServer } from '../src/server/server.js';
import { Room, DEFAULT_TIMINGS } from '../src/server/room.js';
import { END_FX } from '../src/shared/constants.js';
import { MAPS, walkable, VENTS } from '../src/shared/map.js';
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
  const acc = new Accounts(kv, async m => { mails.push(m); return true; }, () => now);
  return { acc, kv, mails, tick: (ms: number) => { now += ms; }, now: () => now };
}
async function verified(s: ReturnType<typeof svc>, email = 'a@b.co', pw = 'sifre1234') {
  assert.equal((await s.acc.register(email, pw, '1.1.1.1')).ok, true);
  const code = s.mails.at(-1)!.devCode!; const v = await s.acc.verify(email, code); assert.ok(v.ok);
  return (v as { token: string }).token;
}

test('surum 0.0.5 ve TR/EN notlar', () => {
  assert.equal(VERSION, '0.0.5'); assert.equal(NOTES[0].version, '0.0.5'); assert.equal(NOTES[1].version, '0.0.4');
  assert.equal(NOTES[0].tr.length, NOTES[0].en.length); assert.match(rd('index.html'), /id="mVer">v0\.0\.5</);
  assert.equal(JSON.parse(rd('package.json')).version, '0.0.5');
});

test('katalog: veri tabanli, gecerli esyalar, cakisma yok, gercek para yok', () => {
  const all = [...CATALOG.items.map(i => i.id), ...CATALOG.cubes.flatMap(c => c.steps.map(s => s.item))];
  for (const k of [...all, ...CATALOG.bundles.flatMap(b => b.items)]) { const p = parseKey(k); assert.ok(p && p.i > 0, k); }
  assert.equal(new Set(all).size, all.length, 'esya hem tekli hem kupte olmasin');
  for (const x of [...CATALOG.items, ...CATALOG.bundles, ...CATALOG.cubes.flatMap(c => c.steps)]) assert.ok(Number.isInteger(x.price) && x.price > 0);
  assert.equal(CATALOG.currency.id, 'saman');
  // gercek para / IAP izi yok (istemci + paylasilan kod + katalog)
  const files = (d: string): string[] => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? files(p) : [p]; });
  for (const f of [...files('src/client'), ...files('src/shared'), ...files('src/server'), 'index.html']) {
    const src = readFileSync(f, 'utf8');
    assert.ok(!/\bstripe\b|paypal|iyzico|in-app|\binapp\b|checkout|billing|credit card|kredi kart/i.test(src) && !/[$€₺]\d|\b(USD|EUR)\b/.test(src), f);
  }
});

test('market: satin alma, yetersiz Saman, sahip olunan, paket sadece eksikleri, cosmicube sirayla', () => {
  let w = newWallet(); assert.equal(w.saman, CATALOG.currency.start);
  const r0 = buyItem(w, 'hat.crown'); assert.deepEqual(r0, { ok: false, err: 'funds' });
  assert.deepEqual(buyItem(w, 'hat.nope'), { ok: false, err: 'unknown' });
  w = { ...w, saman: 1000 };
  const r1 = buyItem(w, 'hat.crown'); assert.ok(r1.ok); w = r1.w; assert.equal(w.saman, 800); assert.deepEqual(w.owned, ['hat.crown']);
  assert.deepEqual(buyItem(w, 'hat.crown'), { ok: false, err: 'owned' });
  const b = buyBundle(w, 'royal'); assert.ok(b.ok); assert.deepEqual(b.got.sort(), ['plate.gold', 'skin.shiny']); w = b.w; assert.equal(w.saman, 350);
  assert.deepEqual(buyBundle(w, 'royal'), { ok: false, err: 'owned' });
  const cube = CATALOG.cubes[0]; let c = buyCubeStep(w, cube.id); assert.ok(c.ok); assert.deepEqual(c.got, [cube.steps[0].item]); w = c.w; assert.equal(w.cubes[cube.id], 1);
  c = buyCubeStep(w, cube.id); assert.ok(c.ok); assert.deepEqual(c.got, [cube.steps[1].item]);
  assert.deepEqual(buyCubeStep({ ...w, saman: 0 }, cube.id), { ok: false, err: 'funds' });
  assert.deepEqual(buyCubeStep({ ...w, cubes: { [cube.id]: cube.steps.length } }, cube.id), { ok: false, err: 'done' });
  // sahiplik suzgeci + bozuk kayit
  const cos = { ...DEFAULT_COS, hat: COS_ITEMS.hat.indexOf('crown'), glasses: COS_ITEMS.glasses.indexOf('star') };
  assert.deepEqual(equipAllowed(cos, ['hat.crown']), { ...cos, glasses: 0 });
  assert.equal(sanitizeWallet({ saman: -5, owned: ['hat.none', 'x.y', 'hat.cap'] }).owned.join(), 'hat.cap');
});

test('kazanma kurallari: oynama/galibiyet/gorev (tavan), gunluk ilk mac bir kez, antrenman ve hesapsiz 0', () => {
  assert.deepEqual(matchReward({ won: true, tasksDone: 3, training: false, connected: true }), { play: 10, win: 10, tasks: 3, total: 23, training: false });
  assert.equal(matchReward({ won: false, tasksDone: 50, training: false, connected: true }).total, EARN.play + EARN.maxTasks);
  assert.equal(matchReward({ won: true, tasksDone: 5, training: true, connected: true }).total, 0);
  assert.equal(matchReward({ won: true, tasksDone: 5, training: false, connected: false }).total, 0);
  let w = newWallet(); const r = matchReward({ won: true, tasksDone: 0, training: false, connected: true });
  const a = applyReward(w, r, '2026-12-06'); assert.equal(a.daily, EARN.daily); assert.equal(a.w.saman, w.saman + 20 + EARN.daily); w = a.w;
  const b = applyReward(w, r, '2026-12-06'); assert.equal(b.daily, 0); assert.equal(b.w.saman, w.saman + 20);
  assert.equal(applyReward(b.w, r, '2026-12-07').daily, EARN.daily);
  assert.equal(todayTR(Date.UTC(2026, 11, 6, 22, 0)), '2026-12-07', 'gun Istanbul saatine gore');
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

test('market sunucuda: hesapsiz alamaz, yetersiz Saman, Saman istemciden verilemez, odul hesaba yazilir', async () => {
  const s = svc(); const tok = await verified(s);
  assert.deepEqual(await s.acc.buy('', 'item', 'hat.cap'), { ok: false, err: 'auth' });
  assert.deepEqual(await s.acc.buy(tok, 'item', 'hat.crown'), { ok: false, err: 'funds' });
  const c = await s.acc.buy(tok, 'cube', 'barn1'); assert.ok(c.ok); assert.equal((c as any).account.saman, CATALOG.currency.start - 40);
  // profil Saman/envanter alanlarini yok sayar; sahip olunmayan kostum reddedilir
  const p = await s.acc.setProfile(tok, 'Zeyd', { ...DEFAULT_COS, hat: COS_ITEMS.hat.indexOf('crown') }); assert.deepEqual(p, { ok: false, err: 'not_owned' });
  const p2 = await s.acc.setProfile(tok, 'Zeyd', { ...DEFAULT_COS, hat: COS_ITEMS.hat.indexOf('cap'), saman: 99999 } as any); assert.ok(p2.ok); assert.equal((p2 as any).account.saman, CATALOG.currency.start - 40);
  assert.deepEqual(await s.acc.setProfile(tok, ANON, undefined), { ok: false, err: 'bad_name' });
  const r = await s.acc.reward('a@b.co', matchReward({ won: true, tasksDone: 2, training: false, connected: true }));
  assert.deepEqual(r, { gained: 22 + EARN.daily, daily: EARN.daily, saman: CATALOG.currency.start - 40 + 22 + EARN.daily });
  assert.equal(await s.acc.reward('a@b.co', matchReward({ won: true, tasksDone: 2, training: true, connected: true })), null);
});

test('posta: Brevo/SMTP yoksa "mail not configured", kod sadece gelistirmede, uretimde asla', async () => {
  const logs: string[] = [];
  await mailerFromEnv({ RENDER: 'true' }, s => logs.push(s))({ to: 'x@y.z', subject: 's', text: 't', devCode: '123456' });
  assert.deepEqual(logs, ['mail not configured']);
  logs.length = 0; await mailerFromEnv({}, s => logs.push(s))({ to: 'x@y.z', subject: 's', text: 't', devCode: '123456' });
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
  assert.ok(FARM_PROPS.length >= 10);
  for (const p of FARM_PROPS) { const cx = (p.rect.x0 + p.rect.x1) / 2, cy = (p.rect.y0 + p.rect.y1) / 2; assert.equal(walkable(m, cx, cy), false, p.id); }
  for (const s of STATIONS) assert.ok(walkable(m, s.x, s.y), s.id);
  for (const v of VENTS) assert.ok(walkable(m, v.x, v.y), `vent ${v.id}`);
  assert.equal(FARM.props.filter(p => !['prop.bell', 'prop.vent', 'prop.console'].includes(p.s)).length, FARM_PROPS.filter(p => p.sprite).length, 'sprite li esya cizilir');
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

test('lobi: hesapsiz Anonymous + varsayilan kostum, degistiremez; hesapli sahip oldugu kostumu giyer; renk benzersiz', async () => {
  const tok = await verified(S, 'lobi@b.co');
  await S.acc.setProfile(tok, 'Lobici', undefined);
  const a = await bot('x'); a.send({ t: 'create', auth: tok, name: 'Sahte', cos: { ...DEFAULT_COS, hat: 4 } } as any); await a.wait(m => m.t === 'joined');
  const n = await bot('y'); n.send({ t: 'join', name: 'Hacker', code: a.code, cos: { ...DEFAULT_COS, hat: 4 } }); await n.wait(m => m.t === 'joined');
  const room = await a.waitRoom(r => r.players.length === 2);
  const pa = room.players.find(p => p.id === a.id)!, pn = room.players.find(p => p.id === n.id)!;
  assert.equal(pa.name, 'Lobici'); assert.deepEqual(pa.cos, DEFAULT_COS);
  assert.equal(pn.name, ANON); assert.deepEqual(pn.cos, DEFAULT_COS);
  // hesapsiz: kostum/isim degistiremez
  n.send({ t: 'profile', name: 'Yeni', cos: { ...DEFAULT_COS, hat: 1 } }); await n.wait(m => m.t === 'error' && m.code === 'denied');
  // hesapli: sahip olmadigi esya reddedilir, kupten aldigi kabul edilir ve herkese gider
  const crown = { ...DEFAULT_COS, hat: COS_ITEMS.hat.indexOf('crown') };
  a.send({ t: 'profile', cos: crown }); await a.wait(m => m.t === 'error' && m.code === 'denied');
  assert.ok((await S.acc.buy(tok, 'cube', 'barn1')).ok);
  const cap = { ...DEFAULT_COS, hat: COS_ITEMS.hat.indexOf('cap') };
  a.send({ t: 'profile', cos: cap });
  await n.waitRoom(r => r.players.find(p => p.id === a.id)!.cos.hat === cap.hat);
  // renk: alinmis renk reddedilir, bos renk herkese yayilir
  n.send({ t: 'color', color: pa.color }); await n.wait(m => m.t === 'error' && m.code === 'color_taken');
  const free = [0, 1, 2, 3].find(c => c !== pa.color && c !== pn.color)!;
  n.send({ t: 'color', color: free }); await a.waitRoom(r => r.players.find(p => p.id === n.id)!.color === free);
});

test('HTTP API: jetonsuz satin alma 401, Saman verme yolu yok, katalog', async () => {
  const r = await fetch(`${base}/api/shop/buy`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind: 'item', id: 'hat.cap' }) });
  assert.equal(r.status, 401);
  for (const p of ['wallet', 'saman', 'grant', 'shop/grant']) { const x = await fetch(`${base}/api/${p}`, { method: 'POST', body: '{"saman":99999}' }); assert.equal(x.status, 404, p); }
  const c = await fetch(`${base}/api/catalog`); assert.equal(c.status, 200); assert.equal(((await c.json()) as any).currency.id, 'saman');
  const l = await fetch(`${base}/api/auth/login`, { method: 'POST', body: JSON.stringify({ email: 'kimse@b.co', password: 'xxxxxxxx' }) });
  assert.deepEqual(await l.json(), { ok: false, err: 'invalid_credentials' });
});
