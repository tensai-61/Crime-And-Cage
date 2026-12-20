// Super-admin diagnostics endpoint & room bridge security + feature tests.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { WebSocket } from 'ws';
import { Accounts } from '../src/server/accounts/service.js';
import { MemoryKV } from '../src/server/accounts/store.js';
import { localGate } from '../src/server/accounts/http.js';
import { startServer } from '../src/server/server.js';
import type { Mail } from '../src/server/accounts/mail.js';

const SA = 'sa-ext-test@example.invalid';
let srv: Awaited<ReturnType<typeof startServer>>;
const mails: Mail[] = [];
const kv = new MemoryKV();
const acc = new Accounts(kv, async (m: Mail) => { mails.push(m); return true; });
const prevSa = process.env.SUPER_ADMIN_EMAIL;
const prevB64 = process.env.CC_SA_UI_B64;

before(async () => {
  process.env.SUPER_ADMIN_EMAIL = SA;
  delete process.env.CC_SA_UI_B64;
  srv = await startServer({
    port: 0,
    gate: localGate(acc),
    timings: { countdownS: 0, revealMs: 10, splashMs: 0, ejectMs: 20, voteResultMs: 20, endMs: 50 },
  });
});

after(async () => {
  await srv.close();
  if (prevSa === undefined) delete process.env.SUPER_ADMIN_EMAIL; else process.env.SUPER_ADMIN_EMAIL = prevSa;
  if (prevB64 === undefined) delete process.env.CC_SA_UI_B64; else process.env.CC_SA_UI_B64 = prevB64;
});

async function mk(email: string, name: string) {
  assert.equal((await acc.register(email, 'uzunsifre1', 'ip')).ok, true);
  const code = mails.at(-1)!.devCode!;
  const v = await acc.verify(email, code) as { ok: boolean };
  assert.ok(v.ok);
  const l = await acc.login(email, 'uzunsifre1', 'ip') as { ok: boolean; token?: string };
  assert.ok(l.ok && l.token);
  await acc.setProfile(l.token, name, undefined);
  return l.token;
}

class Client {
  ws!: WebSocket;
  msgs: any[] = [];
  waiters: ((m: any) => void)[] = [];
  async connect() {
    this.ws = new WebSocket(`ws://127.0.0.1:${srv.port}/ws`);
    this.ws.on('message', d => {
      const m = JSON.parse(d.toString());
      this.msgs.push(m);
      const w = this.waiters.splice(0);
      for (const fn of w) fn(m);
    });
    await new Promise<void>((res, rej) => { this.ws.once('open', () => res()); this.ws.once('error', rej); });
  }
  send(m: unknown) { this.ws.send(JSON.stringify(m)); }
  async wait(pred: (m: any) => boolean, ms = 2000): Promise<any> {
    const hit = this.msgs.find(pred);
    if (hit) return hit;
    return await new Promise((res, rej) => {
      const t = setTimeout(() => rej(new Error('timeout waiting for msg')), ms);
      const check = () => {
        const idx = this.msgs.findIndex(pred);
        if (idx >= 0) { clearTimeout(t); res(this.msgs[idx]); return; }
        this.waiters.push(() => check());
      };
      this.waiters.push(() => check());
    });
  }
  clear() { this.msgs = []; }
  close() { try { this.ws?.close(); } catch { /* ignore */ } }
}

