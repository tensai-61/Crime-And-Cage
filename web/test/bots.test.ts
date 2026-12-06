// v0.0.3 Antrenman botlari: ayni Room kurallariyla gorev, oldurme, sabotaj/vent, bildirme ve oylama.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Room, DEFAULT_TIMINGS } from '../src/server/room.js';
import { BotDriver } from '../src/server/bots.js';
import { LocalGame, TRAINING_CODE } from '../src/server/local.js';
import { TICK_HZ, SNAPSHOT_HZ } from '../src/shared/constants.js';
import { findPath } from '../src/shared/botpath.js';
import { MAPS, walkable } from '../src/shared/map.js';
import { STATIONS } from '../src/shared/tasks.js';
import type { ServerMsg } from '../src/shared/protocol.js';

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
const FAST = { splashMs: 0, countdownS: 1, revealMs: 100, voteResultMs: 100, ejectMs: 150, endMs: 400, endFx: { holdMs: 0, fadeMs: 0, inMs: 0 }, firstKillCdS: 0, killCdOverrideS: 2, taskMinScale: 0.2, sabCdMs: 3000, loadTimeoutMs: 5000 };

test('bot yol bulma: spawn noktasindan her istasyona yururken duvara girmez', () => {
  const m = MAPS.skeld, from = { x: STATIONS[0].x, y: STATIONS[0].y };
  for (const s of STATIONS) {
    const p = findPath(m, from, s); assert.ok(p.length >= 1, s.id);
    for (const q of p.slice(0, -1)) assert.ok(walkable(m, q.x, q.y), `${s.id} ${q.x},${q.y}`);
  }
});

test('botlar tek basina oynar: yurur, gorev yapar, horoz oldurur', async () => {
  const room = new Room('BOTTST', () => {}, { ...DEFAULT_TIMINGS, ...FAST });
  Object.assign(room.settings, { impostors: 1, playerSpeed: 2, discussionTime: 0, votingTime: 15, emergencyMeetings: 0, killCooldown: 5, commonTasks: 1, longTasks: 1, shortTasks: 2 });
  const d = new BotDriver(room); d.fill(7);
  assert.equal(room.size, 7);
  const host = room.players.get(room.hostId)!;
  const per = Math.round(TICK_HZ / SNAPSHOT_HZ); let tick = 0, meetings = 0, lastPhase = room.phase;
  const loop = setInterval(() => { tick++; d.step(); room.step(tick % per === 0); if (room.phase !== lastPhase) { if (room.phase === 'meeting') meetings++; lastPhase = room.phase; } }, 1000 / TICK_HZ);
  try {
    assert.equal(room.start(host), null);
    const start = { x: 0, y: 0 }; let moved = false;
    const t0 = Date.now();
    while (Date.now() - t0 < 90_000 && !room.winner && !(d.stats.kills > 0 && d.stats.tasks > 2)) {
      await sleep(250);
      if (room.phase === 'playing' && !moved) { const p = [...room.players.values()][1]; if (!start.x) { start.x = p.x; start.y = p.y; } else if (Math.hypot(p.x - start.x, p.y - start.y) > 100) moved = true; }
    }
    console.log('bot stats', JSON.stringify(d.stats), 'meetings', meetings, 'winner', room.winner);
    assert.ok(moved, 'botlar yurur');
    assert.ok(d.stats.tasks > 0, 'tavuk botlar gorev yapar');
    assert.ok(d.stats.kills > 0 || room.winner === 'hen', 'horoz bot oldurur');
    if (meetings) assert.ok(d.stats.votes > 0, 'toplantida oy verirler');
  } finally { clearInterval(loop); room.destroy(); }
});

test('Antrenman (LocalGame): sunucusuz oda, oyuncu host + 7 bot, ayni mesaj akisi', async () => {
  const got: ServerMsg[] = [];
  const g = new LocalGame(m => got.push(JSON.parse(JSON.stringify(m))), { timings: FAST });
  try {
    g.receive({ t: 'create', name: 'Zeyd', cos: undefined, lang: 'tr' } as any);
    const j = got.find(m => m.t === 'joined') as any; assert.equal(j.code, TRAINING_CODE);
    assert.equal(g.room.size, 8); assert.equal(g.room.hostId, j.you);
    g.receive({ t: 'start' } as any);
    const t0 = Date.now();
    while (Date.now() - t0 < 6000 && !got.some(m => m.t === 'loadMap' && (m as any).map === 'skeld')) await sleep(100);
    g.receive({ t: 'loaded', map: 'skeld' } as any);
    while (Date.now() - t0 < 10000 && g.room.phase !== 'playing') await sleep(100);
    assert.equal(g.room.phase, 'playing');
    assert.ok(got.some(m => m.t === 'role'), 'rol mesaji gelir');
    await sleep(1500);
    assert.ok(got.some(m => m.t === 'snap'), 'anlik goruntu gelir');
    g.receive({ t: 'leave' } as any);
  } finally { g.stop(); }
});

test('bot cesedi gorunce bildirir, toplantida oy verir, cesede yakin gorulene suphelenir', async () => {
  const room = new Room('BOTRPT', () => {}, { ...DEFAULT_TIMINGS, ...FAST });
  Object.assign(room.settings, { impostors: 1, discussionTime: 0, votingTime: 30, killCooldown: 5 });
  const d = new BotDriver(room); d.fill(6);
  const host = room.players.get(room.hostId)!;
  const per = Math.round(TICK_HZ / SNAPSHOT_HZ); let tick = 0;
  const loop = setInterval(() => { tick++; d.step(); room.step(tick % per === 0); }, 1000 / TICK_HZ);
  try {
    room.start(host);
    const t0 = Date.now(); while (room.phase !== 'playing' && Date.now() - t0 < 8000) await sleep(50);
    assert.equal(room.phase, 'playing');
    const list = [...room.players.values()], roo = list.find(p => p.role === 'rooster')!, hens = list.filter(p => p.role !== 'rooster');
    const [victim, witness] = hens;
    // tanikli sahne: kurban, horoz ve tanik ayni noktada; horoz kurali ile oldurur
    const spot = STATIONS[0];
    for (const p of [victim, roo, witness]) { p.x = spot.x; p.y = spot.y; }
    witness.x += 60; roo.killReadyAt = 0;
    assert.equal(room.kill(roo, victim.id), null);
    const t1 = Date.now(); while (room.phase === 'playing' && Date.now() - t1 < 5000) await sleep(50);
    assert.equal(room.phase, 'meeting', 'tanik bot bildirdi');
    while (room.meeting && Date.now() - t1 < 15000) await sleep(100);
    assert.ok(d.stats.votes >= 4, 'yasayan botlar oy verdi: ' + d.stats.votes);
  } finally { clearInterval(loop); room.destroy(); }
});
