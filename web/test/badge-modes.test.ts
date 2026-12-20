// ADMIN rozeti (lobi + oyun ici, Antrenman dahil) ve Antrenman / TEST lobisi mod kontrolleri.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Accounts, hashPassword } from '../src/server/accounts/service.js';
import { MemoryKV } from '../src/server/accounts/store.js';
import { localGate } from '../src/server/accounts/http.js';
import { startServer } from '../src/server/server.js';
import { LocalGame } from '../src/server/local.js';
import { Bot } from './bot.js';

const rd = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
const EMAIL = 'admin@test.example', PW = 'test-admin-pw-1';
const SA = 'sa-modes-test@example.invalid';

async function withServer(fn: (url: string, acc: Accounts, srv: Awaited<ReturnType<typeof startServer>>) => Promise<void>, sa = false) {
  const prev = process.env.SUPER_ADMIN_EMAIL;
  if (sa) process.env.SUPER_ADMIN_EMAIL = SA;
  const acc = new Accounts(new MemoryKV(), async () => true); await acc.seedAdmin(EMAIL, await hashPassword(PW));
  const srv = await startServer({ port: 0, gate: localGate(acc), timings: { splashMs: 0, countdownS: 0, revealMs: 10 } });
  try { await fn(`ws://127.0.0.1:${srv.port}/ws`, acc, srv); }
  finally { await srv.close(); if (sa) { if (prev === undefined) delete process.env.SUPER_ADMIN_EMAIL; else process.env.SUPER_ADMIN_EMAIL = prev; } }
}

test('ADMIN rozeti: cevrim ici odada sunucu dogrular; istemcinin sahte admin:true iddiasi rozet vermez', async () => {
  await withServer(async (url, acc) => {
    const tok = ((await acc.login(EMAIL, PW, '1.1.1.1')) as { token: string }).token;
    const bs: Bot[] = [];
    try {
      const f = new Bot(url, 'sahte'); bs.push(f); await f.open();
      f.send({ t: 'create', name: 'Sahte', admin: true, isAdmin: true, superAdmin: true } as never); await f.wait(m => m.t === 'joined');
      const a = new Bot(url, 'adm'); bs.push(a); await a.open(); a.send({ t: 'join', code: f.code, auth: tok } as never); await a.wait(m => m.t === 'joined');
      const room = await f.waitRoom(r => r.players.length === 2 && r.players.some(p => p.id === a.id && p.admin === true));
      assert.equal(room.players.find(p => p.id === f.id)!.admin ?? false, false, 'sahte admin iddiasi reddedildi');
      assert.equal(room.players.find(p => p.id === a.id)!.admin, true, 'gercek admin rozeti herkese yayinlanir');
      const mine = await a.waitRoom(r => r.players.some(p => p.id === a.id && p.admin === true)); assert.ok(mine);
    } finally { for (const b of bs) b.close(); }
  });
});

test('ADMIN rozeti: Antrenman (LocalGame) admin kullanicida admin:true yayinlar, digerlerinde yayinlamaz; join icindeki admin yok sayilir', () => {
  const rooms = (opts: { admin?: boolean; superAdmin?: boolean }, joinExtra: Record<string, unknown> = {}) => {
    const got: any[] = [];
    const g = new LocalGame(m => got.push(m), opts);
    g.receive({ t: 'local', name: 'Ben', ...joinExtra } as never);
    const r = got.filter(m => m.t === 'room').at(-1);
    const me = r.players.find((p: any) => p.id === g.me!.id);
    g.stop();
    return me;
  };
  assert.equal(rooms({ admin: true }).admin, true);
  assert.equal(rooms({ superAdmin: true }).admin, true);
  assert.equal(rooms({}).admin ?? false, false);
  assert.equal(rooms({}, { admin: true, superAdmin: true }).admin ?? false, false, 'yerel join mesajindaki admin iddiasi yok sayilir');
  const tr = rd('src/client/training.ts');
  assert.match(tr, /admin: acct\?\.admin === true \|\| acct\?\.isAdmin === true/);
});

