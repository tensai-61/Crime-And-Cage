// v0.0.6 (3): 2. ve 3. Guncelleme rolleri: Judge, Impatient, Joker, Arsonist (katalog, ayarlar, sunucu mekanigi, oylama, kazanma).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Room, DEFAULT_TIMINGS, type Player } from '../src/server/room.js';
import { assignKinds, assignRoles } from '../src/server/logic.js';
import { DEFAULT_SETTINGS, SETTING_SPECS, validateSetting, type Settings } from '../src/shared/constants.js';
import { ROLE_REGISTRY, specialRoles, roleInfoGroups } from '../src/shared/roles/index.js';
import { VENTS } from '../src/shared/map.js';
import { ARSON_PLACE_CD_MS, ARSON_FIRE_CD_MS, BURN_MS } from '../src/server/roles/roosters.js';
import { TR } from '../src/shared/i18n/tr.js';
import { EN } from '../src/shared/i18n/en.js';
import { NOTES } from '../src/shared/version.js';

type Msg = { t: string; [k: string]: any };
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
function mkRoom(n = 7, settings: Partial<Settings> = {}) {
  const room = new Room('TESTV3', () => {}, { ...DEFAULT_TIMINGS, splashMs: 0, voteResultMs: 5, ejectMs: 5, endMs: 5, endFx: { holdMs: 0, fadeMs: 0, inMs: 0 } }, Math.random);
  const inbox = new Map<number, Msg[]>();
  for (let i = 0; i < n; i++) {
    const box: Msg[] = []; const r = room.addPlayer('P' + i, m => { box.push(m as Msg); });
    if (r.ok) inbox.set(r.player.id, box);
  }
  Object.assign(room.settings, { discussionTime: 0, votingTime: 0, ...settings });
  room.phase = 'playing'; room.map = 'skeld';
  const ps = [...room.players.values()];
  ps.forEach((p, i) => { p.role = 'hen'; p.kind = 'hen'; p.alive = true; p.loaded = 'skeld'; p.x = 4800 + i * 10; p.y = 2650; p.killReadyAt = 0; p.abilityReadyAt = 0; });
  return { room, ps, inbox };
}
const setKind = (p: Player, kind: string) => { p.kind = kind; p.role = ROLE_REGISTRY.get(kind)!.side; };
const of = (box: Msg[] | undefined, t: string) => (box ?? []).filter(m => m.t === t);
const lastMe = (box: Msg[] | undefined) => of(box, 'me').at(-1)!;
const done = (room: Room) => room.destroy();

test('v0.0.6 (3) katalog: 4 rol dogru tarafta, ayarlar (adet + sans + ozel), TR/EN, Rol Bilgisi, admin TEST, ikonlar, surum notu', () => {
  const want: Record<string, [string, [string, number[]][]]> = {
    judge: ['hen', [['uses', [1, 2, 3]]]], impatient: ['rooster', [['uses', [1, 2, 3]]]],
    joker: ['chick', []], arsonist: ['rooster', [['matches', [1, 2]]]],
  };
  for (const [id, [side, opts]] of Object.entries(want)) {
    const r = ROLE_REGISTRY.get(id)!; assert.ok(r && r.implemented, id); assert.equal(r.side, side, id);
    assert.ok(specialRoles(side as any).some(x => x.id === id), id + ' lobide');
    assert.ok(SETTING_SPECS['rc_' + id] && SETTING_SPECS['rp_' + id], id + ' adet/sans');
    assert.equal(validateSetting('rc_' + id, 2), 2);
    for (const [o, vals] of opts) { const s = SETTING_SPECS['rs_' + id + '_' + o] as any; assert.ok(s, id + o); assert.deepEqual(s.values, vals); assert.ok(TR['rs.' + id + '.' + o] && EN['rs.' + id + '.' + o], id + o); }
    assert.ok(TR['role.' + id + '.name'] && TR['role.' + id + '.desc'] && EN['role.' + id + '.name'] && EN['role.' + id + '.desc'], id + ' i18n');
    assert.ok(roleInfoGroups().find(([s]) => s === side)![1].includes(id), id + ' Rol Bilgisi');
    assert.ok(r.base || r.implemented, id + ' admin listesi (client/admin.ts adminRoles kurali)');
  }
  assert.equal(ROLE_REGISTRY.get('joker')!.vent, true); assert.equal(ROLE_REGISTRY.get('joker')!.normalKill, true);
  assert.equal(EN['banner.judge'], 'Judge Has Spoken'); assert.equal(EN['banner.impatient'], 'Impatient Skipped The Voting');
  assert.equal(TR['banner.judge'], 'Judge Has Spoken'); assert.equal(TR['banner.impatient'], 'Impatient Skipped The Voting');
  assert.equal(ARSON_PLACE_CD_MS, 15000); assert.equal(ARSON_FIRE_CD_MS, 30000); assert.equal(BURN_MS, 7500);
  const man = JSON.parse(readFileSync('public/art/manifest.json', 'utf8')).sprites;
  for (const k of ['icon.role.judge', 'icon.role.impatient', 'icon.role.joker', 'icon.role.arsonist', 'icon.role.arsonist.2']) assert.ok(man[k], k);
  { const n = NOTES.find(x => x.version === '0.0.6' && x.part === 3)!; assert.ok(n); assert.equal(n.tr.length, n.en.length); } // v0.0.7: NOTES[0] artik 0.0.7 (1)
  const { room, ps } = mkRoom(5); room.test = true; ps[0].admin = true;
  for (const k of ['judge', 'impatient', 'joker', 'arsonist']) { assert.equal(room.admin(ps[0], 'role', { kind: k }), null, k); assert.equal(ps[0].kind, k); }
  done(room);
});

