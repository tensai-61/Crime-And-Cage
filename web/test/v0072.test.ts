// v0.0.7 (2): Mars harita duzeltmeleri (Muammer), yeni Isinlan dugmeleri, Ninja N7/N8/N9 duzeltmeleri.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { Room, DEFAULT_TIMINGS, type Player } from '../src/server/room.js';
import { MAPS, walkable, moveWithCollision, dashMove } from '../src/shared/map.js';
import { MARS_RAW } from '../src/shared/maps/mars.js';
import { findPath } from '../src/shared/botpath.js';
import { taskPoints } from '../src/shared/tasks.js';
import { camerasOf, camConsoleOf } from '../src/shared/cameras.js';
import { sabKinds, sabFix, doorRects } from '../src/shared/sabotage.js';
import { ROLE_REGISTRY } from '../src/shared/roles/index.js';
import { NOTES } from '../src/shared/version.js';
import { TR } from '../src/shared/i18n/tr.js';
import { EN } from '../src/shared/i18n/en.js';
import type { Rect } from '../src/shared/maps/types.js';

const rd = (p: string) => readFileSync(p, 'utf8');
const M = MAPS.mars;
const manifest = JSON.parse(rd('public/art/manifest.json')).sprites as Record<string, { file: string }>;

// ---------------- Mars verisi ----------------
test('Mars v0.0.7 (2): 12 kapsul, 4 kamera, 4 sabotaj, 16 kapi (7 grup), 11 gorev, 2 WC kabini', () => {
  assert.equal(M.vents.length, 12); assert.equal(camerasOf(M).length, 4); assert.equal(sabKinds(M).length, 4);
  assert.equal(MARS_RAW.doors.length, 16); assert.equal(MARS_RAW.doorGroups.length, 7);
  assert.equal(Object.values(M.doors!).reduce((n, a) => n + a.length, 0), 16);
  assert.equal(MARS_RAW.tasks.length, 11); assert.equal(M.stations.length, 11); assert.equal(M.stalls!.length, 2);
  assert.equal((MARS_RAW as unknown as { version: string }).version, 'v0.0.7 (2)');
});
test('Mars v0.0.7 (2): kapilar olculen acikliklara oturur; Yasam Ussu bati kapisi x=2192; kapali kapi gecisi engeller', () => {
  const w = MARS_RAW.doors.find(d => d.id === 'yasam.W')!;
  assert.ok(w, 'yasam.W'); assert.deepEqual(w.rect, [2176, 1868, 2208, 2106]);
  assert.equal((w.rect[0] + w.rect[2]) / 2, 2192, 'kapi merkezi x=2192');
  for (const d of MARS_RAW.doors) {
    const [x0, y0, x1, y1] = d.rect; assert.ok(x1 > x0 && y1 > y0, d.id);
    assert.ok(manifest[d.sprites.open] && manifest[d.sprites.closed], d.id + ' sprite');
    assert.ok(existsSync('public/art/' + manifest[d.sprites.closed].file), d.id);
    assert.ok(M.doors![MARS_RAW.doorGroups.find(g => g.group === d.group)!.name].some(r => r.x0 === x0 && r.y1 === y1), d.id + ' grupta');
  }
  // kapali Yasam Ussu bati kapisi: acik kapidan gecilir, kapali kapidan gecilmez
  const blocks = doorRects(M, 'Yaşam Üssü').filter(r => r.x0 === 2176);
  assert.equal(blocks.length, 1);
  const from = { x: 2192 + 150, y: 1987 }, to = { x: 2192 - 150, y: 1987 };
  assert.ok(walkable(M, from.x, from.y) && walkable(M, to.x, to.y));
  const run = (b: Rect[]) => { let p = { ...from }; for (let i = 0; i < 40; i++) p = moveWithCollision(M, p.x, p.y, -10, 0, b); return p; };
  assert.ok(run([]).x < 2192, 'acik kapidan gecer'); assert.ok(run(blocks).x > 2192, 'kapali kapidan gecmez');
});
test('Mars v0.0.7 (2): dogus, kapsul, gorev, sabotaj, kamera konsolu, acil dugme, WC kabinleri ve her oda dogustan ulasilir (kapilar acik)', () => {
  const reach = (a: { x: number; y: number }, b: { x: number; y: number }) => { const p = findPath(M, a, b); return p.length > 0 && Math.hypot(p.at(-1)!.x - b.x, p.at(-1)!.y - b.y) < 60; };
  const S0 = M.spawnPts![0];
  const pts: { n: string; x: number; y: number }[] = [];
  for (const p of M.spawnPts!) pts.push({ n: 'dogus', ...p });
  for (const v of M.vents) pts.push({ n: 'kapsul' + v.id, x: v.x, y: v.y });
  for (const s of M.stations) for (let k = 0; k < (s.steps?.length ?? 1); k++) for (const q of taskPoints(s, k)) pts.push({ n: 'gorev ' + s.id, ...q });
  for (const k of sabKinds(M)) for (const f of sabFix(M, k)) pts.push({ n: 'onarim ' + f.id, x: f.x, y: f.y });
  pts.push({ n: 'kamera konsolu', ...camConsoleOf(M) }); pts.push({ n: 'acil', x: M.obstacles[0].x, y: M.obstacles[0].y + 90 });
  for (const s of M.stalls!) pts.push({ n: 'kabin ' + s.id, x: s.x, y: s.y });
  assert.ok(pts.length >= 50, 'noktalar: ' + pts.length);
  const bad = pts.filter(q => q.n !== 'acil' && !(walkable(M, q.x, q.y) && reach(S0, q))).map(q => q.n);
  assert.deepEqual(bad, [], 'ulasilamayan noktalar');
  const rooms = M.rooms.filter(r => !pts.some(q => q.n !== 'acil' && roomAt(q) === r.name && reach(S0, q)));
  assert.deepEqual(rooms.map(r => r.name), [], 'ulasilamayan odalar');
  function roomAt(q: { x: number; y: number }) { return M.rooms.find(r => q.x >= r.x0 && q.x <= r.x1 && q.y >= r.y0 && q.y <= r.y1)?.name; }
});
test('Mars v0.0.7 (2): 93 esya, tum esya ve karo dosyalari mevcut', () => {
  const props = JSON.parse(rd('src/shared/data/mars-props.json')).props as { sprite: string; states?: Record<string, string> }[];
  assert.equal(props.length, 93);
  for (const p of props) { assert.ok(manifest[p.sprite], p.sprite); assert.ok(existsSync('public/art/' + manifest[p.sprite].file), p.sprite); for (const s of Object.values(p.states ?? {})) assert.ok(manifest[s], s); }
  const tj = JSON.parse(rd('public/art/map-mars/tiles.json')); assert.equal(tj.tiles.length, 12);
  for (const t of tj.tiles) { assert.ok(existsSync(`public/art/map-mars/hi/c${t.c}_r${t.r}.webp`)); assert.ok(existsSync(`public/art/map-mars/lo/c${t.c}_r${t.r}.webp`)); }
});

