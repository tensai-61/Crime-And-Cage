// v0.0.8 (1) son 4 rol: Security Guard, Sherlock Holmes, Chameleon, Custodian (sunucu davranisi, rol sizintisi yok).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from '../src/server/server.js';
import { game, bots, setUrl, sleep, lastMsg } from './util.js';
import { MAPS, walkable } from '../src/shared/map.js';
import { DISGUISE_ALIAS_BASE, CUSTODIAN_MAX_VENTS } from '../src/shared/v008.js';

let srv: Awaited<ReturnType<typeof startServer>>;
before(async () => {
  srv = await startServer({ port: 0, timings: { splashMs: 0, graceMs: 600, countdownS: 1, revealMs: 100, loadTimeoutMs: 3000, voteResultMs: 100, ejectMs: 150, endMs: 400, endFx: { holdMs: 0, fadeMs: 0, inMs: 0 }, firstKillCdS: 0, killCdOverrideS: 0, taskMinScale: 0, sabCritMs: 12000, doorMs: 6000, sabCdMs: 0 } });
  setUrl('ws://127.0.0.1:' + srv.port + '/ws');
});
after(async () => { for (const b of bots) b.close(); await srv.close(); });
const roomOf = (code: string) => srv.rooms.get(code) as any;
const place = (room: any, id: number, x: number, y: number) => { const p = room.players.get(id); p.x = x; p.y = y; p.inputs = []; };
/** farm'da birbirinden uzak yurunebilir noktalar */
function spots(n: number, gap = 400) {
  const m = MAPS.skeld, out: { x: number; y: number }[] = [];
  for (let y = 600; y < 4000 && out.length < n; y += 50) for (let x = 600; x < 7000 && out.length < n; x += 50) {
    if ([0, 60, -60].every(d => walkable(m, x + d, y) && walkable(m, x, y + d)) && out.every(q => Math.hypot(q.x - x, q.y - y) > gap) && m.vents.every(v => Math.hypot(v.x - x, v.y - y) > 400)) out.push({ x, y });
  }
  return out;
}
const S = spots(12);
const byKind = (list: any[], k: string) => list.find(b => b.role!.kind === k)!;

test('Security Guard: 10 sn bekleme, limit asilinca en eski kamera silinir, duvara konmaz, panel; baska roller kullanamaz', async () => {
  const { host, list } = await game(6, 'SG', { rc_securityGuard: 1, rp_securityGuard: 100, rs_securityGuard_max: 0 }); // limit 2
  const room = roomOf(host.code!); await sleep(150);
  const g = byKind(list, 'securityGuard'), gp = room.players.get(g.id);
  const other = list.find(b => b !== g)!;
  other.send({ t: 'ability', action: 'place' }); other.send({ t: 'ability', action: 'view' }); await sleep(120);
  assert.equal(room.guardCams.size, 0, 'baska rol kamera koyamaz');
  place(room, g.id, S[0].x, S[0].y); g.send({ t: 'ability', action: 'place' }); await sleep(120);
  assert.equal(room.guardCams.get(g.id).length, 1);
  place(room, g.id, S[1].x, S[1].y); g.send({ t: 'ability', action: 'place' }); await sleep(120);
  assert.equal(room.guardCams.get(g.id).length, 1, 'cd 10 sn: ikinci yerlestirme reddedilir');
  assert.ok(gp.abilityReadyAt - Date.now() > 9000 && gp.abilityReadyAt - Date.now() <= 10000);
  const first = room.guardCams.get(g.id)[0].id;
  for (const s of [S[1], S[2]]) { gp.abilityReadyAt = 0; place(room, g.id, s.x, s.y); g.send({ t: 'ability', action: 'place' }); await sleep(120); }
  const cams = room.guardCams.get(g.id);
  assert.equal(cams.length, 2, 'limit 2'); assert.ok(!cams.some((c: any) => c.id === first), 'en eski silindi');
  gp.abilityReadyAt = 0; place(room, g.id, 5, 5); g.send({ t: 'ability', action: 'place' }); await sleep(120);
  assert.equal(room.guardCams.get(g.id).length, 2, 'duvar icine konmaz'); assert.ok(gp.abilityReadyAt < Date.now());
  place(room, g.id, S[0].x, S[0].y); g.send({ t: 'ability', action: 'view' }); await sleep(200);
  const cv = lastMsg(g, 'camview'); assert.equal(cv.on, true); assert.equal(cv.guard, true); assert.equal(cv.feeds.length, 2);
  assert.equal(other.msgs.filter((m: any) => m.t === 'camview' && m.guard).length, 0, 'kamera bilgisi yalniz Guard a');
  room.players.get(host.id).send = room.players.get(host.id).send; // no-op
  room.startMeeting(room.players.get(other.id), -1); await sleep(100);
  assert.equal(room.guardViewers.size, 0, 'toplanti paneli kapatir'); assert.equal(room.guardCams.get(g.id).length, 2, 'kameralar kalir');
});

