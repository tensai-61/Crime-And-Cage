// v0.1.1 (1): Hirsiz Polis tutukla/kurtar/kazanma + moderasyon kurallari.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { VERSION, NOTES } from '../src/shared/version.js';
import { MAPS, walkable } from '../src/shared/map.js';
import { MAP_REGISTRY } from '../src/shared/maps/index.js';
import {
  ARREST_DIST, PRISON_IN, PRISON_OUT, assignCopsTeams, canArrest, canRescue, copsDurationMs, copsWinCheck,
  inPrisonInterior, outsidePrisonBars, clampToPrisonInterior, isCopsMode,
} from '../src/shared/cops.js';
import { banActive, muteActive, parseDurationMs, formatRemain, muteKey } from '../src/shared/modrules.js';
import { ModerationStore } from '../src/server/moderation.js';
import { MemoryKV } from '../src/server/accounts/store.js';
import { audienceOf, canSignal, type VoicePlayer, type VoiceRoom } from '../src/server/voice.js';
import { TR } from '../src/shared/i18n/tr.js';
import { EN } from '../src/shared/i18n/en.js';
import { DEFAULT_SETTINGS, validateSetting } from '../src/shared/constants.js';

const rd = (p: string) => readFileSync(join(process.cwd(), p), 'utf8');

test('v0.1.1 (1) surum, notlar, TR/EN, Mod Menu yok', () => {
  assert.equal(VERSION, '0.1.1');
  assert.equal(NOTES[0].part, 1);
  assert.ok(NOTES[0].tr.some(l => /Hırsız Polis/.test(l)));
  assert.ok(NOTES[0].en.some(l => /Cops & Robbers/.test(l)));
  assert.ok(NOTES[0].tr.some(l => /Moderasyon/.test(l)));
  assert.ok(NOTES[0].en.some(l => /Moderation/.test(l)));
  assert.ok(NOTES[0].tr.some(l => /Arkadaşlar/.test(l)));
  assert.ok(NOTES[0].en.some(l => /Friends/.test(l)));
  assert.ok(NOTES[0].tr.some(l => /Texture Pack\+/.test(l)));
  assert.ok(NOTES[0].en.some(l => /Texture Pack\+/.test(l)));
  assert.ok(!NOTES[0].tr.join(' ').includes('Mod Menu') && !NOTES[0].en.join(' ').includes('Mod Menu'));
  for (const k of ['mode.cops', 'cops.arrest', 'cops.rescue', 'win.copsJailed', 'win.copsTime', 'mod.title', 'mod.report', 'voice.polis', 'voice.hirsiz', 'map.beykoz'])
    assert.ok(TR[k] && EN[k], k);
});

test('Beykoz haritasi: kayit, hapishane, dogus ve kurtarma noktasi yurunur, varliklar yerinde', () => {
  assert.ok(MAP_REGISTRY.has('beykoz'));
  const M = MAPS.beykoz;
  assert.equal(M.bg, 'map.beykoz');
  assert.ok(walkable(M, M.spawn.x, M.spawn.y), 'spawn');
  assert.ok(inPrisonInterior(PRISON_IN.x, PRISON_IN.y));
  assert.ok(walkable(M, PRISON_IN.x, PRISON_IN.y), 'prison in');
  assert.ok(outsidePrisonBars(PRISON_OUT.x, PRISON_OUT.y));
  assert.ok(walkable(M, PRISON_OUT.x, PRISON_OUT.y), 'rescue');
  const man = JSON.parse(rd('public/art/v011/hirsiz-polis/map/map-manifest.json'));
  assert.equal(man.prison_zone.x0, 0.6);
  for (const f of ['hirsiz-polis-beykoz-map.png', 'map-manifest.json']) assert.ok(existsSync('public/art/v011/hirsiz-polis/map/' + f), f);
  for (const f of ['role-polis.png', 'role-hirsiz.png', 'btn-tutukla.png', 'btn-kurtar.png', 'voice-polis-hatti.png', 'voice-hirsiz-hatti.png'])
    assert.ok(existsSync('public/art/v011/hirsiz-polis/icons/' + f), f);
});

