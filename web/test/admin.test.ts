// v0.0.5 hotfix (Zeyd): admin hesabi (env'den tohum, 999.999 Saman, harcama dusmez), Ayarlar bilgi yazisi yok, Rol Bilgisi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Accounts, ADMIN_SAMAN, ADMIN_LEVEL, adminWallet, hashPassword } from '../src/server/accounts/service.js';
import { startServer } from '../src/server/server.js';
import { localGate } from '../src/server/accounts/http.js';
import { Bot } from './bot.js';
import { MemoryKV } from '../src/server/accounts/store.js';
import { CATALOG, matchReward, sellable, parseKey, isFree, newWallet, xpToNext } from '../src/shared/economy.js';
import { roleInfoGroups, ROLE_REGISTRY } from '../src/shared/roles/index.js';
import { TR as tr } from '../src/shared/i18n/tr.js';
import { EN as en } from '../src/shared/i18n/en.js';

const rd = (f: string) => readFileSync(join(process.cwd(), f), 'utf8');
const EMAIL = 'admin@test.example', PW = 'test-admin-pw-1';
function svc() { const kv = new MemoryKV(); const mails: unknown[] = []; const acc = new Accounts(kv, async m => { mails.push(m); return true; }); acc.awaitMail = true; return { acc, kv, mails }; }

test('admin: tohum idempotent, kodsuz giris, admin isareti, gecersiz hash reddedilir', async () => {
  const { acc, kv, mails } = svc(); const h = await hashPassword(PW);
  assert.equal(await acc.seedAdmin(EMAIL, 'duz-sifre'), 'invalid');
  assert.equal(await acc.seedAdmin('bozuk', h), 'invalid');
  assert.equal(await acc.seedAdmin(EMAIL, h), 'created');
  assert.equal(await acc.seedAdmin(' Admin@Test.example ', h), 'unchanged');
  const raw = await kv.get<{ isAdmin: boolean; verified: boolean; pass: string }>('acct', EMAIL);
  assert.ok(raw?.isAdmin && raw.verified); assert.ok(!JSON.stringify(raw).includes(PW), 'duz sifre depoda yok');
  const r = await acc.login(EMAIL, PW, '9.9.9.9'); assert.ok(r.ok, 'e-posta kodu olmadan giris');
  assert.equal(mails.length, 0, 'kod gonderilmedi');
  const a = (r as { account: { saman: number; admin?: boolean } }).account; assert.equal(a.saman, ADMIN_SAMAN); assert.equal(a.admin, true);
  // sifre degisirse guncellenir, eski oturum duser
  const tok = (r as { token: string }).token, h2 = await hashPassword('yeni-sifre-99');
  assert.equal(await acc.seedAdmin(EMAIL, h2), 'updated');
  assert.equal(await acc.session(tok), null);
  assert.equal((await acc.login(EMAIL, PW, '9.9.9.9')).ok, false);
  assert.equal((await acc.login(EMAIL, 'yeni-sifre-99', '9.9.9.9')).ok, true);
});

