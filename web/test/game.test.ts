// Faz 2: oldurme, ceset, bildirme, acil toplanti, oylama, atilma, kazanma, hayalet, sohbet, gorev, vent, gorunurluk.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from '../src/server/server.js';
import { Bot } from './bot.js';
import { MAPS, walkable, VENTS, CAF_TABLE } from '../src/shared/map.js';
import { stationById } from '../src/shared/tasks.js';

let srv: Awaited<ReturnType<typeof startServer>>;
let url = '';
const bots: Bot[] = [];
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
before(async () => {
  srv = await startServer({ port: 0, timings: { graceMs: 600, countdownS: 1, revealMs: 100, loadTimeoutMs: 3000, voteResultMs: 100, ejectMs: 150, endMs: 400, firstKillCdS: 0, killCdOverrideS: 0, taskMinScale: 0 } });
  url = `ws://127.0.0.1:${srv.port}/ws`;
});
after(async () => { for (const b of bots) b.close(); await srv.close(); });

async function game(n: number, prefix: string, settings: Record<string, number | boolean>) {
  const host = new Bot(url, prefix + 0); bots.push(host); await host.open();
  host.send({ t: 'create', name: host.name }); await host.wait(m => m.t === 'joined');
  const list = [host];
  for (let i = 1; i < n; i++) {
    const b = new Bot(url, prefix + i); bots.push(b); await b.open();
    b.send({ t: 'join', name: b.name, code: host.code }); await b.wait(m => m.t === 'joined'); list.push(b);
  }
  for (const [key, value] of Object.entries({ playerSpeed: 3, discussionTime: 0, votingTime: 0, emergencyCooldown: 0, ...settings })) host.send({ t: 'setting', key, value });
  await sleep(150);
  host.send({ t: 'start' });
  await Promise.all(list.map(b => b.wait(m => m.t === 'phase' && m.phase === 'playing', 5000, 'playing')));
  for (const b of list) b.snaps.length = 0;
  await Promise.all(list.map(b => b.wait(m => m.t === 'snap')));
  const imp = list.filter(b => b.role!.role === 'impostor'), crew = list.filter(b => b.role!.role === 'crewmate');
  return { host, list, imp, crew };
}
const lastMsg = <T extends string>(b: Bot, t: T) => [...b.msgs].reverse().find(m => m.t === t) as any;
function pos(b: Bot) { const s = b.snaps.at(-1)!.players.find(p => p.id === b.id)!; return { x: s.x, y: s.y }; }
/** 50 birimlik izgarada BFS ile yol bul, adim adim yuru (sunucu yetkili). */
function path(from: { x: number; y: number }, to: { x: number; y: number }) {
  const G = 50, m = MAPS.skeld, k = (x: number, y: number) => `${x},${y}`;
  const snap = (p: { x: number; y: number }) => { const x = Math.round(p.x / G) * G, y = Math.round(p.y / G) * G;
    for (let r = 0; r < 6; r++) for (const [dx, dy] of [[0, 0], [G, 0], [-G, 0], [0, G], [0, -G], [G, G], [-G, -G], [G, -G], [-G, G]]) if (walkable(m, x + dx * r, y + dy * r)) return [x + dx * r, y + dy * r];
    return [x, y]; };
  const [sx, sy] = snap(from), [gx, gy] = snap(to);
  const prev = new Map<string, string | null>([[k(sx, sy), null]]); const q = [[sx, sy]];
  for (let i = 0; i < q.length; i++) { const [x, y] = q[i]; if (x === gx && y === gy) break;
    for (const [dx, dy] of [[G, 0], [-G, 0], [0, G], [0, -G]]) { const nx = x + dx, ny = y + dy, nk = k(nx, ny);
      if (!prev.has(nk) && walkable(m, nx, ny)) { prev.set(nk, k(x, y)); q.push([nx, ny]); } } }
  const out: { x: number; y: number }[] = []; let c: string | null | undefined = k(gx, gy);
  while (c) { const [x, y] = c.split(',').map(Number); out.unshift({ x, y }); c = prev.get(c); }
  out.push(to);
  return out;
}
async function walkTo(b: Bot, to: { x: number; y: number }, within = 30, ghost = false) {
  const pts = ghost ? [to] : path(pos(b), to);
  const t0 = Date.now();
  for (const wp of pts) {
    const tol = wp === to ? within : 40;
    for (;;) {
      if (Date.now() - t0 > 15000) throw new Error(`${b.name} yuruyemedi ${JSON.stringify(pos(b))} -> ${JSON.stringify(wp)} hedef ${JSON.stringify(to)} snaps=${b.snaps.length} ack=${b.snaps.at(-1)?.players.find(p => p.id === b.id)?.ack} seq=${b.seq}`);
      const p = pos(b), dx = wp.x - p.x, dy = wp.y - p.y, d = Math.hypot(dx, dy);
      if (d <= tol) break;
      // her taze anlik goruntude 2 girdi (sunucu 2 tikte bir gonderir) -> eski konumla salinim olmaz
      const s = Math.min(1, d / 2 / 54);
      for (let i = 0; i < 2; i++) b.send({ t: 'input', seq: ++b.seq, mx: dx / d * s, my: dy / d * s });
      const want = b.seq;
      await b.wait(m => m.t === 'snap' && (m.players.find(p => p.id === b.id)?.ack ?? 0) >= want, 2000, 'snap');
    }
  }
  await sleep(150);
}
const err = (b: Bot) => b.wait<any>(m => m.t === 'error', 2000, 'hata');

