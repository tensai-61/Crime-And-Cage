// Ozel roller: Doktor, Profesor, Souler, Serif (sunucu yetkili, gizli bilgi sadece dogru istemciye).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from '../src/server/server.js';
import { game, lastMsg, pos, walkTo, err, bots, setUrl, sleep } from './util.js';
import { CAF_TABLE } from '../src/shared/map.js';
import type { Bot } from './bot.js';

let srv: Awaited<ReturnType<typeof startServer>>;
before(async () => {
  srv = await startServer({ port: 0, timings: { graceMs: 600, countdownS: 1, revealMs: 100, loadTimeoutMs: 3000, voteResultMs: 100, ejectMs: 150, endMs: 400, firstKillCdS: 0, killCdOverrideS: 0, taskMinScale: 0, heartMs: 3500 } });
  setUrl(`ws://127.0.0.1:${srv.port}/ws`);
});
after(async () => { for (const b of bots) b.close(); await srv.close(); });
const kind = (b: Bot) => b.role!.kind;
const alerts = (b: Bot) => b.msgs.filter(m => m.t === 'alert');

test('rol bilgisi gizli: herkes sadece kendi turunu alir', async () => {
  const { list } = await game(7, 'P', { impostors: 2, roleDoctor: 1, roleSouler: 1, roleProfessor: 1, roleSheriff: 1 });
  const kinds = list.map(kind).sort();
  assert.deepEqual(kinds, ['antivirus', 'antivirus', 'antivirus', 'doctor', 'professor', 'sheriff', 'souler']);
  for (const b of list) {
    assert.equal(b.roleMsgs, 1);
    for (const m of b.msgs) if (m.t !== 'role') assert.ok(!/"(doctor|professor|souler|sheriff)"|"kind"/.test(JSON.stringify(m.t === "sab" ? { ...m, kind: undefined } : m)), `${b.name} ${m.t} sizdi`);
  }
  for (const b of list) b.close();
});

test('Doktor: normal olduremez, uzaktan kriz; sadece Profesor uyari alir; kurban katili gormez; 10 sn (testte kisa) sonra olur', async () => {
  const { list, imp: [doc], crew } = await game(5, 'D', { roleDoctor: 1, roleProfessor: 1 });
  assert.equal(kind(doc), 'doctor');
  const prof = crew.find(b => kind(b) === 'professor')!, others = crew.filter(b => b !== prof);
  doc.send({ t: 'kill', target: others[0].id }); assert.equal((await err(doc)).code, 'denied');
  doc.send({ t: 'ability', target: prof.id === others[0].id ? others[1].id : others[0].id });
  const victim = others[0];
  const a = await prof.wait<any>(m => m.t === 'alert' && m.kind === 'heart');
  assert.equal(a.victim, victim.id);
  doc.send({ t: 'ability', target: doc.id }); assert.equal((await err(doc)).code, 'denied'); // Impostor hedeflenemez
  for (const b of [doc, ...others]) assert.equal(alerts(b).length, 0, `${b.name} uyari almamali`);
  assert.ok(!victim.msgs.some(m => m.t === 'killed'), 'kurban kriz sirasinda bildirim almamali');
  const k = await victim.wait<any>(m => m.t === 'killed', 5000, 'kriz olumu');
  assert.equal(k.cause, 'heart'); assert.equal(k.by, -1);
  await sleep(100);
  const end = lastMsg(prof, 'alert');
  assert.equal(end.kind, 'heartEnd'); assert.equal(end.saved, false);
  for (const b of list) b.close();
});

test('Profesor: kurbana ulasip kurtarir, bekleme >= 20 sn, %25 yavas', async () => {
  const { list, imp: [doc], crew } = await game(5, 'R', { roleDoctor: 1, roleProfessor: 1, doctorCooldown: 20, killCooldown: 10 });
  const prof = crew.find(b => kind(b) === 'professor')!, victim = crew.find(b => b !== prof)!;
  // hiz: ayni girdi sayisiyla Profesor %75 yol alir
  const other = crew.find(b => b !== prof && b !== victim)!;
  const p0 = pos(prof), o0 = pos(other);
  // masadan disari dogru (engelsiz) yurut
  const dir = (p: { x: number; y: number }) => { const dx = p.x - CAF_TABLE.x, dy = p.y - CAF_TABLE.y, l = Math.hypot(dx, dy) || 1; return { mx: dx / l, my: dy / l }; };
  const dP = dir(p0), dOt = dir(o0);
  for (let i = 0; i < 4; i++) { prof.send({ t: 'input', seq: ++prof.seq, ...dP }); other.send({ t: 'input', seq: ++other.seq, ...dOt }); }
  await sleep(500);
  const dp = Math.hypot(pos(prof).x - p0.x, pos(prof).y - p0.y), dO = Math.hypot(pos(other).x - o0.x, pos(other).y - o0.y);
  assert.ok(dO > 60 && Math.abs(dp / dO - 0.75) < 0.08, `hiz orani ${dp}/${dO}`);
  prof.send({ t: 'ability' }); assert.equal((await err(prof)).code, 'denied'); // kriz yok
  doc.send({ t: 'ability', target: victim.id });
  const a = await prof.wait<any>(m => m.t === 'alert' && m.kind === 'heart');
  await walkTo(prof, { x: a.x, y: a.y }, 200);
  prof.send({ t: 'ability' });
  await prof.wait<any>(m => m.t === 'alert' && m.kind === 'heartEnd' && m.saved === true, 2000, 'kurtarildi');
  await sleep(3800);
  assert.ok(!victim.msgs.some(m => m.t === 'killed'), 'kurtarilan olmemeli');
  assert.equal(lastMsg(victim, 'me').alive, true);
  assert.ok(lastMsg(prof, 'me').abilityInMs >= 19000, 'kurtarma beklemesi >= 20 sn');
  for (const b of list) b.close();
});

