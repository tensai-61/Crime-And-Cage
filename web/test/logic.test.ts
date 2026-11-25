import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assignRoles, canPickColor, canStart, lowestFreeColor, makeRoomCode, normalizeCode, Bucket } from '../src/server/logic.js';
import { COLORS, DEFAULT_SETTINGS, effectiveImpostors, maxImpostorsFor, sanitizeName, validateSetting } from '../src/shared/constants.js';
import { MAPS, walkable, moveWithCollision, spawnPoint, ROOMS, CAF_TABLE } from '../src/shared/map.js';

test('12 renk dogru sirada', () => {
  assert.deepEqual(COLORS.map(c => c.name),
    ['Red', 'Blue', 'Green', 'Pink', 'Orange', 'Yellow', 'Black', 'White', 'Purple', 'Brown', 'Cyan', 'Lime']);
});
test('en dusuk bos renk', () => {
  assert.equal(lowestFreeColor([]), 0);
  assert.equal(lowestFreeColor([0, 1, 3]), 2);
  assert.equal(lowestFreeColor([...Array(12).keys()]), -1);
});
test('renk secimi: alinmis/gecersiz red', () => {
  assert.equal(canPickColor(5, [0, 1]), true);
  assert.equal(canPickColor(1, [0, 1]), false);
  for (const v of [-1, 12, 1.5, '3', null]) assert.equal(canPickColor(v, []), false);
});
test('Impostor kurali: 2 icin en az 7 oyuncu', () => {
  for (let n = 4; n <= 6; n++) { assert.equal(maxImpostorsFor(n), 1); assert.equal(effectiveImpostors(2, n), 1); }
  for (let n = 7; n <= 10; n++) { assert.equal(maxImpostorsFor(n), 2); assert.equal(effectiveImpostors(2, n), 2); assert.equal(effectiveImpostors(1, n), 1); }
});
test('roller: dogru sayi, her oyuncuya bir rol', () => {
  for (let n = 4; n <= 10; n++) for (const s of [1, 2]) for (let k = 0; k < 20; k++) {
    const ids = [...Array(n).keys()].map(i => i + 1);
    const r = assignRoles(ids, s);
    assert.equal(r.size, n);
    assert.equal([...r.values()].filter(v => v === 'virus').length, effectiveImpostors(s, n));
  }
});
test('roller: rastgele dagilim (her oyuncu Impostor olabiliyor)', () => {
  const seen = new Set<number>();
  for (let k = 0; k < 400; k++) for (const [id, role] of assignRoles([1, 2, 3, 4, 5], 1)) if (role === 'virus') seen.add(id);
  assert.equal(seen.size, 5);
});
test('baslatma kosullari', () => {
  assert.deepEqual(canStart(true, 'lobby', 4), { ok: true });
  assert.deepEqual(canStart(true, 'lobby', 10), { ok: true });
  assert.equal(canStart(true, 'lobby', 3).ok, false);
  assert.deepEqual(canStart(false, 'lobby', 6), { ok: false, reason: 'not_host' });
  assert.deepEqual(canStart(true, 'playing', 6), { ok: false, reason: 'bad_phase' });
});
test('ayar dogrulama', () => {
  assert.equal(validateSetting('impostors', 2), 2);
  assert.equal(validateSetting('impostors', 3), null);
  assert.equal(validateSetting('killCooldown', 22.5), 22.5);
  assert.equal(validateSetting('killCooldown', 23), null);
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
  for (let i = 0; i < 10; i++) { const s = spawnPoint('skeld', i, 10); assert.ok(walkable(m, s.x, s.y), `spawn ${i}`); }
  assert.equal(walkable(m, CAF_TABLE.x, CAF_TABLE.y), false);
  assert.equal(walkable(m, 0, 0), true); // Cafeteria-Storage koridoru
  assert.equal(walkable(m, 3500, 0), false); // bosluk
  // izgara uzerinde BFS: her oda merkezi Cafeteria'dan erisilebilir
  const G = 50, key = (x: number, y: number) => `${x},${y}`;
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
  let p = { x: 0, y: -1600 };
  for (let i = 0; i < 200; i++) p = moveWithCollision(m, p.x, p.y, 0, -18); // kuzey duvarina yuru
  assert.ok(walkable(m, p.x, p.y)); assert.ok(p.y >= -3200);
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
  assert.equal(VENTS.length, 14);
  for (const v of VENTS) { assert.ok(walkable(MAPS.skeld, v.x, v.y), `vent ${v.id}`); for (const l of v.links) assert.ok(VENTS[l].links.includes(v.id)); }
});

