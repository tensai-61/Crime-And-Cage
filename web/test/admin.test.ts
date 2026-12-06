// v0.0.5 hotfix (Zeyd): admin hesabi (env'den tohum, 999.999 Saman, harcama dusmez), Ayarlar bilgi yazisi yok, Rol Bilgisi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Accounts, ADMIN_SAMAN, hashPassword } from '../src/server/accounts/service.js';
import { MemoryKV } from '../src/server/accounts/store.js';
import { CATALOG, matchReward, sellable } from '../src/shared/economy.js';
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

test('admin: Saman 999.999, alisveris basarili ve Saman dusmez; mac odulu de 999.999 birakir', async () => {
  const { acc } = svc(); await acc.seedAdmin(EMAIL, await hashPassword(PW));
  const tok = ((await acc.login(EMAIL, PW, '1.2.3.4')) as { token: string }).token;
  const item = CATALOG.items.find(sellable);
  const offer = CATALOG.offers.reduce((m, o) => (o.priceSaman > m.priceSaman ? o : m));
  for (const [kind, id] of [['offer', offer.id], ...(item ? [['item', item.id]] : [])] as [string, string][]) {
    const r = await acc.buy(tok, kind, id); assert.ok(r.ok, `${kind} ${id} ${JSON.stringify(r)}`);
    assert.equal((r as { account: { saman: number } }).account.saman, ADMIN_SAMAN);
  }
  const x = await acc.reward(EMAIL, matchReward({ won: true, tasksDone: 3, training: false, connected: true })); assert.equal(x?.saman, ADMIN_SAMAN);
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
    const s = rd(f).toLowerCase(); assert.ok(!s.includes('REDACTED-ADMIN-EMAIL') && !s.includes('REDACTED-ADMIN-PASSWORD'), f);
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