// ---------------- Isinlan dugmeleri ----------------
test('Isinlan dugmeleri: hen/rooster/chick ikonlari + TR/EN dosyalari manifestte, vurgu renkleri ve etiketler JSON ile uyumlu, istemci drawButton sablonunu kullanir', () => {
  const tb = JSON.parse(rd('src/shared/data/teleport-buttons.json'));
  const accents: Record<string, string> = { hen: '#7dd3ff', rooster: '#ff6b6b', chick: '#ffd23a' };
  for (const side of ['hen', 'rooster', 'chick']) {
    assert.equal(tb.buttons[side].accent, accents[side]);
    assert.ok(manifest['icon.teleport.' + side], side); assert.equal(manifest['icon.teleport.' + side].file, `btn-teleport-${side}.png`);
    for (const suf of ['', '-tr', '-en']) assert.ok(existsSync(`public/art/btn-teleport-${side}${suf}.png`), side + suf);
  }
  assert.equal(TR['tp.btn'], tb.labels.tr); assert.equal(EN['tp.btn'], tb.labels.en);
  const main = rd('src/client/main.ts');
  const fn = main.slice(main.indexOf('function teleportButton('), main.indexOf('/** Mars: kapsuldeyken'));
  assert.ok(fn.includes('TELEPORT_BTN.buttons[side].accent') && fn.includes('`teleport.${side}`') && fn.includes("t('tp.btn')"));
  assert.ok(!fn.includes('uiImg'), 'eski onceden cizilmis resim yok');
  for (const k of ["teleportButton(c, 'rooster', a)", "teleportButton(c, st.role.role === 'chick' ? 'chick' : 'hen', a)"]) assert.ok(main.includes(k), k);
});
test('Surum 0.0.7 (2) notlari: Ninja, Mars, Isinlan; TR/EN esit', () => {
  const n = NOTES.find(x => x.version === '0.0.7' && x.part === 2)!; assert.ok(n); assert.equal(n.tr.length, n.en.length); assert.ok(n.tr.length >= 3);
  assert.ok(/Ninja/.test(n.tr[0]) && /Ninja/.test(n.en[0])); assert.ok(n.tr.some(s => /Mars/.test(s) && /2192/.test(s))); assert.ok(n.tr.some(s => /Işınlan/.test(s)) && n.en.some(s => /Teleport/.test(s)));
});