test('rol dagitimi: Judge tavuk, Impatient/Arsonist horoz, Joker civciv slotuna atanir', () => {
  const ids = Array.from({ length: 10 }, (_, i) => i + 1);
  const s: any = { ...DEFAULT_SETTINGS, impostors: 2, rc_judge: 1, rp_judge: 100, rc_impatient: 1, rp_impatient: 100, rc_arsonist: 1, rp_arsonist: 100, rc_joker: 1, rp_joker: 100 };
  for (let k = 0; k < 30; k++) {
    const kinds = [...assignKinds(assignRoles(ids, 2), s).values()];
    const by = (kind: string) => kinds.filter(v => v.kind === kind);
    assert.equal(by('judge').length, 1); assert.equal(by('judge')[0].side, 'hen');
    assert.deepEqual(by('impatient').map(v => v.side), ['rooster']); assert.deepEqual(by('arsonist').map(v => v.side), ['rooster']);
    assert.ok(by('joker').every(v => v.side === 'chick'));
  }
});

test('Judge: oylamada Hukum ile hedef (horoz dahil) ANINDA atilir, herkese "Judge Has Spoken"; hak sayisi host ayari', async () => {
  const { room, ps, inbox } = mkRoom(7, { rs_judge_uses: 0 } as any);
  const [judge, rooster] = ps; setKind(judge, 'judge'); setKind(rooster, 'rooster'); setKind(ps[2], 'rooster');
  assert.equal(room.power(judge, rooster.id)?.ok, false, 'toplanti disinda olmaz');
  room.startMeeting(ps[3], -1);
  assert.equal(room.meeting!.stage, 'voting');
  assert.equal(room.power(ps[3], rooster.id)?.ok, false, 'Judge olmayan kullanamaz');
  assert.equal(room.power(judge, judge.id)?.ok, false, 'kendini atamaz');
  assert.equal(room.power(judge, rooster.id), null);
  assert.equal(room.meeting!.stage, 'results');
  for (const p of ps) assert.ok(of(inbox.get(p.id), 'banner').some(m => m.key === 'banner.judge'), 'herkes banner alir: ' + p.name);
  assert.equal(lastMe(inbox.get(judge.id)).powerLeft, 0);
  await sleep(40);
  assert.equal(rooster.alive, false, 'horoz atildi');
  assert.ok(of(inbox.get(ps[4].id), 'eject').some(m => m.id === rooster.id));
  // hak bitti (uses = 1)
  room.phase = 'playing'; room.startMeeting(ps[3], -1);
  assert.equal(room.power(judge, ps[4].id)?.ok, false, 'hak bitti');
  done(room);
});

