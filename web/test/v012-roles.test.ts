// v0.1.2 (1): 13 yeni rol (katalog, i18n, sunucu mekanigi).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Room, DEFAULT_TIMINGS, type Player } from '../src/server/room.js';
import { DEFAULT_SETTINGS, SETTING_SPECS, validateSetting, type Settings } from '../src/shared/constants.js';
import { ROLE_REGISTRY, specialRoles, roleInfoGroups } from '../src/shared/roles/index.js';
import { TR } from '../src/shared/i18n/tr.js';
import { EN } from '../src/shared/i18n/en.js';
import { NOTES, VERSION } from '../src/shared/version.js';
import { audienceOf, type VoicePlayer } from '../src/server/voice.js';

type Msg = { t: string; [k: string]: any };
function mkRoom(n = 7, settings: Partial<Settings> = {}) {
  const room = new Room('TESTV12', () => {}, { ...DEFAULT_TIMINGS, splashMs: 0, voteResultMs: 5, ejectMs: 5, endMs: 5, endFx: { holdMs: 0, fadeMs: 0, inMs: 0 } }, Math.random);
  const inbox = new Map<number, Msg[]>();
  for (let i = 0; i < n; i++) {
    const box: Msg[] = []; const r = room.addPlayer('P' + i, m => { box.push(m as Msg); });
    if (r.ok) inbox.set(r.player.id, box);
  }
  Object.assign(room.settings, { discussionTime: 0, votingTime: 0, ...settings });
  room.phase = 'playing'; room.map = 'skeld'; room.playMap = 'skeld';
  const ps = [...room.players.values()];
  ps.forEach((p, i) => { p.role = 'hen'; p.kind = 'hen'; p.alive = true; p.loaded = 'skeld'; p.x = 4800 + i * 40; p.y = 2650; p.killReadyAt = 0; p.abilityReadyAt = 0; p.cd2ReadyAt = 0; p.cd3ReadyAt = 0; });
  return { room, ps, inbox };
}
const setKind = (p: Player, kind: string) => { p.kind = kind; p.role = ROLE_REGISTRY.get(kind)!.side; };
const of = (box: Msg[] | undefined, t: string) => (box ?? []).filter(m => m.t === t);
const done = (room: Room) => room.destroy();

const NEW: Record<string, 'hen' | 'rooster' | 'chick'> = {
  meerkat: 'hen', patrickJane: 'hen', mirrorer: 'hen', sheriff: 'hen', phantom: 'hen', halfDead: 'hen',
  icemaker: 'rooster', brainrotter: 'rooster', derSchalldampfer: 'rooster', antiSheriff: 'rooster',
  hacker: 'chick', zaljubljen: 'chick', chronos: 'chick',
};

test('v0.1.2 (1) katalog: 13 rol, lobi ayarlari, TR/EN, ikonlar, surum notu', () => {
  assert.equal(VERSION, '0.1.2');
  assert.equal(NOTES[0].version, '0.1.2'); assert.equal(NOTES[0].part, 1);
  assert.equal(NOTES[0].tr.length, NOTES[0].en.length);
  assert.ok(!NOTES[0].tr.join(' ').includes('Mod Menu') && !NOTES[0].en.join(' ').includes('Mod Menu'));
  const man = JSON.parse(readFileSync('public/art/manifest.json', 'utf8')).sprites;
  for (const [id, side] of Object.entries(NEW)) {
    const r = ROLE_REGISTRY.get(id)!; assert.ok(r?.implemented, id); assert.equal(r.side, side, id);
    assert.ok(specialRoles(side).some(x => x.id === id), id + ' lobi');
    assert.ok(SETTING_SPECS['rc_' + id] && SETTING_SPECS['rp_' + id], id);
    assert.equal(validateSetting('rc_' + id, 1), 1);
    for (const o of r.settings ?? []) assert.ok(TR['rs.' + id + '.' + o.name] && EN['rs.' + id + '.' + o.name], id + o.name);
    assert.ok(TR['role.' + id + '.name'] && TR['role.' + id + '.desc'] && EN['role.' + id + '.name'] && EN['role.' + id + '.desc'], id);
    assert.ok(roleInfoGroups().find(([s]) => s === side)![1].includes(id), id);
    assert.ok(man['roleicon.' + id], 'roleicon.' + id);
    if (r.ability) assert.ok(man['icon.role.' + id], 'icon.role.' + id);
  }
  for (const k of ['icon.role.phantom.2', 'icon.role.hacker.2', 'icon.role.hacker.3']) assert.ok(man[k], k);
  for (const k of ['ab.observe', 'ab.reflect', 'ab.xRay', 'ab.hide', 'ab.reveal', 'ab.die', 'ab.freeze', 'ab.refute', 'ab.silence', 'ab.gamaRay', 'ab.hack', 'ab.deaf', 'ab.reverse', 'ab.rewind'])
    assert.ok(TR[k] && EN[k], k);
});