import { assignKinds } from '../src/server/logic.js';
import { ROLE_REGISTRY, roleDef } from '../src/shared/roles/index.js';
import { MAP_REGISTRY } from '../src/shared/maps/index.js';
import { doctorCooldownS, professorCooldownS } from '../src/shared/constants.js';
test('kayitlar: roller ve haritalar', () => {
  assert.deepEqual([...ROLE_REGISTRY.keys()].sort(), ['antivirus', 'doctor', 'professor', 'sheriff', 'souler', 'virus']);
  assert.equal(roleDef('professor').speed, 0.75);
  assert.ok(MAP_REGISTRY.has('skeld') && MAP_REGISTRY.has('lobby'));
  assert.equal(MAP_REGISTRY.get('skeld')!.name, 'Orbi İstasyonu');
});
test('ozel rol dagitimi: Impostor slotlari, 2 Impostor kurali, Crewmate rolleri ayri kisilere', () => {
  const s = { ...DEFAULT_SETTINGS, roleDoctor: 1, roleSouler: 1, roleProfessor: 1, roleSheriff: 1 };
  for (let k = 0; k < 50; k++) {
    const small = assignRoles([1, 2, 3, 4, 5], 2); // 5 kiside 1 Impostor
    const kinds = [...assignKinds(small, s).values()];
    assert.equal(kinds.filter(x => x === 'doctor' || x === 'souler').length, 1);
    assert.ok(kinds.includes('professor') && kinds.includes('sheriff'));
    const big = assignRoles([1, 2, 3, 4, 5, 6, 7], 2);
    const kb = assignKinds(big, s);
    for (const [id, kd] of kb) assert.equal(roleDef(kd).team, big.get(id));
    assert.deepEqual([...kb.values()].filter(x => roleDef(x).team === 'virus').sort(), ['doctor', 'souler']);
  }
  const none = [...assignKinds(assignRoles([1, 2, 3, 4], 1), DEFAULT_SETTINGS).values()].sort();
  assert.deepEqual(none, ['antivirus', 'antivirus', 'antivirus', 'virus']);
});
test('bekleme kurallari: Doktor >= 2x oldurme, Profesor >= 20 sn', () => {
  assert.equal(doctorCooldownS({ ...DEFAULT_SETTINGS, doctorCooldown: 20, killCooldown: 45 }), 90);
  assert.equal(doctorCooldownS({ ...DEFAULT_SETTINGS, doctorCooldown: 120, killCooldown: 30 }), 120);
  assert.equal(professorCooldownS({ ...DEFAULT_SETTINGS, professorCooldown: 20 }), 20);
});
import { TEAMS } from '../src/shared/roles/index.js';
test('takimlar: Virüs, Anti-Virüs, notr Bug (rolu yok, atanmaz)', () => {
  assert.equal(TEAMS.virus.name, 'Virüs'); assert.equal(TEAMS.antivirus.name, 'Anti-Virüs'); assert.equal(TEAMS.bug.neutral, true);
  assert.equal([...ROLE_REGISTRY.values()].filter(r => r.team === 'bug').length, 0);
  for (const id of ['doctor', 'souler']) assert.equal(roleDef(id).team, 'virus');
  for (const id of ['professor', 'sheriff']) assert.equal(roleDef(id).team, 'antivirus');
  const teams = assignRoles([1, 2, 3, 4, 5, 6, 7, 8], 2);
  assert.ok([...teams.values()].every(t => t === 'virus' || t === 'antivirus'));
});