test('HTTP /api/super/ext.js: 403 for guest, user, normal admin, and unset SUPER_ADMIN_EMAIL; 404 when unset; 200 JS for super-admin', async () => {
  const saTok = await mk(SA, 'Founder');
  const userTok = await mk('u1@example.invalid', 'NormalU');
  const admTok = await mk('a1@example.invalid', 'NormalAdm');

  // Promote NormalAdm to normal admin
  const listRes = await fetch(`http://127.0.0.1:${srv.port}/api/admin/accounts`, { headers: { authorization: `Bearer ${saTok}` } });
  const listJson = await listRes.json() as { accounts: { id: string; username: string }[] };
  const admId = listJson.accounts.find(a => a.username === 'NormalAdm')!.id;
  await fetch(`http://127.0.0.1:${srv.port}/api/admin/promote`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${saTok}` },
    body: JSON.stringify({ id: admId }),
  });

  const getExt = (tok?: string) => fetch(`http://127.0.0.1:${srv.port}/api/super/ext.js`, {
    headers: tok ? { authorization: `Bearer ${tok}` } : {},
  });

  // Unset CC_SA_UI_B64 -> 404 for SA, 403 for everyone else
  assert.equal((await getExt()).status, 403);
  assert.equal((await getExt('bad-token')).status, 403);
  assert.equal((await getExt(userTok)).status, 403);
  assert.equal((await getExt(admTok)).status, 403);
  assert.equal((await getExt(saTok)).status, 404);

  // Set CC_SA_UI_B64 -> 200 valid JS for SA, still 403 for everyone else
  const sampleJs = 'globalThis.__ccExtMount=function(){return{ok:true}};';
  process.env.CC_SA_UI_B64 = gzipSync(Buffer.from(sampleJs, 'utf8')).toString('base64');

  assert.equal((await getExt()).status, 403);
  assert.equal((await getExt(userTok)).status, 403);
  assert.equal((await getExt(admTok)).status, 403);

  const okRes = await getExt(saTok);
  assert.equal(okRes.status, 200);
  assert.match(okRes.headers.get('content-type') ?? '', /application\/javascript/);
  assert.equal(okRes.headers.get('cache-control'), 'no-store');
  assert.equal(await okRes.text(), sampleJs);

  // Unset SUPER_ADMIN_EMAIL -> 403 even for SA
  const saved = process.env.SUPER_ADMIN_EMAIL;
  delete process.env.SUPER_ADMIN_EMAIL;
  try {
    assert.equal((await getExt(saTok)).status, 403);
  } finally {
    process.env.SUPER_ADMIN_EMAIL = saved;
  }
});