// ---------------- Ninja N7 / N8 / N9 ----------------
const inboxes = new Map<number, { t: string; [k: string]: any }[]>();
function mkRoom(n = 6, map: 'skeld' | 'mars' = 'skeld') {
  const room = new Room('TEST72', () => {}, { ...DEFAULT_TIMINGS, splashMs: 0, voteResultMs: 5, ejectMs: 5, endMs: 5, taskMinScale: 0, endFx: { holdMs: 0, fadeMs: 0, inMs: 0 } }, Math.random);
  for (let i = 0; i < n; i++) { const box: { t: string }[] = []; const r = room.addPlayer('P' + i, m => { box.push(m as { t: string }); }); if (r.ok) inboxes.set(r.player.id, box); }
  room.settings.killDistance = 2; room.phase = 'playing'; room.map = map; room.playMap = map;
  const S = map === 'mars' ? M.spawnPts![0] : { x: 4800, y: 2650 };
  const ps = [...room.players.values()];
  ps.forEach((p, i) => { p.role = 'hen'; p.kind = 'hen'; p.alive = true; p.loaded = map; p.x = S.x + i * 12; p.y = S.y; p.killReadyAt = 0; p.abilityReadyAt = 0; });
  return { room, ps };
}
const setNinja = (p: Player) => { p.kind = 'ninja'; p.role = ROLE_REGISTRY.get('ninja')!.side; };
const shield = (v: Player, by: Player) => { v.shieldUntil = Date.now() + 30000; v.shieldBy = by.id; };

test('N8: Coklu kill kurbanlari kalkan yolundan gecer: kalkanli 2. kurban hayatta kalir, kalkan tukenir, digerleri olur', () => {
  const { room, ps } = mkRoom(7); setNinja(ps[0]); room.settings.rs_ninja_multi = 1 as never;
  const [nj, a, b, c, d] = ps; shield(b, d);
  assert.equal(room.ninjaMulti(nj), null);
  assert.equal(a.alive, false, 'ilk kurban olur'); assert.equal(b.alive, true, 'kalkanli 2. kurban kurtulur'); assert.equal(b.shieldUntil, 0, 'kalkan tuketildi');
  assert.equal(c.alive, false, '3. kurban olur'); assert.equal(d.alive, true, 'sinir 3 kisi');
  // kalkan tek kullanimlik: bir sonraki coklu kill b'yi oldurur
  nj.killReadyAt = 0; assert.equal(room.ninjaMulti(nj), null); assert.equal(b.alive, false);
});
test('N8: kalkanli ilk kurban da kurtulur, yanindakiler yine olur; normal kill tek kisi', () => {
  const { room, ps } = mkRoom(7); setNinja(ps[0]); room.settings.rs_ninja_multi = 0 as never;
  const [nj, a, b, c] = ps; shield(a, c);
  assert.equal(room.ninjaMulti(nj), null);
  assert.equal(a.alive, true); assert.equal(a.shieldUntil, 0); assert.equal(b.alive, false); assert.equal(c.alive, true);
  nj.killReadyAt = 0; assert.equal(room.kill(nj, c.id), null); assert.equal(c.alive, false); assert.equal(a.alive, true, 'normal kill tek kisi');
});

