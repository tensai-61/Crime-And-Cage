// v0.0.6 (3) duzeltmeler: guvenlik kameralari (konsol, sunucu akisi, sabotaj/toplanti engeli), sabotaj alarm dongusu, Arsonist normal kill yok.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Room, DEFAULT_TIMINGS, type Player } from '../src/server/room.js';
import { MAPS, spawnPoint, walkable } from '../src/shared/map.js';
import { findPath } from '../src/shared/botpath.js';
import { canUseStation } from '../src/shared/rules.js';
import { USE_DIST } from '../src/shared/constants.js';
import { CAMERAS, CAM_CONSOLE, CAM_VIEW_R } from '../src/shared/cameras.js';
import { TR } from '../src/shared/i18n/tr.js';
import { EN } from '../src/shared/i18n/en.js';

type Msg = { t: string; [k: string]: any };
function mkRoom(n = 5) {
  const room = new Room('TESTCM', () => {}, { ...DEFAULT_TIMINGS, splashMs: 0, voteResultMs: 5, ejectMs: 5, endMs: 5, endFx: { holdMs: 0, fadeMs: 0, inMs: 0 } }, Math.random);
  const inbox = new Map<number, Msg[]>();
  for (let i = 0; i < n; i++) { const box: Msg[] = []; const r = room.addPlayer('P' + i, m => { box.push(m as Msg); }); if (r.ok) inbox.set(r.player.id, box); }
  room.phase = 'playing'; room.map = 'skeld';
  const ps = [...room.players.values()];
  ps.forEach((p, i) => { p.role = 'hen'; p.kind = 'hen'; p.alive = true; p.loaded = 'skeld'; p.x = 4800 + i * 10; p.y = 2650; p.killReadyAt = 0; p.abilityReadyAt = 0; });
  return { room, ps, inbox };
}
const of = (box: Msg[] | undefined, t: string) => (box ?? []).filter(m => m.t === t);
const atConsole = (p: Player) => { p.x = CAM_CONSOLE.x - 40; p.y = CAM_CONSOLE.y + 10; };

test('kameralar: 5 kamera yururlukte, konsol (Kamera Odasi monitoru) yurunur ve spawndan ulasilir', () => {
  const m = MAPS.skeld;
  assert.equal(CAMERAS.length, 5);
  for (const c of CAMERAS) assert.ok(walkable(m, c.x, c.y), 'kamera noktasi yururlukte: ' + c.id);
  assert.ok(walkable(m, CAM_CONSOLE.x, CAM_CONSOLE.y), 'konsol yururlukte');
  const room = m.rooms.find(r => r.name === 'Kamera Odası')!;
  assert.ok(CAM_CONSOLE.x > room.x0 && CAM_CONSOLE.x < room.x1 && CAM_CONSOLE.y > room.y0 && CAM_CONSOLE.y < room.y1, 'konsol Kamera Odasinda');
  for (let i = 0; i < 10; i++) {
    const sp = spawnPoint('skeld', i, 10); const path = findPath(m, sp, CAM_CONSOLE);
    assert.ok(path.length > 0, 'spawn ' + i + ' konsola yol bulur');
    const end = path.at(-1)!; assert.ok(Math.hypot(end.x - CAM_CONSOLE.x, end.y - CAM_CONSOLE.y) < USE_DIST, 'yol konsola varir');
  }
  // konsolun hemen yaninda kullanilabilir, duvarin arkasinda (baska odada) degil
  assert.ok(canUseStation(m, { x: CAM_CONSOLE.x - 40, y: CAM_CONSOLE.y + 10 }, CAM_CONSOLE, true));
  assert.ok(!canUseStation(m, { x: 4800, y: 2650 }, CAM_CONSOLE, true));
});

test('kameralar: konsolda ac -> goruntu (yakin+gorus hatti olanlar), kirmizi isik herkese, uzakta/ventte reddedilir', () => {
  const { room, ps, inbox } = mkRoom(5);
  const [a, b, c] = ps;
  assert.ok(room.camera(b, true), 'uzaktayken olmaz');
  atConsole(a); assert.equal(room.camera(a, true), null);
  const view = of(inbox.get(a.id), 'camview').at(-1)!;
  assert.equal(view.on, true); assert.equal(view.feeds.length, 5);
  assert.ok(of(inbox.get(b.id), 'camlight').at(-1)?.on, 'herkes kirmizi isigi gorur');
  // bir kameranin onune oyuncu koy: kameranin gordugu listede, cok uzaktaki degil
  const cam = CAMERAS[0]; c.x = cam.x; c.y = cam.y + 5;
  const feeds = room.camFeeds(a); const f0 = feeds.find(f => f.id === cam.id)!;
  assert.ok(f0.players.some(p => p.id === c.id), 'kameranin onundeki gorunur');
  assert.ok(!f0.players.some(p => p.id === b.id), 'uzaktaki gorunmez');
  assert.ok(CAM_VIEW_R > 400);
  // ceset
  room.bodies.push({ id: c.id, x: cam.x, y: cam.y + 5, bone: true });
  assert.ok(room.camFeeds(a).find(f => f.id === cam.id)!.bodies.some(x => x.id === c.id));
  // kapat
  assert.equal(room.camera(a, false), null);
  assert.equal(of(inbox.get(a.id), 'camview').at(-1)!.on, false);
  assert.equal(of(inbox.get(b.id), 'camlight').at(-1)!.on, false, 'isik soner');
  // ventte olmaz
  atConsole(a); a.vent = 3; assert.ok(room.camera(a, true), 'ventte olmaz'); a.vent = -1;
  assert.equal(room.camera(a, true), null); room.camera(a, false);
  room.destroy();
});

