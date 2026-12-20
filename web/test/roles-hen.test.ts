// Faz B tavuk rolleri: Police, Saboteador, Ventilation Technician, Engineer, Phenomenon, Adaptable.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from '../src/server/server.js';
import { game, lastMsg, bots, setUrl, sleep } from './util.js';
import { VENTS } from '../src/shared/map.js';
import { roleOpt, DEFAULT_SETTINGS, validateSetting } from '../src/shared/constants.js';

let srv: Awaited<ReturnType<typeof startServer>>;
before(async () => {
  srv = await startServer({ port: 0, timings: { splashMs: 0, graceMs: 600, countdownS: 1, revealMs: 100, loadTimeoutMs: 3000, voteResultMs: 100, ejectMs: 150, endMs: 400, endFx: { holdMs: 0, fadeMs: 0, inMs: 0 }, firstKillCdS: 0, killCdOverrideS: 0, taskMinScale: 0, sabCdMs: 0 } });
  setUrl(`ws://127.0.0.1:${srv.port}/ws`);
});
after(async () => { for (const b of bots) b.close(); await srv.close(); });
const roomOf = (code: string) => srv.rooms.get(code) as any;
/** sunucuda oyuncuyu isinla (testi hizli ve kararli tutar) */
const place = (room: any, id: number, x: number, y: number) => { const p = room.players.get(id); p.x = x; p.y = y; p.inputs = []; };
const kindOf = (b: any) => b.role?.kind;

test('rol ayarlari: secenek listesi indeksi, 0 = sinirsiz', () => {
  assert.equal(roleOpt(DEFAULT_SETTINGS, 'engineer', 'ventTime'), 15);
  assert.equal(roleOpt({ ...DEFAULT_SETTINGS, rs_engineer_ventTime: 5 }, 'engineer', 'ventTime'), 0);
  assert.equal(validateSetting('rs_engineer_ventTime', 5), 5);
  assert.equal(validateSetting('rs_engineer_ventTime', 6), null);
  assert.equal(validateSetting('rs_saboteador_cd', 1.5), null);
});

test('Police: horozu vurursa horoz olur; masumu vurursa polis olur, otomatik toplanti + duyuru', async () => {
  const { host, list, imp: [imp] } = await game(6, 'PO', { rc_police: 1, rp_police: 100, impostors: 1 });
  const room = roomOf(host.code!);
  const police = list.find(b => kindOf(b) === 'police')!;
  const hen = list.find(b => b !== police && b.role!.role === 'hen')!;
  assert.ok(police, 'police atandi');
  // masum vurulur -> polis olur, vurulan yasar, toplanti + duyuru
  place(room, police.id, 3000, 3000); place(room, hen.id, 3050, 3000);
  police.send({ t: 'ability', target: hen.id });
  const mt = await police.wait<any>(m => m.t === 'meeting');
  assert.equal(mt.m.notice.key, 'notice.police');
  assert.deepEqual(mt.m.notice.p, { police: police.name, target: hen.name });
  assert.equal(lastMsg(police, 'me').alive, false);
  assert.equal(room.players.get(hen.id).alive, true);
  void imp;
});

test('Police: horozu vurur, horoz olur (bekleme yok)', async () => {
  const { host, list, imp: [imp] } = await game(6, 'PR', { rc_police: 1, rp_police: 100, impostors: 1 });
  const room = roomOf(host.code!);
  const police = list.find(b => kindOf(b) === 'police')!;
  place(room, police.id, 3000, 3000); place(room, imp.id, 3060, 3000);
  police.send({ t: 'ability', target: imp.id });
  await sleep(200);
  assert.equal(room.players.get(imp.id).alive, false);
  assert.equal(room.players.get(police.id).alive, true);
});

