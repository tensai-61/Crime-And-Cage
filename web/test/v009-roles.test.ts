// v0.0.9 (1): Sherlock kimligi hemen gostermez; Phenomenon oku her horoz oldurme yolunda gider; istemci oku ust katmanda cizer.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { startServer } from '../src/server/server.js';
import { game, bots, setUrl, sleep, lastMsg } from './util.js';

let srv: Awaited<ReturnType<typeof startServer>>;
before(async () => {
  srv = await startServer({ port: 0, timings: { splashMs: 0, graceMs: 600, countdownS: 1, revealMs: 100, loadTimeoutMs: 3000, voteResultMs: 100, ejectMs: 150, endMs: 400, endFx: { holdMs: 0, fadeMs: 0, inMs: 0 }, firstKillCdS: 0, killCdOverrideS: 0, taskMinScale: 0, sabCdMs: 0 } });
  setUrl(`ws://127.0.0.1:${srv.port}/ws`);
});
after(async () => { for (const b of bots) b.close(); await srv.close(); });
const roomOf = (code: string) => srv.rooms.get(code) as any;
const place = (room: any, id: number, x: number, y: number) => { const p = room.players.get(id); p.x = x; p.y = y; p.inputs = []; };
const found = (b: any) => b.msgs.some((m: any) => m.t === 'notice' && m.key === 'notice.sherlockFound');

test('Sherlock: Research aninda katil cesedin yanindaysa ad GORUNMEZ; izleri takip edip uzaklasip donunce gorunur', async () => {
  const { host, list, imp: [r] } = await game(6, 'S9', { rc_sherlock: 1, rp_sherlock: 100, rs_sherlock_dur: 2 });
  const room = roomOf(host.code!); await sleep(150);
  const sh = list.find(b => b.role!.kind === 'sherlock')!;
  const v = list.find(b => b.role!.role !== 'rooster' && b !== sh)!;
  place(room, r.id, 3000, 3000); place(room, v.id, 3040, 3000);
  r.send({ t: 'kill', target: v.id }); await sleep(150);
  assert.equal(room.players.get(v.id).alive, false);
  place(room, r.id, 3060, 3000); // katil cesedin yaninda kaldi
  place(room, sh.id, 3050, 3030);
  sh.send({ t: 'ability', action: 'research' }); await sleep(300);
  assert.ok(room.research.has(sh.id));
  assert.equal(found(sh), false, 'Research aninda katilin adi gosterilmez');
  // snapshot / ceset verisinde katil kimligi yok
  for (const s of sh.snaps) for (const b of (s.bodies ?? [])) assert.equal('killer' in b, false);
  place(room, r.id, 4200, 3000); // katil uzaklasti
  place(room, sh.id, 3700, 3000); await sleep(200); // Sherlock izleri takip ederek cesetten uzaklasti
  assert.equal(found(sh), false);
  place(room, sh.id, 4150, 3000); await sleep(200); // katile yetisti
  const n = lastMsg(sh, 'notice'); assert.equal(n.key, 'notice.sherlockFound'); assert.equal(n.p.name, room.players.get(r.id).name);
  assert.equal(list.filter(b => b !== sh).some(found), false, 'kimlik yalniz Sherlock a');
});

test('Phenomenon: Ninja Coklu kill ek kurbani, zehir ve ates ile olunce de ok gider (horozlar gormez)', async () => {
  const { host, list, imp: [imp] } = await game(7, 'P9', { rc_phenomenon: 1, rp_phenomenon: 100, impostors: 1 });
  const room = roomOf(host.code!);
  const ph = list.find(b => b.role!.kind === 'phenomenon')!;
  const other = list.find(b => b.role!.role === 'hen' && b !== ph)!;
  const arrows = (b: any) => b.msgs.filter((m: any) => m.t === 'arrow').length;
  const before = arrows(other);
  room.tryKill(room.players.get(ph.id), room.players.get(imp.id), 'poison'); await sleep(100);
  assert.equal(room.players.get(ph.id).alive, false);
  assert.equal(arrows(other), before + 1, 'zehirle olen Phenomenon icin ok');
  assert.equal(arrows(imp), 0, 'horoz oku gormez');
  // ates
  room.players.get(ph.id).alive = true;
  room.tryKill(room.players.get(ph.id), room.players.get(imp.id), 'fire'); await sleep(100);
  assert.equal(arrows(other), before + 2, 'atesle olen Phenomenon icin ok');
});

test('Phenomenon oku istemcide tum katmanlarin ustunde cizilir (olum ekrani kapatmaz)', () => {
  const main = readFileSync(join(process.cwd(), 'src/client/main.ts'), 'utf8');
  assert.match(main, /drawPhenomenonArrow\(c\);\n\}/);
  const hud = main.slice(main.indexOf('function drawGameHud'), main.indexOf('function drawSabBanner'));
  assert.equal(hud.includes('st.arrow'), false, 'ok artik HUD icinde degil');
  const render = main.slice(main.indexOf('function render('), main.indexOf('function drawPhenomenonArrow'));
  assert.ok(render.indexOf('st.killedAt < 2200') < render.indexOf('drawPhenomenonArrow(c)'), 'olum ekranindan sonra');
});