test('oldurme, ceset, hayalet, sohbet kurallari, bildirme, oylama, atilma, Crewmate zaferi', async () => {
  const { host, list, imp: [imp], crew } = await game(5, 'K', { killDistance: 1, confirmEjects: true });
  const [victim, reporter, c3, c4] = crew;
  // uzak hedef reddedilir
  const far = crew.reduce((a, b) => (Math.hypot(pos(b).x - pos(imp).x, pos(b).y - pos(imp).y) > Math.hypot(pos(a).x - pos(imp).x, pos(a).y - pos(imp).y) ? b : a));
  if (Math.hypot(pos(far).x - pos(imp).x, pos(far).y - pos(imp).y) > 260) { imp.send({ t: 'kill', target: far.id }); assert.equal((await err(imp)).code, 'denied'); }
  // Crewmate oldureMEZ
  victim.send({ t: 'kill', target: reporter.id }); assert.equal((await err(victim)).code, 'denied');
  await walkTo(imp, pos(victim), 120);
  imp.send({ t: 'kill', target: victim.id });
  await victim.wait(m => m.t === 'killed', 3000, 'killed');
  await sleep(300);
  assert.equal(lastMsg(victim, 'me').alive, false);
  // yasayanlar hayaleti asla almaz; ceset yakindakine gorunur
  for (const b of [reporter, c3, c4, imp]) for (const s of b.snaps.slice(-3)) assert.ok(!s.players.some(p => p.id === victim.id), `${b.name} hayaleti gordu`);
  assert.ok(imp.snaps.at(-1)!.bodies.some(x => x.id === victim.id), 'ceset gorunmeli');
  // hayalet duvardan gecer
  await walkTo(victim, { x: -1500, y: -2700 }, 40, true);
  assert.equal(walkable(MAPS.skeld, pos(victim).x, pos(victim).y), false, 'hayalet duvar icinde olmali');
  // hayalet sohbeti sadece hayaletlere; yasayan oyun sirasinda yazamaz
  victim.send({ t: 'chat', text: 'boo' });
  await victim.wait(m => m.t === 'chat' && m.text === 'boo');
  reporter.send({ t: 'chat', text: 'selam' }); assert.equal((await err(reporter)).code, 'denied');
  // bildir: cesede yuru
  const body = imp.snaps.at(-1)!.bodies[0];
  reporter.send({ t: 'report' });
  if (Math.hypot(pos(reporter).x - body.x, pos(reporter).y - body.y) > 320) assert.equal((await err(reporter)).code, 'denied');
  await walkTo(reporter, body, 150);
  reporter.send({ t: 'report' });
  await Promise.all(list.map(b => b.wait(m => m.t === 'meeting', 2000, 'toplanti')));
  const mt = lastMsg(host, 'meeting').m;
  assert.equal(mt.body, victim.id); assert.equal(mt.caller, reporter.id); assert.equal(mt.stage, 'voting');
  await host.waitRoom(r => r.players.find(p => p.id === victim.id)!.dead);
  // toplanti sohbeti: yasayan herkese, hayalet sadece hayaletlere
  c3.send({ t: 'chat', text: 'ben gordum' });
  await Promise.all(list.map(b => b.wait(m => m.t === 'chat' && m.text === 'ben gordum')));
  victim.send({ t: 'chat', text: 'hayalet' }); await victim.wait(m => m.t === 'chat' && m.text === 'hayalet');
  await sleep(200);
  for (const b of [reporter, c3, c4, imp]) assert.ok(!b.msgs.some(m => m.t === 'chat' && (m.text === 'hayalet' || m.text === 'boo')), `${b.name} hayalet sohbetini gordu`);
  // hayalet oy veremez; herkes Impostor'a oy verir
  victim.send({ t: 'vote', target: imp.id }); assert.equal((await err(victim)).code, 'denied');
  for (const b of [reporter, c3, c4]) b.send({ t: 'vote', target: imp.id });
  imp.send({ t: 'vote', target: -1 });
  c3.send({ t: 'vote', target: -1 }); // ikinci oy reddedilir
  const res = await host.wait<any>(m => m.t === 'meeting' && m.m.stage === 'results');
  const ti = res.m.tally.find((t: any) => t.target === imp.id);
  assert.equal(ti.count, 3); assert.deepEqual(ti.voters.slice().sort(), [reporter.id, c3.id, c4.id].sort());
  const ej = await host.wait<any>(m => m.t === 'eject');
  assert.equal(ej.id, imp.id); assert.equal(ej.wasImpostor, true); assert.equal(ej.remaining, 0);
  const end = lastMsg(host, 'end') ?? await host.wait<any>(m => m.t === 'end', 3000, 'end');
  assert.equal(end.winner, 'crew'); assert.deepEqual(end.impostors, [imp.id]);
  await host.waitRoom(r => r.phase === 'lobby', 2000, 'lobiye donus');
  assert.ok(host.room!.players.every(p => !p.dead));
});