test('Sherlock: Research cesedi kilitler, izler yalniz Sherlock a, katile yetisince kimlik, sure bitince otomatik rapor', async () => {
  const { host, list, imp: [r] } = await game(6, 'SH', { rc_sherlock: 1, rp_sherlock: 100, rs_sherlock_dur: 0 });
  const room = roomOf(host.code!); await sleep(150);
  const sh = byKind(list, 'sherlock'), hens = list.filter(b => b.role!.role !== 'rooster' && b !== sh);
  const [v, w] = hens;
  list.forEach((b, i) => place(room, b.id, S[i + 3].x, S[i + 3].y));
  place(room, r.id, S[0].x, S[0].y); place(room, v.id, S[0].x + 40, S[0].y);
  r.send({ t: 'kill', target: v.id }); await sleep(150);
  assert.equal(room.players.get(v.id).alive, false);
  place(room, r.id, S[1].x, S[1].y); await sleep(120); // katil uzaklasti (iz)
  place(room, sh.id, S[0].x + 60, S[0].y);
  w.send({ t: 'ability', action: 'research' }); await sleep(100);
  assert.equal(room.research.size, 0, 'Sherlock olmayan Research yapamaz');
  sh.send({ t: 'ability', action: 'research' }); await sleep(150);
  assert.ok(room.research.has(sh.id)); assert.equal(room.research.get(sh.id).killer, r.id);
  const pr = lastMsg(sh, 'prints'); assert.ok(pr && pr.pts.length >= 1 && pr.mode === 'red');
  assert.equal(list.filter(b => b !== sh).some(b => b.msgs.some((m: any) => m.t === 'prints')), false, 'izler yalniz Sherlock a');
  place(room, w.id, S[0].x + 50, S[0].y + 20); w.send({ t: 'report' }); await sleep(120);
  assert.equal(room.phase, 'playing', 'arastirilan ceset raporlanamaz');
  place(room, sh.id, S[1].x + 30, S[1].y); await sleep(150);
  const n = lastMsg(sh, 'notice'); assert.equal(n.key, 'notice.sherlockFound'); assert.equal(n.p.name, room.players.get(r.id).name);
  assert.equal(list.filter(b => b !== sh).some(b => b.msgs.some((m: any) => m.t === 'notice' && m.key === 'notice.sherlockFound')), false);
  room.research.get(sh.id).until = Date.now(); await sleep(150);
  assert.equal(room.phase, 'meeting', 'sure bitince otomatik rapor');
  assert.equal(room.meeting.caller, sh.id); assert.equal(room.meeting.body, v.id);
});

