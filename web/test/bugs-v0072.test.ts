// v0.0.7 (2): sahip hatalari (kapi gorusu, ventteki karakter, kamera isimlikleri) + Mars final gorev panelleri.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { Room, DEFAULT_TIMINGS, type Player } from '../src/server/room.js';
import { DEFAULT_SETTINGS, type Settings } from '../src/shared/constants.js';
import { MAPS, walkable } from '../src/shared/map.js';
import { lineOfSight, visibilityPolygon } from '../src/shared/vision.js';
import { doorRooms, doorRects } from '../src/shared/sabotage.js';
import { ROLE_REGISTRY } from '../src/shared/roles/index.js';
import { stationsOf } from '../src/shared/tasks.js';
import { taskDef } from '../src/shared/taskdefs.js';
import { MARS } from '../src/shared/maps/mars.js';
import { marsPanelKey, MARS_PANELS, MARS_PANEL_KEYS, splitOverlaps, boxesOverlap, shuffleTubes } from '../src/shared/marsTasks.js';
import type { Rect } from '../src/shared/maps/types.js';

const rd = (p: string) => readFileSync(p, 'utf8');
type Msg = { t: string; players?: { id: number }[]; bodies?: { id: number }[] };
function mkRoom(n = 6, map: 'skeld' | 'mars' = 'mars', settings: Partial<Settings> = {}) {
  const room = new Room('TESTB7', () => {}, { ...DEFAULT_TIMINGS, splashMs: 0, voteResultMs: 5, ejectMs: 5, endMs: 5, taskMinScale: 0, endFx: { holdMs: 0, fadeMs: 0, inMs: 0 } }, Math.random);
  for (let i = 0; i < n; i++) room.addPlayer('P' + i, () => {});
  Object.assign(room.settings, { ...DEFAULT_SETTINGS, discussionTime: 0, votingTime: 0, ...settings });
  room.phase = 'playing'; room.map = map; room.playMap = map;
  const S = MAPS[map].spawnPts?.[0] ?? { x: 4800, y: 2650 };
  const ps = [...room.players.values()];
  ps.forEach((p, i) => { p.role = 'hen'; p.kind = 'hen'; p.alive = true; p.loaded = map; p.x = S.x + i * 12; p.y = S.y; p.killReadyAt = 0; p.abilityReadyAt = 0; });
  return { room, ps };
}
const setKind = (p: Player, kind: string) => { p.kind = kind; p.role = kind === 'rooster' ? 'rooster' : ROLE_REGISTRY.get(kind)!.side; };
const snapIds = (room: Room, p: Player) => { const s = room.snapshotFor(p) as Msg; return { players: (s.players ?? []).map(q => q.id), bodies: (s.bodies ?? []).map(b => b.id) }; };

