// v0.0.9 (1): Super-admin Terfi paneli yetkilendirmesi.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { Accounts } from '../src/server/accounts/service.js';
import { MemoryKV } from '../src/server/accounts/store.js';
import { localGate } from '../src/server/accounts/http.js';
import { startServer } from '../src/server/server.js';
import type { Mail } from '../src/server/accounts/mail.js';

const SA = 'founder-test@example.invalid';
let srv: Awaited<ReturnType<typeof startServer>>;
const mails: Mail[] = [];
const kv = new MemoryKV();
const acc = new Accounts(kv, async (m: Mail) => { mails.push(m); return true; });
const prev = process.env.SUPER_ADMIN_EMAIL;
before(async () => { process.env.SUPER_ADMIN_EMAIL = `  ${SA.toUpperCase()} `; srv = await startServer({ port: 0, gate: localGate(acc) }); });
after(async () => { await srv.close(); if (prev === undefined) delete process.env.SUPER_ADMIN_EMAIL; else process.env.SUPER_ADMIN_EMAIL = prev; });

async function mk(email: string, name: string) {
  assert.equal((await acc.register(email, 'uzunsifre1', 'ip')).ok, true);
  const code = mails.at(-1)!.devCode!;
  const v = await acc.verify(email, code) as any; assert.ok(v.ok);
  const l = await acc.login(email, 'uzunsifre1', 'ip') as any; assert.ok(l.ok && l.token);
  await acc.setProfile(l.token, name, undefined);
  return l.token as string;
}
const call = async (path: string, tok?: string, body?: unknown) => {
  const r = await fetch(`http://127.0.0.1:${srv.port}/api/${path}`, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', ...(tok ? { authorization: `Bearer ${tok}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, j: await r.json() as any };
};

test('Terfi: misafir, normal oyuncu ve normal admin reddedilir (403); super-admin listeler, terfi ve tenzil eder; e-posta sizmaz', async () => {
  const sa = await mk(SA, 'Kurucu');
  const user = await mk('user-a@example.invalid', 'Ali');
  const adm = await mk('user-b@example.invalid', 'Bora');
  let l = await call('admin/accounts', sa);
  assert.equal(l.status, 200);
  const bora = l.j.accounts.find((a: any) => a.username === 'Bora');
  assert.equal((await call('admin/promote', sa, { id: bora.id })).status, 200);
  const ali = l.j.accounts.find((a: any) => a.username === 'Ali');

  for (const tok of [undefined, 'x'.repeat(43), user, adm]) {
    assert.equal((await call('admin/accounts', tok)).status, 403, 'liste');
    assert.equal((await call('admin/promote', tok, { id: ali.id })).status, 403, 'terfi');
    assert.equal((await call('admin/demote', tok, { id: bora.id })).status, 403, 'tenzil');
  }
  l = await call('admin/accounts', sa);
  const txt = JSON.stringify(l.j);
  assert.equal(txt.includes('@'), false, 'e-posta yok'); assert.equal(/scrypt|pass|token/.test(txt), false);
  for (const a of l.j.accounts) assert.deepEqual(Object.keys(a).sort(), ['id', 'isAdmin', 'isSuperAdmin', 'username']);
  assert.equal(l.j.accounts.find((a: any) => a.username === 'Kurucu').isSuperAdmin, true);
  assert.equal(l.j.accounts.find((a: any) => a.username === 'Bora').isAdmin, true);

  const me = await call('me', adm); assert.equal(me.j.account.isAdmin, true); assert.equal(me.j.account.isSuperAdmin, false);
  const mes = await call('me', sa); assert.equal(mes.j.account.isSuperAdmin, true);

  const founder = l.j.accounts.find((a: any) => a.isSuperAdmin);
  assert.equal((await call('admin/demote', sa, { id: founder.id })).status, 400, 'super-admin tenzil edilemez');
  assert.equal((await call('admin/promote', sa, { id: ali.id })).status, 200);
  assert.equal((await kv.get<any>('acct', 'user-a@example.invalid')).isAdmin, true, 'kalici');
  assert.equal((await call('admin/demote', sa, { id: ali.id })).status, 200);
  assert.equal((await kv.get<any>('acct', 'user-a@example.invalid')).isAdmin, false);
  assert.equal((await call('admin/promote', sa, { id: 'yok' })).status, 404);
});

test('Terfi: SUPER_ADMIN_EMAIL tanimsizsa kimse super-admin degildir; kaynak kodda e-posta adresi yok', async () => {
  const saved = process.env.SUPER_ADMIN_EMAIL; delete process.env.SUPER_ADMIN_EMAIL;
  try {
    const sa = await acc.login(SA, 'uzunsifre1', 'ip') as any;
    assert.equal((await call('admin/accounts', sa.token)).status, 403);
    assert.equal((await call('me', sa.token)).j.account.isSuperAdmin, false);
  } finally { process.env.SUPER_ADMIN_EMAIL = saved; }
  const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]);
  for (const f of walk(join(process.cwd(), 'src'))) if (/\.(ts|css|json)$/.test(f)) assert.equal(/wts\.studios/i.test(readFileSync(f, 'utf8')), false, f);
});
