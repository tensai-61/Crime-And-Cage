// v0.0.7 (1) 4. Buyuk Guncelleme: Photographer, Assassin, Scout, Captain; Mars Arastirma Istasyonu; kapi/sabotaj kurallari; WC kabinleri;
// isinlanma dugmeleri + animasyonlar; surum.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { Room, DEFAULT_TIMINGS, type Player } from '../src/server/room.js';
import { tallyVotes, assignTasks } from '../src/server/logic.js';
import { DEFAULT_SETTINGS, SETTING_SPECS, validateSetting, roleOpt, EMERGENCY_DIST, type Settings } from '../src/shared/constants.js';
import { ROLE_REGISTRY, roleDef, roleInfoGroups } from '../src/shared/roles/index.js';
import { MAPS, walkable, spawnPoint, roomAt, moveWithCollision, gameMapOf } from '../src/shared/map.js';
import { MAP_REGISTRY } from '../src/shared/maps/index.js';
import { findPath } from '../src/shared/botpath.js';
import { stationsOf, taskPoints, taskGame, stationById } from '../src/shared/tasks.js';
import { taskDef } from '../src/shared/taskdefs.js';
import { camerasOf, camConsoleOf } from '../src/shared/cameras.js';
import { sabKinds, sabFix, sabCrit, doorRooms, doorRects, canCloseDoor, canStartSab, DOOR_RULES } from '../src/shared/sabotage.js';
import { PHOTO_MAX_CHARS, ASSASSIN_GOAL, WS_MAX_PAYLOAD, WS_SMALL_MSG } from '../src/shared/v007.js';
import { TR } from '../src/shared/i18n/tr.js';
import { EN } from '../src/shared/i18n/en.js';
import { NOTES, VERSION } from '../src/shared/version.js';

type Msg = { t: string; [k: string]: any };
const rd = (p: string) => readFileSync(p, 'utf8');
const M = MAPS.mars;
function mkRoom(n = 6, map: 'skeld' | 'mars' = 'mars', settings: Partial<Settings> = {}) {
  const room = new Room('TEST07', () => {}, { ...DEFAULT_TIMINGS, splashMs: 0, voteResultMs: 5, ejectMs: 5, endMs: 5, taskMinScale: 0, endFx: { holdMs: 0, fadeMs: 0, inMs: 0 } }, Math.random);
  const inbox = new Map<number, Msg[]>();
  for (let i = 0; i < n; i++) { const box: Msg[] = []; const r = room.addPlayer('P' + i, m => { box.push(m as Msg); }); if (r.ok) inbox.set(r.player.id, box); }
  Object.assign(room.settings, { discussionTime: 0, votingTime: 0, ...settings });
  room.phase = 'playing'; room.map = map; room.playMap = map;
  const S = map === 'mars' ? M.spawnPts![0] : { x: 4800, y: 2650 };
  const ps = [...room.players.values()];
  ps.forEach((p, i) => { p.role = 'hen'; p.kind = 'hen'; p.alive = true; p.loaded = map; p.x = S.x + i * 12; p.y = S.y; p.killReadyAt = 0; p.abilityReadyAt = 0; p.rkills = 0; });
  return { room, ps, inbox };
}
const setKind = (p: Player, kind: string) => { p.kind = kind; p.role = kind === 'rooster' ? 'rooster' : ROLE_REGISTRY.get(kind)!.side; };
const of = (box: Msg[] | undefined, t: string) => (box ?? []).filter(m => m.t === t);
const lastMe = (box: Msg[] | undefined) => of(box, 'me').at(-1)!;
const reach = (a: { x: number; y: number }, b: { x: number; y: number }) => { const p = findPath(M, a, b); return p.length > 0 && Math.hypot(p.at(-1)!.x - b.x, p.at(-1)!.y - b.y) < 60; };
const S0 = () => M.spawnPts![0];

// ---------------- surum ----------------
test('surum 0.0.7 (2): notlar TR/EN esit, 0.0.6 notlari korunur, paketler ve menu etiketi', () => {
  { const n = NOTES.find(x => x.version === '0.0.7' && x.part === 2)!; assert.ok(n); assert.equal(n.tr.length, n.en.length); } // v0.0.8 (1): NOTES[0] artik 0.0.8 (1)
  assert.equal(VERSION, '0.1.1'); assert.equal(NOTES[0].version, '0.1.1'); assert.equal(NOTES[0].part, 1); assert.ok(NOTES.some(x => x.version === '0.0.7' && x.part === 1)); assert.equal(NOTES[0].tr.length, NOTES[0].en.length);
  for (const n of [1, 2, 3]) assert.ok(NOTES.some(x => x.version === '0.0.6' && x.part === n));
  assert.equal(JSON.parse(rd('package.json')).version, '0.1.1'); assert.equal(JSON.parse(rd('desktop/package.json')).version, '0.1.1');
  assert.match(rd('index.html'), /id="mVer">v0\.1\.1 \(1\)</);
});

