// v0.0.5 (4) sesli sohbet: sunucu tarafi dinleyici kumeleri + takim hatti sinyal yetkisi + olu kurali.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { audienceOf, canSignal, sanitizeSignal, type VoicePlayer, type VoiceRoom } from '../src/server/voice.js';
import { startServer } from '../src/server/server.js';
import { NOTES } from '../src/shared/version.js';
import { SETTING_SPECS } from '../src/shared/constants.js';
import { game, bots, setUrl, sleep } from './util.js';

const P = (id: number, o: Partial<VoicePlayer> = {}): VoicePlayer => ({ id, x: id * 100, y: 0, alive: true, role: 'hen', vent: -1, connected: true, invisUntil: 0, ...o });
const R = (phase: VoiceRoom['phase'], players: VoicePlayer[], near = (a: VoicePlayer, b: VoicePlayer) => Math.abs(a.x - b.x) <= 150): VoiceRoom => ({ phase, voiceOn: true, players, sees: near });

test('ses kumesi: lobi herkes; kapaliysa kimse; oyun yakinlik (gorus kurali); menfez ve gorunmezlik', () => {
  const ps = [P(1), P(2), P(3), P(4, { role: 'rooster' })];
  assert.deepEqual(audienceOf(R('lobby', ps), ps[0]).open, [2, 3, 4]);
  assert.deepEqual(audienceOf({ ...R('lobby', ps), voiceOn: false }, ps[0]), { open: [], team: [] });
  assert.deepEqual(audienceOf(R('playing', ps), ps[1]).open, [1, 3], 'yalniz gordugu yasayanlar');
  assert.deepEqual(audienceOf(R('playing', [P(1), P(2, { vent: 3 })]), P(2, { vent: 3 })).open, [], 'menfezdeki duyulmaz');
  const inv = P(3, { role: 'rooster', invisUntil: Date.now() + 9e5 }), qs = [P(2), inv, P(4, { role: 'rooster' })];
  assert.deepEqual(audienceOf(R('playing', qs), inv).open, [4], 'gorunmez horozu tavuk duymaz');
});

test('OLU kurali: olu/atilan sesi her evrede yalniz olulere; olular yasayanlari duyar; yasayan oluyu asla duymaz', () => {
  const ps = [P(1), P(2, { alive: false }), P(3, { alive: false, role: 'rooster' }), P(4, { role: 'rooster' }), P(5, { x: 9000 })];
  for (const ph of ['playing', 'meeting', 'eject', 'reveal', 'ended', 'lobby'] as const) {
    const r = R(ph, ps);
    assert.deepEqual(audienceOf(r, ps[1]).open, [3], `${ph}: olu -> yalniz olu`);
    assert.deepEqual(audienceOf(r, ps[2]), { open: [2], team: [] }, `${ph}: olu horoz hatta konusamaz, yalniz olulere`);
    for (const alive of [ps[0], ps[3], ps[4]]) for (const d of [2, 3]) assert.ok(!audienceOf(r, ps[d - 1]).open.includes(alive.id), `${ph}: yasayan ${alive.id} olu ${d}'yi duymaz`);
    assert.ok(audienceOf(r, ps[0]).open.includes(2) && audienceOf(r, ps[0]).open.includes(3), `${ph}: olular yasayani duyar`);
  }
  assert.deepEqual(audienceOf(R('meeting', ps), ps[0]).open, [2, 3, 4, 5], 'toplanti: yasayan herkese');
  assert.deepEqual(audienceOf(R('playing', ps), ps[4]).open, [2, 3], 'uzaktaki yasayan yalniz olulere (yakinda kimse yok)');
});

test('horoz hatti: yalniz horozlar (yasayan gonderir; olu horoz dinler); tavuk/civciv asla; civciv hatti yok', () => {
  const ps = [P(1, { role: 'rooster' }), P(2, { role: 'rooster', x: 9000 }), P(3, { role: 'rooster', alive: false }), P(4), P(5, { role: 'chick' })];
  for (const ph of ['playing', 'meeting'] as const) {
    const r = R(ph, ps);
    assert.deepEqual(audienceOf(r, ps[0]).team, [2, 3], `${ph}: haritanin her yerinden`);
    assert.deepEqual(audienceOf(r, ps[3]).team, []); assert.deepEqual(audienceOf(r, ps[4]).team, [], 'civciv hatti yok');
    assert.ok(canSignal(r, ps[0], ps[1], 'team') && !canSignal(r, ps[0], ps[3], 'team') && !canSignal(r, ps[3], ps[0], 'team') && !canSignal(r, ps[4], ps[0], 'team'));
    assert.ok(canSignal(r, ps[3], ps[0], 'open'));
  }
  assert.deepEqual(audienceOf(R('lobby', ps), ps[0]).team, [], 'lobide takim hatti yok');
  assert.ok(!canSignal({ ...R('playing', ps), voiceOn: false }, ps[0], ps[1], 'open'));
  assert.equal(sanitizeSignal({ sdp: { type: 'offer', sdp: 'x'.repeat(30000) } }), null); assert.equal(sanitizeSignal({ evil: 1 }), null);
  assert.deepEqual(sanitizeSignal({ ice: { candidate: 'c', sdpMid: '0', sdpMLineIndex: 0, extra: 1 } }), { ice: { candidate: 'c', sdpMid: '0', sdpMLineIndex: 0 } });
});