function lcg(seed: number) { let s = seed; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; }
test('N9: dashMove bitis noktasi HER ZAMAN yurunebilir (iki harita, rastgele baslangic/yon, rastgele kapali kapilar)', () => {
  const rnd = lcg(20261214);
  for (const id of ['skeld', 'mars'] as const) {
    const m = MAPS[id], B = m.bounds; let n = 0, moved = 0, rounded = 0;
    while (n < 12000) {
      const sx = Math.round(B.x0 + rnd() * (B.x1 - B.x0)), sy = Math.round(B.y0 + rnd() * (B.y1 - B.y0));
      if (!walkable(m, sx, sy)) continue; n++;
      const a = rnd() * Math.PI * 2, dx = Math.cos(a) * 420, dy = Math.sin(a) * 420;
      const blocks: Rect[] = n % 3 ? [] : [{ x0: sx + dx * 0.4 - 20, y0: sy + dy * 0.4 - 90, x1: sx + dx * 0.4 + 20, y1: sy + dy * 0.4 + 90 }];
      const e = dashMove(m, sx, sy, dx, dy, blocks);
      assert.ok(walkable(m, e.x, e.y), `${id} ${sx},${sy} -> ${e.x},${e.y}`);
      if (Math.hypot(e.x - sx, e.y - sy) > 20) moved++;
      if (!walkable(m, moveWithCollision(m, sx, sy, dx, dy, blocks).x, moveWithCollision(m, sx, sy, dx, dy, blocks).y)) rounded++; // eski yontem bozuk bitebilirdi
    }
    assert.ok(moved > n * 0.5, id + ' atilma gercekten hareket eder');
    void rounded;
  }
});
test('N9: Room.ninjaDash bitis noktasi yurunebilir (rastgele noktalar, iki harita)', () => {
  const rnd = lcg(77);
  for (const id of ['skeld', 'mars'] as const) {
    const { room, ps } = mkRoom(5, id); setNinja(ps[0]); const m = MAPS[id], B = m.bounds, nj = ps[0];
    for (let i = 0, n = 0; n < 600; i++) {
      const sx = Math.round(B.x0 + rnd() * (B.x1 - B.x0)), sy = Math.round(B.y0 + rnd() * (B.y1 - B.y0));
      if (!walkable(m, sx, sy)) continue; n++;
      const a = rnd() * Math.PI * 2; nj.x = sx; nj.y = sy; nj.inputs = []; nj.faceX = Math.cos(a); nj.faceY = Math.sin(a); nj.cd2ReadyAt = 0;
      assert.equal(room.ninjaDash(nj), null); assert.ok(walkable(m, nj.x, nj.y), `${id} ${sx},${sy} -> ${nj.x},${nj.y}`);
    }
  }
});

test('N7: kapali kapinin INSET payindaki oyuncu kapidan gecemez; uzaklasabilir ve kapi boyunca kayabilir', () => {
  const m = MAPS.skeld;
  // acik bir koridor bul: yatay duz zeminde dikey bir kapi dikdortgeni yerlestir
  let sx = 0, sy = 0; outer: for (let y = 400; y < 5000; y += 30) for (let x = 400; x < 6000; x += 30) { if ([-200, -100, 0, 100, 200].every(d => walkable(m, x + d, y))) { sx = x; sy = y; break outer; } }
  assert.ok(sx);
  const door: Rect = { x0: sx - 8, y0: sy - 300, x1: sx + 8, y1: sy + 300 }; // 16 genis dikey kapi
  // pay icinden (kapiya 20 px) kapiya dogru yuru: gecememeli
  for (const off of [-24, -20, -12, 12, 20, 24]) {
    let p = { x: sx + off, y: sy }; if (!walkable(m, p.x, p.y)) continue;
    for (let i = 0; i < 40; i++) p = moveWithCollision(m, p.x, p.y, -Math.sign(off) * 10, 0, [door]);
    assert.equal(Math.sign(p.x - sx), Math.sign(off), `kapidan gecti (baslangic ofset ${off})`);
  }
  // uzaklasabilir
  let q = { x: sx + 20, y: sy }; q = moveWithCollision(m, q.x, q.y, 100, 0, [door]); assert.ok(q.x > sx + 90);
  // kapi boyunca kayabilir
  q = { x: sx + 20, y: sy }; q = moveWithCollision(m, q.x, q.y, 0, 80, [door]); assert.ok(q.y > sy + 70);
  // kapinin tam icine kapanmissa disari cikabilir (sikismaz)
  q = { x: sx + 4, y: sy }; q = moveWithCollision(m, q.x, q.y, 60, 0, [door]); assert.ok(q.x > sx + 40, 'iceriden cikar');
});

test('N7: Ninja atilmasi pay icinden de kapali kapidan gecmez', () => {
  const { room, ps } = mkRoom(5, 'skeld'); setNinja(ps[0]); const nj = ps[0], m = MAPS.skeld;
  let sx = 0, sy = 0; outer: for (let y = 400; y < 5000; y += 30) for (let x = 400; x < 6000; x += 30) { if ([-300, -150, 0, 150, 300].every(d => walkable(m, x + d, y))) { sx = x; sy = y; break outer; } }
  room.doorBlocks = [{ x0: sx - 8, y0: sy - 300, x1: sx + 8, y1: sy + 300 }];
  nj.x = sx + 22; nj.y = sy; nj.inputs = []; nj.faceX = -1; nj.faceY = 0; nj.cd2ReadyAt = 0;
  assert.equal(room.ninjaDash(nj), null); assert.ok(nj.x > sx, 'kapidan gecmedi');
});

