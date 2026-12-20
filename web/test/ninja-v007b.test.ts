// v0.0.7 (2) Ninja: ileri atilma (dash) + coklu kill dugmesi. Sunucu tarafi davranis ve HUD kaynak kontrolu.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { startServer } from '../src/server/server.js';
import { game, bots, setUrl, sleep, lastMsg } from './util.js';
import { MAPS, walkable, moveWithCollision } from '../src/shared/map.js';
import { DOOR_ROOMS, doorRects } from '../src/shared/sabotage.js';
import { NINJA_DASH_DIST, NINJA_DASH_CD_MS } from '../src/server/roles/roosters.js';

let srv: Awaited<ReturnType<typeof startServer>>;
before(async () => {
  srv = await startServer({ port: 0, timings: { splashMs: 0, graceMs: 600, countdownS: 1, revealMs: 100, loadTimeoutMs: 3000, voteResultMs: 100, ejectMs: 150, endMs: 400, endFx: { holdMs: 0, fadeMs: 0, inMs: 0 }, firstKillCdS: 0, killCdOverrideS: 0, taskMinScale: 0, sabCritMs: 12000, doorMs: 6000, sabCdMs: 0 } });
  setUrl(`ws://127.0.0.1:${srv.port}/ws`);
});
after(async () => { for (const b of bots) b.close(); await srv.close(); });
const roomOf = (code: string) => srv.rooms.get(code) as any;
const place = (room: any, id: number, x: number, y: number) => { const p = room.players.get(id); p.x = x; p.y = y; p.inputs = []; };
const face = (room: any, id: number, fx: number, fy: number) => { const p = room.players.get(id); p.faceX = fx; p.faceY = fy; };
const errs = (b: any) => b.msgs.filter((m: any) => m.t === 'error').length;

/** farm haritasinda (x,y)'den (fx,fy) yonunde en az `need` birim duz yurunebilir bir baslangic bul */
function openLane(fx: number, fy: number, need: number) {
  const m = MAPS.skeld;
  for (let y = 400; y < 5000; y += 25) for (let x = 400; x < 6000; x += 25) {
    let ok = true;
    for (let d = 0; d <= need && ok; d += 8) ok = walkable(m, x + fx * d, y + fy * d);
    if (ok) return { x, y };
  }
  throw new Error('acik serit yok');
}

test('Ninja: normal kill tek kisi oldurur; Coklu kill dugmesi 2 kisiyi oldurur', async () => {
  const { host, list, imp: [nj] } = await game(7, 'NM', { rc_ninja: 1, rp_ninja: 100 });
  const room = roomOf(host.code!);
  assert.equal(nj.role!.kind, 'ninja');
  const hens = list.filter(x => x.role!.role !== 'rooster');
  const [a, b, c, d] = hens;
  for (const h of hens) place(room, h.id, 5000, 4500);
  place(room, nj.id, 3000, 3000); place(room, a.id, 3050, 3000); place(room, b.id, 3080, 3000);
  nj.send({ t: 'kill', target: a.id }); await sleep(200);
  assert.equal(room.players.get(a.id).alive, false);
  assert.equal(room.players.get(b.id).alive, true, 'normal kill coklu degil');
  room.players.get(nj.id).killReadyAt = 0;
  place(room, b.id, 5000, 4500);
  place(room, nj.id, 3000, 3000); place(room, c.id, 3050, 3000); place(room, d.id, 3080, 3000);
  nj.send({ t: 'ability', action: 'multi' }); await sleep(200);
  assert.equal(room.players.get(c.id).alive, false); assert.equal(room.players.get(d.id).alive, false);
  assert.ok(lastMsg(nj, 'tp'), 'coklu kill isinlanma mesaji');
  // kill beklemesi surerken coklu kill reddedilir (test sunucusunda bekleme 0 oldugu icin elle ileri alinir)
  room.players.get(nj.id).multiReadyAt = Date.now() + 5000;
  const aliveBefore = [...room.players.values()].filter((p: any) => p.alive).length;
  nj.send({ t: 'ability', action: 'multi' }); await sleep(150);
  assert.equal([...room.players.values()].filter((p: any) => p.alive).length, aliveBefore);
});