let srv: Awaited<ReturnType<typeof startServer>>;
before(async () => { srv = await startServer({ port: 0, timings: { splashMs: 0, countdownS: 1, revealMs: 50, loadTimeoutMs: 3000 } }); setUrl(`ws://127.0.0.1:${srv.port}/ws`); });
after(async () => { for (const b of bots) b.close(); await srv.close(); });
const lastVoice = (b: any) => [...b.msgs].reverse().find((m: any) => m.t === 'voice') as any;

test('sunucu: kumeler yalniz sahibine; takim hatti sinyali yalniz horoz-horoz; olu kurali canli odada', async () => {
  const { host, list, imp, crew } = await game(7, 'VC', { impostors: 2, voiceChat: true });
  await sleep(300);
  assert.equal(imp.length, 2);
  for (const b of list) { const v = lastVoice(b); assert.ok(v?.on, 'ses acik'); assert.deepEqual(v.team, b.role!.role === 'rooster' ? imp.filter(x => x !== b).map(x => x.id).sort((a, c) => a - c) : [], 'takim listesi yalniz horoza'); }
  // tavuk takim hattina sinyal atamaz; horoz-horoz iletilir
  const [r1, r2] = imp, h = crew[0];
  h.send({ t: 'rtc', to: r1.id, line: 'team', d: { sdp: { type: 'offer', sdp: 'v=0' } } });
  const e = await h.wait<any>(m => m.t === 'error', 2000); assert.equal(e.code, 'denied');
  await sleep(150); assert.ok(!r1.msgs.some((m: any) => m.t === 'rtc' && m.from === h.id), 'horoz tavuktan takim sinyali almadi');
  r1.send({ t: 'rtc', to: r2.id, line: 'team', d: { sdp: { type: 'offer', sdp: 'v=0' } } });
  const got = await r2.wait<any>(m => m.t === 'rtc' && m.from === r1.id, 2000); assert.equal(got.line, 'team');
  h.send({ t: 'rtc', to: r1.id, line: 'open', d: { ice: { candidate: 'c', sdpMid: '0', sdpMLineIndex: 0 } } });
  await r1.wait(m => m.t === 'rtc' && (m as any).from === h.id && (m as any).line === 'open', 2000);
  // bir tavuk olur -> sesi yalniz olulere; hicbir yasayanin kumesinde degil
  const room = srv.rooms.get(host.code!) as any; room.players.get(h.id).alive = false; await sleep(400);
  assert.deepEqual(lastVoice(h).open, [], 'tek olu: kimse duymaz');
  const d2 = crew[1]; room.players.get(d2.id).alive = false; await sleep(400);
  assert.deepEqual(lastVoice(h).open, [d2.id]); assert.deepEqual(lastVoice(d2).open, [h.id]);
  for (const b of list) if (b !== h && b !== d2) assert.ok(lastVoice(b) && !lastVoice(h).open.includes(b.id));
  // olu horoz hatta konusamaz
  room.players.get(r2.id).alive = false; await sleep(400); assert.deepEqual(lastVoice(r2).team, []); assert.ok(lastVoice(r1).team.includes(r2.id), 'olu horoz hatti dinler');
  for (const b of list) b.close();
});

test('ses: ayar, istemci gondereni kapilar (replaceTrack), Electron mikrofon izni, notlar', () => {
  assert.equal(SETTING_SPECS.voiceChat.kind, 'bool');
  const v = readFileSync(join(process.cwd(), 'src/client/voice.ts'), 'utf8'), el = readFileSync(join(process.cwd(), 'desktop/main.cjs'), 'utf8');
  assert.match(v, /replaceTrack\(tr\)/); assert.match(v, /\(p\.line === 'open' \? this\.aud\.open : this\.aud\.team\)\.includes\(p\.id\)/); assert.ok(!/turn:/i.test(v), 'ucretli TURN yok');
  assert.match(el, /setPermissionRequestHandler/);
  const n4 = NOTES.find(n => n.version === '0.0.5' && n.part === 4)!; assert.ok(n4 && n4.tr.length === n4.en.length && n4.tr.length >= 4);
});