test('Judge: tartismada Hukum yok; Judge oylamayla ASLA atilamaz (en cok oyu alsa bile)', async () => {
  const { room, ps, inbox } = mkRoom(6, { discussionTime: 30 } as any);
  const [judge] = ps; setKind(judge, 'judge'); setKind(ps[1], 'rooster');
  room.startMeeting(ps[2], -1);
  assert.equal(room.meeting!.stage, 'discussion');
  assert.equal(room.power(judge, ps[1].id)?.ok, false, 'sadece oylamada');
  room.destroy();
  const r2 = mkRoom(6); const j2 = r2.ps[0]; setKind(j2, 'judge'); setKind(r2.ps[1], 'rooster');
  r2.room.startMeeting(r2.ps[2], -1);
  for (const p of r2.ps) assert.equal(r2.room.vote(p, p === j2 ? -1 : j2.id), null);
  assert.equal(r2.room.meeting!.stage, 'results');
  assert.equal(r2.room.meeting!.notice?.key, 'notice.judgeImmune');
  await sleep(40);
  assert.equal(j2.alive, true, 'Judge atilmadi');
  assert.ok(of(r2.inbox.get(r2.ps[3].id), 'eject').some(m => m.id === -1));
  done(r2.room); void inbox;
});

test('Impatient: tartisma ya da oylamada oylamayi atlar, kimse atilmaz, herkese "Impatient Skipped The Voting"; hak 1/2/3', async () => {
  const { room, ps, inbox } = mkRoom(7, { discussionTime: 30, rs_impatient_uses: 1 } as any);
  const [imp] = ps; setKind(imp, 'impatient'); setKind(ps[1], 'rooster');
  assert.equal(room.power(imp)?.ok, false, 'toplanti disinda olmaz');
  room.startMeeting(ps[2], -1);
  room.vote(ps[3], ps[4].id);
  assert.equal(room.meeting!.stage, 'discussion');
  assert.equal(room.power(imp), null);
  assert.equal(room.meeting!.stage, 'results');
  for (const p of ps) assert.ok(of(inbox.get(p.id), 'banner').some(m => m.key === 'banner.impatient'), p.name);
  assert.equal(lastMe(inbox.get(imp.id)).powerLeft, 1, 'uses=2 -> 1 kaldi');
  await sleep(40);
  assert.ok(ps.every(p => p.alive), 'kimse atilmadi');
  assert.ok(of(inbox.get(ps[5].id), 'eject').some(m => m.id === -1 && m.tie === false));
  room.phase = 'playing'; room.startMeeting(ps[2], -1); room.power(imp); await sleep(40);
  room.phase = 'playing'; room.startMeeting(ps[2], -1);
  assert.equal(room.power(imp)?.ok, false, '2 hak bitti');
  done(room);
});

test('Joker: herkesi oldurur (horoz dahil), kill bekleme = normal x3, vent kullanir', () => {
  const { room, ps, inbox } = mkRoom(8, { killCooldown: 20 } as any);
  const [joker, rooster, hen] = ps; setKind(joker, 'joker'); setKind(rooster, 'rooster'); setKind(ps[3], 'rooster');
  assert.equal(room.kill(joker, joker.id)?.ok, false, 'kendini olduremez');
  assert.equal(room.kill(joker, rooster.id), null);
  assert.equal(rooster.alive, false, 'horoz oldu');
  const left = joker.killReadyAt - Date.now(); assert.ok(left > 59000 && left <= 60000, 'x3 = 60 sn: ' + left);
  assert.ok(lastMe(inbox.get(joker.id)).killInMs > 59000, 'istemciye kill bekleme gider');
  assert.equal(room.kill(joker, hen.id)?.ok, false, 'bekleme');
  joker.killReadyAt = 0;
  assert.equal(room.kill(joker, hen.id), null); assert.equal(hen.alive, false, 'tavuk de olur');
  assert.equal(room.jokerCdMs(), room.killCdMs() * 3);
  // horoz Joker'i oldurebilir (civciv), normal tavuk oldurmez
  assert.equal(room.kill(ps[4], ps[5].id)?.ok, false, 'tavuk olduremez');
  // vent
  joker.x = VENTS[0].x; joker.y = VENTS[0].y;
  assert.equal(room.vent(joker, 'enter', undefined), null); assert.equal(joker.vent, VENTS[0].id);
  assert.equal(room.kill(joker, ps[5].id)?.ok, false, 'ventten oldurmez');
  assert.equal(room.vent(joker, 'exit', undefined), null); assert.equal(joker.vent, -1);
  done(room);
});