test('ADMIN rozeti cizimi: lobi/oyun ici, toplanti karti, kamera ve sohbette; hayalet ve kilikte yok', () => {
  const m = rd('src/client/main.ts');
  assert.match(m, /if \(p\.adm && !p\.g && !p\.dis\) drawAdminBadge\(/);
  assert.match(m, /if \(p\.admin\) \{ c\.save\(\); const bs = 0\.62 \* k;/);
  assert.match(m, /className = 'admchat'/);
  assert.match(rd('src/client/style.css'), /\.admchat/);
});

function localRun(opts: { superAdmin?: boolean }) {
  const got: any[] = [];
  const g = new LocalGame(m => got.push(m), { ...opts, timings: { countdownS: 0, revealMs: 10 } });
  g.receive({ t: 'local', name: 'Ben' } as never);
  return { g, got, mods: () => got.filter(m => m.t === 'mod') };
}
async function localStart(g: LocalGame, got: any[]) {
  g.receive({ t: 'start' } as never);
  for (let i = 0; i < 200 && g.room.phase !== 'playing'; i++) {
    if (g.room.phase === 'loading') { const lm = got.filter(m => m.t === 'loadMap' && m.map !== 'lobby').at(-1); g.receive({ t: 'loaded', map: lm?.map ?? g.room.playMap } as never); }
    await sleep(50);
  }
  assert.equal(g.room.phase, 'playing');
}

test('Antrenman: super-admin icin hello gelir ve mod komutlari ayni koprude calisir', async () => {
  const { g, got, mods } = localRun({ superAdmin: true });
  try {
    assert.ok(mods().some(m => m.cmd === 'hello' && m.superAdmin === true), 'hello');
    g.receive({ t: 'mod', cmd: 'status' } as never);
    assert.ok(mods().some(m => m.cmd === 'state'), 'status -> state');
    await localStart(g, got);
    const bot = [...g.room.players.values()].find(p => p.id !== g.me!.id)!;
    const ack = async (msg: Record<string, unknown>, of: string) => { got.length = 0; g.receive(msg as never); await sleep(5); const a = mods().find(m => (m.cmd === 'ack' && m.of === of) || m.cmd === 'roles' || m.cmd === 'sides'); assert.ok(a, of + ' ' + JSON.stringify(mods())); };
    await ack({ t: 'mod', cmd: 'revealRoles' }, 'revealRoles');
    await ack({ t: 'mod', cmd: 'revealSides' }, 'revealSides');
    await ack({ t: 'mod', cmd: 'noclip', on: true }, 'noclip'); assert.equal(g.room.modHooks!.noclipFor(g.me!), true);
    await ack({ t: 'mod', cmd: 'seeThroughWalls', on: true }, 'seeThroughWalls');
    await ack({ t: 'mod', cmd: 'birdsEye', zoom: 0.5 }, 'birdsEye');
    await ack({ t: 'mod', cmd: 'speed', mul: 2 }, 'speed'); assert.equal(g.room.modHooks!.speedMulFor(g.me!), 2);
    await ack({ t: 'mod', cmd: 'visionBoost', mul: 2 }, 'visionBoost');
    await ack({ t: 'mod', cmd: 'setOwnRole', role: 'hen' }, 'setOwnRole');
    await ack({ t: 'mod', cmd: 'setPlayerRole', target: bot.id, role: 'hen' }, 'setPlayerRole'); assert.equal(bot.kind, 'hen');
    const other = [...g.room.players.values()].find(p => p.id !== g.me!.id && p.id !== bot.id)!;
    g.receive({ t: 'mod', cmd: 'setPlayerRole', target: other.id, role: 'rooster' } as never);
    await ack({ t: 'mod', cmd: 'multiSabotage', sabotages: [{ kind: 'lights' }] }, 'multiSabotage');
    await ack({ t: 'mod', cmd: 'cancelSabotage' }, 'cancelSabotage');
    await ack({ t: 'mod', cmd: 'blind', targets: [bot.id], seconds: 5 }, 'blind');
    await ack({ t: 'mod', cmd: 'slow', targets: [bot.id], mul: 0.5, seconds: 5 }, 'slow');
    await ack({ t: 'mod', cmd: 'toggleGhost', ghost: true }, 'toggleGhost');
    await ack({ t: 'mod', cmd: 'toggleGhost', ghost: false }, 'toggleGhost');
    if ((g.room.phase as string) === 'meeting') { g.receive({ t: 'mod', cmd: 'skipVoting' } as never); for (let i = 0; i < 100 && (g.room.phase as string) !== 'playing'; i++) await sleep(50); }
        let met = false;
    for (let k = 0; k < 6 && !met; k++) { // botlar toplantı/eleme başlatmış olabilir: oyun fazına dönünce dene
      for (let i = 0; i < 200 && (g.room.phase as string) !== 'playing' && (g.room.phase as string) !== 'meeting'; i++) await sleep(50);
      if ((g.room.phase as string) === 'meeting') { met = true; break; }
      got.length = 0; g.receive({ t: 'mod', cmd: 'remoteMeeting' } as never); await sleep(10);
      met = mods().some(m => m.cmd === 'ack' && m.of === 'remoteMeeting');
    }
    assert.ok(met, 'remoteMeeting'); assert.equal(g.room.phase as string, 'meeting');
    got.length = 0; g.receive({ t: 'mod', cmd: 'skipVoting' } as never); await sleep(5);
    assert.ok(mods().some(m => m.cmd === 'ack' && m.of === 'skipVoting') || mods().some(m => m.cmd === 'denied' && m.of === 'skipVoting'));
    for (let i = 0; i < 100 && g.room.phase !== 'playing'; i++) await sleep(50);
    if (g.room.phase === 'playing') {
      const victim = [...g.room.players.values()].find(p => p.id !== g.me!.id && p.alive)!;
      await ack({ t: 'mod', cmd: 'remoteKill', target: victim.id }, 'remoteKill'); assert.equal(victim.alive, false);
    }
  } finally { g.stop(); }
});

test('Antrenman: super-admin degilse mod komutlari reddedilir ve hello gelmez (admin dahil)', async () => {
  for (const opts of [{}, { admin: true } as { admin?: boolean }]) {
    const { g, mods } = localRun(opts as { superAdmin?: boolean });
    try {
      g.receive({ t: 'mod', cmd: 'status' } as never);
      g.receive({ t: 'mod', cmd: 'noclip', on: true } as never);
      await sleep(5);
      assert.equal(mods().some(m => m.cmd === 'hello' || m.cmd === 'state'), false);
      assert.equal(mods().filter(m => m.cmd === 'denied' && m.code === 'denied').length, 2);
      assert.equal(g.room.modHooks, undefined);
    } finally { g.stop(); }
  }
});

const mails: { devCode?: string }[] = [];
async function mkVerified(acc: Accounts, email: string) {
  assert.equal((await acc.register(email, 'uzunsifre1', 'ip')).ok, true);
  const code = mails.at(-1)!.devCode!;
  assert.ok((await acc.verify(email, code) as { ok: boolean }).ok);
  const l = await acc.login(email, 'uzunsifre1', 'ip') as { ok: boolean; token?: string };
  assert.ok(l.ok && l.token);
  return l.token!;
}

test('TEST lobisi: super-admin hello almaz, mod komutlari reddedilir; normal odada ayni hesap hello alir; istemci koprusu de TEST lobisinde kapatir', async () => {
  const prev = process.env.SUPER_ADMIN_EMAIL; process.env.SUPER_ADMIN_EMAIL = SA;
  mails.length = 0;
  const acc = new Accounts(new MemoryKV(), async (m: unknown) => { mails.push(m as { devCode?: string }); return true; });
  await acc.seedAdmin(SA, await hashPassword('uzunsifre1'));
  const srv = await startServer({ port: 0, gate: localGate(acc), timings: { splashMs: 0, countdownS: 0, revealMs: 10 } });
  const url = `ws://127.0.0.1:${srv.port}/ws`;
  try {
    const tok = ((await acc.login(SA, 'uzunsifre1', 'ip')) as { token: string }).token;
    const c = new Bot(url, 'sa'); await c.open();
    c.send({ t: 'create', auth: tok, test: true } as never);
    const j = await c.wait(m => m.t === 'joined') as { code: string };
    assert.equal(srv.rooms.get(j.code)!.test, true);
    await c.waitRoom(r => (r as { test?: boolean }).test === true);
    await sleep(100);
    assert.equal(c.msgs.some(m => (m as { t: string; cmd?: string }).t === 'mod' && (m as { cmd?: string }).cmd === 'hello'), false, 'TEST lobisinde hello yok');
    c.send({ t: 'mod', cmd: 'status' } as never);
    const d = await c.wait(m => (m as { t: string }).t === 'mod' && (m as { cmd?: string }).cmd === 'denied') as unknown as { code: string };
    assert.equal(d.code, 'denied');
    c.send({ t: 'mod', cmd: 'noclip', on: true } as never); await sleep(50);
    assert.equal(c.msgs.some(m => (m as { cmd?: string }).cmd === 'ack'), false);
    c.send({ t: 'leave' } as never); await sleep(150); c.close(); await sleep(150);
    const c2 = new Bot(url, 'sa2'); await c2.open();
    c2.send({ t: 'create', auth: tok } as never); await c2.wait(m => m.t === 'joined');
    await sleep(300);
    assert.ok(c2.msgs.some(m => (m as { t: string; cmd?: string }).t === 'mod' && (m as { cmd?: string }).cmd === 'hello'), 'normal odada hello gelir');
    c2.close();
  } finally { await srv.close(); if (prev === undefined) delete process.env.SUPER_ADMIN_EMAIL; else process.env.SUPER_ADMIN_EMAIL = prev; }
  const sa = rd('src/client/sa.ts');
  assert.match(sa, /o\.test === true/);
  assert.match(sa, /if \(blocked\) return true;/);
});
