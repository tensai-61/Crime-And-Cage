import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assignRoles, canPickColor, canStart, lowestFreeColor, makeRoomCode, normalizeCode, Bucket } from '../src/server/logic.js';
import { COLORS, DEFAULT_SETTINGS, effectiveImpostors, maxImpostorsFor, sanitizeName, validateSetting } from '../src/shared/constants.js';
import { roomAt, MAPS, walkable, moveWithCollision, spawnPoint, ROOMS, CAF_TABLE } from '../src/shared/map.js';

test('25 renk (brief sirasi), adlari iki dilde', () => {
  assert.equal(COLORS.length, 25);
  assert.equal(COLORS[16].id, 'rainbow'); assert.equal(COLORS[23].id, 'cow'); assert.equal(COLORS[24].id, 'chrome');
  for (const c of COLORS) { assert.ok(TR[`color.${c.id}`], c.id); assert.ok(EN[`color.${c.id}`], c.id); }
});
test('dil dosyalari ayni anahtarlara sahip', () => {
  assert.deepEqual(Object.keys(TR).sort(), Object.keys(EN).sort());
});
test('en dusuk bos renk', () => {
  assert.equal(lowestFreeColor([]), 0);
  assert.equal(lowestFreeColor([0, 1, 3]), 2);
  assert.equal(lowestFreeColor([...Array(25).keys()]), -1);
});
test('renk secimi: alinmis/gecersiz red', () => {
  assert.equal(canPickColor(5, [0, 1]), true);
  assert.equal(canPickColor(1, [0, 1]), false);
  for (const v of [-1, 25, 1.5, '3', null]) assert.equal(canPickColor(v, []), false);
});
test('horoz kurali: 2 >=7, 3 >=12, 4 >=17, en fazla 4; civciv limiti', () => {
  const exp = (n: number) => (n >= 17 ? 4 : n >= 12 ? 3 : n >= 7 ? 2 : 1);
  for (let n = 5; n <= 20; n++) { assert.equal(maxImpostorsFor(n), exp(n)); assert.equal(effectiveImpostors(4, n), exp(n)); assert.equal(effectiveImpostors(1, n), 1); }
  assert.deepEqual([1, 2, 3, 4].map(chickLimit), [1, 1, 2, 2]);
});
test('roller: dogru sayi, her oyuncuya bir rol', () => {
  for (let n = 5; n <= 20; n++) for (const s of [1, 2, 3, 4]) for (let k = 0; k < 20; k++) {
    const ids = [...Array(n).keys()].map(i => i + 1);
    const r = assignRoles(ids, s);
    assert.equal(r.size, n);
    assert.equal([...r.values()].filter(v => v === 'rooster').length, effectiveImpostors(s, n));
  }
});
test('roller: rastgele dagilim (her oyuncu Impostor olabiliyor)', () => {
  const seen = new Set<number>();
  for (let k = 0; k < 400; k++) for (const [id, role] of assignRoles([1, 2, 3, 4, 5], 1)) if (role === 'rooster') seen.add(id);
  assert.equal(seen.size, 5);
});
test('baslatma kosullari', () => {
  assert.deepEqual(canStart(true, 'lobby', 4), { ok: true });
  assert.deepEqual(canStart(true, 'lobby', 5), { ok: true });
  assert.deepEqual(canStart(true, 'lobby', 20), { ok: true });
  assert.equal(canStart(true, 'lobby', 3).ok, false);
  assert.deepEqual(canStart(false, 'lobby', 6), { ok: false, reason: 'not_host' });
  assert.deepEqual(canStart(true, 'playing', 6), { ok: false, reason: 'bad_phase' });
});
test('ayar dogrulama', () => {
  assert.equal(validateSetting('impostors', 2), 2);
  assert.equal(validateSetting('impostors', 4), 4);
  assert.equal(validateSetting('impostors', 5), null);
  assert.equal(validateSetting('killCooldown', 5), 5); assert.equal(validateSetting('killCooldown', 45), 45);
  assert.equal(validateSetting('killCooldown', 22.5), null); assert.equal(validateSetting('killCooldown', 50), null);
  assert.equal(validateSetting('playerSpeed', 2), 2); assert.equal(validateSetting('playerSpeed', 2.25), null);
  assert.equal(validateSetting('rp_souler', 70), 70); assert.equal(validateSetting('rc_souler', 2), 2); assert.equal(validateSetting('rc_souler', 5), null); // v0.0.6 (2) Hata 5: adet artirilabilir (horoz <= 4)
  assert.equal(validateSetting('rc_chameleon', 1), 1); assert.equal(validateSetting('rc_nope', 1), null); // v0.0.8 (1): Chameleon yazildi; bilinmeyen rol ayarlanamaz
  assert.equal(validateSetting('confirmEjects', false), false);
  assert.equal(validateSetting('confirmEjects', 1), null);
  assert.equal(validateSetting('map', 'skeld'), null);
  assert.equal(validateSetting('__proto__', 1), null);
  assert.equal(validateSetting('killDistance', 2), 2);
  assert.equal(DEFAULT_SETTINGS.impostors, 1);
});
test('oda kodu ve isim', () => {
  const c = makeRoomCode(() => false);
  assert.match(c, /^[A-Z]{6}$/);
  assert.equal(normalizeCode(' abcdef '), 'ABCDEF');
  assert.equal(normalizeCode('ABC'), null);
  assert.equal(normalizeCode('ABCDE1'), null);
  assert.equal(sanitizeName('  <b>Zeyd</b>  '), 'bZeyd/b');
  assert.equal(sanitizeName('   '), null);
  assert.equal(sanitizeName('x'.repeat(40))!.length, 12);
});
test('hiz siniri kovasi', () => {
  const b = new Bucket(10, 5, 0);
  let n = 0; for (let i = 0; i < 20; i++) if (b.take(0)) n++;
  assert.equal(n, 5);
  assert.equal(b.take(1000), true);
});
test('harita: dogus noktalari yurunebilir, masa engel, odalar bagli', () => {
  const m = MAPS.skeld;
  for (let i = 0; i < 20; i++) { const s = spawnPoint('skeld', i, 20); assert.ok(walkable(m, s.x, s.y), `spawn ${i}`); }
  assert.equal(m.name, 'Çiftlik');
  assert.equal(walkable(m, 4794, 399), false); // ev cati/duvar
  assert.equal(walkable(m, 4875, 3375), false); // Patika ortasindaki bosluk
  assert.equal(walkable(m, m.emergency.x, m.emergency.y), true); // zil (Kupa Odasi)
  assert.equal(roomAt(m, m.emergency.x, m.emergency.y)!.name, 'Kupa Odası');
  // izgara uzerinde BFS: her oda merkezi Cafeteria'dan erisilebilir
  const G = 24, // v0.0.5 (2) map-v4: esyalar arasi daha dar gecitler; ince izgara
  key = (x: number, y: number) => `${x},${y}`;
  const start = spawnPoint('skeld', 0, 10); const sx = Math.round(start.x / G) * G, sy = Math.round(start.y / G) * G;
  const seen = new Set([key(sx, sy)]); const q = [[sx, sy]];
  while (q.length) { const [x, y] = q.pop()!; for (const [dx, dy] of [[G, 0], [-G, 0], [0, G], [0, -G]]) {
    const nx = x + dx, ny = y + dy, k = key(nx, ny); if (!seen.has(k) && walkable(m, nx, ny)) { seen.add(k); q.push([nx, ny]); } } }
  for (const r of ROOMS) {
    let found = false;
    for (let x = Math.ceil(r.x0 / G) * G; x <= r.x1 && !found; x += G) for (let y = Math.ceil(r.y0 / G) * G; y <= r.y1; y += G) if (seen.has(key(x, y))) { found = true; break; }
    assert.ok(found, `${r.name} erisilemiyor`);
  }
});
test('carpisma: duvardan gecilmez', () => {
  const m = MAPS.skeld;
  let p = { x: m.spawn.x, y: m.spawn.y };
  for (let i = 0; i < 200; i++) p = moveWithCollision(m, p.x, p.y, 0, -18); // evin guney duvarina yuru
  assert.ok(walkable(m, p.x, p.y)); assert.ok(p.y > 2200, `duvardan gecti: ${p.y}`);
});