test('Meerkat: oldurulunce katil otomatik raporlar', () => {
  const { room, ps } = mkRoom(5);
  const [mk, killer] = ps; setKind(mk, 'meerkat'); setKind(killer, 'rooster'); killer.role = 'rooster';
  room.tryKill(mk, killer, 'kill');
  assert.equal(mk.alive, false);
  assert.equal(room.phase, 'meeting');
  assert.equal(room.meeting?.caller, killer.id);
  assert.equal(room.meeting?.body, mk.id);
  done(room);
});

test('Patrick Jane: Observe yakindaki rolunu soyler', () => {
  const { room, ps, inbox } = mkRoom(5);
  const [pj, t] = ps; setKind(pj, 'patrickJane'); setKind(t, 'sheriff');
  assert.equal(room.ability(pj, t.id), null);
  const n = of(inbox.get(pj.id), 'notice').at(-1)!;
  assert.equal(n.key, 'notice.observe'); assert.equal(n.p.role, 'sheriff');
  done(room);
});

test('Mirrorer: oylar yansitilir', () => {
  const { room, ps } = mkRoom(5);
  const [mir, a, b] = ps; setKind(mir, 'mirrorer');
  room.phase = 'meeting';
  room.meeting = { stage: 'voting', endsAt: 0, caller: a.id, body: -1, votes: new Map() };
  assert.equal(room.power(mir, b.id), null);
  room.vote(a, mir.id); room.vote(b, mir.id); room.vote(ps[3], -1); room.vote(ps[4], -1); room.vote(mir, -1);
  assert.equal(room.meeting?.stage, 'results');
  const row = room.meeting?.tally?.find(t => t.target === b.id);
  assert.ok(row && row.count >= 2, 'oylar b ye yansidi');
  done(room);
});

test('Sheriff: X-Ray suresi baslar, silah yok', () => {
  const { room, ps } = mkRoom(5);
  const sh = ps[0]; setKind(sh, 'sheriff');
  assert.equal(ROLE_REGISTRY.get('sheriff')!.normalKill, false);
  assert.equal(room.ability(sh, undefined), null);
  assert.ok((sh.xrayUntil ?? 0) > Date.now());
  done(room);
});

test('Phantom: Hide gizler, Reveal acar', () => {
  const { room, ps } = mkRoom(5);
  const ph = ps[0]; setKind(ph, 'phantom');
  assert.equal(room.ability(ph, undefined, 'hide'), null);
  assert.ok(ph.invisUntil > Date.now());
  const snap = room.snapshotFor(ps[1]) as any;
  assert.equal(snap.players.some((p: any) => p.id === ph.id), false, 'herkese gorunmez');
  assert.equal(room.ability(ph, undefined, 'reveal'), null);
  assert.equal(ph.invisUntil, 0);
  done(room);
});

test('Half Dead: Die iken oldurulemez', () => {
  const { room, ps } = mkRoom(5);
  const [hd, killer] = ps; setKind(hd, 'halfDead'); setKind(killer, 'rooster');
  assert.equal(room.ability(hd, undefined), null);
  assert.ok((hd.halfDeadUntil ?? 0) > Date.now());
  room.tryKill(hd, killer, 'kill');
  assert.equal(hd.alive, true);
  done(room);
});

test('Icemaker: ilk freeze kilitler, ikinci ayni turda oldurur', () => {
  const { room, ps } = mkRoom(5);
  const [ice, t] = ps; setKind(ice, 'icemaker'); ice.role = 'rooster';
  assert.equal(room.ability(ice, t.id), null);
  assert.ok((t.freezeUntil ?? 0) > Date.now()); assert.equal(t.alive, true);
  ice.abilityReadyAt = 0;
  assert.equal(room.ability(ice, t.id), null);
  assert.equal(t.alive, false);
  done(room);
});