// ---------------- roller: katalog ----------------
test('katalog: Photographer/Scout/Captain tavuk, Assassin civciv; ayarlar, TR/EN, Rol Bilgisi, ikonlar', () => {
  assert.equal(roleDef('photographer').side, 'hen'); assert.equal(roleDef('scout').side, 'hen'); assert.equal(roleDef('captain').side, 'hen'); assert.equal(roleDef('assassin').side, 'chick');
  assert.equal(roleDef('captain').passive, true); assert.ok(roleDef('photographer').ability && roleDef('scout').ability && roleDef('assassin').ability);
  assert.deepEqual((SETTING_SPECS.rs_photographer_quota as any).values, [1, 2, 3]);
  assert.deepEqual((SETTING_SPECS.rs_scout_dur as any).values, [10, 15, 30, 45]); assert.deepEqual((SETTING_SPECS.rs_scout_cd as any).values, [5, 10, 15, 30]);
  assert.deepEqual((SETTING_SPECS.rs_captain_votes as any).values, [2, 3, 4]);
  for (const id of ['photographer', 'scout', 'captain', 'assassin']) {
    assert.ok(('rc_' + id) in SETTING_SPECS && ('rp_' + id) in SETTING_SPECS, id);
    for (const k of ['role.' + id + '.name', 'role.' + id + '.desc']) assert.ok(TR[k] && EN[k], k);
  }
  for (const k of ['rs.photographer.quota', 'rs.scout.dur', 'rs.scout.cd', 'rs.captain.votes', 'map.skeld', 'map.mars', 'map.cargo', 'win.sabToxin', 'tp.btn', 'stall.open', 'stall.close']) assert.ok(TR[k] && EN[k], k);
  const g = Object.fromEntries(roleInfoGroups()); for (const id of ['photographer', 'scout', 'captain']) assert.ok(g.hen.includes(id)); assert.ok(g.chick.includes('assassin'));
  const man = JSON.parse(rd('public/art/manifest.json')).sprites;
  for (const id of ['photographer', 'scout', 'assassin', 'captain']) { assert.ok(man['icon.role.' + id], id); assert.ok(existsSync('public/art/' + man['icon.role.' + id].file)); }
});

// ---------------- Captain ----------------
test('Captain: oyu 2/3/4 sayilir (tallyVotes agirligi ve toplantida)', () => {
  const v = new Map([[1, 9], [2, 8], [3, 8]]);
  assert.equal(tallyVotes(v).ejected, 8);
  assert.equal(tallyVotes(v, new Map([[1, 3]])).ejected, 9);
  assert.equal(tallyVotes(v, new Map([[1, 2]])).tie, true);
  const { room, ps } = mkRoom(5, 'mars', { rs_captain_votes: 1 } as any);
  setKind(ps[0], 'captain'); room.startMeeting(ps[1], -1);
  room.meeting!.stage = 'voting';
  room.vote(ps[0], ps[4].id); room.vote(ps[1], ps[3].id); room.vote(ps[2], ps[3].id); room.vote(ps[3], -1); room.vote(ps[4], -1);
  const t = room.meeting?.tally ?? [];
  const four = t.find(x => x.target === ps[4].id)!; assert.equal(four.count, 3); assert.deepEqual(four.voters, [ps[0].id, ps[0].id, ps[0].id]);
  assert.equal(roleOpt(room.settings, 'captain', 'votes'), 3);
  room.destroy();
});

