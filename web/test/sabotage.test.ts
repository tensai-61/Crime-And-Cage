// Sabotajlar: isiklar, iletisim, reaktor/O2 (kritik zafer), kapilar.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from '../src/server/server.js';
import { game, lastMsg, walkTo, err, bots, setUrl, sleep } from './util.js';
import { SAB_FIX, DOOR_ROOMS, doorRects } from '../src/shared/sabotage.js';
import { MAPS, moveWithCollision } from '../src/shared/map.js';
import type { Bot } from './bot.js';

let srv: Awaited<ReturnType<typeof startServer>>;
before(async () => {
  srv = await startServer({ port: 0, timings: { graceMs: 600, countdownS: 1, revealMs: 100, loadTimeoutMs: 3000, voteResultMs: 100, ejectMs: 150, endMs: 400, firstKillCdS: 0, killCdOverrideS: 0, taskMinScale: 0, sabCritMs: 12000, doorMs: 800, sabCdMs: 0 } });
  setUrl(`ws://127.0.0.1:${srv.port}/ws`);
});
after(async () => { for (const b of bots) b.close(); await srv.close(); });
const sabMsg = (b: Bot, f: (m: any) => boolean, ms = 3000) => (f(lastMsg(b, 'sab') ?? {}) ? Promise.resolve(lastMsg(b, 'sab')) : b.wait<any>(m => m.t === 'sab' && f(m), ms, 'sab'));

test('kapi dikdortgenleri: her kapili odanin en az bir kapisi var; kapali kapi gecisi engeller', () => {
  for (const r of DOOR_ROOMS) assert.ok(doorRects(MAPS.skeld, r).length >= 1, r);
  // Kafeteryadan sola cikis koridoru (x -1300 kenari, y -2300..-1900)
  const blocks = doorRects(MAPS.skeld, 'Cafeteria');
  let p = { x: -1000, y: -2100 };
  for (let i = 0; i < 60; i++) p = moveWithCollision(MAPS.skeld, p.x, p.y, -20, 0, blocks);
  assert.ok(p.x > -1300, `kapali kapidan gecmemeli: ${p.x}`);
  let q = { x: -1000, y: -2100 };
  for (let i = 0; i < 60; i++) q = moveWithCollision(MAPS.skeld, q.x, q.y, -20, 0);
  assert.ok(q.x < -1500, `acik kapidan gecer: ${q.x}`);
});

test('isiklar: sadece Impostor sabote eder, Crewmate gorusu daralir, Elektrik panelinden onarilir; acil dugmesi kilitli', async () => {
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

test('reaktor: iki panel de onarilmazsa Impostor kazanir', async () => {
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
  crew[0].send({ t: 'sabotage', kind: 'door', room: 'Cafeteria' }); assert.equal((await err(crew[0])).code, 'denied');
  imp.send({ t: 'sabotage', kind: 'door', room: 'Cafeteria' });
  await sabMsg(host, m => m.doors.includes('Cafeteria'));
  await sabMsg(host, m => !m.doors.includes('Cafeteria'), 3000);
  for (const b of list) b.close();
});

test('O2 onarimi iki noktadan', async () => {
  const { host, list, imp: [imp], crew } = await game(5, 'Q', {});
  imp.send({ t: 'sabotage', kind: 'o2' });
  await sabMsg(host, m => m.kind === 'o2');
  await Promise.all([walkTo(crew[0], SAB_FIX.o2[0], 80), walkTo(crew[1], SAB_FIX.o2[1], 80)]);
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
