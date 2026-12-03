// v0.0.4: Traktor Hangari carpismasi, toplanti oncesi tam ekran duyuru (sunucu senkron), sohbet en yeni ustte.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Room, DEFAULT_TIMINGS } from '../src/server/room.js';
import { MAPS, walkable, VENTS } from '../src/shared/map.js';
import { STATIONS } from '../src/shared/tasks.js';
import { findPath } from '../src/shared/botpath.js';
import { FARM_SOLID_RECTS } from '../src/shared/maps/farm.js';
import { newestFirst } from '../src/shared/charlook.js';
import { VERSION, NOTES } from '../src/shared/version.js';
import { TR } from '../src/shared/i18n/tr.js';
import { EN } from '../src/shared/i18n/en.js';
import type { ServerMsg } from '../src/shared/protocol.js';

const rd = (f: string) => readFileSync(join(process.cwd(), f), 'utf8');
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

test('surum 0.0.4 ve TR/EN notlar', () => {
  assert.equal(VERSION, '0.0.4'); assert.equal(NOTES[0].version, '0.0.4'); assert.equal(NOTES[1].version, '0.0.3');
  assert.equal(NOTES[0].tr.length, NOTES[0].en.length); assert.match(rd('index.html'), /id="mVer">v0\.0\.4</);
});

test('Traktor Hangari: traktorun ustunden yurunmez; gorev ve vent ayni yerde ve kapidan ulasilir', () => {
  const m = MAPS.skeld;
  // Muammer'in duzeltmesi (hangar-fix.json): tek kati dikdortgen, eski dar teker seridi hilesi yok
  assert.deepEqual(FARM_SOLID_RECTS, [{ x0: 2214, y0: 3416, x1: 2495, y1: 3761 }]);
  for (const [x, y] of [[2330, 3500], [2450, 3600], [2300, 3700], [2260, 3450]]) assert.equal(walkable(m, x, y), false, `${x},${y}`);
  for (const [x, y] of [[2150, 3500], [2330, 3300], [2345, 3830]]) assert.equal(walkable(m, x, y), true, `${x},${y} acik`); // kapi yolu, traktor ustu bos alan, gorev onu
  const task = STATIONS.find(s => s.id === 'tractor-repair')!; assert.deepEqual([task.x, task.y], [2345, 3810]);
  assert.deepEqual([VENTS[2].x, VENTS[2].y], [2521, 3318]);
  const door = { x: 1900, y: 3470 };
  for (const goal of [task, VENTS[2]]) {
    const p = findPath(m, door, goal); assert.ok(p.length > 1, 'yol var');
    for (const q of p.slice(0, -1)) assert.ok(walkable(m, q.x, q.y), `${q.x},${q.y}`);
  }
  // gorus traktorun ustunden gecer (hucre 2 = su gibi)
  assert.match(rd('src/shared/maps/farm.ts'), /data\[i\] = 2/);
});

function room3(splashMs: number) {
  const r = new Room('SPL004', () => {}, { ...DEFAULT_TIMINGS, splashMs, countdownS: 1, revealMs: 50, firstKillCdS: 0, killCdOverrideS: 0 });
  const inbox = new Map<number, ServerMsg[]>();
  for (const n of ['A', 'B', 'C', 'D', 'E']) { const box: ServerMsg[] = []; const x = r.addPlayer(n, m => box.push(m)); assert.ok(x.ok); inbox.set((x as any).player.id, box); }
  return { r, inbox };
}
async function play(r: Room) {
  r.start(r.players.get(r.hostId)!);
  const per = 2; let tick = 0; const loop = setInterval(() => { tick++; for (const p of r.players.values()) if (p.loaded !== r.map && r.phase === 'loading') r.markLoaded(p, 'skeld'); r.step(tick % per === 0); }, 33);
  const t0 = Date.now(); while (r.phase !== 'playing' && Date.now() - t0 < 6000) await sleep(30);
  assert.equal(r.phase, 'playing'); return loop;
}

test('ceset bildirimi: herkese ayni anda splash (DEAD BODY REPORTED), sonra oylama; splash sirasinda oy yok', async () => {
  const { r, inbox } = room3(400);
  const loop = await play(r);
  try {
    const list = [...r.players.values()], roo = list.find(p => p.role === 'rooster')!, [v, rep] = list.filter(p => p.role !== 'rooster');
    for (const p of [roo, v, rep]) { p.x = STATIONS[1].x; p.y = STATIONS[1].y; }
    roo.killReadyAt = 0; assert.equal(r.kill(roo, v.id), null);
    for (const b of inbox.values()) b.length = 0;
    assert.equal(r.report(rep), null);
    assert.equal(r.meeting!.stage, 'splash');
    for (const [id, box] of inbox) {
      const mm = box.find(m => m.t === 'meeting') as any; assert.ok(mm, 'oyuncu ' + id + ' splash aldi');
      assert.equal(mm.m.stage, 'splash'); assert.equal(mm.m.body, v.id); assert.equal(mm.m.caller, rep.id); assert.ok(mm.m.leftMs > 0 && mm.m.leftMs <= 400);
    }
    assert.ok(r.vote(rep, -1), 'splash sirasinda oy reddedilir');
    await sleep(550);
    assert.equal(r.meeting!.stage, 'voting'); assert.equal(r.vote(rep, -1), null);
  } finally { clearInterval(loop); r.destroy(); }
});

