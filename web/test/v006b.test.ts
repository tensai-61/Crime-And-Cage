// v0.0.6 (2): Hata 1 (Angel kalkani tek kullanim), Hata 5 (rol adetleri + tasma dagitimi), 1. Guncelleme rolleri (Cannibal,
// Poisoner, Witch), N3 (kitchen-stove), Hata 6 (Havuz agzi, gorunmez duvar denetimi, karo kaynak boyutu), Hata 3 (agac taclari).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Room, DEFAULT_TIMINGS, type Player } from '../src/server/room.js';
import { assignKinds, assignRoles } from '../src/server/logic.js';
import { DEFAULT_SETTINGS, SETTING_SPECS, validateSetting, roleOpt, PLAYER_RADIUS, type Settings } from '../src/shared/constants.js';
import { ROLE_REGISTRY, specialRoles } from '../src/shared/roles/index.js';
import { MAPS, walkable } from '../src/shared/map.js';
import { canUseStation } from '../src/shared/rules.js';
import { stationById } from '../src/shared/tasks.js';
import { findPath } from '../src/shared/botpath.js';
import { FARM_PROPS } from '../src/shared/maps/farm-props.js';
import { FARM_BAKED_SOLIDS } from '../src/shared/maps/farm.js';
import { TR } from '../src/shared/i18n/tr.js';
import { EN } from '../src/shared/i18n/en.js';

type Msg = { t: string; [k: string]: unknown };
function mkRoom(n = 7, settings: Partial<Settings> = {}) {
  const room = new Room('TESTAB', () => {}, { ...DEFAULT_TIMINGS, splashMs: 0 }, Math.random);
  const inbox = new Map<number, Msg[]>();
  for (let i = 0; i < n; i++) {
    const box: Msg[] = []; const r = room.addPlayer('P' + i, m => { box.push(m as Msg); });
    if (r.ok) inbox.set(r.player.id, box);
  }
  Object.assign(room.settings, settings);
  room.phase = 'playing'; room.map = 'skeld';
  const ps = [...room.players.values()];
  ps.forEach((p, i) => { p.role = 'hen'; p.kind = 'hen'; p.alive = true; p.loaded = 'skeld'; p.x = 4800 + i * 10; p.y = 2650; p.killReadyAt = 0; p.abilityReadyAt = 0; });
  return { room, ps, inbox };
}
const setKind = (p: Player, kind: string) => { p.kind = kind; p.role = ROLE_REGISTRY.get(kind)!.side === 'rooster' ? 'rooster' : ROLE_REGISTRY.get(kind)!.side; };
const notices = (box: Msg[] | undefined) => (box ?? []).filter(m => m.t === 'notice').map(m => m.key);

test('Hata 1: Angel kalkani ilk oldurmeyi engeller ve HEMEN kirilir; ikinci oldurme oldurur', () => {
  const { room, ps, inbox } = mkRoom(7);
  const [imp, victim, angel] = ps; setKind(imp, 'rooster'); setKind(angel, 'angel'); angel.alive = false;
  victim.shieldUntil = Date.now() + 30000; victim.shieldBy = angel.id;
  assert.equal(room.kill(imp, victim.id), null);
  assert.equal(victim.alive, true, 'ilk deneme engellendi');
  assert.equal(victim.shieldUntil, 0, 'kalkan tuketildi'); assert.equal(victim.shieldBy, -1);
  assert.ok(notices(inbox.get(imp.id)).includes('notice.shield') && notices(inbox.get(angel.id)).includes('notice.shield'), 'geri bildirim korundu');
  imp.killReadyAt = 0;
  assert.equal(room.kill(imp, victim.id), null);
  assert.equal(victim.alive, false, 'ikinci deneme oldurdu');
  assert.ok(room.bodies.some(b => b.id === victim.id));
});