test('Chameleon: tavuklar takma id + hedef gorunumu alir (gercek id sizmaz), horoz arkadasi gercek id, kill kiligi bozmaz, toplanti bitirir', async () => {
  const { host, list, imp } = await game(8, 'CH', { impostors: 2, rc_chameleon: 1, rp_chameleon: 100, rs_chameleon_dur: 5 }); // sinirsiz
  const room = roomOf(host.code!); await sleep(150);
  const ch = byKind(list, 'chameleon'), mate = imp.find(b => b !== ch)!, hens = list.filter(b => b.role!.role !== 'rooster');
  const [a, b, c] = hens;
  list.forEach((x, i) => place(room, x.id, S[i + 2].x, S[i + 2].y));
  hens[0].send({ t: 'ability', target: b.id }); await sleep(100);
  assert.equal(room.disguise.size, 0, 'baska rol kilik alamaz');
  place(room, ch.id, S[0].x, S[0].y); place(room, a.id, S[0].x + 50, S[0].y); place(room, b.id, S[0].x + 140, S[0].y); place(room, mate.id, S[0].x - 120, S[0].y);
  ch.send({ t: 'ability', target: a.id }); await sleep(250);
  const d = room.disguise.get(ch.id); assert.ok(d); assert.equal(d.as, a.id); assert.equal(d.until, 0, 'sinirsiz');
  const sb = b.snaps.at(-1)!.players;
  assert.ok(!sb.some((p: any) => p.id === ch.id), 'tavuk Chameleon un gercek id sini gormez');
  const al = sb.find((p: any) => p.id >= DISGUISE_ALIAS_BASE); assert.ok(al); assert.equal(al.lk, a.id);
  const sm = mate.snaps.at(-1)!.players.find((p: any) => p.id === ch.id); assert.equal(sm?.lk, a.id, 'horoz arkadasi gercek id');
  // kill kiligi BOZMAZ (Zeyd 14 Ara)
  room.players.get(ch.id).killReadyAt = 0;
  b.send({ t: 'ability' }); // no-op
  ch.send({ t: 'kill', target: a.id }); await sleep(150);
  assert.equal(room.players.get(a.id).alive, false); assert.ok(room.disguise.has(ch.id), 'kill sonrasi kilik surer');
  // takma id ile hedefleme (Police vb.) gercek oyuncuya gider
  assert.equal(room.resolveId(room.disguise.get(ch.id).alias), ch.id);
  room.startMeeting(room.players.get(b.id), -1); await sleep(100);
  assert.equal(room.disguise.size, 0, 'toplanti kiligi sifirlar');
  void c;
});

test('Custodian: en yakin vente bagli vent, Engineer kullanir, Vent Tech temizler, oyun basi 15 limit, baska roller acamaz', async () => {
  const { host, list } = await game(8, 'CU', { rc_custodian: 1, rp_custodian: 100, rc_engineer: 1, rp_engineer: 100, rc_ventTech: 1, rp_ventTech: 100 });
  const room = roomOf(host.code!); await sleep(150);
  const cu = byKind(list, 'custodian'), en = byKind(list, 'engineer'), vt = byKind(list, 'ventTech');
  en.send({ t: 'ability', action: 'vent' }); await sleep(80);
  assert.equal(room.ventsMade, 0);
  const base = MAPS.skeld.vents.length;
  place(room, cu.id, S[0].x, S[0].y); cu.send({ t: 'ability' }); await sleep(150);
  assert.equal(room.vents.length, base + 1);
  assert.ok(room.players.get(cu.id).abilityReadyAt > Date.now() + 25000, 'bekleme 30 sn (varsayilan)');
  const nv = room.vents[base], near = MAPS.skeld.vents.slice().sort((p, q) => Math.hypot(p.x - nv.x, p.y - nv.y) - Math.hypot(q.x - nv.x, q.y - nv.y))[0];
  assert.deepEqual(nv.links, [near.id]); assert.ok(room.vents[near.id].links.includes(base), 'iki yonlu');
  assert.ok(!MAPS.skeld.vents[near.id].links.includes(base), 'harita verisi degismez');
  assert.ok(list.every(b => lastMsg(b, 'vents')?.list?.length === base + 1), 'herkes vent agini alir');
  room.players.get(en.id).ventReadyAt = 0; place(room, en.id, nv.x, nv.y); en.send({ t: 'vent', action: 'enter' }); await sleep(120);
  assert.equal(room.players.get(en.id).vent, base, 'Engineer yeni venti kullanir');
  en.send({ t: 'vent', action: 'move', to: near.id }); await sleep(100); assert.equal(room.players.get(en.id).vent, near.id);
  en.send({ t: 'vent', action: 'move', to: base }); await sleep(100); assert.equal(room.players.get(en.id).vent, base);
  room.players.get(vt.id).abilityReadyAt = 0; place(room, vt.id, nv.x + 30, nv.y); vt.send({ t: 'ability' }); await sleep(120);
  assert.equal(room.players.get(en.id).vent, -1, 'Vent Tech yeni venti temizler');
  const cp = room.players.get(cu.id);
  cp.abilityReadyAt = 0; cu.send({ t: 'ability' }); await sleep(100);
  assert.equal(room.vents.length, base + 1, 'mevcut vente cok yakin: reddedilir');
  cp.abilityReadyAt = 0; room.ventsMade = CUSTODIAN_MAX_VENTS; place(room, cu.id, S[1].x, S[1].y); cu.send({ t: 'ability' }); await sleep(100);
  assert.equal(room.vents.length, base + 1, 'oyun basi 15 limit');
});