// ---------------- Assassin ----------------
test('Assassin: hedef atanir (kendisi/Assassin degil), yanlis hedef = Assassin olur', () => {
  const { room, ps, inbox } = mkRoom(6); setKind(ps[0], 'assassin'); setKind(ps[5], 'rooster');
  room.assignAssassinTarget(ps[0]);
  const tg = room.assassinT.get(ps[0].id)!; assert.ok(tg > 0 && tg !== ps[0].id);
  assert.equal(lastMe(inbox.get(ps[0].id)).atarget, tg);
  const wrong = ps.find(p => p.id !== tg && p !== ps[0])!; wrong.x = ps[0].x + 20; wrong.y = ps[0].y;
  assert.equal(room.ability(ps[0], wrong.id), null);
  assert.equal(ps[0].alive, false); assert.equal(wrong.alive, true);
  room.destroy();
});
test('Assassin: dogru hedef (horoz da olur), bekleme yok, tur basina 1 kill; ayni turda 2. deneme = Assassin olur', () => {
  const { room, ps } = mkRoom(7); setKind(ps[0], 'assassin'); setKind(ps[6], 'rooster'); setKind(ps[5], 'rooster');
  room.assassinT.set(ps[0].id, ps[6].id);
  ps[6].x = ps[0].x + 15;
  assert.equal(room.ability(ps[0], ps[6].id), null);
  assert.equal(ps[6].alive, false); assert.equal(ps[0].count, 1); assert.equal(ps[0].rkills, 1);
  const nt = room.assassinT.get(ps[0].id)!; assert.ok(nt !== ps[6].id && room.players.get(nt)!.alive, 'yeni hedef');
  assert.ok(ps[0].abilityReadyAt <= Date.now(), 'kill bekleme suresi yok');
  const t2 = room.players.get(nt)!; t2.x = ps[0].x + 15; t2.y = ps[0].y;
  assert.equal(room.ability(ps[0], t2.id), null);
  assert.equal(ps[0].alive, false); assert.equal(t2.alive, true);
  room.destroy();
});
test('Assassin: toplanti tur hakkini yeniler; 3 dogru kill = civciv kazanir; hedef olunce/kopunca yeni hedef', () => {
  const { room, ps, inbox } = mkRoom(9); setKind(ps[0], 'assassin'); setKind(ps[8], 'rooster'); setKind(ps[7], 'rooster');
  // deterministik: horozlar olurse oyun erken biter
  const hen = () => ps.slice(1, 7).find(p => p.alive && p.connected)!;
  const killOne = () => { if (room.players.get(room.assassinT.get(ps[0].id)!)?.kind === 'rooster') room.assassinT.set(ps[0].id, hen().id); const id = room.assassinT.get(ps[0].id)!; const t = room.players.get(id)!; t.x = ps[0].x + 10; t.y = ps[0].y; assert.equal(room.ability(ps[0], id), null); assert.equal(t.alive, false, 'hedef oldu'); };
  room.assignAssassinTarget(ps[0]);
  killOne(); room.startMeeting(ps[1], -1); assert.equal(ps[0].rkills, 0, 'toplanti tur hakkini sifirlar');
  room.phase = 'playing'; room.meeting = null;
  room.assassinT.set(ps[0].id, hen().id); const cur = room.players.get(room.assassinT.get(ps[0].id)!)!; room.killPlayer(cur, 'kill', ps[8].id); room.step(false);
  assert.ok(room.players.get(room.assassinT.get(ps[0].id)!)!.alive, 'olen hedefin yerine yenisi');
  const c2 = room.players.get(room.assassinT.get(ps[0].id)!)!; c2.connected = false; room.step(false);
  assert.notEqual(room.assassinT.get(ps[0].id), c2.id); c2.connected = true;
  killOne(); ps[0].rkills = 0; killOne();
  assert.equal(ps[0].count, ASSASSIN_GOAL); assert.equal(room.phase, 'ended');
  const end = of(inbox.get(ps[0].id), 'end').at(-1)!; assert.equal(end.winner, 'chick'); assert.deepEqual(end.winners, [ps[0].id]);
  room.destroy();
});

// ---------------- Scout ----------------
test('Scout: fark ettirmeden takip, sure + bekleme ayarli; izler yalniz Scouta; siyah -> kirmizi (kill) -> gri (vent)', () => {
  const { room, ps, inbox } = mkRoom(5, 'mars', { rs_scout_dur: 0, rs_scout_cd: 0 } as any);
  setKind(ps[0], 'scout'); setKind(ps[1], 'rooster');
  const before = (inbox.get(ps[1].id) ?? []).length;
  const t0 = Date.now(); assert.equal(room.ability(ps[0], ps[1].id), null);
  assert.ok(Math.abs(ps[0].abilityReadyAt - (t0 + 15000)) < 200, 'bekleme takip bitince baslar (10+5 sn)');
  assert.equal((inbox.get(ps[1].id) ?? []).slice(before).filter(m => m.t === 'prints' || m.t === 'notice').length, 0, 'hedef bilmez');
  assert.ok(lastMe(inbox.get(ps[0].id)).trackMs > 9000);
  const step = (dx: number) => { ps[1].x += dx; room.step(false); };
  step(60); let pr = of(inbox.get(ps[0].id), 'prints').at(-1)!; assert.equal(pr.mode, 'black');
  room.killPlayer(ps[2], 'kill', ps[1].id); step(60); pr = of(inbox.get(ps[0].id), 'prints').at(-1)!; assert.equal(pr.mode, 'red');
  room.leaveVent(ps[1]); step(60); pr = of(inbox.get(ps[0].id), 'prints').at(-1)!; assert.equal(pr.mode, 'grey');
  for (const p of ps.slice(2)) assert.equal(of(inbox.get(p.id), 'prints').length, 0, 'baskasi izleri gormez');
  room.tracks.get(ps[0].id)!.until = Date.now() - 1; room.step(false); assert.equal(room.tracks.has(ps[0].id), false, 'sure bitince takip biter');
  assert.equal(room.ability(ps[0], ps[1].id)?.ok, false, 'bekleme suresi');
  room.destroy();
});
test('Scout: Ninja izleri HER ZAMAN siyah (kill ve vent sonrasi da)', () => {
  const { room, ps, inbox } = mkRoom(5); setKind(ps[0], 'scout'); setKind(ps[1], 'ninja');
  assert.equal(room.ability(ps[0], ps[1].id), null);
  room.killPlayer(ps[3], 'kill', ps[1].id); room.leaveVent(ps[1]);
  ps[1].x += 80; room.step(false);
  assert.equal(of(inbox.get(ps[0].id), 'prints').at(-1)!.mode, 'black');
  room.destroy();
});