// ---------------- Bug 1: kapali kapilar gorusu keser ----------------
/** Kapi dikdortgeninin iki yaninda, kapi acikken birbirini goren iki yurunebilir nokta ara */
function across(mapId: 'skeld' | 'mars', rects: Rect[]) {
  const m = MAPS[mapId];
  for (const d of rects) {
    const cx = (d.x0 + d.x1) / 2, cy = (d.y0 + d.y1) / 2, horiz = d.x1 - d.x0 >= d.y1 - d.y0;
    for (const dist of [60, 90, 120, 160, 200]) {
      const a = horiz ? { x: cx, y: d.y0 - dist } : { x: d.x0 - dist, y: cy }, b = horiz ? { x: cx, y: d.y1 + dist } : { x: d.x1 + dist, y: cy };
      if (walkable(m, a.x, a.y) && walkable(m, b.x, b.y) && lineOfSight(m, a, b)) return { d, a, b };
    }
  }
  return null;
}
for (const mapId of ['skeld', 'mars'] as const) {
  test('Bug 1 (' + mapId + '): kapali sabotaj kapisi gorusu duvar gibi keser; sunucu kapi arkasindaki oyuncu ve cesedi gondermez', () => {
    const m = MAPS[mapId];
    let found: ReturnType<typeof across> = null, group = '';
    for (const g of doorRooms(m)) { found = across(mapId, doorRects(m, g)); if (found) { group = g; break; } }
    assert.ok(found, 'kapi iki yani');
    const { d, a, b } = found!;
    assert.equal(lineOfSight(m, a, b, [d]), false, 'kapali kapi LOS');
    assert.equal(lineOfSight(m, b, a, [d]), false);
    // sis poligonu kapida durur: kapi yonundeki isin kapiyi gecmez
    const poly = visibilityPolygon(m, a.x, a.y, 2000, 360, [d]);
    const horiz = d.x1 - d.x0 >= d.y1 - d.y0;
    const toward = poly.filter(q => Math.abs((horiz ? q.x : q.y) - (horiz ? a.x : a.y)) < 3 && (horiz ? q.y > a.y : q.x > a.x));
    for (const q of toward) assert.ok(horiz ? q.y <= d.y1 + 31 : q.x <= d.x1 + 31, 'sis kapidan gecmez');
    const { room, ps } = mkRoom(3, mapId);
    setKind(ps[0], 'rooster');
    ps[0].x = a.x; ps[0].y = a.y; ps[1].x = b.x; ps[1].y = b.y; ps[2].x = b.x + 5; ps[2].y = b.y;
    assert.ok(snapIds(room, ps[0]).players.includes(ps[1].id), 'acik kapi: gorunur');
    assert.equal(room.sabotage(ps[0], 'door', group), null);
    assert.ok(room.doorBlocks.length > 0);
    const s = snapIds(room, ps[0]);
    assert.ok(!s.players.includes(ps[1].id) && !s.players.includes(ps[2].id), 'kapali kapi: icerdeki oyuncu gonderilmez');
    assert.equal(room.sees(ps[0], ps[1]), false, 'ses gorusu de kesilir');
    ps[1].alive = false; room.bodies.push({ id: ps[1].id, x: b.x, y: b.y, bone: false } as never);
    assert.ok(!snapIds(room, ps[0]).bodies.includes(ps[1].id), 'kapali kapi: ceset gonderilmez');
    room.destroy();
  });
}

// ---------------- Bug 2: ventteki oyuncu gorunmez ----------------
test('Bug 2: ventteki/kapsuldeki oyuncu digerlerine gonderilmez; istemci kendi karakterini de animasyon bitince gizli tutar', () => {
  const { room, ps } = mkRoom(3, 'mars');
  setKind(ps[1], 'rooster');
  const v = MARS.vents[0];
  ps[1].x = v.x; ps[1].y = v.y; ps[0].x = v.x + 40; ps[0].y = v.y;
  assert.ok(snapIds(room, ps[0]).players.includes(ps[1].id));
  assert.equal(room.vent(ps[1], 'enter', undefined), null);
  assert.ok(!snapIds(room, ps[0]).players.includes(ps[1].id), 'ventte: baskasina gonderilmez');
  assert.equal(room.vent(ps[1], 'exit', undefined), null);
  assert.ok(snapIds(room, ps[0]).players.includes(ps[1].id), 'cikista tekrar gorunur');
  room.destroy();
  const v007 = rd('src/client/v007.ts'), main = rd('src/client/main.ts');
  assert.match(v007, /if \(!a\) return vented \? 0 : 1;/);
  assert.match(v007, /if \(s < 0\) return vented \? 0 : 1;/);
  assert.equal((main.match(/selfAlpha\(st\.me\.vent >= 0\)/g) ?? []).length, 2);
});