test('Hata 5: rol adedi artirilabilir (taraf ust sinirina kadar), gecersizler reddedilir', () => {
  assert.equal(validateSetting('rc_ventTech', 5), 5); assert.equal(validateSetting('rc_ventTech', 10), 10); assert.equal(validateSetting('rc_ventTech', 11), null);
  assert.equal(validateSetting('rc_bomber', 4), 4); assert.equal(validateSetting('rc_bomber', 5), null);
  assert.equal(validateSetting('rc_cannibal', 3), 3); assert.equal(validateSetting('rc_cannibal', 4), null);
  for (const side of ['hen', 'rooster', 'chick'] as const) for (const r of specialRoles(side)) { const s = SETTING_SPECS['rc_' + r.id]; assert.ok(s && s.kind === 'num' && s.max > 1, r.id); }
});

test('Hata 5: coklu adet tam sayida atanir; toplam taraf slotunu asarsa rastgele, hatasiz dagitilir', () => {
  const ids = Array.from({ length: 10 }, (_, i) => i + 1);
  const s3: any = { ...DEFAULT_SETTINGS, impostors: 1, rc_ventTech: 3, rp_ventTech: 100 };
  for (let k = 0; k < 50; k++) { const kinds = assignKinds(assignRoles(ids, 1), s3); assert.equal([...kinds.values()].filter(v => v.kind === 'ventTech').length, 3); }
  // 5 Ventilation Technician + 5 Engineer, yalnizca 6 tavuk (7 oyuncu, 1 horoz)
  const s: any = { ...DEFAULT_SETTINGS, impostors: 1, rc_ventTech: 5, rp_ventTech: 100, rc_engineer: 5, rp_engineer: 100 };
  const seen = new Set<string>();
  for (let k = 0; k < 200; k++) {
    const kinds = assignKinds(assignRoles(ids.slice(0, 7), 1), s);
    assert.equal(kinds.size, 7);
    const hens = [...kinds.values()].filter(v => v.side === 'hen');
    assert.equal(hens.length, 6);
    assert.ok(hens.every(v => v.kind === 'ventTech' || v.kind === 'engineer'), 'her tavuga acik rollerden biri');
    const vt = hens.filter(v => v.kind === 'ventTech').length; assert.ok(vt >= 1 && vt <= 5); assert.ok(6 - vt <= 5);
    seen.add(String(vt));
  }
  assert.ok(seen.size >= 3, 'dagilim rastgele: ' + [...seen]);
  // horoz rolleri horoz sayisindan fazla: her horoz bir rol, fazlasi sessizce duser
  const sr: any = { ...DEFAULT_SETTINGS, impostors: 2, rc_bomber: 4, rp_bomber: 100, rc_witch: 4, rp_witch: 100 };
  for (let k = 0; k < 50; k++) { const kinds = assignKinds(assignRoles(ids, 2), sr); const ro = [...kinds.values()].filter(v => v.side === 'rooster'); assert.equal(ro.length, 2); assert.ok(ro.every(v => v.kind === 'bomber' || v.kind === 'witch')); }
});

test('Cannibal: Eat cesedi yok eder (raporlanamaz), hedef sayida yerse tek basina kazanir', () => {
  const { room, ps } = mkRoom(8, { rs_cannibal_goal: 0, rs_cannibal_cd: 0 } as any);
  room.test = false;
  const [imp, can, rep] = ps; setKind(imp, 'rooster'); setKind(can, 'cannibal');
  assert.equal(roleOpt(room.settings, 'cannibal', 'goal'), 3); assert.equal(roleOpt(room.settings, 'cannibal', 'cd'), 15);
  assert.ok(room.ability(can, undefined), 'ceset yokken olmaz');
  const victims = ps.slice(3, 6);
  for (const [i, v] of victims.entries()) {
    room.killPlayer(v, 'kill', imp.id);
    const b = room.bodies.find(b => b.id === v.id)!; b.x = can.x + 40; b.y = can.y;
    rep.x = can.x - 40; rep.y = can.y;
    can.abilityReadyAt = 0;
    assert.equal(room.ability(can, undefined), null, 'eat ' + i);
    assert.ok(!room.bodies.some(b => b.id === v.id), 'ceset kayboldu');
    assert.equal(can.count, i + 1);
    if (i < 2) { assert.ok(room.report(rep), 'yenen ceset raporlanamaz'); assert.equal(room.phase, 'playing'); }
  }
  assert.equal(room.phase, 'ended'); assert.equal(room.winner, 'chick');
});