// ---------------- Photographer ----------------
const JPG = 'data:image/jpeg;base64,' + 'A'.repeat(2000);
test('Photographer: kucuk JPEG/WebP data URL, kota 1/2/3, gecersiz/buyuk reddedilir, Iletisimde kapali', () => {
  const { room, ps } = mkRoom(4, 'mars', { rs_photographer_quota: 1 } as any); setKind(ps[0], 'photographer');
  assert.equal(room.photo(ps[0], 'data:image/png;base64,AAAA')?.ok, false);
  assert.equal(room.photo(ps[0], 'data:image/jpeg;base64,' + 'A'.repeat(PHOTO_MAX_CHARS))?.ok, false);
  assert.equal(room.photo(ps[0], 'data:image/jpeg;base64,<script>')?.ok, false);
  assert.equal(room.photo(ps[1], JPG)?.ok, false, 'Photographer olmayan');
  assert.equal(room.photo(ps[0], JPG), null); ps[0].photoAt = 0;
  assert.equal(room.photo(ps[0], 'data:image/webp;base64,' + 'B'.repeat(800)), null); ps[0].photoAt = 0;
  assert.equal(room.photo(ps[0], JPG)?.ok, false, 'kota doldu');
  assert.equal(room.photos.get(ps[0].id)!.length, 2);
  const r2 = mkRoom(3); setKind(r2.ps[0], 'photographer'); r2.room.sab = { kind: 'comms', endsAt: 0, fixed: new Set() };
  assert.equal(r2.room.photo(r2.ps[0], JPG)?.ok, false, 'Iletisim sabotaji');
  room.destroy(); r2.room.destroy();
});
test('Photographer: yalniz toplantida sohbete paylasir (herkese chatPhoto), her fotograf bir kez', () => {
  const { room, ps, inbox } = mkRoom(4); setKind(ps[0], 'photographer');
  assert.equal(room.photo(ps[0], JPG), null);
  assert.equal(room.photoShare(ps[0], 0)?.ok, false, 'oyunda paylasilmaz');
  room.startMeeting(ps[1], -1);
  assert.equal(room.photoShare(ps[0], 0), null);
  for (const p of ps) assert.equal(of(inbox.get(p.id), 'chatPhoto').at(-1)?.data, JPG);
  assert.equal(room.photoShare(ps[0], 0)?.ok, false, 'ikinci kez yok'); assert.equal(room.photoShare(ps[0], 5)?.ok, false);
  assert.deepEqual(lastMe(inbox.get(ps[0].id)).photoShared, [true]);
  room.destroy();
});
test('WebSocket: fotograf icin buyuk yuk, digerleri 2048 bayt siniri; istemci kucultur', () => {
  assert.ok(WS_MAX_PAYLOAD >= PHOTO_MAX_CHARS + 64 && WS_SMALL_MSG === 2048);
  const sv = rd('src/server/server.ts'); assert.match(sv, /maxPayload: WS_MAX_PAYLOAD/); assert.ok(sv.includes("n > WS_SMALL_MSG && !((m as { t: string }).t === 'photo'") && sv.includes("ws.close(1009, 'too big')"), 'buyuk foto-disi paket baglantiyi kapatir (B2: parse sonrasi kontrol)'); assert.ok(!sv.includes('startsWith(\'{"t":"photo"\')'), 'ham metin oneki ile kontrol yok');
  const v7 = rd('src/client/v007.ts'); assert.ok(v7.includes("toDataURL('image/webp'")); assert.ok(v7.includes('PHOTO_MAX_CHARS'));
  const dp = rd('src/server/dispatch.ts'); for (const k of ["case 'photo'", "case 'photoShare'", "case 'stall'"]) assert.ok(dp.includes(k), k);
});

