// Faz C horoz rolleri: Ghost, Ninja, Gravedigger, Bomber.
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
const snapHas = (b: any, id: number) => b.snaps.at(-1).players.some((p: any) => p.id === id);

test('Ghost: gorunmez (tavuk gormez, horoz yari saydam gorur), kill gorunmezligi bitirir', async () => {
  const { host, list, imp } = await game(7, 'GH', { impostors: 2, rc_ghost: 1, rp_ghost: 100 });
  const room = roomOf(host.code!);
  const gh = imp.find(b => b.role!.kind === 'ghost')!, mate = imp.find(b => b !== gh)!;
  const [h1, h2] = list.filter(b => b.role!.role === 'hen');
  for (const [b, x] of [[gh, 3000], [mate, 3060], [h1, 3100], [h2, 3150]] as const) place(room, b.id, x, 3000);
  await sleep(200);
  assert.ok(snapHas(h1, gh.id));
  gh.send({ t: 'ability' }); await sleep(250);
  assert.ok(lastMsg(gh, 'me').invisMs > 10000);
  assert.ok(!snapHas(h1, gh.id), 'tavuk goremez');
  assert.equal(mate.snaps.at(-1)!.players.find((p: any) => p.id === gh.id)?.inv, 1, 'horoz yari saydam gorur');
  gh.send({ t: 'kill', target: h2.id }); await sleep(250);
  assert.equal(room.players.get(h2.id).alive, false);
  assert.ok(snapHas(h1, gh.id), 'kill sonrasi gorunur');
});

test('Ninja: coklu kill (2 kisi) + gorunmezlik', async () => {
  const { host, list, imp: [nj] } = await game(6, 'NJ', { rc_ninja: 1, rp_ninja: 100 });
  const room = roomOf(host.code!);
  assert.equal(nj.role!.kind, 'ninja');
  const [a, b, c] = list.filter(x => x.role!.role === 'hen');
  place(room, nj.id, 3000, 3000); place(room, a.id, 3050, 3000); place(room, b.id, 3080, 3000); place(room, c.id, 4500, 3000);
  nj.send({ t: 'ability', action: 'multi' }); await sleep(200); // v0.0.7 (2): coklu kill ayri dugme
  assert.equal(room.players.get(a.id).alive, false); assert.equal(room.players.get(b.id).alive, false); assert.equal(room.players.get(c.id).alive, true);
  nj.send({ t: 'ability' }); await sleep(150);
  assert.ok(room.players.get(nj.id).invisUntil > Date.now());
});

test('Gravedigger: Tasi (ceset izler, baskalari gormez, raporlanamaz), Birak, Yok Et', async () => {
  const { host, list, imp: [gd] } = await game(6, 'GD', { rc_gravedigger: 1, rp_gravedigger: 100 });
  const room = roomOf(host.code!);
  const [v, w, x] = list.filter(b => b.role!.role === 'hen');
  place(room, gd.id, 3000, 3000); place(room, v.id, 3050, 3000); place(room, w.id, 3100, 3000);
  gd.send({ t: 'kill', target: v.id }); await sleep(150);
  gd.send({ t: 'ability', action: 'carry' }); await sleep(150);
  assert.equal(room.players.get(gd.id).carry, v.id);
  place(room, gd.id, 3300, 3000); await sleep(150);
  assert.equal(room.bodies[0].x, 3300, 'ceset tasiyani izler');
  assert.ok(!w.snaps.at(-1)!.bodies.some((b: any) => b.id === v.id), 'tasinan ceset gorunmez');
  place(room, w.id, 3300, 3000); w.send({ t: 'report' }); await w.wait(m => m.t === 'error');
  gd.send({ t: 'ability', action: 'drop' }); await sleep(150);
  assert.equal(room.bodies[0].by, undefined);
  gd.send({ t: 'ability', action: 'destroy' }); await sleep(150);
  assert.equal(room.bodies.length, 0, 'yok edildi');
  void x;
});

test('Bomber: bomba koy (sinir), Patlat -> 1,5 sn sonra bombali olur; toplanti bombalari siler', async () => {
  const { host, list, imp: [bm] } = await game(6, 'BM', { rc_bomber: 1, rp_bomber: 100, rs_bomber_bombs: 0 });
  const room = roomOf(host.code!);
  const [a, b, c] = list.filter(x => x.role!.role === 'hen');
  place(room, bm.id, 3000, 3000); place(room, a.id, 3050, 3000); place(room, b.id, 3080, 3000);
  bm.send({ t: 'kill', target: a.id }); await bm.wait(m => m.t === 'error'); // normal kill yok
  bm.send({ t: 'ability', target: a.id }); await sleep(150);
  assert.deepEqual(lastMsg(bm, 'me').bombs, [a.id]);
  room.players.get(bm.id).abilityReadyAt = 0;
  bm.send({ t: 'ability', target: b.id }); await bm.wait(m => m.t === 'error'); // aktif bomba siniri 1
  bm.send({ t: 'ability', action: 'explode' }); await sleep(600);
  assert.equal(room.players.get(a.id).alive, true, '1,5 sn bekler');
  await sleep(1200);
  assert.equal(room.players.get(a.id).alive, false);
  // toplanti bombalari siler
  room.players.get(bm.id).abilityReadyAt = 0; place(room, b.id, 3050, 3000);
  bm.send({ t: 'ability', target: b.id }); await sleep(150);
  place(room, c.id, room.bodies[0].x, room.bodies[0].y); c.send({ t: 'report' }); await c.wait(m => m.t === 'meeting');
  assert.equal(room.bombs.get(bm.id)?.size ?? 0, 0);
});
