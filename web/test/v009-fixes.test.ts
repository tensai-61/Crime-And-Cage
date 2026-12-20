// v0.0.9 (1) Halis N1-N3: Bomber Phenomenon oku, super-admin kendine terfi yok, masaustu joystick alani.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { startServer } from '../src/server/server.js';
import { Accounts } from '../src/server/accounts/service.js';
import { MemoryKV } from '../src/server/accounts/store.js';
import { localGate } from '../src/server/accounts/http.js';
import type { Mail } from '../src/server/accounts/mail.js';
import { game, bots, setUrl, sleep } from './util.js';

const SA = 'founder-fix@example.invalid';
let srv: Awaited<ReturnType<typeof startServer>>;
const mails: Mail[] = [];
const kv = new MemoryKV();
const acc = new Accounts(kv, async (m: Mail) => { mails.push(m); return true; });
const prev = process.env.SUPER_ADMIN_EMAIL;
before(async () => {
  process.env.SUPER_ADMIN_EMAIL = SA;
  srv = await startServer({ port: 0, gate: localGate(acc), timings: { splashMs: 0, graceMs: 600, countdownS: 1, revealMs: 100, loadTimeoutMs: 3000, voteResultMs: 100, ejectMs: 150, endMs: 400, endFx: { holdMs: 0, fadeMs: 0, inMs: 0 }, firstKillCdS: 0, killCdOverrideS: 0, taskMinScale: 0, sabCdMs: 0 } });
  setUrl(`ws://127.0.0.1:${srv.port}/ws`);
});
after(async () => { for (const b of bots) b.close(); await srv.close(); if (prev === undefined) delete process.env.SUPER_ADMIN_EMAIL; else process.env.SUPER_ADMIN_EMAIL = prev; });
const place = (room: any, id: number, x: number, y: number) => { const p = room.players.get(id); p.x = x; p.y = y; p.inputs = []; };

test('N1 Bomber: bomba ile olen Phenomenon icin ok diger tavuklara gider, horozlara gitmez; bomba davranisi ayni', async () => {
  const { host, list, imp } = await game(7, 'B9', { rc_bomber: 1, rp_bomber: 100, rs_bomber_bombs: 0, rc_phenomenon: 1, rp_phenomenon: 100, impostors: 1 });
  const room = srv.rooms.get(host.code!) as any;
  const bm = list.find(b => b.role!.kind === 'bomber')!;
  const ph = list.find(b => b.role!.kind === 'phenomenon')!;
  const other = list.find(b => b.role!.role === 'hen' && b !== ph)!;
  place(room, bm.id, 3000, 3000); place(room, ph.id, 3040, 3000);
  bm.send({ t: 'ability', target: ph.id }); await sleep(120);
  assert.ok(room.bombs.get(bm.id)?.has(ph.id), 'bomba kondu');
  bm.send({ t: 'ability', action: 'explode' }); await sleep(1900);
  assert.equal(room.players.get(ph.id).alive, false, 'bombali oldu');
  const arrows = other.msgs.filter((m: any) => m.t === 'arrow');
  assert.equal(arrows.length, 1, 'Phenomenon oku gonderildi');
  assert.equal(imp.some(b => b.msgs.some((m: any) => m.t === 'arrow')), false, 'horoz oku gormez');
});

test('N2 Terfi: super-admin kendisini terfi edemez (400); arayuzde kurucu satirinda dugme yok', async () => {
  assert.equal((await acc.register(SA, 'uzunsifre1', 'ip')).ok, true);
  const v = await acc.verify(SA, mails.at(-1)!.devCode!) as any; assert.ok(v.ok);
  const l = await acc.login(SA, 'uzunsifre1', 'ip') as any;
  const call = async (path: string, body?: unknown) => { const r = await fetch(`http://127.0.0.1:${srv.port}/api/${path}`, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', authorization: `Bearer ${l.token}` }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, j: await r.json() as any }; };
  const list = await call('admin/accounts');
  const me = list.j.accounts.find((a: any) => a.isSuperAdmin);
  const r = await call('admin/promote', { id: me.id });
  assert.equal(r.status, 400);
  assert.equal((await kv.get<any>('acct', SA)).isAdmin === true, false, 'kurucu admin isaretlenmedi');
  assert.equal((await call('admin/demote', { id: me.id })).status, 400);
  const menu = readFileSync(join(process.cwd(), 'src/client/menu.ts'), 'utf8');
  assert.ok(menu.includes("${r.isSuperAdmin ? '' : r.isAdmin ?"), 'kurucu satirinda terfi/tenzil dugmesi yok');
});

test('N3 Joystick Her Zaman Acik: fare yalniz joystick alaninda joystick, disinda tikla-yuru', () => {
  const main = readFileSync(join(process.cwd(), 'src/client/main.ts'), 'utf8');
  assert.ok(main.includes("!joyEnabled() || !joyPointer(e) || !joyStarts(e, p)"));
  assert.ok(main.includes("const jp = hudJoyPad(); const inPad = Math.hypot(p.x - jp.x, p.y - jp.y) <= jp.padR;"));
});