// ---------------- Mars haritasi ----------------
test('Mars: kayitli, 24 px izgara, 10 oda, Yasam Ussu ortada (dogus + acil dugme), lobi secici', () => {
  assert.ok(MAP_REGISTRY.has('mars')); assert.equal(M.grid!.cell, 24); assert.equal(M.rooms.length, 10); assert.equal(M.teleport, true);
  for (const n of ['Kamera Odası', 'Mutfak', 'Revir', 'Havuzlar', 'WC', 'Labaratuvar', 'Oyun Odası', 'Yem Deposu', 'Kütüphane', 'Yaşam Üssü']) assert.ok(M.rooms.some(r => r.name === n), n);
  assert.equal(roomAt(M, M.spawn.x, M.spawn.y)?.name, 'Yaşam Üssü');
  const btn = M.obstacles[0]; assert.equal(roomAt(M, btn.x, btn.y)?.name, 'Yaşam Üssü');
  for (let n = 1; n <= 15; n++) for (let i = 0; i < n; i++) { const p = spawnPoint('mars', i, n); assert.ok(walkable(M, p.x, p.y), n + '/' + i); assert.equal(roomAt(M, p.x, p.y)?.name, 'Yaşam Üssü'); }
  assert.ok(M.spawnPts!.some(p => Math.hypot(p.x - btn.x, p.y - btn.y) <= EMERGENCY_DIST), 'acil dugmeye yetisilir');
  assert.equal(validateSetting('gameMap', 1), 1); assert.equal(validateSetting('gameMap', 2), 2); assert.equal(validateSetting('gameMap', 3), null); assert.equal(DEFAULT_SETTINGS.gameMap, 0);
  assert.equal(gameMapOf(1), 'mars'); assert.equal(gameMapOf(2), 'cargo'); assert.equal(gameMapOf(0), 'skeld');
  assert.ok(TR['task.m.data_transfer'] && EN['task.m.data_transfer']);
});
test('Mars: gorev noktalari, sabotaj onarimlari, konsol ve kapsuller dogustan ulasilir; her odaya gidilir', () => {
  for (const s of M.stations) for (let k = 0; k < (s.steps?.length ?? 1); k++) for (const q of taskPoints(s, k)) { assert.ok(walkable(M, q.x, q.y), s.id); assert.ok(reach(S0(), q), 'gorev ' + s.id); }
  for (const k of sabKinds(M)) for (const f of sabFix(M, k)) assert.ok(reach(S0(), f), 'onarim ' + f.id);
  assert.ok(reach(S0(), camConsoleOf(M)), 'kamera konsolu');
  for (const v of M.vents) { assert.ok(walkable(M, v.x, v.y), 'kapsul ' + v.id); assert.ok(reach(S0(), v), 'kapsul ' + v.id); }
  const pts = [...M.stations.flatMap(s => taskPoints(s, 0)), ...M.vents, ...sabKinds(M).flatMap(k => sabFix(M, k)), camConsoleOf(M), ...M.stalls!];
  for (const r of M.rooms) assert.ok(pts.some(q => roomAt(M, q.x, q.y)?.name === r.name && reach(S0(), q)), 'oda ' + r.name);
});
test('Mars: 12 birbirine bagli isinlanma kapsulu; horoz isinlanir (enter -> move -> exit)', () => {
  assert.equal(M.vents.length, 12);
  for (const v of M.vents) assert.deepEqual([...v.links].sort((a, b) => a - b), M.vents.map(x => x.id).filter(id => id !== v.id));
  const { room, ps } = mkRoom(4); setKind(ps[0], 'rooster');
  ps[0].x = M.vents[0].x + 20; ps[0].y = M.vents[0].y;
  assert.equal(room.vent(ps[0], 'enter', undefined), null); assert.equal(ps[0].vent, 0);
  assert.equal(room.vent(ps[0], 'move', 11), null); assert.equal(ps[0].x, M.vents[11].x);
  assert.equal(room.vent(ps[0], 'exit', undefined), null); assert.equal(ps[0].vent, -1);
  room.destroy();
});
test('Mars: 4 tavan kamerasi, konsol kullanilir, kameralar goruntu yollar; zemin + tavan katmanlari', () => {
  const cams = camerasOf(M); assert.equal(cams.length, 4); for (const c of cams) assert.ok((c.r ?? 0) > 0);
  const C = camConsoleOf(M); assert.equal(roomAt(M, C.x, C.y)?.name, 'Kamera Odası');
  const { room, ps, inbox } = mkRoom(3); ps[0].x = C.x; ps[0].y = C.y;
  assert.equal(room.camera(ps[0], true), null); assert.equal(of(inbox.get(ps[0].id), 'camview').at(-1)!.feeds.length, 4);
  assert.ok(M.props.some(p => p.layer === 'overhead'), 'tavan katmani'); assert.ok(M.props.some(p => p.layer === 'floor'), 'zemin katmani');
  room.destroy();
});
test('Mars: 4 sabotaj (Depo Yangini 40, Oksijen 40 / 4 salter, Toksin 30 / fiskiye, Iletisim olumcul degil); toksin kaybettirir, onarim', () => {
  assert.deepEqual(sabKinds(M), ['reactor', 'o2', 'toxin', 'comms']);
  assert.equal(sabCrit(M, 'reactor'), 40000); assert.equal(sabCrit(M, 'o2'), 40000); assert.equal(sabCrit(M, 'toxin'), 30000); assert.equal(sabCrit(M, 'comms'), 0);
  assert.deepEqual(['reactor', 'o2', 'toxin', 'comms'].map(k => sabFix(M, k as any).length), [2, 4, 1, 1]);
  assert.deepEqual(sabFix(M, 'reactor').map(f => roomAt(M, f.x, f.y)?.name).sort(), ['Mutfak', 'Yem Deposu']);
  assert.equal(roomAt(M, sabFix(M, 'toxin')[0].x, sabFix(M, 'toxin')[0].y)?.name, 'Labaratuvar');
  assert.equal(roomAt(M, sabFix(M, 'comms')[0].x, sabFix(M, 'comms')[0].y)?.name, 'Kütüphane');
  assert.ok(sabFix(M, 'o2').every(f => roomAt(M, f.x, f.y)?.name === 'Yaşam Üssü'));
  const { room, ps, inbox } = mkRoom(4); setKind(ps[0], 'rooster'); room.sabReadyAt = 0;
  assert.equal(room.sabotage(ps[0], 'lights', undefined)?.ok, false, 'Marsta isik sabotaji yok');
  assert.equal(room.sabotage(ps[0], 'toxin', undefined), null); room.sab!.endsAt = Date.now() - 1; room.step(false);
  assert.equal(of(inbox.get(ps[1].id), 'end').at(-1)!.reason, 'win.sabToxin');
  const r2 = mkRoom(4); setKind(r2.ps[0], 'rooster'); r2.room.sabReadyAt = 0; assert.equal(r2.room.sabotage(r2.ps[0], 'o2', undefined), null);
  for (const f of sabFix(M, 'o2')) { r2.ps[1].x = f.x; r2.ps[1].y = f.y; assert.equal(r2.room.fix(r2.ps[1], f.id), null); }
  assert.equal(r2.room.sab, null);
  room.destroy(); r2.room.destroy();
});
test('Mars: 7 kapi grubu / 16 kapi (sprite acik/kapali), 2 WC kabini sabotaj kapisi degil; tum sprite ve karolar var', () => {
  assert.equal(doorRooms(M).length, 7); assert.equal(doorRooms(M).reduce((n, r) => n + doorRects(M, r).length, 0), 16);
  assert.equal(M.doorSprites!.length, 16); for (const d of M.doorSprites!) assert.ok(d.open && d.closed && doorRooms(M).includes(d.group));
  assert.equal(M.stalls!.length, 2); for (const s of M.stalls!) { assert.ok(!doorRooms(M).includes(s.id)); assert.equal(roomAt(M, s.x, s.y)?.name, 'WC'); }
  const man = JSON.parse(rd('public/art/manifest.json')).sprites;
  for (const s of [...M.props.map(p => p.s), ...M.doorSprites!.flatMap(d => [d.open, d.closed]), ...M.stalls!.flatMap(s => [s.open, s.closed])]) { assert.ok(man[s], s); assert.ok(existsSync('public/art/' + man[s].file), s); }
  const tj = JSON.parse(rd('public/art/map-mars/tiles.json')); assert.ok(tj.drawHint !== undefined); assert.ok(tj.tiles.length >= 12);
  for (const t of tj.tiles) assert.ok(existsSync('public/art/map-mars/hi/c' + t.c + '_r' + t.r + '.webp') && existsSync('public/art/map-mars/lo/c' + t.c + '_r' + t.r + '.webp'));
});
test('Mars: 11 gorev mevcut panellerle; 3 gorsel gorev aktif/pasif sprite; Veri Aktarimi iki adim (indir -> yukle)', () => {
  const st = stationsOf('mars'); assert.equal(st.length, 11);
  for (const s of st) for (let k = 0; k < (s.steps?.length ?? 1); k++) assert.ok(taskDef(taskGame(s, k).game), s.id + ' paneli');
  const vis = st.filter(s => s.visual); assert.equal(vis.length, 3);
  for (const s of vis) { const p = M.props.find(q => q.id === s.prop); assert.ok(p?.states?.active && p.states.idle, s.id); }
  const dt = stationById('m.data_transfer')!; assert.equal(dt.steps!.length, 2);
  const { room, ps } = mkRoom(3); ps[0].tasks = [{ id: dt.id, done: false }];
  const go = (k: number) => { const q = taskPoints(dt, k)[0]; ps[0].x = q.x; ps[0].y = q.y; assert.equal(room.taskStart(ps[0], dt.id), null); assert.equal(room.taskDone(ps[0], dt.id, taskDef(taskGame(dt, k).game)!.solve()), null); };
  go(0); assert.equal(ps[0].tasks[0].step, 1); assert.equal(ps[0].tasks[0].done, false);
  assert.equal(roomAt(M, taskPoints(dt, 1)[0].x, taskPoints(dt, 1)[0].y)?.name, 'Yaşam Üssü');
  go(1); assert.equal(ps[0].tasks[0].done, true);
  const a = assignTasks([1, 2, 3], 1, 1, 2, Math.random, st);
  const c1 = a.get(1)![0]; for (const id of [2, 3]) assert.equal(a.get(id)![0], c1); for (const l of a.values()) assert.equal(new Set(l).size, l.length);
  room.destroy();
});
test('Mars: gorsel gorev baslayinca herkese vtask (horoz sahte gorevi gostermez)', () => {
  const { room, ps, inbox } = mkRoom(3); const s = stationsOf('mars').find(x => x.visual)!;
  ps[0].tasks = [{ id: s.id, done: false }]; ps[0].x = s.x; ps[0].y = s.y; assert.equal(room.taskStart(ps[0], s.id), null);
  assert.deepEqual(of(inbox.get(ps[2].id), 'vtask').at(-1)!.on, [s.id]);
  setKind(ps[1], 'rooster'); ps[1].tasks = [{ id: s.id, done: false }]; ps[1].x = s.x; ps[1].y = s.y; room.vtasks.clear(); const n = of(inbox.get(ps[2].id), 'vtask').length;
  room.taskStart(ps[1], s.id); assert.equal(of(inbox.get(ps[2].id), 'vtask').length, n);
  room.destroy();
});
test('Mars: lobide secilince oyun Marsta yuklenir (loadMap mars, dogus Yasam Ussu, Mars gorevleri)', () => {
  const room = new Room('TESTMR', () => {}, { ...DEFAULT_TIMINGS, revealMs: 5 }, Math.random); const boxes: Msg[][] = [];
  for (let i = 0; i < 5; i++) { const b: Msg[] = []; boxes.push(b); room.addPlayer('Q' + i, m => b.push(m as Msg)); }
  room.settings.gameMap = 1; (room as any).beginLoading();
  assert.equal(room.playMap, 'mars'); assert.equal(boxes[0].find(m => m.t === 'loadMap')!.map, 'mars');
  for (const p of room.players.values()) room.markLoaded(p, 'mars');
  assert.equal(room.phase, 'reveal');
  for (const p of room.players.values()) { assert.equal(roomAt(M, p.x, p.y)?.name, 'Yaşam Üssü'); for (const t of p.tasks) assert.ok(t.id.startsWith('m.'), t.id); }
  assert.equal(room.summary().mapId, 'mars');
  room.destroy();
});

