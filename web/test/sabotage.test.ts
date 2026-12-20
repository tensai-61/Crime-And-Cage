// Sabotajlar: isiklar, iletisim, reaktor/O2 (kritik zafer), kapilar.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from '../src/server/server.js';
import { game, lastMsg, walkTo, err, bots, setUrl, sleep } from './util.js';
import { SAB_FIX, DOOR_ROOMS, doorRects } from '../src/shared/sabotage.js';
import { MAPS, moveWithCollision, walkable } from '../src/shared/map.js';
import type { Bot } from './bot.js';

let srv: Awaited<ReturnType<typeof startServer>>;
before(async () => {
  srv = await startServer({ port: 0, timings: { splashMs: 0, graceMs: 600, countdownS: 1, revealMs: 100, loadTimeoutMs: 3000, voteResultMs: 100, ejectMs: 150, endMs: 400, endFx: { holdMs: 0, fadeMs: 0, inMs: 0 }, firstKillCdS: 0, killCdOverrideS: 0, taskMinScale: 0, sabCritMs: 12000, doorMs: 800, sabCdMs: 0 } });
  setUrl(`ws://127.0.0.1:${srv.port}/ws`);
});
after(async () => { for (const b of bots) b.close(); await srv.close(); });
const sabMsg = (b: Bot, f: (m: any) => boolean, ms = 3000) => (f(lastMsg(b, 'sab') ?? {}) ? Promise.resolve(lastMsg(b, 'sab')) : b.wait<any>(m => m.t === 'sab' && f(m), ms, 'sab'));

test('kapi dikdortgenleri: her kapili odanin en az bir kapisi var; kapali kapi gecisi engeller', () => {
  for (const r of DOOR_ROOMS) assert.ok(doorRects(MAPS.skeld, r).length >= 1, r);
  // Kamera Odasi kapisi: kapinin bir yanindan obur yanina yuru
  const blocks = doorRects(MAPS.skeld, 'Kamera Odası'), d = blocks[0];
  const horiz = d.x1 - d.x0 >= d.y1 - d.y0, cx = (d.x0 + d.x1) / 2, cy = (d.y0 + d.y1) / 2;
  const sides = horiz ? [{ x: cx, y: d.y1 + 60 }, { x: cx, y: d.y0 - 60 }] : [{ x: d.x1 + 60, y: cy }, { x: d.x0 - 60, y: cy }];
  const [from, to] = walkable(MAPS.skeld, sides[0].x, sides[0].y) ? sides : [sides[1], sides[0]];
  const dir = { x: Math.sign(to.x - from.x) * 15, y: Math.sign(to.y - from.y) * 15 };
  const run = (b: typeof blocks) => { let p = { ...from }; for (let i = 0; i < 25; i++) p = moveWithCollision(MAPS.skeld, p.x, p.y, dir.x, dir.y, b); return p; };
  const crossed = (p: { x: number; y: number }) => horiz ? Math.sign(p.y - cy) === Math.sign(to.y - cy) : Math.sign(p.x - cx) === Math.sign(to.x - cx);
  assert.equal(crossed(run(blocks)), false, 'kapali kapidan gecmemeli');
  assert.equal(crossed(run([])), true, 'acik kapidan gecer');
});

test('isiklar: sadece Horoz sabote eder, Tavuk gorusu daralir, Kiler panelinden onarilir; acil dugmesi kilitli', async () => {
  const { list, imp: [imp], crew } = await game(5, 'L', { crewVision: 3 });
  crew[0].send({ t: 'sabotage', kind: 'lights' }); assert.equal((await err(crew[0])).code, 'denied');
  imp.send({ t: 'sabotage', kind: 'lights' });
  await sabMsg(crew[0], m => m.kind === 'lights');
  imp.send({ t: 'sabotage', kind: 'o2' }); assert.equal((await err(imp)).code, 'denied'); // ayni anda tek sabotaj
  crew[1].send({ t: 'emergency' }); assert.equal((await err(crew[1])).code, 'denied');
  const fixer = crew[0];
  fixer.send({ t: 'fix', id: 'lights' }); assert.equal((await err(fixer)).code, 'denied'); // uzak
  await walkTo(fixer, SAB_FIX.lights[0], 80);
  fixer.send({ t: 'fix', id: 'lights' });
  await sabMsg(crew[1], m => m.kind === null);
  for (const b of list) b.close();
});

test('yangin: uc nokta onarilmazsa Horoz kazanir', async () => {
  const { host, list, imp: [imp] } = await game(5, 'X', {});
  imp.send({ t: 'sabotage', kind: 'reactor' });
  const s = await sabMsg(host, m => m.kind === 'reactor');
  assert.ok(s.leftMs > 10000);
  const end = await host.wait<any>(m => m.t === 'end', 15000, 'end');
  assert.equal(end.winner, 'rooster'); assert.equal(end.reason, 'win.sabReactor');
  for (const b of list) b.close();
});

test('kapilar: Impostor kapatir, sure sonunda kendiliginden acilir', async () => {
  const { host, list, imp: [imp], crew } = await game(5, 'O', {});
  crew[0].send({ t: 'sabotage', kind: 'door', room: 'Kamera Odası' }); assert.equal((await err(crew[0])).code, 'denied');
  imp.send({ t: 'sabotage', kind: 'door', room: 'Kamera Odası' });
  await sabMsg(host, m => m.doors.includes('Kamera Odası'));
  await sabMsg(host, m => !m.doors.includes('Kamera Odası'), 3000);
  for (const b of list) b.close();
});

test('yiyecek onarimi uc noktadan', async () => {
  const { host, list, imp: [imp], crew } = await game(5, 'Q', {});
  imp.send({ t: 'sabotage', kind: 'o2' });
  await sabMsg(host, m => m.kind === 'o2');
  assert.equal(SAB_FIX.o2.length, 3); assert.equal(SAB_FIX.reactor.length, 3);
  await Promise.all([walkTo(crew[0], SAB_FIX.o2[0], 80), walkTo(crew[1], SAB_FIX.o2[1], 80), walkTo(crew[2], SAB_FIX.o2[2], 80)]);
  crew[2].send({ t: 'fix', id: 'o2C' }); await sabMsg(host, m => m.fixed.includes('o2C'));
  crew[0].send({ t: 'fix', id: 'o2A' });
  const half = await sabMsg(host, m => m.fixed.includes('o2A'));
  assert.equal(half.kind, 'o2');
  crew[1].send({ t: 'fix', id: 'o2B' });
  await sabMsg(host, m => m.kind === null);
    assert.equal(lastMsg(host, 'end'), undefined, 'onarilinca kazanma olmamali');
  for (const b of list) b.close();
});

test('iletisim: herkese duyurulur, Crewmate onarinca kalkar, tekrar sabote edilebilir', async () => {
  const { host, list, imp: [imp], crew } = await game(5, 'C', {});
  imp.send({ t: 'sabotage', kind: 'comms' });
  for (const b of list) await sabMsg(b, m => m.kind === 'comms');
  imp.send({ t: 'emergency' }); assert.equal((await err(imp)).code, 'denied');
  crew[0].send({ t: 'fix', id: 'lights' }); await err(crew[0]); // yanlis nokta reddedilir
  await walkTo(crew[0], SAB_FIX.comms[0], 80);
  crew[0].send({ t: 'fix', id: 'comms' });
  for (const b of list) await sabMsg(b, m => m.kind === null);
  imp.send({ t: 'sabotage', kind: 'comms' }); // sabCdMs 0 -> hemen tekrar
  await sabMsg(host, m => m.kind === 'comms');
  for (const b of list) b.close();
});