test('Poisoner: Timed Kill gizli + gecikmeli (ceset kalir), toplantida durur; Poison Kill aninda + ceset erir', () => {
  const { room, ps, inbox } = mkRoom(9, { killCooldown: 0 });
  const [poi, v1, v2, v3] = ps; setKind(poi, 'poisoner');
  room.test = true; // kazanma kontrolu oyunu bitirmesin
  assert.ok(room.kill(poi, v1.id), 'normal kill yok');
  assert.equal(room.ability(poi, v1.id, 'timed'), null);
  assert.equal(v1.alive, true); assert.ok(room.poison.has(v1.id));
  assert.ok(!(inbox.get(v1.id) ?? []).some(m => m.t === 'notice' || m.t === 'killed'), 'kurban fark etmez');
  const me = [...(inbox.get(poi.id) ?? [])].reverse().find(m => m.t === 'me') as any; assert.deepEqual(me.poisoned, [v1.id], 'yalniz Poisoner gorur');
  room.poison.get(v1.id)!.at = Date.now() - 1; room.step(false);
  assert.equal(v1.alive, false); const b1 = room.bodies.find(b => b.id === v1.id)!; assert.ok(b1 && b1.dissolveAt === undefined, 'ceset kalir');
  // toplanti: sayac durur, donuste kaldigi yerden
  poi.killReadyAt = 0; v2.x = poi.x + 30; v2.y = poi.y;
  assert.equal(room.ability(poi, v2.id, 'timed'), null);
  room.startMeeting(poi, -1);
  const z = room.poison.get(v2.id)!; assert.ok(z.left !== undefined && z.left > 0, 'toplantida durdu');
  assert.equal(v2.alive, true);
  // Poison Kill
  room.meeting = null; room.phase = 'playing'; room.poison.clear();
  poi.killReadyAt = 0; v3.x = poi.x + 30; v3.y = poi.y;
  assert.equal(room.ability(poi, v3.id, 'poison'), null);
  assert.equal(v3.alive, false);
  const b3 = room.bodies.find(b => b.id === v3.id)!; assert.ok(b3.dissolveAt! > Date.now());
  assert.equal(Math.round((b3.dissolveAt! - Date.now()) / 1000), roleOpt(room.settings, 'poisoner', 'dissolve'));
  b3.dissolveAt = Date.now() - 1; room.step(false);
  assert.ok(!room.bodies.some(b => b.id === v3.id), 'ceset eridi, raporlanamaz');
  // kalkan Timed Kill'i de bir kez engeller
  const v4 = ps[4]; poi.killReadyAt = 0; v4.x = poi.x + 30; v4.y = poi.y; v4.shieldUntil = Date.now() + 9999; v4.shieldBy = ps[5].id;
  assert.equal(room.ability(poi, v4.id, 'timed'), null); assert.ok(!room.poison.has(v4.id)); assert.equal(v4.shieldUntil, 0);
});

test('Witch: korluk/yavaslik tavuga, gorus artisi horoz arkadasina; kendine ve baska Witch\'e olmaz', () => {
  const { room, ps } = mkRoom(9, { impostors: 3 } as any);
  const [w, mate, w2, hen] = ps; setKind(w, 'witch'); setKind(mate, 'rooster'); setKind(w2, 'witch');
  hen.x = 7000; hen.y = 300; // uzaktan panel: menzil yok
  assert.equal(room.ability(w, hen.id, 'blind'), null); assert.ok(hen.blindUntil > Date.now());
  assert.equal(Math.round((hen.blindUntil - Date.now()) / 1000), roleOpt(room.settings, 'witch', 'blind'));
  w.abilityReadyAt = 0; assert.equal(room.ability(w, hen.id, 'slow'), null); assert.equal(hen.slowPct, 15); assert.ok(Math.abs(room.slowMul(hen) - 0.85) < 1e-9);
  w.abilityReadyAt = 0; assert.ok(room.ability(w, w.id, 'vision'), 'kendine olmaz');
  w.abilityReadyAt = 0; assert.ok(room.ability(w, w2.id, 'vision'), 'baska Witch\'e olmaz');
  w.abilityReadyAt = 0; assert.ok(room.ability(w, mate.id, 'blind'), 'arkadasa korluk olmaz');
  w.abilityReadyAt = 0; assert.ok(room.ability(w, hen.id, 'vision'), 'tavuga gorus olmaz');
  const base = room.visionR(mate);
  w.abilityReadyAt = 0; assert.equal(room.ability(w, mate.id, 'vision'), null);
  assert.ok(Math.abs(room.visionR(mate) / base - 1.15) < 1e-9, 'gorus %15');
  assert.ok(w.abilityReadyAt > Date.now(), 'panel bekleme suresi');
  assert.ok(room.ability(w, hen.id, 'blind'), 'bekleme bitmeden olmaz');
});