test('acil durum: EMERGENCY MEETING splash (body -1), tartisma varsa splash -> tartisma', async () => {
  const { r, inbox } = room3(300);
  r.settings.discussionTime = 15; r.settings.emergencyMeetings = 1; r.settings.emergencyCooldown = 0;
  const loop = await play(r);
  try {
    const p = [...r.players.values()][0], bell = MAPS.skeld.emergency!;
    p.x = bell.x; p.y = bell.y + 40;
    for (const b of inbox.values()) b.length = 0;
    assert.equal(r.emergency(p), null);
    assert.equal(r.meeting!.stage, 'splash'); assert.equal(r.meeting!.body, -1);
    for (const box of inbox.values()) assert.equal((box.find(m => m.t === 'meeting') as any).m.stage, 'splash');
    await sleep(450); assert.equal(r.meeting!.stage, 'discussion');
  } finally { clearInterval(loop); r.destroy(); }
});

test('istemci: splash cizimi ve metinler; varsayilan splash ~2.6 sn', () => {
  assert.ok(DEFAULT_TIMINGS.splashMs >= 2000 && DEFAULT_TIMINGS.splashMs <= 3000);
  for (const k of ['splash.body', 'splash.emergency', 'splash.by', 'splash.bodyOf', 'splash.calledBy']) assert.ok(TR[k] && EN[k], k);
  assert.equal(EN['splash.body'], 'DEAD BODY REPORTED'); assert.equal(EN['splash.emergency'], 'EMERGENCY MEETING');
  const m = rd('src/client/main.ts'); assert.match(m, /m\.stage === 'splash'\) \{ drawSplash/);
});

test('sohbet: en yeni mesaj en ustte (tuval kutusu ve panel), yazma kutusu ustte', () => {
  assert.deepEqual(newestFirst([1, 2, 3, 4]), [4, 3, 2, 1]); assert.deepEqual(newestFirst([1, 2, 3, 4], 2), [4, 3]); assert.deepEqual(newestFirst([], 6), []);
  const m = rd('src/client/main.ts'); assert.match(m, /newestFirst\(st\.chat, 6\)/); assert.match(m, /for \(const m of newestFirst\(st\.chat\)\)/);
  const html = rd('index.html'); assert.ok(html.indexOf('id="chatIn"') < html.indexOf('id="chatLog"'));
});

test('kullanilmayan dil anahtarlari silindi', () => {
  for (const k of ['prof.intro', 'prof.introWatch', 'intro.skip', 'meet.chatHint', 'start.localHint']) { assert.equal(TR[k], undefined, k); assert.equal(EN[k], undefined, k); }
});

test('atilma ekraninda evcil hayvan yok', async () => {
  const { withoutPet, DEFAULT_COS } = await import('../src/shared/cosmetics.js');
  assert.equal(withoutPet({ ...DEFAULT_COS, pet: 2, hat: 1 }).pet, 0); assert.equal(withoutPet({ ...DEFAULT_COS, pet: 2, hat: 1 }).hat, 1);
  const m = rd('src/client/main.ts'), ej = m.slice(m.indexOf('function drawEject'), m.indexOf('function drawEject') + 1500);
  assert.match(ej, /withoutPet\(p\.cos\)/);
});

test('hizlanma/yavaslama rampasi ~0.15 sn, istemci ve botlar ayni fonksiyon; girdi buyuklugu <= 1', async () => {
  const { rampInput, RAMP_S } = await import('../src/shared/charlook.js');
  assert.ok(RAMP_S >= 0.12 && RAMP_S <= 0.18);
  const DT = 1 / 30; let v = { x: 0, y: 0 }, n = 0;
  while (v.x < 1 && n < 100) { v = rampInput(v, { x: 1, y: 0 }, DT); n++; assert.ok(Math.hypot(v.x, v.y) <= 1 + 1e-9); }
  assert.ok(n >= 4 && n <= 6, 'hizlanma ' + n + ' tik');
  assert.ok(rampInput({ x: 1, y: 0 }, { x: 0, y: 0 }, DT).x > 0.7, 'birakinca hemen durmaz');
  n = 0; while (v.x > 0 && n < 100) { v = rampInput(v, { x: 0, y: 0 }, DT); n++; } assert.ok(n >= 4 && n <= 6, 'yavaslama ' + n + ' tik');
  assert.match(rd('src/client/main.ts'), /vel = rampInput\(vel/); assert.match(rd('src/server/bots.ts'), /rampInput\(/);
});

test('intro bu derlemede gecilemez (v0.0.2 canlida gecilebiliyordu)', () => {
  const s = rd('src/client/intro.ts');
  assert.match(s, /^export const INTRO_SKIPPABLE = false;$/m); assert.match(s, /if \(INTRO_SKIPPABLE\) end\(\)/);
  assert.doesNotMatch(rd('index.html'), /introskip|btnIntro/);
});
