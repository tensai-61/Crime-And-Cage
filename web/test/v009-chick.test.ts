// v0.0.9 (1): civciv kazanma kurali (tavuklar ancak tum horozlar VE tum civcivler elenince kazanir) ve civcivler gorev yapamaz.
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
const CHICK = { rc_psychopath: 1, rp_psychopath: 100 };

test('civcivlere gorev atanmaz; civcivin gorev istekleri sunucuda reddedilir; gorev cubugu yalniz tavuk gorevleri', async () => {
  const { host, list } = await game(7, 'CK', { ...CHICK, impostors: 1, commonTasks: 1, longTasks: 1, shortTasks: 2 });
  const room = roomOf(host.code!);
  const chicks = list.filter(b => b.role!.role === 'chick'), hens = list.filter(b => b.role!.role === 'hen');
  assert.equal(chicks.length, 1);
  for (const c of chicks) assert.equal(room.players.get(c.id).tasks.length, 0, 'civcive gorev yok');
  for (const h of hens) assert.ok(room.players.get(h.id).tasks.length > 0, 'tavuga gorev var');
  const cp = room.players.get(chicks[0].id);
  cp.tasks = [{ id: hens[0] && room.players.get(hens[0].id).tasks[0].id, done: false }]; // kotu niyetli/eski durum
  chicks[0].send({ t: 'taskStart', id: cp.tasks[0].id }); await sleep(80);
  chicks[0].send({ t: 'taskDone', id: cp.tasks[0].id }); await sleep(80);
  assert.equal(cp.tasks[0].done, false, 'civciv gorevi tamamlayamaz');
  assert.equal(cp.taskStarted.size, 0, 'civciv gorev baslatamaz');
  cp.tasks = [];
  const { total } = room.taskProgress();
  const henTasks = [...room.players.values()].filter((p: any) => p.role === 'hen').reduce((n: number, p: any) => n + p.tasks.length, 0);
  assert.equal(total, henTasks);
});

test('1 horoz + 1 civciv: horoz elenince civciv yasiyorsa oyun bitmez; civciv de elenince tavuklar kazanir', async () => {
  const { host, list, imp: [r] } = await game(7, 'CW', { ...CHICK, impostors: 1 });
  const room = roomOf(host.code!);
  const chick = list.find(b => b.role!.role === 'chick')!;
  room.players.get(r.id).alive = false;
  assert.equal(room.checkWin(), false, 'civciv yasiyorken tavuk galibiyeti yok');
  assert.equal(room.phase, 'playing');
  room.players.get(chick.id).alive = false;
  assert.equal(room.checkWin(), true);
  assert.equal(room.winner, 'hen');
});

test('civciv (Joker) son horozu oldurur: oyun hemen tavuk galibiyetiyle bitmez', async () => {
  const { host, list, imp: [r] } = await game(7, 'CJ', { rc_joker: 1, rp_joker: 100, impostors: 1 });
  const room = roomOf(host.code!);
  const jk = list.find(b => b.role!.role === 'chick')!;
  assert.equal(jk.role!.kind, 'joker');
  place(room, jk.id, 3000, 3000); place(room, r.id, 3040, 3000);
  room.players.get(jk.id).killReadyAt = 0;
  jk.send({ t: 'kill', target: r.id }); await sleep(200);
  assert.equal(room.players.get(r.id).alive, false, 'joker horozu oldurdu');
  assert.equal(room.phase, 'playing', 'civciv yasiyor: oyun surer');
  assert.equal(room.winner, null);
});

test('tum horozlar ve civcivler bastan yoksa (civcivsiz oyun) eski kural: horozlar elenince tavuklar kazanir', async () => {
  const { host, list, imp } = await game(6, 'CN', { impostors: 1 });
  const room = roomOf(host.code!);
  assert.equal(list.filter(b => b.role!.role === 'chick').length, 0);
  for (const i of imp) room.players.get(i.id).alive = false;
  assert.equal(room.checkWin(), true); assert.equal(room.winner, 'hen');
});

test('horoz esitligi civcivleri de sayar (degismedi): 1 horoz vs 1 civciv -> horozlar kazanir', async () => {
  const { host, list, imp: [r] } = await game(6, 'CP', { ...CHICK, impostors: 1 });
  const room = roomOf(host.code!);
  const chick = list.find(b => b.role!.role === 'chick')!;
  for (const b of list) if (b !== chick && b.id !== r.id) room.players.get(b.id).alive = false;
  room.checkWin();
  assert.equal(room.winner, 'rooster');
  void lastMsg;
});