test('1. Guncelleme rolleri: kayit, host ayarlari (TR/EN), TEST lobisi rol degistiricide', () => {
  const want: Record<string, [string, string[]]> = { cannibal: ['chick', ['cd', 'goal']], poisoner: ['rooster', ['timed', 'dissolve']], witch: ['rooster', ['cd', 'blind', 'slow', 'vision']] };
  for (const [id, [side, opts]] of Object.entries(want)) {
    const r = ROLE_REGISTRY.get(id)!; assert.ok(r && r.implemented, id); assert.equal(r.side, side);
    assert.ok(TR[`role.${id}.name`] && EN[`role.${id}.desc`], id);
    for (const o of opts) { assert.ok(SETTING_SPECS[`rs_${id}_${o}`], id + o); assert.ok(TR[`rs.${id}.${o}`] && EN[`rs.${id}.${o}`], id + o); }
  }
  const v = (id: string, o: string) => (SETTING_SPECS[`rs_${id}_${o}`] as any).values;
  assert.deepEqual(v('cannibal', 'cd'), [15, 20, 25, 30, 35, 40, 45]); assert.deepEqual(v('cannibal', 'goal'), [3, 4, 5]);
  assert.deepEqual(v('poisoner', 'timed'), [5, 10, 15]); assert.deepEqual(v('poisoner', 'dissolve'), [5, 10, 15, 20]);
  assert.deepEqual(v('witch', 'cd'), [10, 20, 30]); assert.deepEqual(v('witch', 'blind'), [5, 10]); assert.deepEqual(v('witch', 'slow'), [15, 20, 25]); assert.deepEqual(v('witch', 'vision'), [15, 20, 25]);
  const { room, ps } = mkRoom(5); room.test = true; ps[0].admin = true;
  for (const k of ['cannibal', 'poisoner', 'witch']) { assert.equal(room.admin(ps[0], 'role', { kind: k }), null, k); assert.equal(ps[0].kind, k); }
  const man = JSON.parse(readFileSync('public/art/manifest.json', 'utf8')).sprites;
  for (const k of ['icon.role.cannibal', 'icon.role.poisoner', 'icon.role.poisoner.2', 'icon.role.witch', 'icon.soul', 'icon.vent.hen']) assert.ok(man[k], k);
});

test('Hata 2 + N2: tavuk vent dugmesi mavi ikon; Souler Soul dugmesi bicak degil kendi ikonu', () => {
  const main = readFileSync('src/client/main.ts', 'utf8');
  assert.ok(main.includes("'vent.hen'")); assert.ok(main.includes("button(c, UI.vent, 'vent', st.me.vent >= 0 ? 'Çık' : 'Vent', !!a.vent, a.vent ?? null, '#ff6b6b')"), 'horoz vent kirmizi kalir');
  assert.ok(main.includes("button(c, UI.kill, 'soul', t('soul.btn'")); assert.ok(!main.includes("button(c, UI.kill, 'kill', t('soul.btn'"));
});