test('admin: Saman en az 999.999, seviye en az 999, katalogdaki HER sey sahipli; odul tabanin ustune cikabilir', async () => {
  const { acc, kv } = svc(); const adminHash = await hashPassword(PW); await acc.seedAdmin(EMAIL, adminHash);
  const r = (await acc.login(EMAIL, PW, '1.2.3.4')) as { token: string; account: { saman: number; level: number; xp: number; xpNext: number; owned: string[]; offers: string[]; active: string } };
  const tok = r.token, A = r.account;
  assert.equal(A.saman, ADMIN_SAMAN); assert.equal(A.level, ADMIN_LEVEL); assert.ok(A.xp <= A.xpNext && A.xpNext > 0, 'XP cubugu tasmaz');
  const all = CATALOG.items.map(i => i.id).filter(k => parseKey(k) && !isFree(k));
  for (const k of all) assert.ok(A.owned.includes(k), `sahipli: ${k}`);
  assert.deepEqual([...A.offers].sort(), CATALOG.offers.map(o => o.id).sort(), 'tum paket/kupler acik');
  assert.ok(all.some(k => k.startsWith('plate.')) && CATALOG.items.some(i => i.unlockLevel), 'isimlikler + seviye odulleri katalogda');
  // depoya sahiplik yazilmaz (katalogdan turetilir)
  assert.deepEqual((await kv.get<{ wallet: { owned: string[] } }>('acct', EMAIL))!.wallet.owned, []);
  // yeni katalog esyasi kendiliginden sahipli
  const cat2 = { ...CATALOG, items: [...CATALOG.items, { id: 'hat.yeni-esya-test', priceSaman: 5 }] } as typeof CATALOG;
  assert.ok(adminWallet(newWallet(), cat2).owned.includes('hat.yeni-esya-test') || !parseKey('hat.yeni-esya-test'));
  // aktif kup secilebilir, Saman dusmez; zaten sahipli esya tekrar satin alinmaz
  const cube = CATALOG.offers.find(o => o.type === 'cube')!;
  const act = await acc.buy(tok, 'active', cube.id); assert.ok(act.ok); assert.equal((act as { account: { saman: number; active: string } }).account.active, cube.id);
  const it = CATALOG.items.find(sellable); if (it) assert.deepEqual(await acc.buy(tok, 'item', it.id), { ok: false, err: 'owned' });
  // her esya giyilebilir
  const x = await acc.reward(EMAIL, matchReward({ won: true, tasksDone: 3, training: false, connected: true }));
  assert.ok((x?.saman ?? 0) > ADMIN_SAMAN, 'mac odulu Saman tabaninin ustune cikar');
  assert.ok((x?.level ?? 0) >= ADMIN_LEVEL, 'seviye 999 tabaninin altina inmez');
  const stored = (await kv.get<{ wallet: { saman: number; level: number; xp: number } }>('acct', EMAIL))!.wallet;
  assert.ok(stored.saman > ADMIN_SAMAN && stored.level >= ADMIN_LEVEL);
  stored.level = 999; stored.xp = xpToNext(999) - 1; stored.saman = ADMIN_SAMAN + 50;
  await kv.put('acct', EMAIL, { ...(await kv.get<Record<string, unknown>>('acct', EMAIL))!, wallet: { ...(await kv.get<{ wallet: object }>('acct', EMAIL))!.wallet, ...stored } });
  const up = await acc.reward(EMAIL, matchReward({ won: true, tasksDone: 10, training: false, connected: true }));
  assert.ok((up?.level ?? 0) >= 1000, `seviye 999 ustune cikar (${up?.level})`);
  assert.ok((up?.saman ?? 0) > ADMIN_SAMAN + 50, 'Saman 999999 ustunde kalir');
  assert.equal(await acc.seedAdmin(EMAIL, adminHash), 'unchanged');
  const again = (await acc.login(EMAIL, PW, '1.2.3.4')) as { account: { saman: number; level: number } };
  assert.equal(again.account.saman, up!.saman); assert.equal(again.account.level, up!.level);
});

