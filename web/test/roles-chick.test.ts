// Faz D civciv rolleri: Psychopath, Symbiote, Faker.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from '../src/server/server.js';
import { game, bots, setUrl, sleep, lastMsg } from './util.js';

let srv: Awaited<ReturnType<typeof startServer>>;
before(async () => {
  srv = await startServer({ port: 0, timings: { splashMs: 0, graceMs: 600, countdownS: 1, revealMs: 100, loadTimeoutMs: 3000, voteResultMs: 100, ejectMs: 150, endMs: 400, endFx: { holdMs: 0, fadeMs: 0, inMs: 0 }, firstKillCdS: 0, killCdOverrideS: 0, taskMinScale: 0, sabCdMs: 0 } });
  setUrl(`ws://127.0.0.1:${srv.port}/ws`);
});
after(async () => { for (const b of bots) b.close(); await srv.close(); });
const roomOf = (code: string) => srv.rooms.get(code) as any;
const place = (room: any, id: number, x: number, y: number) => { const p = room.players.get(id); p.x = x; p.y = y; p.inputs = []; };

test('Psychopath: korluk + yavaslatma (ayri cd); oylamayla atilirsa civciv kazanir', async () => {
  const { host, list, imp: [imp] } = await game(6, 'PS', { rc_psychopath: 1, rp_psychopath: 100 });
  const room = roomOf(host.code!);
  const ps = list.find(b => b.role!.kind === 'psychopath')!;
  const h = list.find(b => b.role!.role === 'hen')!;
  place(room, ps.id, 3000, 3000); place(room, h.id, 3050, 3000); place(room, imp.id, 3080, 3000);
  ps.send({ t: 'ability', target: h.id }); await sleep(150);
  assert.ok(lastMsg(h, 'me').blindMs > 3000);
  ps.send({ t: 'ability', target: imp.id, action: 'slow' }); await sleep(150);
  assert.equal(lastMsg(imp, 'me').slowed, true);
  ps.send({ t: 'ability', target: imp.id, action: 'slow' }); await ps.wait(m => m.t === 'error');
  // herkes Psychopath'a oy verir
  place(room, h.id, 3000, 3000); room.bodies.push({ id: h.id, x: 3000, y: 3000, bone: true });
  h.send({ t: 'report' }); await h.wait(m => m.t === 'phase' && (m as any).phase === 'meeting');
  for (const b of list) b.send({ t: 'vote', target: ps.id });
  const end = await h.wait<any>(m => m.t === 'end', 5000);
  assert.equal(end.winner, 'chick'); assert.deepEqual(end.winners, [ps.id]);
});

test('Symbiote: yasayan herkesi hastalarsa kazanir; toplanti sifirlar', async () => {
  const { host, list } = await game(5, 'SY', { rc_symbiote: 1, rp_symbiote: 100 });
  const room = roomOf(host.code!);
  const sy = list.find(b => b.role!.kind === 'symbiote')!;
  const others = list.filter(b => b !== sy);
  place(room, sy.id, 3000, 3000);
  for (const [i, o] of others.slice(0, 3).entries()) { place(room, o.id, 3040 + i * 10, 3000); room.players.get(sy.id).abilityReadyAt = 0; sy.send({ t: 'ability', target: o.id }); await sleep(120); }
  assert.equal(lastMsg(sy, 'me').progress, 3); assert.equal(lastMsg(sy, 'me').goal, 4);
  const last = others[3]; place(room, last.id, 3050, 3000); room.players.get(sy.id).abilityReadyAt = 0;
  sy.send({ t: 'ability', target: last.id });
  const end = await sy.wait<any>(m => m.t === 'end', 3000);
  assert.equal(end.winner, 'chick'); assert.deepEqual(end.winners, [sy.id]);
});

test('Faker: sahte ceset (baska oyuncu gorunumunde); raporlayan sonraki tur yavas, sayac artar', async () => {
  const { host, list } = await game(5, 'FK', { rc_faker: 1, rp_faker: 100 });
  const room = roomOf(host.code!);
  const fk = list.find(b => b.role!.kind === 'faker')!;
  const rep = list.find(b => b.role!.role === 'hen')!;
  place(room, fk.id, 3000, 3000);
  fk.send({ t: 'ability' }); await sleep(150);
  assert.equal(room.bodies.length, 1); assert.notEqual(room.bodies[0].id, fk.id);
  fk.send({ t: 'ability' }); await fk.wait(m => m.t === 'error'); // cd 30 sn
  place(room, rep.id, 3000, 3000); rep.send({ t: 'report' }); await rep.wait(m => m.t === 'meeting');
  await sleep(100);
  assert.equal(lastMsg(rep, 'me').slowed, true);
  assert.equal(lastMsg(fk, 'me').progress, 1); assert.equal(lastMsg(fk, 'me').goal, 10);
  room.players.get(fk.id).count = 9; room.players.get(fk.id).abilityReadyAt = 0;
  room.checkWin(); await sleep(50);
  assert.equal(room.phase, 'meeting', '9 yetmez');
  room.players.get(fk.id).count = 10; room.checkWin();
  const end = await fk.wait<any>(m => m.t === 'end', 3000);
  assert.deepEqual(end.winners, [fk.id]);
});