test('N3: kitchen-stove ocagin onunde, acik zeminde; her yakin konumdan kullanilir ve bot yolu kisa', () => {
  const s = stationById('kitchen-stove')!, m = MAPS.skeld;
  assert.ok(walkable(m, s.x, s.y), 'nokta yurunur');
  assert.ok(s.y > 1692 && s.x < 6917, 'ocagin onu/bati (arkasindaki dar aralik degil)');
  let w = 0, ok = 0;
  for (let dx = -200; dx <= 200; dx += 20) for (let dy = -200; dy <= 200; dy += 20) { const p = { x: s.x + dx, y: s.y + dy }; if (Math.hypot(dx, dy) > 200 || !walkable(m, p.x, p.y)) continue; w++; if (canUseStation(m, p, s, true)) ok++; }
  assert.equal(ok, w);
  const door = m.doors!['Yemek Salonu'][0]; const from = { x: (door.x0 + door.x1) / 2, y: door.y0 - 60 };
  const path = findPath(m, from, s); assert.ok(path.length > 0);
  let len = 0, prev = from; for (const q of path) { len += Math.hypot(q.x - prev.x, q.y - prev.y); prev = q; }
  assert.ok(len < Math.hypot(s.x - from.x, s.y - from.y) * 1.6 + 200, 'yol dolambacli degil: ' + Math.round(len));
});