test('Saboteador: sabotaji uzaktan onarir, bekleme baslar; Iletisimde kullanilamaz', async () => {
  const { host, list, imp: [imp] } = await game(5, 'SB', { rc_saboteador: 1, rp_saboteador: 100 });
  const room = roomOf(host.code!);
  const sab = list.find(b => kindOf(b) === 'saboteador')!;
  imp.send({ t: 'sabotage', kind: 'lights' }); await sleep(150);
  assert.equal(room.sab?.kind, 'lights');
  sab.send({ t: 'ability' }); await sleep(150);
  assert.equal(room.sab, null);
  assert.ok(room.players.get(sab.id).abilityReadyAt > Date.now() + 25000, 'cd 30 sn');
  room.players.get(sab.id).abilityReadyAt = 0;
  imp.send({ t: 'sabotage', kind: 'comms' }); await sleep(150);
  sab.send({ t: 'ability' });
  await sab.wait(m => m.t === 'error');
  assert.equal(room.sab?.kind, 'comms');
});

test('Engineer + Ventilation Technician: vent kullanir; Vent Temizle ventteki herkesi atar; Engineer suresi', async () => {
  const { host, list, imp: [imp] } = await game(6, 'VT', { rc_engineer: 1, rp_engineer: 100, rc_ventTech: 1, rp_ventTech: 100, rs_engineer_ventTime: 0 });
  const room = roomOf(host.code!);
  const eng = list.find(b => kindOf(b) === 'engineer')!, vt = list.find(b => kindOf(b) === 'ventTech')!;
  const v = VENTS[0];
  for (const b of [eng, vt, imp]) place(room, b.id, v.x, v.y);
  eng.send({ t: 'vent', action: 'enter' }); imp.send({ t: 'vent', action: 'enter' }); await sleep(150);
  assert.equal(room.players.get(eng.id).vent, v.id); assert.equal(room.players.get(imp.id).vent, v.id);
  // siradan tavuk vente giremez
  const plain = list.find(b => b.role!.role === 'hen' && kindOf(b) === 'hen')!;
  place(room, plain.id, v.x, v.y); plain.send({ t: 'vent', action: 'enter' }); await plain.wait(m => m.t === 'error');
  vt.send({ t: 'ability' }); await sleep(150);
  assert.equal(room.players.get(eng.id).vent, -1, 'engineer atildi'); assert.equal(room.players.get(imp.id).vent, -1, 'horoz atildi');
  assert.ok(room.players.get(vt.id).abilityReadyAt > Date.now() + 5000, 'temizle cd');
  // Engineer: ventten cikinca 5 sn bekleme; sure siniri (5 sn) dolunca otomatik cikar
  eng.send({ t: 'vent', action: 'enter' }); await eng.wait(m => m.t === 'error');
  room.players.get(eng.id).ventReadyAt = 0;
  eng.send({ t: 'vent', action: 'enter' }); await sleep(100);
  assert.equal(room.players.get(eng.id).vent, v.id);
  room.players.get(eng.id).ventAt = Date.now() - 6000; await sleep(150);
  assert.equal(room.players.get(eng.id).vent, -1, 'sure doldu');
});