import { assignTasks, tallyVotes } from '../src/server/logic.js';
import { STATIONS } from '../src/shared/tasks.js';
import { VENTS } from '../src/shared/map.js';
test('oy sayimi: cogunluk, esitlik, gec', () => {
  assert.equal(tallyVotes(new Map([[1, 3], [2, 3], [3, 1]])).ejected, 3);
  const t = tallyVotes(new Map([[1, 3], [2, 1]])); assert.equal(t.ejected, -1); assert.equal(t.tie, true);
  assert.equal(tallyVotes(new Map([[1, -1], [2, -1], [3, 2]])).ejected, -1);
  assert.equal(tallyVotes(new Map()).ejected, -1);
});
test('gorev dagitimi: ortak gorev herkese ayni, sayilar ayardan', () => {
  const m = assignTasks([1, 2, 3], 1, 1, 3);
  const common = m.get(1)![0];
  for (const [, list] of m) { assert.equal(list.length, 5); assert.equal(list[0], common); assert.equal(new Set(list).size, 5); }
});
test('gorev istasyonlari ve ventler yurunebilir, vent agi simetrik', () => {
  for (const s of STATIONS) assert.ok(walkable(MAPS.skeld, s.x, s.y), s.id);
  assert.equal(VENTS.length, 15);
  VENTS.forEach((v, i) => assert.equal(v.id, i));
  for (const v of VENTS) { assert.ok(walkable(MAPS.skeld, v.x, v.y), `vent ${v.id}`); for (const l of v.links) assert.ok(VENTS[l].links.includes(v.id)); }
});