test('acil toplanti (hak + konum), gec/esitlik, gizli oy, onaysiz atilma, Impostor zaferi', async () => {
  const { host, list, imp: [imp], crew } = await game(4, 'E', { emergencyMeetings: 1, anonymousVotes: true, confirmEjects: false });
  const [a, b, c] = crew;
  a.send({ t: 'emergency' });
  if (Math.hypot(pos(a).x - CAF_TABLE.x, pos(a).y - CAF_TABLE.y) > 300) assert.equal((await err(a)).code, 'denied');
  await walkTo(a, { x: CAF_TABLE.x, y: CAF_TABLE.y + 240 }, 30);
  a.send({ t: 'emergency' });
  await host.wait<any>(m => m.t === 'meeting');
  assert.equal(lastMsg(host, 'meeting').m.body, -1);
  // 2 gec, 2 farkli: gec en yuksek -> kimse atilmaz; gizli oyda oy verenler bos
  a.send({ t: 'vote', target: -1 }); b.send({ t: 'vote', target: -1 }); c.send({ t: 'vote', target: imp.id }); imp.send({ t: 'vote', target: c.id });
  const res = await host.wait<any>(m => m.t === 'meeting' && m.m.stage === 'results');
  for (const t of res.m.tally) assert.deepEqual(t.voters, []);
  assert.equal(res.m.tally.find((t: any) => t.target === -1).count, 2);
  const ej = await host.wait<any>(m => m.t === 'eject');
  assert.equal(ej.id, -1); assert.equal(ej.wasImpostor, undefined);
  await Promise.all(list.map(x => x.wait(m => m.t === 'phase' && m.phase === 'playing')));
  for (const x of list) x.snaps.length = 0;
  await Promise.all(list.map(x => x.wait(m => m.t === 'snap')));
  // hak bitti
  await walkTo(a, { x: CAF_TABLE.x, y: CAF_TABLE.y + 240 }, 30);
  a.send({ t: 'emergency' }); assert.equal((await err(a)).code, 'denied');
  // esitlik: yeni toplanti icin b cagirir (hakki var), 1-1 -> kimse atilmaz
  await walkTo(b, { x: CAF_TABLE.x + 240, y: CAF_TABLE.y }, 30);
  b.send({ t: 'emergency' }); await host.wait<any>(m => m.t === 'meeting' && m.m.stage === 'voting');
  a.send({ t: 'vote', target: imp.id }); imp.send({ t: 'vote', target: a.id }); b.send({ t: 'vote', target: -1 }); c.send({ t: 'vote', target: c.id });
  const ej2 = await host.wait<any>(m => m.t === 'eject' && m !== ej);
  assert.equal(ej2.id, -1); assert.equal(ej2.tie, true);
  await Promise.all(list.map(x => x.wait(m => m.t === 'phase' && m.phase === 'playing')));
  for (const x of list) x.snaps.length = 0;
  await Promise.all(list.map(x => x.wait(m => m.t === 'snap')));
  // Impostor iki kisiyi oldurur -> 1'e 1 -> Impostor kazanir
  for (const v of [a, b]) { await walkTo(imp, pos(v), 120); imp.send({ t: 'kill', target: v.id }); await v.wait(m => m.t === 'killed', 3000, 'killed'); }
  const end = lastMsg(host, 'end') ?? await host.wait<any>(m => m.t === 'end', 3000, 'end');
  assert.equal(end.winner, 'impostor');
});