test('Ninja: Coklu kill ve atilma baska rollerden reddedilir (rol sizintisi yok)', async () => {
  const { host, list, imp } = await game(6, 'NR', { impostors: 2 });
  const room = roomOf(host.code!);
  const others = list.filter(b => b.role!.kind !== 'ninja');
  assert.ok(others.length >= 5);
  const alive0 = [...room.players.values()].filter((p: any) => p.alive).length;
  for (const b of others) {
    const p = room.players.get(b.id); const x0 = p.x, y0 = p.y;
    const e0 = errs(b);
    b.send({ t: 'ability', action: 'dash' }); b.send({ t: 'ability', action: 'multi' }); await sleep(120);
    assert.equal(p.x, x0); assert.equal(p.y, y0, `${b.role!.kind} atilmamali`);
    assert.equal(p.cd2ReadyAt > Date.now() && b.role!.kind !== 'arsonist' && b.role!.kind !== 'psychopath', false);
    void e0;
  }
  assert.equal([...room.players.values()].filter((p: any) => p.alive).length, alive0, 'kimse olmedi');
  void imp; void host;
});

test('Ninja: atilma son hareket yonune gider, 3 sn bekleme, gorunmezligi bozmaz', async () => {
  const { host, imp: [nj] } = await game(6, 'ND', { rc_ninja: 1, rp_ninja: 100 });
  const room = roomOf(host.code!);
  const s = openLane(1, 0, NINJA_DASH_DIST + 20);
  place(room, nj.id, s.x, s.y); face(room, nj.id, 1, 0);
  nj.send({ t: 'ability' }); await sleep(120); // gorunmezlik
  const inv = room.players.get(nj.id).invisUntil; assert.ok(inv > Date.now());
  nj.send({ t: 'ability', action: 'dash' }); await sleep(200);
  const p = room.players.get(nj.id);
  assert.ok(Math.abs(p.x - (s.x + NINJA_DASH_DIST)) < 2, `atilma mesafesi: ${p.x - s.x}`);
  assert.ok(Math.abs(p.y - s.y) < 2);
  assert.equal(p.invisUntil, inv, 'gorunmezlik surer');
  const tp = lastMsg(nj, 'tp'); assert.ok(tp && Math.abs(tp.x - p.x) < 1, 'istemciye tp');
  assert.ok(p.cd2ReadyAt > Date.now() + NINJA_DASH_CD_MS - 1000 && p.cd2ReadyAt <= Date.now() + NINJA_DASH_CD_MS + 50);
  assert.ok(lastMsg(nj, 'me').ability2InMs > 1500, 'istemciye atilma beklemesi');
  // bekleme surerken ikinci atilma yok
  const x1 = p.x; nj.send({ t: 'ability', action: 'dash' }); await sleep(150);
  assert.equal(p.x, x1, 'bekleme sirasinda atilmaz');
  // gorunmezlik beklemesi atilmayi engellemez (ayri bekleme)
  p.cd2ReadyAt = 0; assert.ok(p.abilityReadyAt > Date.now());
  face(room, nj.id, -1, 0);
  nj.send({ t: 'ability', action: 'dash' }); await sleep(150);
  assert.ok(Math.abs(p.x - (x1 - NINJA_DASH_DIST)) < 2, 'ters yone atilma');
});

test('Ninja: atilma duvarda durur (duvardan gecmez)', async () => {
  const { host, imp: [nj] } = await game(6, 'NW', { rc_ninja: 1, rp_ninja: 100 });
  const room = roomOf(host.code!);
  const m = MAPS.skeld;
  // saga dogru atilinca duvara carpacak ama tamamen acik olmayan bir nokta
  let start: { x: number; y: number } | null = null;
  outer: for (let y = 400; y < 5000; y += 20) for (let x = 400; x < 6000; x += 20) {
    if (!walkable(m, x, y)) continue;
    const end = moveWithCollision(m, x, y, NINJA_DASH_DIST, 0);
    if (end.x - x > 40 && end.x - x < NINJA_DASH_DIST - 40) { start = { x, y }; break outer; }
  }
  assert.ok(start, 'duvar onunde nokta');
  place(room, nj.id, start!.x, start!.y); face(room, nj.id, 1, 0);
  nj.send({ t: 'ability', action: 'dash' }); await sleep(200);
  const p = room.players.get(nj.id);
  const exp = moveWithCollision(m, start!.x, start!.y, NINJA_DASH_DIST, 0);
  assert.ok(walkable(m, p.x, p.y), 'duvarin icinde degil');
  assert.ok(Math.abs(p.x - exp.x) < 1, 'carpisma ile ayni yerde durur');
  assert.ok(p.x - start!.x < NINJA_DASH_DIST - 40);
});