// ---- Hata 6: harita geometrisi ----
const S = 12;
function lattice() {
  const m = MAPS.skeld, Wn = Math.floor(7680 / S), Hn = Math.floor(4320 / S), ok = new Uint8Array(Wn * Hn);
  for (let j = 0; j < Hn; j++) for (let i = 0; i < Wn; i++) ok[j * Wn + i] = walkable(m, i * S + S / 2, j * S + S / 2) ? 1 : 0;
  const cl = new Int32Array(Wn * Hn).fill(1e9), q: number[] = [];
  for (let k = 0; k < ok.length; k++) if (!ok[k]) { cl[k] = 0; q.push(k); }
  for (let h = 0; h < q.length; h++) { const k = q[h], i = k % Wn, j = (k / Wn) | 0; for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) { if (a < 0 || b < 0 || a >= Wn || b >= Hn) continue; const kk = b * Wn + a; if (cl[kk] > cl[k] + 1) { cl[kk] = cl[k] + 1; q.push(kk); } } }
  const sp = m.spawn, s0 = Math.floor(sp.y / S) * Wn + Math.floor(sp.x / S), best = new Int32Array(Wn * Hn).fill(-1), buckets: number[][] = [];
  best[s0] = cl[s0]; (buckets[cl[s0]] ??= []).push(s0);
  for (let c = buckets.length - 1; c >= 0; c--) { const b = buckets[c]; if (!b) continue; while (b.length) { const k = b.pop()!; if (best[k] !== c) continue; const i = k % Wn, j = (k / Wn) | 0; for (const [a, bb] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) { if (a < 0 || bb < 0 || a >= Wn || bb >= Hn) continue; const kk = bb * Wn + a; if (!ok[kk]) continue; const v = Math.min(c, cl[kk]); if (v > best[kk]) { best[kk] = v; (buckets[v] ??= []).push(kk); } } } }
  return { ok, best, Wn };
}
test('Hata 6: tum yurunur alan tek parca (kapali/erisilemez cep yok); her oda, gorev, vent dogmadan erisilir', () => {
  const { ok, best, Wn } = lattice();
  let walk = 0, reach = 0; for (let k = 0; k < ok.length; k++) if (ok[k]) { walk++; if (best[k] > 0) reach++; }
  assert.equal(reach, walk, 'gorunmez duvarla kapanmis yurunur cep yok');
  const m = MAPS.skeld, at = (x: number, y: number) => best[Math.floor(y / S) * Wn + Math.floor(x / S)];
  for (const s of m.stations) assert.ok(at(s.x, s.y) > 0 || [[-24, 0], [24, 0], [0, 24], [0, -24]].some(([dx, dy]) => at(s.x + dx, s.y + dy) > 0), s.id);
  for (const v of m.vents) assert.ok(at(v.x, v.y) > 0, 'vent ' + v.id);
});
test('Hata 6: Havuz agzi genis (guneybati kapi >= 300 px, oda darbogazi rahat), kapi sabotaji hala kapatir', () => {
  const m = MAPS.skeld, doors = m.doors!['Havuz'];
  assert.equal(doors.length, 2);
  const sw = doors.find(d => d.y0 > 3000)!; assert.ok(sw.x1 - sw.x0 >= 300, 'Havuz SW kapisi ' + (sw.x1 - sw.x0));
  const { best, Wn } = lattice(); let bv = 0;
  for (let y = 2400; y < 3000; y += S) for (let x = 6400; x < 7500; x += S) bv = Math.max(bv, best[Math.floor(y / S) * Wn + Math.floor(x / S)]);
  assert.ok(bv * S >= 96, 'Havuz darbogazi ' + bv * S + ' px');
  // agizdan gecis: oyuncu genisliginde (2 x yaricap) 4 paralel serit yurunur
  for (const x of [6420, 6500, 6580, 6660]) assert.ok(walkable(m, x, 3096), 'agiz ' + x);
  assert.ok(PLAYER_RADIUS * 2 * 4 <= sw.x1 - sw.x0);
});
test('Hata 6: kati esya kutulari sprite ile hizali (gorunmez duvar yok); agac govdeleri kati, taclari kati degil', () => {
  for (const p of FARM_PROPS) if (p.solid && p.draw) {
    const d = p.draw, r = p.rect;
    assert.ok(r.x0 >= d.x - d.w / 2 - 2 && r.x1 <= d.x + d.w / 2 + 2 && r.y0 >= d.y - d.h / 2 - 2 && r.y1 <= d.y + d.h / 2 + 2, 'kutu sprite disinda: ' + p.id);
  }
  const trees = FARM_PROPS.filter(p => p.kind === 'tree'); assert.equal(trees.length, 4);
  for (const t of trees) {
    assert.equal(t.solid, false, t.id);
    const trunk = FARM_BAKED_SOLIDS.find(b => b.x0 === t.rect.x0 && b.y0 === t.rect.y0)!; assert.ok(trunk, 'govde kati ' + t.id);
    assert.equal(walkable(MAPS.skeld, (trunk.x0 + trunk.x1) / 2, (trunk.y0 + trunk.y1) / 2), false);
    // tacin ust yarisi yurunur (arkasindan gecilir) ve sortY govdede: tacin kuzeyindeki tavuk arkada cizilir
    const top = t.draw!.y - t.draw!.h / 4; assert.ok(walkable(MAPS.skeld, t.draw!.x, top), 'tac alti yurunur ' + t.id);
    assert.ok(t.sortY! > top && t.sortY! >= trunk.y0 && t.sortY! <= trunk.y1, 'sortY govde cizgisinde ' + t.id);
  }
});
test('Hata 4/6: kenar karolari kaynak boyutuyla cizilir (ezme yok -> duvar/carpisma kaymaz); zemin esyalardan once', async () => {
  const draw = readFileSync('src/client/draw.ts', 'utf8');
  assert.ok(draw.includes("tileSrc(t, im.naturalWidth, im.naturalHeight, tileSize)"));
  assert.ok(!draw.includes("drawImage(im, 0, 0, im.naturalWidth, im.naturalHeight"));
  const tiles = JSON.parse(readFileSync('public/art/map-v5/tiles.json', 'utf8'));
  const src = (t: { w: number; h: number }, nat: number) => ({ sw: Math.min(nat, Math.round(nat * t.w / tiles.tile)), sh: Math.min(nat, Math.round(nat * t.h / tiles.tile)) });
  for (const t of tiles.tiles) for (const nat of [2048, 1024]) { const r = src(t, nat); assert.equal(r.sw / nat * tiles.tile, t.w); assert.equal(r.sh / nat * tiles.tile, t.h); }
  const main = readFileSync('src/client/main.ts', 'utf8');
  const iMap = main.indexOf('drawMap(c, map, view);'), iExtras = main.indexOf('drawWorldExtras(c, self);'), iProps = main.indexOf('propsUpTo(Infinity)');
  assert.ok(iMap > 0 && iMap < iExtras && iExtras < iProps, 'zemin karolari -> cesetler -> y-sirali esya/oyuncu/pet');
});