// ---------------- kapi / sabotaj kurallari (iki harita) ----------------
for (const map of ['skeld', 'mars'] as const) {
  test('kapi kurallari (' + map + '): ayni anda birden fazla grup; sabotaj surerken kapi yok; kapi kapaliyken sabotaj yok', () => {
    const { room, ps } = mkRoom(4, map); setKind(ps[0], 'rooster'); room.sabReadyAt = 0; room.doorReadyAt = 0;
    const [g1, g2] = doorRooms(MAPS[map]);
    assert.equal(room.sabotage(ps[0], 'door', g1), null); assert.equal(room.sabotage(ps[0], 'door', g2), null, 'ikinci grup ayni anda');
    assert.equal(room.doors.size, 2); assert.equal(room.sabotage(ps[0], 'door', g1)?.ok, false, 'kapali grup');
    const k = sabKinds(MAPS[map])[0];
    const f = room.sabotage(ps[0], k, undefined); assert.equal(f?.ok, false); assert.match(f!.message, /Kapılar kapalıyken/);
    for (const r of [...room.doors.keys()]) room.doors.set(r, Date.now() - 1); room.step(false); assert.equal(room.doors.size, 0);
    assert.equal(room.sabotage(ps[0], k, undefined), null, 'kapilar acilinca sabotaj');
    const g = room.sabotage(ps[0], 'door', doorRooms(MAPS[map])[2]); assert.equal(g?.ok, false); assert.match(g!.message, /Sabotaj sürerken/);
    room.destroy();
  });
}
test('kapi kurallari: saf fonksiyonlar + istemci paneli', () => {
  assert.deepEqual(DOOR_RULES, { multipleGroupsSimultaneously: true, doorsBlockedWhileSabotageActive: true, sabotageBlockedWhileAnyDoorClosed: true });
  assert.equal(canCloseDoor(true, [], 'a'), 'sab'); assert.equal(canCloseDoor(false, ['a'], 'a'), 'closed'); assert.equal(canCloseDoor(false, ['b'], 'a'), null);
  assert.equal(canStartSab(false, 1), 'doors'); assert.equal(canStartSab(true, 0), 'sab'); assert.equal(canStartSab(false, 0), null);
  const main = rd('src/client/main.ts'); assert.ok(main.includes('const ok = !st.sab.kind && cd <= 0 && !doorsClosed')); assert.ok(main.includes('st.sab.doors.includes(r) || !!st.sab.kind || cdLeft > 0'));
});