test('ADMIN rozeti: PlayerInfo.admin sadece sunucunun isAdmin hesabindan; istemci iddia edemez', async () => {
  const { acc } = svc(); await acc.seedAdmin(EMAIL, await hashPassword(PW));
  await acc.register('oyuncu@test.example', 'oyuncu-sifre-1', '7.7.7.7');
  const srv = await startServer({ port: 0, gate: localGate(acc), timings: { splashMs: 0, countdownS: 1, revealMs: 50 } });
  const url = `ws://127.0.0.1:${srv.port}/ws`; const bots: Bot[] = [];
  try {
    const tok = ((await acc.login(EMAIL, PW, '1.1.1.1')) as { token: string }).token;
    const a = new Bot(url, 'adm'); bots.push(a); await a.open(); a.send({ t: 'create', auth: tok } as never); await a.wait(m => m.t === 'joined');
    const b = new Bot(url, 'sahte'); bots.push(b); await b.open(); b.send({ t: 'join', code: a.code, name: 'sahte', admin: true, cos: {}, lvl: 999 } as never); await b.wait(m => m.t === 'joined');
    const room = await a.waitRoom(r => r.players.length === 2);
    const pa = room.players.find(p => p.id === a.id)!, pb = room.players.find(p => p.id === b.id)!;
    assert.equal(pa.admin, true); assert.equal(pa.lvl, ADMIN_LEVEL);
    assert.equal(pb.admin, undefined, 'istemcinin gonderdigi admin yok sayilir');
  } finally { for (const b of bots) b.close(); await srv.close(); }
});

test('normal hesap admin degil; kayit admin e-postasini ele geciremez', async () => {
  const { acc } = svc(); await acc.seedAdmin(EMAIL, await hashPassword(PW));
  assert.deepEqual(await acc.register(EMAIL, 'saldirgan-123', '5.5.5.5'), { ok: true });
  assert.equal((await acc.login(EMAIL, 'saldirgan-123', '5.5.5.5')).ok, false);
  assert.equal((await acc.login(EMAIL, PW, '5.5.5.6')).ok, true);
});

test('repo: admin e-postasi/sifresi duz metin yok; main.ts env adlari', () => {
  const main = rd('src/server/main.ts');
  assert.match(main, /CC_ADMIN_EMAIL/); assert.match(main, /CC_ADMIN_PASSWORD_HASH/); assert.match(main, /CC_ADMIN_PASSWORD\b/);
  for (const f of ['src/server/main.ts', 'src/server/accounts/service.ts', 'index.html', 'src/client/menu.ts']) {
    const s = rd(f); assert.ok(!/(ADMIN_PASSWORD|ADMIN_EMAIL)\w*\s*[:=]\s*['"`][^'"`]{3,}['"`]/.test(s) && !/[\w.+-]+@gmail\.com/i.test(s), f); // duz metin admin bilgisi yok
  }
});

test('Ayarlar: bilgilendirme yazisi yok; Rol Bilgisi dugmesi + paneli, her rolun TR/EN adi ve aciklamasi var', () => {
  const html = rd('index.html'), menu = rd('src/client/menu.ts');
  assert.match(html, /id="btnRoleInfo"/); assert.match(html, /id="rolePanel"/);
  assert.ok(!/accState'\)\.textContent = acct \? [^;]*acc\.anon/.test(menu), 'Ayarlar hesapsizken bilgi yazisi gostermez');
  const g = roleInfoGroups(); assert.deepEqual(g.map(x => x[0]), ['hen', 'rooster', 'chick']);
  const ids = g.flatMap(x => x[1]); assert.ok(ids.includes('hen') && ids.includes('rooster') && ids.includes('faker'));
  for (const id of ids) {
    assert.ok(ROLE_REGISTRY.get(id)!.implemented, id);
    for (const L of [tr, en] as Record<string, string>[]) { assert.ok(L[`role.${id}.name`] && L[`role.${id}.desc`], id); }
  }
  for (const L of [tr, en] as Record<string, string>[]) assert.ok(L['prof.roleInfo']);
  assert.equal((tr as Record<string, string>)['prof.roleInfo'], 'Rol Bilgisi');
});

test('ADMIN rozeti istemcide sadece info.admin ile cizilir; XP cubugu sinirli', () => {
  const m = rd('src/client/main.ts');
  assert.match(m, /if \(p\.adm && !p\.g && !p\.dis\) drawAdminBadge\(/); assert.match(m, /function drawAdminBadge/);
  assert.match(m, /Math\.min\(1, Math\.max\(0, wl\.xp \/ wl\.xpNext\)\)/);
});