test('Hirsiz Polis: tutukla / kurtar / kazanma / sure / takim dagilimi', () => {
  assert.equal(isCopsMode({ gameMode: 1 }), true);
  assert.equal(isCopsMode(DEFAULT_SETTINGS), false);
  assert.equal(validateSetting('gameMode', 1), 1);
  assert.equal(validateSetting('polisCount', 2), 2);
  assert.equal(copsDurationMs({ matchMin: 0, matchSec: 0 }), 300000);
  assert.equal(copsDurationMs({ matchMin: 2, matchSec: 30 }), 150000);

  const officer = { id: 1, kind: 'polis', x: 0, y: 0, jailed: false, alive: true };
  const thief = { id: 2, kind: 'hirsiz', x: 100, y: 0, jailed: false, alive: true };
  assert.equal(canArrest(officer, thief, ARREST_DIST), true);
  assert.equal(canArrest(officer, { ...thief, jailed: true }), false);
  assert.equal(canArrest(officer, { ...thief, x: 900 }), false);
  assert.equal(canArrest({ ...officer, kind: 'hirsiz' }, thief), false);

  const rescuer = { id: 3, kind: 'hirsiz', x: PRISON_OUT.x, y: PRISON_OUT.y, jailed: false, alive: true };
  assert.equal(canRescue(rescuer, 1), true);
  assert.equal(canRescue(rescuer, 0), false);
  assert.equal(canRescue({ ...rescuer, jailed: true }, 1), false);
  assert.equal(canRescue({ ...rescuer, x: PRISON_IN.x, y: PRISON_IN.y }, 1), false);

  const clamped = clampToPrisonInterior(PRISON_IN.x - 9999, PRISON_IN.y);
  assert.ok(inPrisonInterior(clamped.x, clamped.y));

  assert.deepEqual(copsWinCheck([{ kind: 'hirsiz', jailed: true }, { kind: 'hirsiz', jailed: true }, { kind: 'polis' }], 5000), { winner: 'hen', reason: 'win.copsJailed' });
  assert.deepEqual(copsWinCheck([{ kind: 'hirsiz', jailed: true }, { kind: 'hirsiz', jailed: false }], 0), { winner: 'rooster', reason: 'win.copsTime' });
  assert.equal(copsWinCheck([{ kind: 'hirsiz', jailed: false }], 1000), null);

  const teams = assignCopsTeams([1, 2, 3, 4, 5], 2, () => 0.1);
  assert.equal([...teams.values()].filter(t => t === 'polis').length, 2);
  assert.equal([...teams.values()].filter(t => t === 'hirsiz').length, 3);
});

test('Hirsiz Polis ses hatlari: ayni takim; karsi takim yok', () => {
  const P = (id: number, role: VoicePlayer['role']): VoicePlayer => ({ id, x: 0, y: 0, alive: true, role, vent: -1, connected: true, invisUntil: 0 });
  const ps = [P(1, 'hen'), P(2, 'hen'), P(3, 'rooster'), P(4, 'rooster')];
  const room: VoiceRoom = { phase: 'playing', voiceOn: true, cops: true, players: ps, sees: () => true };
  assert.deepEqual(audienceOf(room, ps[0]).team, [2]);
  assert.deepEqual(audienceOf(room, ps[2]).team, [4]);
  assert.equal(canSignal(room, ps[0], ps[1], 'team'), true);
  assert.equal(canSignal(room, ps[0], ps[2], 'team'), false);
});

test('moderasyon: sohbet yasagi, sureli/kalici ban, rapor, sure dolunca kalkar', async () => {
  const kv = new MemoryKV();
  const mod = new ModerationStore(kv);
  const mute = await mod.mute({ target: muteKey({ email: 'a@b.c' }), duration: '1h', reason: 'spam', by: 'admin' });
  assert.ok(!('err' in mute));
  assert.ok(mod.findMute({ email: 'a@b.c' }));
  assert.equal(muteActive({ id: 'x', target: 't', reason: '', until: Date.now() - 1, created: 0, by: 'a' }), false);

  const timed = await mod.ban({ kind: 'account', target: 'Bad@Mail.com', duration: '24h', reason: 'cheat', by: 'admin' });
  assert.ok(!('err' in timed));
  const hit = mod.findBan({ email: 'bad@mail.com' });
  assert.ok(hit); assert.ok(hit!.until && hit!.until > Date.now());
  assert.match(formatRemain(hit!.until, Date.now(), 'en'), /h|d|min/);

  const perm = await mod.ban({ kind: 'ip', target: '9.9.9.9', duration: 'perm', reason: 'abuse', by: 'admin' });
  assert.ok(!('err' in perm) && perm.until === null);
  assert.ok(mod.findBan({ ip: '9.9.9.9' }));
  assert.equal(banActive({ id: 'p', kind: 'ip', target: '1.1.1.1', reason: '', until: Date.now() - 5, created: 0, by: 'a' }), false);

  const lifted = await mod.liftBan((timed as { id: string }).id);
  assert.equal(lifted, true);
  assert.equal(mod.findBan({ email: 'bad@mail.com' }), null);

  const rep = await mod.report({ from: 'p1', target: 'p2', cat: 'harass', reason: 'toxic chat', room: 'ABC123' });
  assert.ok(!('err' in rep));
  assert.equal(mod.snapshot().reports.length, 1);
  const bad = await mod.report({ from: 'p1', target: 'p1', cat: 'spam', reason: 'x', room: 'A' });
  assert.ok('err' in bad);

  const again = new ModerationStore(kv); await again.load();
  assert.ok(again.findBan({ ip: '9.9.9.9' }));
  assert.equal(again.snapshot().reports[0].reason, 'toxic chat');
  assert.equal(parseDurationMs('7d'), 7 * 86400_000);
  assert.equal(parseDurationMs('perm'), null);
});