import { assignKinds } from '../src/server/logic.js';
import { ROLE_REGISTRY, roleDef, specialRoles, SIDES } from '../src/shared/roles/index.js';
import { MAP_REGISTRY } from '../src/shared/maps/index.js';
import { chickLimit, sideRoleCap, sideRoleSum, clampRoleCounts, SETTING_SPECS } from '../src/shared/constants.js';
import { TR } from '../src/shared/i18n/tr.js';
import { EN } from '../src/shared/i18n/en.js';
test('kayitlar: brief rolleri (11 tavuk, 11 horoz, 5 civciv; v0.0.6 (3) Judge/Impatient/Arsonist/Joker) ve haritalar', () => {
  const by = (side: string) => [...ROLE_REGISTRY.values()].filter(r => r.side === side && !r.base).length;
  assert.deepEqual([by('hen'), by('rooster'), by('chick')], [21, 16, 9]); // v0.1.2 (1): + 13 yeni rol
  for (const id of ['phenomenon', 'adaptable', 'souler', 'judge', 'impatient', 'joker', 'captain']) assert.equal(roleDef(id).passive, true);
  for (const r of ROLE_REGISTRY.values()) { assert.ok(TR[`role.${r.id}.name`] && EN[`role.${r.id}.name`], r.id); }
  assert.deepEqual(Object.keys(SIDES), ['hen', 'rooster', 'chick']);
  assert.ok(MAP_REGISTRY.has('skeld') && MAP_REGISTRY.has('lobby') && MAP_REGISTRY.has('mars'));
  // lobide sadece yazilmis roller ayarlanir
  for (const r of ROLE_REGISTRY.values()) if (!r.base) assert.equal(`rc_${r.id}` in SETTING_SPECS, r.implemented, r.id);
});
test('ozel rol dagitimi: adet + sans, horoz slotlari', () => {
  const s = { ...DEFAULT_SETTINGS, rc_souler: 1, rp_souler: 100 };
  for (let k = 0; k < 30; k++) {
    const kb = assignKinds(assignRoles([1, 2, 3, 4, 5], 1), s);
    assert.deepEqual([...kb.values()].map(x => x.kind).sort(), ['hen', 'hen', 'hen', 'hen', 'souler']);
    for (const v of kb.values()) assert.equal(roleDef(v.kind).side, v.side);
  }
  const zero = [...assignKinds(assignRoles([1, 2, 3, 4, 5], 1), { ...s, rp_souler: 0 }).values()].map(x => x.kind).sort();
  assert.deepEqual(zero, ['hen', 'hen', 'hen', 'hen', 'rooster']);
});
test('rol adetleri taraf limitini asamaz; horoz azalinca kirpilir', () => {
  const s = { ...DEFAULT_SETTINGS, impostors: 1, rc_souler: 1 };
  assert.equal(sideRoleSum(s, 'rooster'), 1); assert.equal(sideRoleCap(s, 'rooster'), 1);
  assert.equal(sideRoleCap(s, 'chick'), 1); assert.equal(sideRoleCap({ ...s, impostors: 4 }, 'chick'), 2);
  clampRoleCounts(s); assert.equal(s.rc_souler, 1);
  assert.equal(specialRoles('rooster').map(r => r.id).sort().join(), 'antiSheriff,arsonist,bomber,brainrotter,chameleon,custodian,derSchalldampfer,ghost,gravedigger,icemaker,impatient,ninja,poisoner,souler,witch');
});
test('ciftlik haritasi verisi: 15 vent / 5 ag, 8 kapi odasi, sabotaj sureleri', async () => {
  const F = await import('../src/shared/maps/farm-data.js');
  assert.equal(F.FARM_VENTS.length, 15);
  assert.deepEqual(F.FARM_VENTS.map(v => v.id).sort((a, b) => a - b), [...Array(15).keys()].map(i => i + 1));
  assert.equal(F.FARM_VENT_NETWORKS.length, 5);
  assert.deepEqual(F.FARM_VENT_NETWORKS.flat().sort((a, b) => a - b), [...Array(15).keys()].map(i => i + 1));
  assert.deepEqual(F.farmVentLinks(13), [14]);
  assert.deepEqual(F.farmVentLinks(15).sort(), [1, 12]); assert.deepEqual(F.farmVentLinks(2), [3, 4, 5]);
  for (const v of F.FARM_VENTS) { assert.ok(v.px >= 0 && v.px <= F.FARM_PX.w && v.py >= 0 && v.py <= F.FARM_PX.h); }
  assert.equal(F.FARM_DOOR_ROOMS.length, 8);
  assert.equal(F.FARM_DOOR_ROOMS.reduce((s, r) => s + r.doors, 0), 12);
  assert.equal(F.FARM_SABOTAGE.fire.seconds, 75); assert.equal(F.FARM_SABOTAGE.food.seconds, 90);
  assert.deepEqual(F.FARM_SABOTAGE.fire.fix.map(f => f.room), ['Çardak', 'Traktör Hangarı', 'Market']);
  assert.deepEqual(F.FARM_SABOTAGE.food.fix.map(f => f.room), ['Tarla', 'Depo', 'Sağlık Odası']);
  assert.equal(F.FARM_SABOTAGE.comms.fix[0].room, 'Kamera Odası'); assert.equal(F.FARM_SABOTAGE.lights.fix[0].room, 'Kiler');
  assert.equal(F.FARM_BELL.room, 'Kupa Odası');
  for (const r of [...F.FARM_VENTS.map(v => v.room), ...F.FARM_TASK_SPOTS.map(t => t.room)]) assert.ok((F.FARM_AREAS as readonly string[]).includes(r), r);
});