// ---------------- WC kabinleri ----------------
test('WC kabinleri: canli herkes Kullan ile ac/kapa, zamanlayici yok, kapaliyken gecilmez; olu/uzak olmaz; toplanti acar', () => {
  const { room, ps, inbox } = mkRoom(3); const s = M.stalls![0], r = s.rect;
  for (const p of ps) { p.x = S0().x; p.y = S0().y; }
  ps[0].x = s.x; ps[0].y = s.y;
  if (ps[0].x >= r.x0 - 4 && ps[0].x <= r.x1 + 4 && ps[0].y >= r.y0 - 4 && ps[0].y <= r.y1 + 4) { const vert = r.y1 - r.y0 > r.x1 - r.x0; if (vert) ps[0].x = r.x0 - 30; else ps[0].y = r.y1 + 30; }
  assert.ok(Math.hypot(ps[0].x - s.x, ps[0].y - s.y) <= s.r, 'kabin menzilinde');
  assert.equal(room.stall(ps[0], s.id), null); assert.ok(room.stalls.has(s.id));
  assert.ok(room.doorBlocks.some(b => b.x0 === r.x0 && b.y0 === r.y0), 'kapali kabin engeller');
  assert.deepEqual(of(inbox.get(ps[1].id), 'sab').at(-1)!.stalls, [s.id]);
  const cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2, vertical = r.y1 - r.y0 > r.x1 - r.x0;
  const from = vertical ? { x: r.x0 - 40, y: cy } : { x: cx, y: r.y0 - 40 }, d = vertical ? { x: 80, y: 0 } : { x: 0, y: 80 };
  const free = moveWithCollision(M, from.x, from.y, d.x, d.y, []), moved = moveWithCollision(M, from.x, from.y, d.x, d.y, room.doorBlocks);
  assert.ok(vertical ? free.x > r.x0 : free.y > r.y0, 'acikken gecilir');
  assert.ok(vertical ? moved.x < r.x0 : moved.y < r.y0, 'kapali kabinden gecilmez');
  room.step(false); assert.ok(room.stalls.has(s.id), 'zamanlayici yok');
  setKind(ps[2], 'rooster'); room.sabReadyAt = 0; room.doorReadyAt = 0; assert.equal(room.sabotage(ps[2], 'door', s.id)?.ok, false, 'sabotaj kapisi degil');
  ps[1].alive = false; ps[1].x = ps[0].x; ps[1].y = ps[0].y; assert.equal(room.stall(ps[1], s.id)?.ok, false, 'olu kullanamaz');
  ps[2].x = s.x + 2000; ps[2].y = s.y; assert.equal(room.stall(ps[2], s.id)?.ok, false, 'uzak');
  assert.equal(room.stall(ps[0], s.id), null); assert.ok(!room.stalls.has(s.id), 'tekrar acilir');
  room.stall(ps[0], s.id); room.startMeeting(ps[0], -1); assert.equal(room.stalls.size, 0, 'toplanti kabinleri acar');
  room.destroy();
});