test('Ninja: atilma kapali kapidan gecmez, acik kapidan gecer', async () => {
  const { host, imp: [nj] } = await game(6, 'NK', { rc_ninja: 1, rp_ninja: 100 });
  const room = roomOf(host.code!);
  const m = MAPS.skeld;
  let setup: { x: number; y: number; fx: number; fy: number; roomName: string } | null = null;
  for (const rn of DOOR_ROOMS) for (const d of doorRects(m, rn)) {
    const horiz = d.x1 - d.x0 >= d.y1 - d.y0, cx = (d.x0 + d.x1) / 2, cy = (d.y0 + d.y1) / 2;
    for (const sgn of [1, -1]) {
      const fx = horiz ? 0 : -sgn, fy = horiz ? -sgn : 0;
      const sx = horiz ? cx : cx + sgn * 150, sy = horiz ? cy + sgn * 150 : cy;
      if (!walkable(m, sx, sy)) continue;
      const open = moveWithCollision(m, sx, sy, fx * NINJA_DASH_DIST, fy * NINJA_DASH_DIST);
      const closed = moveWithCollision(m, sx, sy, fx * NINJA_DASH_DIST, fy * NINJA_DASH_DIST, [d]);
      const passed = (q: { x: number; y: number }) => horiz ? (q.y - cy) * sgn < -10 : (q.x - cx) * sgn < -10;
      if (passed(open) && !passed(closed)) { setup = { x: sx, y: sy, fx, fy, roomName: rn }; break; }
    }
    if (setup) break;
  }
  assert.ok(setup, 'kapi senaryosu bulunamadi');
  const S = setup!;
  // once acik kapi
  place(room, nj.id, S.x, S.y); face(room, nj.id, S.fx, S.fy);
  nj.send({ t: 'ability', action: 'dash' }); await sleep(200);
  let p = room.players.get(nj.id);
  const openEnd = { x: p.x, y: p.y };
  assert.ok(Math.hypot(openEnd.x - S.x, openEnd.y - S.y) > 200, 'acik kapidan gecer');
  // kapali kapi
  room.doorReadyAt = 0; room.doorCd?.clear?.();
  nj.send({ t: 'sabotage', kind: 'door', room: S.roomName }); await sleep(200);
  assert.ok(room.doorBlocks.length > 0, 'kapi kapandi');
  p.cd2ReadyAt = 0;
  place(room, nj.id, S.x, S.y); face(room, nj.id, S.fx, S.fy);
  nj.send({ t: 'ability', action: 'dash' }); await sleep(200);
  p = room.players.get(nj.id);
  assert.ok(Math.hypot(p.x - openEnd.x, p.y - openEnd.y) > 20, 'kapali kapida durur');
  const blocks = doorRects(m, S.roomName);
  const exp = moveWithCollision(m, S.x, S.y, S.fx * NINJA_DASH_DIST, S.fy * NINJA_DASH_DIST, room.doorBlocks);
  assert.ok(Math.hypot(p.x - exp.x, p.y - exp.y) < 1);
  void blocks;
});

test('HUD: Ninja atilma ve coklu kill dugmeleri yalniz Ninja dalinda cizilir', () => {
  const main = readFileSync('src/client/main.ts', 'utf8');
  const a = main.indexOf("else if (kind === 'ninja') { // v0.0.7 (2)");
  assert.ok(a > 0, 'ninja dali var');
  const b = main.indexOf('} else if', a + 10);
  const branch = main.slice(a, b);
  assert.ok(branch.includes("'role.ninja.2'") && branch.includes("action: 'dash'"));
  assert.ok(branch.includes("'role.ninja.3'") && branch.includes("action: 'multi'"));
  assert.ok(branch.includes('st.ability2At') && branch.includes('st.multiAt'), 'bekleme sureleri gosterilir (atilma + coklu kill kendi beklemesi)');
  assert.equal(main.split("'role.ninja.2'").length - 1, 1);
  assert.equal(main.split("'role.ninja.3'").length - 1, 1);
  assert.ok(main.includes("roosterExtras(c, a);"), 'ek dugmeler horoz + canli iken cizilir');
});