test('Phenomenon oku (horozlar gormez) + Adaptable horoza doner (ceset yok, sadece horozlar ogrenir)', async () => {
  const { host, list, imp: [imp] } = await game(7, 'PH', { rc_phenomenon: 1, rp_phenomenon: 100, rc_adaptable: 1, rp_adaptable: 100, impostors: 1 });
  const room = roomOf(host.code!);
  const ph = list.find(b => kindOf(b) === 'phenomenon')!, ad = list.find(b => kindOf(b) === 'adaptable')!;
  const other = list.find(b => b.role!.role === 'hen' && b !== ph && b !== ad)!;
  place(room, imp.id, 3000, 3000); place(room, ph.id, 3050, 3000);
  imp.send({ t: 'kill', target: ph.id });
  const ar = await other.wait<any>(m => m.t === 'arrow');
  assert.equal(ar.ms, 4000);
  assert.ok(!imp.msgs.some(m => m.t === 'arrow'), 'horoz oku gormez');
  room.players.get(imp.id).killReadyAt = 0;
  place(room, imp.id, 4000, 3000); place(room, ad.id, 4050, 3000);
  imp.send({ t: 'kill', target: ad.id });
  const n = await imp.wait<any>(m => m.t === 'notice' && m.key === 'notice.adapted');
  assert.equal(n.p.name, ad.name);
  const r = await ad.wait<any>(m => m.t === 'role' && m.role === 'rooster');
  assert.deepEqual(r.teammates, [imp.id]);
  assert.equal(room.players.get(ad.id).alive, true);
  assert.ok(!room.bodies.some((b: any) => b.id === ad.id), 'ceset yok');
  assert.ok(!other.msgs.some(m => m.t === 'notice'), 'tavuklar ogrenmez');
});

test('Doctor: panel acikken canli/olu listesi ve pil azalir; gorev pili doldurur', async () => {
  const { host, list, imp: [imp] } = await game(5, 'DR', { rc_doctor: 1, rp_doctor: 100, rs_doctor_battery: 0 });
  const room = roomOf(host.code!);
  const dr = list.find(b => b.role!.kind === 'doctor')!;
  assert.equal(lastMsg(dr, 'me').batteryMs, 10000);
  dr.send({ t: 'ability' }); await sleep(200);
  const me = lastMsg(dr, 'me');
  assert.equal(me.vitals.length, 5); assert.ok(me.vitals.every((v: any) => v.alive));
  room.players.get(dr.id).docOpenAt = Date.now() - 9500; await sleep(700);
  assert.equal(lastMsg(dr, 'me').vitals, undefined, 'pil bitti, panel kapandi');
  // gorev: pil +%25 (2,5 sn)
  const p = room.players.get(dr.id), tk = p.tasks[0];
  const st = (await import('../src/shared/tasks.js')).stationById(tk.id)!;
  place(room, dr.id, st.x, st.y); dr.send({ t: 'taskStart', id: tk.id }); await sleep(150); dr.send({ t: 'taskDone', id: tk.id, a: (await import('../src/shared/taskdefs.js')).taskDef(tk.id)!.solve() }); await sleep(200);
  assert.equal(p.tasks[0].done, true, 'gorev bitti');
  assert.ok(lastMsg(dr, 'me').batteryMs >= 2400, 'pil +2,5 sn');
  void imp;
});

test('Angel: olunce yasayana kalkan verir; kalkanliya kill bosa gider (saldiran + Angel ogrenir)', async () => {
  const { host, list, imp: [imp] } = await game(6, 'AN', { rc_angel: 1, rp_angel: 100 });
  const room = roomOf(host.code!);
  const an = list.find(b => b.role!.kind === 'angel')!;
  const [h, h2] = list.filter(b => b.role!.role === 'hen' && b !== an);
  an.send({ t: 'ability', target: h.id }); await an.wait(m => m.t === 'error'); // yasarken olmaz
  place(room, imp.id, 3000, 3000); place(room, an.id, 3040, 3000);
  imp.send({ t: 'kill', target: an.id }); await sleep(150);
  room.players.get(imp.id).killReadyAt = 0;
  place(room, h.id, 3080, 3000);
  an.send({ t: 'ability', target: h.id }); await an.wait(m => m.t === 'notice');
  imp.send({ t: 'kill', target: h.id });
  const n = await imp.wait<any>(m => m.t === 'notice' && m.key === 'notice.shield');
  assert.equal(n.p.name, h.name);
  assert.equal(room.players.get(h.id).alive, true);
  assert.ok(room.players.get(imp.id).killReadyAt >= Date.now() - 1000, 'horoz cd yeniden basladi (testte cd 0)');
  assert.ok(!h2.msgs.some(m => m.t === 'notice'));
});