test('ventler (ag, sadece Impostor, gizlilik), gorunurluk filtresi, gorevler ve gorev zaferi', async () => {
  const { host, list, imp: [imp], crew } = await game(4, 'V', { commonTasks: 0, longTasks: 0, shortTasks: 1, crewVision: 1, impostorVision: 1 });
  // Crewmate vent kullanamaz
  crew[0].send({ t: 'vent', action: 'enter' }); assert.equal((await err(crew[0])).code, 'denied');
  // Impostor kafeterya ventine yurur, girer: yakindaki Crewmate onu artik gormez
  const v7 = VENTS[7];
  await walkTo(crew[1], { x: v7.x - 250, y: v7.y + 150 }, 40);
  await walkTo(imp, v7, 60);
  assert.ok(crew[1].snaps.at(-1)!.players.some(p => p.id === imp.id), 'yakindaki oyuncu gorunmeli');
  imp.send({ t: 'vent', action: 'enter' });
  await imp.wait<any>(m => m.t === 'me' && m.vent === 7);
  await sleep(250);
  assert.ok(!crew[1].snaps.at(-1)!.players.some(p => p.id === imp.id), 'ventteki Impostor gizli olmali');
  imp.send({ t: 'vent', action: 'move', to: 0 }); assert.equal((await err(imp)).code, 'denied'); // bagli degil
  imp.send({ t: 'vent', action: 'move', to: 8 });
  const tp = await imp.wait<any>(m => m.t === 'tp');
  assert.deepEqual([tp.x, tp.y], [VENTS[8].x, VENTS[8].y]);
  imp.send({ t: 'vent', action: 'exit' });
  await imp.wait<any>(m => m.t === 'me' && m.vent === -1);
  await sleep(250);
  // gorunurluk: Admin'deki Impostor, kafeteryadaki Crewmate'e gonderilmez
  assert.ok(!crew[1].snaps.at(-1)!.players.some(p => p.id === imp.id), 'uzaktaki oyuncu sizmamali');
  // Impostor sahte gorev tamamlayamaz
  const fake = lastMsg(imp, 'me').tasks[0];
  imp.send({ t: 'taskDone', id: fake.id }); assert.equal((await err(imp)).code, 'denied');
  // baslatmadan bitirme reddedilir
  const t0 = lastMsg(crew[0], 'me').tasks[0];
  crew[0].send({ t: 'taskDone', id: t0.id }); assert.equal((await err(crew[0])).code, 'denied');
  // her Crewmate kendi gorevine gidip yapar -> gorev cubugu ilerler -> Crewmate zaferi
  const pcts: number[] = [];
  const myTask = new Map(crew.map(c => [c, lastMsg(c, 'me').tasks[0]]));
  host.msgs.length = 0;
  await Promise.all(crew.map(async c => {
    const task = myTask.get(c);
    const st = stationById(task.id)!;
    await walkTo(c, st, 120);
    c.send({ t: 'taskStart', id: task.id });
    await sleep(50);
    c.send({ t: 'taskDone', id: task.id });
  }));
  const end = lastMsg(host, 'end') ?? await host.wait<any>(m => m.t === 'end', 4000, 'end');
  for (const m of host.msgs) if (m.t === 'taskbar') pcts.push(m.pct);
  assert.equal(end.winner, 'crew'); assert.match(end.reason, /görev/i);
  assert.ok(pcts.length >= 2 && pcts.at(-1) === 1, `gorev cubugu: ${pcts}`);
  for (const b of list) b.close();
});