test('Serif: masumu vurursa kendisi olur; Impostoru vurursa Impostor olur', async () => {
  {
    const { list, crew } = await game(5, 'S', { roleSheriff: 1 });
    const sh = crew.find(b => kind(b) === 'sheriff')!, inn = crew.find(b => b !== sh)!;
    await walkTo(sh, pos(inn), 150);
    sh.send({ t: 'ability', target: inn.id });
    const k = await sh.wait<any>(m => m.t === 'killed', 2000, 'serif oldu');
    assert.equal(k.cause, 'misfire');
    await sleep(100);
    assert.equal(lastMsg(inn, 'me').alive, true);
    for (const b of list) b.close();
  }
  {
    const { host, list, imp: [imp], crew } = await game(5, 'T', { roleSheriff: 1 });
    const sh = crew.find(b => kind(b) === 'sheriff')!;
    await walkTo(sh, pos(imp), 150);
    sh.send({ t: 'ability', target: imp.id });
    assert.equal((await imp.wait<any>(m => m.t === 'killed')).cause, 'shot');
    const end = lastMsg(host, 'end') ?? await host.wait<any>(m => m.t === 'end', 3000, 'end');
    assert.equal(end.winner, 'antivirus');
    for (const b of list) b.close();
  }
});

test('Souler: ilk atilista bir Crewmate olur ve Souler onun gorunumunu alir; ikinci atilis = olum', async () => {
  const { host, list, imp: [so], crew } = await game(6, 'U', { roleSouler: 1, confirmEjects: true, emergencyMeetings: 3 });
  assert.equal(kind(so), 'souler');
  const meeting = async (caller: Bot) => {
    await walkTo(caller, { x: CAF_TABLE.x, y: CAF_TABLE.y + 240 }, 30);
    caller.send({ t: 'emergency' });
    await host.wait<any>(m => m.t === 'meeting' && m.m.stage === 'voting');
    for (const b of list) if (lastMsg(b, 'me').alive) b.send({ t: 'vote', target: b === so ? -1 : so.id });
    return host.wait<any>(m => m.t === 'eject', 3000, 'eject');
  };
  const before = host.room!.players.find(p => p.id === so.id)!;
  const ej = await meeting(crew[0]);
  assert.equal(ej.id, so.id); assert.equal(ej.name, before.name); assert.equal(ej.wasImpostor, true); assert.equal(ej.remaining, 1);
  await Promise.all(list.map(x => x.wait(m => m.t === 'phase' && m.phase === 'playing')));
  const victim = crew.find(b => b.msgs.some(m => m.t === 'soulTaken'))!;
  assert.ok(victim, 'bir Crewmate ruhunu kaybetmeli');
  assert.equal(lastMsg(so, 'me').alive, true);
  assert.equal(lastMsg(victim, 'me').alive, false);
  const vOld = before; // Souler'in eski gorunumu artik kurbanda
  const soNow = host.room!.players.find(p => p.id === so.id)!, vNow = host.room!.players.find(p => p.id === victim.id)!;
  assert.equal(vNow.name, vOld.name); assert.equal(vNow.color, vOld.color); assert.equal(vNow.dead, true);
  assert.notEqual(soNow.name, vOld.name); assert.equal(soNow.dead, false);
  for (const x of list) x.snaps.length = 0;
  await Promise.all(list.map(x => x.wait(m => m.t === 'snap')));
  const caller = crew.find(b => b !== victim)!;
  const ej2 = await meeting(caller);
  assert.equal(ej2.id, so.id); assert.equal(ej2.remaining, 0);
  const end = lastMsg(host, 'end') ?? await host.wait<any>(m => m.t === 'end', 3000, 'end');
  assert.equal(end.winner, 'antivirus');
  await host.waitRoom(r => r.phase === 'lobby', 2000);
  assert.equal(host.room!.players.find(p => p.id === so.id)!.name, before.name, 'lobide asil isim geri gelir');
});