test('WS super bridge: non-SA rejected; SA executes all 18 commands on live room', async () => {
  const saTok = (await acc.login(SA, 'uzunsifre1', 'ip') as any).token as string;
  const uTok = (await acc.login('u1@example.invalid', 'uzunsifre1', 'ip') as any).token as string;
  const aTok = (await acc.login('a1@example.invalid', 'uzunsifre1', 'ip') as any).token as string;

  const cSa = new Client();
  const cUser = new Client();
  const cAdm = new Client();
  const cGuest = new Client();
  await Promise.all([cSa.connect(), cUser.connect(), cAdm.connect(), cGuest.connect()]);

  try {
    cSa.send({ t: 'create', auth: saTok });
    const joined = await cSa.wait(m => m.t === 'joined');
    const code = joined.code as string;
    await cSa.wait(m => m.t === 'mod' && m.cmd === 'hello' && m.superAdmin === true);

    cUser.send({ t: 'join', code, auth: uTok });
    const jU = await cUser.wait(m => m.t === 'joined');
    cAdm.send({ t: 'join', code, auth: aTok });
    const jA = await cAdm.wait(m => m.t === 'joined');
    cGuest.send({ t: 'join', code, name: 'Misafir1' });
    const jG = await cGuest.wait(m => m.t === 'joined');

    // Non-SA never gets hello
    assert.equal(cUser.msgs.some(m => m.t === 'mod' && m.cmd === 'hello'), false);
    assert.equal(cAdm.msgs.some(m => m.t === 'mod' && m.cmd === 'hello'), false);
    assert.equal(cGuest.msgs.some(m => m.t === 'mod' && m.cmd === 'hello'), false);

    // Non-SA commands are denied
    for (const cl of [cUser, cAdm, cGuest]) {
      cl.clear();
      cl.send({ t: 'mod', cmd: 'revealRoles' });
      const d = await cl.wait(m => m.t === 'mod' && m.cmd === 'denied');
      assert.equal(d.code, 'denied');
    }

    // Start game
    const room = srv.rooms.get(code)!;
    assert.ok(room);
    cSa.send({ t: 'start' });
    await cSa.wait(m => m.t === 'loadMap' && m.map !== 'lobby');
    for (const cl of [cSa, cUser, cAdm, cGuest]) cl.send({ t: 'loaded', map: room.playMap });
    await cSa.wait(m => m.t === 'phase' && m.phase === 'playing');

    const saP = room.players.get(joined.you)!;
    const uP = room.players.get(jU.you)!;
    const aP = room.players.get(jA.you)!;
    const gP = room.players.get(jG.you)!;

    // 1-2: revealRoles & revealSides
    cSa.clear();
    cSa.send({ t: 'mod', cmd: 'revealRoles' });
    const rolesMsg = await cSa.wait(m => m.t === 'mod' && m.cmd === 'roles');
    assert.equal(rolesMsg.roles.length, 4);
    cSa.send({ t: 'mod', cmd: 'revealSides' });
    const sidesMsg = await cSa.wait(m => m.t === 'mod' && m.cmd === 'sides');
    assert.equal(sidesMsg.sides.length, 4);

    // 3-4: multiSabotage & cancelSabotage
    cSa.clear();
    cSa.send({ t: 'mod', cmd: 'multiSabotage', sabotages: [{ kind: 'lights' }, { kind: 'reactor' }, { kind: 'door', room: 'Tarla' }] });
    await cSa.wait(m => m.t === 'mod' && m.cmd === 'ack' && m.of === 'multiSabotage');
    assert.equal(room.sab?.kind, 'lights');
    assert.deepEqual(room.modHooks!.extraSabotages(), ['reactor']);
    assert.equal(room.doors.has('Tarla'), true);

    cSa.send({ t: 'mod', cmd: 'cancelSabotage' });
    await cSa.wait(m => m.t === 'mod' && m.cmd === 'ack' && m.of === 'cancelSabotage');
    assert.equal(room.sab, null);
    assert.equal(room.modHooks!.extraSabotages().length, 0);
    assert.equal(room.doors.size, 0);

    // 5-7, 15-16: noclip, seeThroughWalls, birdsEye, speed, visionBoost
    cSa.send({ t: 'mod', cmd: 'noclip', on: true });
    await cSa.wait(m => m.t === 'mod' && m.cmd === 'ack' && m.of === 'noclip');
    assert.equal(room.modHooks!.noclipFor(saP), true);
    assert.equal(room.modHooks!.noclipFor(uP), false);

    cSa.send({ t: 'mod', cmd: 'seeThroughWalls', on: true });
    await cSa.wait(m => m.t === 'mod' && m.cmd === 'ack' && m.of === 'seeThroughWalls');
    assert.equal(room.modHooks!.seesAll(saP), true);
    assert.equal(room.modHooks!.seesAll(uP), false);

    cSa.send({ t: 'mod', cmd: 'birdsEye', zoom: 0.5 });
    await cSa.wait(m => m.t === 'mod' && m.cmd === 'ack' && m.of === 'birdsEye');

    cSa.send({ t: 'mod', cmd: 'speed', mul: 2.5 });
    await cSa.wait(m => m.t === 'mod' && m.cmd === 'ack' && m.of === 'speed');
    assert.equal(room.modHooks!.speedMulFor(saP), 2.5);

    const visBefore = room.visionR(saP);
    cSa.send({ t: 'mod', cmd: 'visionBoost', mul: 3 });
    await cSa.wait(m => m.t === 'mod' && m.cmd === 'ack' && m.of === 'visionBoost');
    assert.ok(room.visionR(saP) > visBefore * 2.5);

    // 11-12: setOwnRole & setPlayerRole
    cSa.send({ t: 'mod', cmd: 'setOwnRole', role: 'ninja' });
    await cSa.wait(m => m.t === 'mod' && m.cmd === 'ack' && m.of === 'setOwnRole');
    assert.equal(saP.kind, 'ninja');
    assert.equal(saP.role, 'rooster');

    cSa.send({ t: 'mod', cmd: 'setPlayerRole', target: uP.id, role: 'doctor' });
    await cSa.wait(m => m.t === 'mod' && m.cmd === 'ack' && m.of === 'setPlayerRole');
    assert.equal(uP.kind, 'doctor');
    assert.equal(uP.role, 'hen');

    // 17-18: blind & slow
    cSa.send({ t: 'mod', cmd: 'blind', targets: [uP.id], seconds: 10 });
    await cSa.wait(m => m.t === 'mod' && m.cmd === 'ack' && m.of === 'blind');
    assert.ok(uP.blindUntil > Date.now() + 5000);

    cSa.send({ t: 'mod', cmd: 'slow', targets: [uP.id], mul: 0.4, seconds: 10 });
    await cSa.wait(m => m.t === 'mod' && m.cmd === 'ack' && m.of === 'slow');
    assert.equal(room.modHooks!.speedMulFor(uP), 0.4);

    // Ensure 3 hens + 1 rooster so toggleGhost, skipVoting & 1st kill keep game playing
    cSa.send({ t: 'mod', cmd: 'setOwnRole', role: 'hen' });
    cSa.send({ t: 'mod', cmd: 'setPlayerRole', target: aP.id, role: 'hen' });
    cSa.send({ t: 'mod', cmd: 'setPlayerRole', target: gP.id, role: 'rooster' });
    await cSa.wait(m => m.t === 'mod' && m.cmd === 'ack' && m.of === 'setPlayerRole' && m.data?.target === gP.id);

    // 14: toggleGhost (ghost -> revive)
    cSa.send({ t: 'mod', cmd: 'toggleGhost', ghost: true });
    await cSa.wait(m => m.t === 'mod' && m.cmd === 'ack' && m.of === 'toggleGhost' && m.data?.ghost === true);
    assert.equal(saP.alive, false);
    cSa.send({ t: 'mod', cmd: 'toggleGhost', ghost: false });
    await cSa.wait(m => m.t === 'mod' && m.cmd === 'ack' && m.of === 'toggleGhost' && m.data?.ghost === false);
    assert.equal(saP.alive, true);

    // 13 & 8: remoteMeeting & skipVoting
    cSa.send({ t: 'mod', cmd: 'remoteMeeting' });
    await cSa.wait(m => m.t === 'mod' && m.cmd === 'ack' && m.of === 'remoteMeeting');
    assert.equal(room.phase, 'meeting');

    cSa.clear();
    cSa.send({ t: 'mod', cmd: 'skipVoting' });
    await cSa.wait(m => m.t === 'mod' && m.cmd === 'ack' && m.of === 'skipVoting');
    await cSa.wait(m => m.t === 'phase' && m.phase === 'playing');

    cSa.clear();
    cSa.send({ t: 'mod', cmd: 'remoteKill', target: uP.id });
    await cSa.wait(m => m.t === 'mod' && m.cmd === 'ack' && m.of === 'remoteKill');
    assert.equal(uP.alive, false);
    assert.equal(room.phase, 'playing');

    cSa.clear();
    cSa.send({ t: 'mod', cmd: 'multiKill', targets: [aP.id, gP.id] });
    await cSa.wait(m => m.t === 'mod' && m.cmd === 'ack' && m.of === 'multiKill');
    assert.equal(aP.alive, false);
    assert.equal(gP.alive, false);
  } finally {
    cSa.close();
    cUser.close();
    cAdm.close();
    cGuest.close();
  }
});