test('Joker: oylamada atilirsa ANINDA tek basina kazanir', async () => {
  const { room, ps, inbox } = mkRoom(7);
  const [joker] = ps; setKind(joker, 'joker'); setKind(ps[1], 'rooster');
  room.startMeeting(ps[2], -1);
  for (const p of ps) room.vote(p, p === joker ? -1 : joker.id);
  await sleep(40);
  const end = of(inbox.get(ps[3].id), 'end').at(-1);
  assert.ok(end, 'oyun bitti'); assert.equal(end.winner, 'chick'); assert.deepEqual(end.winners, [joker.id]);
  done(room);
});

test('Joker: Judge Hukmuyle atilsa da kazanir', async () => {
  const { room, ps, inbox } = mkRoom(7);
  const [joker, judge] = ps; setKind(joker, 'joker'); setKind(judge, 'judge'); setKind(ps[2], 'rooster');
  room.startMeeting(ps[3], -1);
  assert.equal(room.power(judge, joker.id), null);
  await sleep(40);
  assert.equal(of(inbox.get(ps[4].id), 'end').at(-1)?.winner, 'chick');
  done(room);
});

test('Arsonist: normal horoz kill YOK (Bomber gibi); sunucu reddeder, istemci Oldur dugmesini cizmez', () => {
  const { room, ps, inbox } = mkRoom(7);
  const [ars, victim] = ps; setKind(ars, 'arsonist'); setKind(ps[2], 'rooster');
  assert.equal(ROLE_REGISTRY.get('arsonist')!.normalKill, false); assert.equal(ROLE_REGISTRY.get('bomber')!.normalKill, false);
  assert.equal(room.kill(ars, victim.id)?.ok, false, 'kill reddedilir'); assert.equal(victim.alive, true);
  assert.equal(room.kill(ps[2], victim.id), null, 'normal horoz hala oldurur'); assert.equal(victim.alive, false);
  const main = readFileSync('src/client/main.ts', 'utf8');
  assert.ok(main.includes("st.role!.kind !== 'poisoner' && st.role!.kind !== 'arsonist') abilityButton"), 'Arsonist icin ortak yetenek dugmesi yok');
  assert.ok(TR['role.arsonist.desc'].includes('Normal öldürme yok') && EN['role.arsonist.desc'].includes('No normal kill'));
  void inbox; done(room);
});

test('Arsonist: Place gizli kibrit (yakin, tavuk/civciv, tur basina 1/2, cd 15 sn); hedef bilmez, Arsonist gorur', () => {
  const { room, ps, inbox } = mkRoom(8, { rs_arsonist_matches: 0 } as any);
  const [ars, a, b, mate] = ps; setKind(ars, 'arsonist'); setKind(mate, 'rooster');
  assert.equal(room.ability(ars, mate.id, 'place')?.ok, false, 'horoza olmaz');
  assert.equal(room.ability(ars, a.id, 'place'), null);
  assert.deepEqual(lastMe(inbox.get(ars.id)).matched, [a.id]);
  assert.equal(lastMe(inbox.get(ars.id)).matchesLeft, 0);
  assert.ok(ars.abilityReadyAt - Date.now() > 14000, 'Place cd 15 sn');
  ars.abilityReadyAt = 0;
  assert.equal(room.ability(ars, b.id, 'place')?.ok, false, 'tur basina 1 kibrit');
  assert.ok(!of(inbox.get(a.id), 'me').some(m => m.matched || m.burnMs), 'hedef kibriti bilmez');
  const snapA = room.snapshotFor(b) as any; assert.ok(!snapA.players.some((p: any) => p.fire), 'kimse yanmiyor');
  // toplanti tur sayacini sifirlar (kibrit kalir)
  room.startMeeting(ps[4], -1);
  assert.equal(ars.count, 0); assert.ok(room.matches.get(ars.id)!.has(a.id), 'kibrit kalir');
  room.meeting = null; room.phase = 'playing'; ars.abilityReadyAt = 0;
  b.x = ars.x; b.y = ars.y;
  assert.equal(room.ability(ars, b.id, 'place'), null, 'yeni turda tekrar');
  // 2 kibrit ayari
  const r2 = mkRoom(6, { rs_arsonist_matches: 1 } as any); setKind(r2.ps[0], 'arsonist');
  assert.equal(r2.room.ability(r2.ps[0], r2.ps[1].id, 'place'), null); r2.ps[0].abilityReadyAt = 0;
  assert.equal(r2.room.ability(r2.ps[0], r2.ps[2].id, 'place'), null); r2.ps[0].abilityReadyAt = 0;
  assert.equal(r2.room.ability(r2.ps[0], r2.ps[3].id, 'place')?.ok, false, '2 sinir');
  done(room); done(r2.room);
});