// ---------------- istemci ----------------
test('istemci: Mars isinlanma dugmeleri (hen/rooster/chick, -tr/-en), farm-vent ve mars-teleport animasyonlari, cizim katmanlari, harita secici', () => {
  for (const s of ['hen', 'rooster', 'chick']) for (const l of ['', '-tr', '-en']) assert.ok(existsSync('public/art/btn-teleport-' + s + l + '.png'), s + l);
  const fv = JSON.parse(rd('src/shared/data/farm-vent-anim.json')), mt = JSON.parse(rd('src/shared/data/mars-teleport-anim.json'));
  assert.equal(fv.frames, 8); assert.equal(fv.fps, 16); assert.ok(existsSync('public/art/' + fv.sheet)); assert.ok(existsSync('public/art/' + mt.sheet));
  assert.deepEqual(mt.sequences.exit, [...mt.sequences.enter].reverse(), 'varis = ters');
  const main = rd('src/client/main.ts'), v7 = rd('src/client/v007.ts'), draw = rd('src/client/draw.ts');
  for (const k of ["if (isMars()) teleportButton(c, 'rooster', a)", 'TELEPORT_BTN.buttons[side].accent', "playAnim('vent', 'enter'", "playAnim('tp', 'exit'", "q.layer === 'floor'", "q.layer === 'overhead'", 'worldProps(map)', "key: 'gameMap'", 'drawPrints(c)', 'capturePhoto(cv'])
    assert.ok(main.includes(k), k);
  assert.ok(v7.includes('hideCharacterAtFrame')); assert.ok(draw.includes("m.bg === 'map.farm' || m.tiles"));
});