test('kameralar: Iletisim sabotaji, toplanti, uzaklasma ve oyun sonu izlemeyi keser; Iletisimde acilmaz', () => {
  const { room, ps, inbox } = mkRoom(5);
  const [a, b, c, d] = ps; const imp = d; imp.role = 'rooster'; imp.kind = 'rooster';
  atConsole(a); atConsole(b); assert.equal(room.camera(a, true), null); assert.equal(room.camera(b, true), null);
  // uzaklasan keser
  b.x = 4800; b.y = 2650; room.step(false);
  assert.ok(!room.camViewers.has(b.id) && of(inbox.get(b.id), 'camview').at(-1)!.on === false);
  assert.ok(room.camViewers.has(a.id));
  // iletisim sabotaji
  assert.equal(room.sabotage(imp, 'comms', undefined), null);
  assert.ok(!room.camViewers.has(a.id)); assert.equal(of(inbox.get(a.id), 'camview').at(-1)!.why, 'comms');
  assert.ok(room.camera(a, true), 'iletisim kesikken acilmaz');
  room.sab = null;
  // toplanti
  assert.equal(room.camera(a, true), null); room.startMeeting(c, -1);
  assert.ok(!room.camViewers.has(a.id)); assert.equal(of(inbox.get(a.id), 'camview').at(-1)!.why, 'meeting');
  assert.equal(of(inbox.get(c.id), 'camlight').at(-1)!.on, false);
  // toplanti suresince acilmaz
  assert.ok(room.camera(a, true));
  room.destroy();
});

test('kameralar: istemci baglantisi (dugme, Esc, overlay, kirmizi isik), protokol ve TR/EN metinleri', () => {
  const main = readFileSync('src/client/main.ts', 'utf8');
  const need = ["{ t: 'cam', on: true }", "{ t: 'cam', on: false }", "case 'camview'", "case 'camlight'", 'drawCamOverlay', 'camConsoleOf(PM())', "e.code === 'KeyC'", 'if (st.cam.open) closeCams()', 'st.cam.light'];
  for (const s of need) assert.ok(main.includes(s) || readFileSync('src/client/main.ts', 'utf8').includes(s), 'main.ts: ' + s);
  assert.ok(readFileSync('src/server/dispatch.ts', 'utf8').includes("case 'cam'"));
  for (const k of ['cam.btn', 'cam.title', 'cam.nosignal', 'cam.close', 'cam.commsDown', 'cam.meeting', ...CAMERAS.map(c => 'cam.' + c.id)]) { assert.ok(TR[k], 'TR ' + k); assert.ok(EN[k], 'EN ' + k); }
});

test('sabotaj alarmi: tum sabotaj suresince DONGUDE calar ve her cikista durur (2 sn kesilme duzeltmesi)', () => {
  const snd = readFileSync('src/client/sound.ts', 'utf8'), main = readFileSync('src/client/main.ts', 'utf8');
  for (const s of ['export function startLoop', 'export function stopLoop', 'export function stopAllLoops', '.loop = true']) assert.ok(snd.includes(s), 'sound.ts: ' + s);
  assert.ok(!main.includes("sfx('sabotage_alarm')"), 'tek seferlik sfx kalmadi');
  assert.ok(main.includes("startLoop('sabotage_alarm')") && main.includes("stopLoop('sabotage_alarm')"));
  // cikis yollari: toplanti/faz, eject, oyun sonu, menu
  assert.ok(/case 'phase':[^\n]*syncAlarm\(\)/.test(main), 'faz degisiminde syncAlarm');
  assert.ok(/case 'end': [^\n]*stopAllLoops\(\)/.test(main), 'oyun sonunda durur');
  assert.ok(/s === 'menu'\) stopAllLoops\(\)/.test(main), 'menude (ayrilinca) durur');
  assert.ok(/syncAlarm\(\);\s*\n?\s*\/\/|hits = \[\];\s*syncAlarm\(\)/.test(main) || main.split('syncAlarm()').length > 4, 'her karede senkron');
});