test('Brainrotter: oldukten sonra hedefi ele gecirir', () => {
  const { room, ps } = mkRoom(5);
  const [br, t] = ps; setKind(br, 'brainrotter'); br.role = 'rooster';
  br.alive = false;
  assert.equal(room.ability(br, t.id), null);
  assert.equal(room.possess?.target, t.id);
  assert.equal(room.actorOf(br).id, t.id);
  done(room);
});

test('Der Schalldampfer: hedef susturulur, toplanti sohbeti reddedilir', () => {
  const { room, ps } = mkRoom(5);
  const [ds, t] = ps; setKind(ds, 'derSchalldampfer'); ds.role = 'rooster';
  assert.equal(room.ability(ds, t.id), null);
  assert.ok((t.muteUntil ?? 0) > Date.now());
  room.phase = 'meeting';
  const err = room.chat(t, 'hello');
  assert.ok(err && err.ok === false);
  done(room);
});

test('Anti-Sheriff: Gama-Ray yakindakileri tarar', () => {
  const { room, ps, inbox } = mkRoom(5);
  const a = ps[0]; setKind(a, 'antiSheriff'); a.role = 'rooster';
  assert.equal(ROLE_REGISTRY.get('antiSheriff')!.normalKill, true);
  assert.equal(room.ability(a, undefined), null);
  const n = of(inbox.get(a.id), 'notice').at(-1)!;
  assert.ok(n.key === 'notice.gammaYes' || n.key === 'notice.gammaNo');
  done(room);
});

test('Hacker: Hack kilitler, Deaf sagir, Reverse kontroller', () => {
  const { room, ps } = mkRoom(5);
  const [hk, t] = ps; setKind(hk, 'hacker');
  assert.equal(room.ability(hk, t.id, 'hack'), null);
  assert.ok((t.hackUntil ?? 0) > Date.now());
  assert.equal(room.ability(hk, t.id, 'deaf'), null);
  assert.ok((t.deafUntil ?? 0) > Date.now()); assert.ok((t.muteUntil ?? 0) > Date.now());
  assert.equal(room.ability(hk, t.id, 'reverse'), null);
  assert.ok((t.reverseUntil ?? 0) > Date.now());
  done(room);
});

test('Zaljubljen: cift kalinca kazanir; partner yoksa biri tamamlanir', () => {
  const { room, ps } = mkRoom(5);
  setKind(ps[0], 'zaljubljen');
  room.pairLovers();
  const pair = ps.filter(p => p.kind === 'zaljubljen');
  assert.equal(pair.length, 2);
  for (const p of ps) if (p.kind !== 'zaljubljen') p.alive = false;
  assert.equal(room.checkWin(), true);
  assert.equal(room.winner, 'chick');
  done(room);
});

test('Chronos: herkesi 3 sn onceki konuma sarar', () => {
  const { room, ps } = mkRoom(5);
  const ch = ps[0]; setKind(ch, 'chronos');
  const t0 = Date.now() - 3100;
  for (const p of ps) room.posHist.set(p.id, [{ t: t0, x: 1000, y: 1000 }, { t: Date.now(), x: p.x, y: p.y }]);
  const before = { x: ps[1].x, y: ps[1].y };
  assert.equal(room.ability(ch, undefined), null);
  assert.equal(ps[1].x, 1000); assert.equal(ps[1].y, 1000);
  assert.notEqual(before.x, 1000);
  done(room);
});

test('ses: susturulan konusamaz, sagir duymaz', () => {
  const now = Date.now();
  const mk = (id: number, extra: Partial<VoicePlayer> = {}): VoicePlayer => ({ id, x: 0, y: 0, alive: true, role: 'hen', vent: -1, connected: true, invisUntil: 0, ...extra });
  const room = { phase: 'meeting' as const, voiceOn: true, players: [mk(1, { muteUntil: now + 5000 }), mk(2), mk(3, { deafUntil: now + 5000 })], sees: () => true };
  const a = audienceOf(room, room.players[0], now);
  assert.deepEqual(a.open, []);
  const b = audienceOf(room, room.players[1], now);
  assert.equal(b.open.includes(3), false, 'sagir dinleyici listede yok');
});