// ---------------- Ninja: normal kill ve Coklu kill AYRI beklemeler ----------------
test('Ninja ayri beklemeler: coklu kill beklemesi = 2x kill beklemesi (ayardan turetilir), ikisi birbirini sifirlamaz', () => {
  const { room, ps } = mkRoom(7); setNinja(ps[0]); const [nj, a, b, c] = ps;
  for (const cd of [20, 30]) {
    room.settings.killCooldown = cd; (room as any).timings.killCdOverrideS = undefined;
    assert.equal(room.killCdMs(), cd * 1000); assert.equal(room.multiCdMs(), cd * 2000, `coklu kill = 2x (${cd})`);
  }
  room.settings.killCooldown = 20;
  // normal kill -> yalniz kill beklemesi baslar; coklu kill hala kullanilabilir
  nj.killReadyAt = 0; nj.multiReadyAt = 0;
  let t0 = Date.now(); assert.equal(room.kill(nj, a.id), null);
  assert.ok(nj.killReadyAt >= t0 + 20000 && nj.killReadyAt <= Date.now() + 20000, 'kill 20 sn'); assert.equal(nj.multiReadyAt, 0, 'normal kill coklu kill beklemesine dokunmaz');
  assert.equal(a.alive, false); assert.equal(b.alive, true, 'normal kill tek kisi');
  assert.equal(room.kill(nj, b.id)?.ok, false, 'kill kendi beklemesinde engellenir');
  t0 = Date.now(); assert.equal(room.ninjaMulti(nj), null, 'normal kill sonrasi coklu kill kullanilir');
  assert.equal(b.alive, false); assert.equal(c.alive, false);
  assert.ok(nj.multiReadyAt >= t0 + 40000 && nj.multiReadyAt <= Date.now() + 40000, 'coklu kill 40 sn (2 x 20)');
  assert.equal(room.ninjaMulti(nj)?.ok, false, 'coklu kill kendi beklemesinde engellenir');
});
test('Ninja ayri beklemeler: coklu kill sonrasi normal kill hala kullanilir ve coklu kill beklemesini sifirlamaz', () => {
  const { room, ps } = mkRoom(8); setNinja(ps[0]); const [nj, a, b, c, d] = ps; room.settings.killCooldown = 20; (room as any).timings.killCdOverrideS = undefined;
  nj.killReadyAt = 0; nj.multiReadyAt = 0;
  assert.equal(room.ninjaMulti(nj), null); assert.equal(a.alive, false); assert.equal(b.alive, false);
  assert.equal(nj.killReadyAt, 0, 'coklu kill kill beklemesine dokunmaz');
  const multiAt = nj.multiReadyAt; assert.ok(multiAt > Date.now() + 39000);
  assert.equal(room.kill(nj, c.id), null, 'coklu kill sonrasi normal kill kullanilir'); assert.equal(c.alive, false); assert.equal(d.alive, true);
  assert.ok(nj.killReadyAt > Date.now() + 19000); assert.equal(nj.multiReadyAt, multiAt, 'normal kill coklu kill beklemesini degistirmez');
  assert.equal(room.kill(nj, d.id)?.ok, false); assert.equal(room.ninjaMulti(nj)?.ok, false);
});
test('Ninja ayri beklemeler: sunucu "me" mesaji multiInMs yalniz Ninja\'a gider; HUD her geri sayimi kendi dugmesinde gosterir', () => {
  const { room, ps } = mkRoom(6); setNinja(ps[0]); const [nj, a] = ps; room.settings.killCooldown = 20; (room as any).timings.killCdOverrideS = undefined;
  nj.killReadyAt = 0; nj.multiReadyAt = 0; room.ninjaMulti(nj);
  const me = inboxes.get(nj.id)!.filter(m => m.t === 'me').at(-1)!;
  assert.ok(me.multiInMs > 39000 && me.multiInMs <= 40000); assert.equal(me.killInMs, 0);
  room.sendMe(a); assert.equal(inboxes.get(a.id)!.filter(m => m.t === 'me').at(-1)!.multiInMs, undefined, 'baska rolde yok');
  const main = rd('src/client/main.ts');
  assert.ok(main.includes('st.multiAt = performance.now() + (m.multiInMs ?? 0)'));
  assert.ok(/button\(c, X3, 'role\.ninja\.3', kl > 0/.test(main) && main.includes('kl = Math.max(0, st.multiAt - performance.now())'));
  assert.ok(main.includes("button(c, UI.kill, 'kill', a.killLeft > 0"), 'Oldur dugmesi kendi (kill) geri sayimini gosterir');
});