test('Arsonist: Fire tum kibritlileri tutusturur (cd 30 sn, herkes gorur); 7,5 sn icinde toplanti yoksa olurler', () => {
  const { room, ps, inbox } = mkRoom(9, { rs_arsonist_matches: 1 } as any);
  const [ars, a, b, c] = ps; setKind(ars, 'arsonist'); setKind(ps[8], 'rooster');
  assert.equal(room.ability(ars, undefined, 'fire')?.ok, false, 'kibrit yokken olmaz');
  room.ability(ars, a.id, 'place'); ars.abilityReadyAt = 0; room.ability(ars, b.id, 'place');
  assert.equal(room.ability(ars, undefined, 'fire'), null);
  assert.ok(room.fires.has(a.id) && room.fires.has(b.id));
  const at = room.fires.get(a.id)!.at - Date.now(); assert.ok(at > 7000 && at <= 7500, 'yanma 7,5 sn: ' + at);
  assert.ok(ars.cd2ReadyAt - Date.now() > 29000, 'Fire cd 30 sn');
  assert.deepEqual(lastMe(inbox.get(ars.id)).matched, [], 'kibritler harcandi');
  assert.ok(lastMe(inbox.get(a.id)).burnMs > 7000, 'yanan kendini bilir');
  assert.ok(of(inbox.get(a.id), 'notice').some(m => m.key === 'notice.onFire'));
  const snap = room.snapshotFor(c) as any;
  assert.ok(snap.players.find((p: any) => p.id === a.id)?.fire === 1, 'baskasi yaniyor gorur');
  assert.equal(room.ability(ars, undefined, 'fire')?.ok, false, 'Fire cd');
  room.step(false); assert.ok(a.alive && b.alive, 'sure dolmadi');
  for (const f of room.fires.values()) f.at = Date.now() - 1;
  room.step(false);
  assert.equal(a.alive, false); assert.equal(b.alive, false); assert.ok(of(inbox.get(a.id), 'killed').some(m => m.cause === 'fire'));
  assert.ok(room.bodies.some(x => x.id === a.id), 'ceset kalir');
  done(room);
});

test('Arsonist: acil toplanti veya ceset raporu 7,5 sn icinde tum atesleri sondurur, yananlar kurtulur', () => {
  for (const how of ['report', 'emergency'] as const) {
    const { room, ps, inbox } = mkRoom(8, { rs_arsonist_matches: 1, emergencyCooldown: 0 } as any);
    const [ars, a, b] = ps; setKind(ars, 'arsonist'); setKind(ps[7], 'rooster');
    room.ability(ars, a.id, 'place'); ars.abilityReadyAt = 0; room.ability(ars, b.id, 'place'); room.ability(ars, undefined, 'fire');
    assert.equal(room.fires.size, 2);
    if (how === 'report') { room.bodies.push({ id: ps[6].id, x: ps[5].x, y: ps[5].y, bone: true }); ps[6].alive = false; assert.equal(room.report(ps[5]), null, 'rapor'); }
    else room.startMeeting(ps[5], -1);
    assert.equal(room.fires.size, 0, how + ': atesler sondu');
    assert.ok(of(inbox.get(a.id), 'notice').some(m => m.key === 'notice.extinguished'));
    room.meeting = null; room.phase = 'playing';
    room.step(false);
    assert.ok(a.alive && b.alive, how + ': kurtuldular');
    done(room);
  }
});

test('Arsonist: emergency() dugmesi atesleri sondurur (gercek acil toplanti yolu)', async () => {
  const { CAF_TABLE } = await import('../src/shared/map.js');
  const { room, ps } = mkRoom(7, { rs_arsonist_matches: 0, emergencyCooldown: 0 } as any);
  const [ars, a] = ps; setKind(ars, 'arsonist');
  room.ability(ars, a.id, 'place'); room.ability(ars, undefined, 'fire');
  assert.ok(room.fires.has(a.id));
  const caller = ps[3]; caller.x = CAF_TABLE.x; caller.y = CAF_TABLE.y; room.lastMeetingEnd = 0;
  assert.equal(room.emergency(caller), null);
  assert.equal(room.fires.size, 0); assert.equal(a.alive, true);
  done(room);
});
