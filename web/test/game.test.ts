// Faz 2: oldurme, ceset, bildirme, acil toplanti, oylama, atilma, kazanma, hayalet, sohbet, gorev, vent, gorunurluk.
import { taskDef } from '../src/shared/taskdefs.js';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from '../src/server/server.js';
import { Bot } from './bot.js';
import { game, lastMsg, pos, walkTo, err, bots, setUrl, sleep } from './util.js';
import { MAPS, walkable, VENTS, CAF_TABLE } from '../src/shared/map.js';
import { stationById } from '../src/shared/tasks.js';

let srv: Awaited<ReturnType<typeof startServer>>;
before(async () => {
  srv = await startServer({ port: 0, timings: { splashMs: 0, graceMs: 600, countdownS: 1, revealMs: 100, loadTimeoutMs: 3000, voteResultMs: 100, ejectMs: 150, endMs: 400, endFx: { holdMs: 0, fadeMs: 0, inMs: 0 }, firstKillCdS: 0, killCdOverrideS: 0, taskMinScale: 0 } });
  setUrl(`ws://127.0.0.1:${srv.port}/ws`);
});
after(async () => { for (const b of bots) b.close(); await srv.close(); });


const BELL = MAPS.skeld.emergency;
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
  assert.equal(imp.snaps.at(-1)!.bodies.find(x => x.id === victim.id)!.bone, true, 'Tavuk cesedi kemikli');
  // hayalet duvardan gecer
  await walkTo(victim, { x: 4875, y: 3375 }, 40, true);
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
  assert.equal(end.winner, 'hen'); assert.deepEqual(end.impostors, [imp.id]);
  await host.waitRoom(r => r.phase === 'lobby', 2000, 'lobiye donus');
  assert.ok(host.room!.players.every(p => !p.dead));
});

test('acil toplanti (hak + konum), gec/esitlik, gizli oy, onaysiz atilma, Impostor zaferi', async () => {
  const { host, list, imp: [imp], crew } = await game(5, 'E', { emergencyMeetings: 1, anonymousVotes: true, confirmEjects: false });
  const [a, b, c, d] = crew;
  a.send({ t: 'emergency' });
  if (Math.hypot(pos(a).x - BELL.x, pos(a).y - BELL.y) > 300) assert.equal((await err(a)).code, 'denied');
  await walkTo(a, BELL, 150);
  a.send({ t: 'emergency' });
  await host.wait<any>(m => m.t === 'meeting');
  assert.equal(lastMsg(host, 'meeting').m.body, -1);
  // 2 gec, 2 farkli: gec en yuksek -> kimse atilmaz; gizli oyda oy verenler bos
  a.send({ t: 'vote', target: -1 }); b.send({ t: 'vote', target: -1 }); c.send({ t: 'vote', target: imp.id }); imp.send({ t: 'vote', target: c.id }); d.send({ t: 'vote', target: -1 });
  const res = await host.wait<any>(m => m.t === 'meeting' && m.m.stage === 'results');
  for (const t of res.m.tally) assert.deepEqual(t.voters, []);
  assert.equal(res.m.tally.find((t: any) => t.target === -1).count, 3);
  const ej = await host.wait<any>(m => m.t === 'eject');
  assert.equal(ej.id, -1); assert.equal(ej.wasImpostor, undefined);
  await Promise.all(list.map(x => x.wait(m => m.t === 'phase' && m.phase === 'playing')));
  for (const x of list) x.snaps.length = 0;
  await Promise.all(list.map(x => x.wait(m => m.t === 'snap')));
  // hak bitti
  await walkTo(a, BELL, 150);
  a.send({ t: 'emergency' }); assert.equal((await err(a)).code, 'denied');
  // esitlik: yeni toplanti icin b cagirir (hakki var), 1-1 -> kimse atilmaz
  await walkTo(b, BELL, 150);
  b.send({ t: 'emergency' }); await host.wait<any>(m => m.t === 'meeting' && m.m.stage === 'voting');
  a.send({ t: 'vote', target: imp.id }); imp.send({ t: 'vote', target: a.id }); b.send({ t: 'vote', target: -1 }); c.send({ t: 'vote', target: c.id }); d.send({ t: 'vote', target: b.id });
  const ej2 = await host.wait<any>(m => m.t === 'eject' && m !== ej);
  assert.equal(ej2.id, -1); assert.equal(ej2.tie, true);
  await Promise.all(list.map(x => x.wait(m => m.t === 'phase' && m.phase === 'playing')));
  for (const x of list) x.snaps.length = 0;
  await Promise.all(list.map(x => x.wait(m => m.t === 'snap')));
  // Horoz uc kisiyi oldurur -> 1'e 1 -> Impostor kazanir
  for (const v of [a, b, c]) { await walkTo(imp, pos(v), 120); imp.send({ t: 'kill', target: v.id }); await v.wait(m => m.t === 'killed', 3000, 'killed'); }
  const end = lastMsg(host, 'end') ?? await host.wait<any>(m => m.t === 'end', 3000, 'end');
  assert.equal(end.winner, 'rooster');
});

test('ventler (ag, sadece Impostor, gizlilik), gorunurluk filtresi, gorevler ve gorev zaferi', async () => {
  const { host, list, imp: [imp], crew } = await game(5, 'V', { commonTasks: 0, longTasks: 0, shortTasks: 1, crewVision: 1, impostorVision: 1 });
  // Crewmate vent kullanamaz
  crew[0].send({ t: 'vent', action: 'enter' }); assert.equal((await err(crew[0])).code, 'denied');
  // Impostor kafeterya ventine yurur, girer: yakindaki Crewmate onu artik gormez
  const v7 = VENTS[7]; // vent 8 (Kiler), ag 8-11-7
  await walkTo(crew[1], v7, 260);
  await walkTo(imp, v7, 60);
  assert.ok(crew[1].snaps.at(-1)!.players.some(p => p.id === imp.id), 'yakindaki oyuncu gorunmeli');
  imp.send({ t: 'vent', action: 'enter' });
  await imp.wait<any>(m => m.t === 'me' && m.vent === 7);
  await sleep(250);
  assert.ok(!crew[1].snaps.at(-1)!.players.some(p => p.id === imp.id), 'ventteki Impostor gizli olmali');
  imp.send({ t: 'vent', action: 'move', to: 0 }); assert.equal((await err(imp)).code, 'denied'); // bagli degil
  imp.send({ t: 'vent', action: 'move', to: 10 });
  const tp = await imp.wait<any>(m => m.t === 'tp');
  assert.deepEqual([tp.x, tp.y], [VENTS[10].x, VENTS[10].y]);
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
    c.send({ t: 'taskDone', id: task.id, a: taskDef(task.id)!.solve() });
  }));
  const end = lastMsg(host, 'end') ?? await host.wait<any>(m => m.t === 'end', 4000, 'end');
  for (const m of host.msgs) if (m.t === 'taskbar') pcts.push(m.pct);
  assert.equal(end.winner, 'hen'); assert.equal(end.reason, 'win.tasks');
  assert.ok(pcts.length >= 2 && pcts.at(-1) === 1, `gorev cubugu: ${pcts}`);
  for (const b of list) b.close();
});