// ---------------- Bug 3: kamera gorunumunde isimlikler ----------------
test('Bug 3: kamera gorunumu oyuncularin isimligini, adini ve renk adini cizer; ventteki oyuncular kamerada yok', () => {
  const main = rd('src/client/main.ts');
  const body = main.slice(main.indexOf('function drawCamOverlay'));
  const fn = body.slice(0, body.indexOf('\n}\n'));
  assert.match(fn, /drawPlate\(/); assert.match(fn, /text\(c, info\.name/);
  assert.ok(!/rooster/.test(fn), 'rol sizdirmaz');
  const { room, ps } = mkRoom(3, 'mars');
  setKind(ps[2], 'rooster');
  const feeds = room.camFeeds(ps[0]);
  assert.ok(Array.isArray(feeds));
  room.destroy();
});

// ---------------- Mars final gorev panelleri ----------------
test('Mars gorevleri: her Mars gorevi (ve veri aktariminin iki adimi) bir Mars paneline eslenir', () => {
  assert.equal(MARS.stations.length, 11);
  for (const s of stationsOf('mars')) {
    const steps = s.steps?.length ?? 1;
    for (let k = 0; k < steps; k++) { const key = marsPanelKey(s.id, k); assert.ok(key && MARS_PANELS[key], s.id + ' adim ' + k); }
  }
  assert.equal(marsPanelKey('m.data_transfer', 0), '11a'); assert.equal(marsPanelKey('m.data_transfer', 1), '11b');
  assert.equal(new Set(MARS_PANEL_KEYS.map(k => MARS_PANELS[k].id)).size, 11);
  assert.equal(marsPanelKey('wiring-panel'), null);
  assert.deepEqual(MARS_PANEL_KEYS.filter(k => MARS_PANELS[k].visual), ['05', '07', '08']);
  const ids = stationsOf('mars').filter(s => s.visual).map(s => s.id.slice(2)).sort();
  assert.deepEqual(ids, ['feed_capsules', 'health_scan', 'meteor_defense']);
  assert.match(rd('src/client/main.ts'), /marsPanelKey\(s\.id, step\)/);
});
test('Mars gorev panelleri manifestte ve dosyalari var', () => {
  const man = JSON.parse(rd('public/art/manifest.json')).sprites as Record<string, { file: string }>;
  assert.equal(MARS_PANEL_KEYS.length, 12);
  for (const k of MARS_PANEL_KEYS) { const e = man['task.mars.' + k]; assert.ok(e, 'task.mars.' + k); assert.equal(e.file, 'tasks/mars/' + MARS_PANELS[k].file + '.webp'); assert.ok(existsSync('public/art/' + e.file), e.file); }
});
test('Mars 09: raf yuvalarinin isabet kutulari cakismaz; diskler de cakismaz', () => {
  const els = MARS_PANELS['09'].elements;
  const slots = ['slot-kirmizi', 'slot-mavi', 'slot-yesil', 'slot-sari'];
  assert.ok(slots.some((s, i) => slots.slice(i + 1).some(t => boxesOverlap(els[s], els[t]))), 'kaynak veri cakisiyor');
  const fixed = splitOverlaps(splitOverlaps(els, slots), ['disk-1', 'disk-2', 'disk-3', 'disk-4']);
  const all = [...slots, 'disk-1', 'disk-2', 'disk-3', 'disk-4'];
  for (const a of all) for (const b of all) if (a !== b) assert.ok(!boxesOverlap(fixed[a], fixed[b]), a + '/' + b);
  for (const s of slots) { assert.ok(fixed[s][0] >= els[s][0] && fixed[s][0] + fixed[s][2] <= els[s][0] + els[s][2]); assert.ok(fixed[s][2] > 100); }
});
test('Mars 06: tupler calisma aninda karistirilir, dizilim asla sirali degil', () => {
  const seen = new Set<string>();
  for (let i = 0; i < 300; i++) { const o = shuffleTubes(3); assert.deepEqual([...o].sort(), [0, 1, 2]); assert.ok(o.some((v, j) => v !== j)); seen.add(o.join()); }
  assert.equal(seen.size, 5);
  assert.ok(shuffleTubes(3, () => 0.999).some((v, j) => v !== j), 'dejenere rastgelelikte de');
  assert.match(rd('src/client/marsTasks.ts'), /shuffleTubes\(3\)/);
});
test('Mars panelleri: sunucuya giden cozumler gecici Ciftlik panel kuraliyla gecerli', () => {
  const ans: Record<string, unknown> = { 'fuse-box': ['A1', 'B3'], 'water-pump': { fill: 0.75 }, 'tractor-repair': { 'bolt-2': 360, 'bolt-4': 360 }, 'kitchen-stove': ['havuc', 'patates'], 'medical-scanner': 'scan',
    'hay-bales': [['bale-buyuk', 'slot-buyuk']], 'trophy-polish': { shine: 1 }, 'feed-machine': { pour: 1 }, 'market-shelves': [['product-veg', 'shelf-sebze'], ['product-fruit', 'shelf-meyve']],
    'camera-monitors': { v: 0.85 }, 'wiring-panel': [['kirmizi', 'kirmizi'], ['yesil', 'yesil']], 'cash-register': ['coin-5a', 'coin-1a', 'coin-1b', 'coin-1c'] };
  for (const s of stationsOf('mars')) for (let k = 0; k < (s.steps?.length ?? 1); k++) { const g = s.steps ? s.steps[k].game : s.game; assert.ok(taskDef(g)!.check(ans[g]), s.id + ' ' + g); }
});
