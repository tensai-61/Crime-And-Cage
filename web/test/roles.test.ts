// Roller: gizlilik, Souler (horoz), taraf limitleri, oyuncu sayisi kurallari.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from '../src/server/server.js';
import { game, lastMsg, pos, walkTo, err, bots, setUrl, sleep } from './util.js';
import { MAPS } from '../src/shared/map.js';
import type { Bot } from './bot.js';

let srv: Awaited<ReturnType<typeof startServer>>;
before(async () => {
  srv = await startServer({ port: 0, timings: { splashMs: 0, graceMs: 600, countdownS: 1, revealMs: 100, loadTimeoutMs: 3000, voteResultMs: 100, ejectMs: 150, endMs: 400, endFx: { holdMs: 0, fadeMs: 0, inMs: 0 }, firstKillCdS: 0, killCdOverrideS: 0, taskMinScale: 0 } });
  setUrl(`ws://127.0.0.1:${srv.port}/ws`);
});
after(async () => { for (const b of bots) b.close(); await srv.close(); });
const kind = (b: Bot) => b.role!.kind;

test('rol bilgisi gizli: herkes sadece kendi turunu alir', async () => {
  const { list } = await game(7, 'P', { impostors: 2, rc_souler: 1 });
  const kinds = list.map(kind).sort();
  assert.deepEqual(kinds, ['hen', 'hen', 'hen', 'hen', 'hen', 'rooster', 'souler']);
  for (const b of list) {
    assert.equal(b.roleMsgs, 1);
    for (const m of b.msgs) if (m.t !== 'role') assert.ok(!/"(souler)"|"kind"/.test(JSON.stringify(m.t === "sab" ? { ...m, kind: undefined } : m)), `${b.name} ${m.t} sizdi`);
  }
  for (const b of list) b.close();
});

test('Souler (v0.0.6): otomatik gecis yok; atilinca Soul ile secilen yasayan oyuncuya gecer, o Souler\'in hayaleti olur; ikinci atilis = olum', async () => {
  const { host, list, imp: [so], crew } = await game(6, 'U', { rc_souler: 1, confirmEjects: true, emergencyMeetings: 3 });
  assert.equal(kind(so), 'souler');
  const meeting = async (caller: Bot) => {
    await walkTo(caller, MAPS.skeld.emergency, 150);
    caller.send({ t: 'emergency' });
    await host.wait<any>(m => m.t === 'meeting' && m.m.stage === 'voting');
    for (const b of list) if (lastMsg(b, 'me').alive) b.send({ t: 'vote', target: b === so ? -1 : so.id });
    return host.wait<any>(m => m.t === 'eject', 3000, 'eject');
  };
  const before = host.room!.players.find(p => p.id === so.id)!;
  const ej = await meeting(crew[0]);
  assert.equal(ej.id, so.id); assert.equal(ej.name, before.name); assert.equal(ej.wasImpostor, true);
  await Promise.all(list.map(x => x.wait(m => m.t === 'phase' && m.phase === 'playing')));
  await sleep(300);
  assert.ok(!crew.some(b => b.msgs.some(m => m.t === 'soulTaken')), 'otomatik gecis yok');
  assert.equal(lastMsg(so, 'me').alive, false); assert.equal(lastMsg(host, 'end'), undefined, 'Soul bekleniyor: oyun bitmez');
  const victim = crew[1];
  if (!((lastMsg(so, 'me') as any).soulMs > 0)) await so.wait<any>(m => m.t === 'me' && (m.soulMs ?? 0) > 0, 3000, 'soulMs');
  await walkTo(so, pos(victim), 120, true);
  so.send({ t: 'soul', target: victim.id } as any);
  await victim.wait(m => m.t === 'soulTaken', 3000, 'soulTaken');
  if (!lastMsg(so, 'me').alive) await so.wait(m => m.t === 'me' && (m as any).alive, 3000, 'souler dirildi');
  if (!host.room!.players.find(p => p.id === victim.id)!.dead) await host.waitRoom(r => !!r.players.find(p => p.id === victim.id)?.dead, 3000, 'kurban olu');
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
  assert.equal(end.winner, 'hen');
  await host.waitRoom(r => r.phase === 'lobby', 2000);
  assert.equal(host.room!.players.find(p => p.id === so.id)!.name, before.name, 'lobide asil isim geri gelir');
});

test('lobi: 2 horoz 7 oyuncudan once secilemez; rol adedi taraf limitini asamaz', async () => {
  const { host, list } = await game(5, 'K', {}, true);
  host.send({ t: 'setting', key: 'impostors', value: 2 }); assert.equal((await err(host)).code, 'denied');
  host.send({ t: 'setting', key: 'rc_souler', value: 1 });
  await host.waitRoom(r => r.settings.rc_souler === 1, 2000);
  host.send({ t: 'setting', key: 'rp_souler', value: 50 });
  await host.waitRoom(r => r.settings.rp_souler === 50, 2000);
  for (const b of list) b.close();
});
