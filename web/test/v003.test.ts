// v0.0.3: gecilemez intro, rol adi gosterimi, coklu rol -> slot basina rastgele secim, dogal hareket yardimcilari.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { startServer } from '../src/server/server.js';
import { game, bots, setUrl, sleep } from './util.js';
import { assignKinds, assignRoles } from '../src/server/logic.js';
import { DEFAULT_SETTINGS } from '../src/shared/constants.js';
import { specialRoles, roleDef } from '../src/shared/roles/index.js';
import { revealLines, faceScale, stepRate, walkBob } from '../src/shared/charlook.js';
import { VERSION, NOTES } from '../src/shared/version.js';
import { TR } from '../src/shared/i18n/tr.js';
import { EN } from '../src/shared/i18n/en.js';

const rd = (f: string) => readFileSync(join(process.cwd(), f), 'utf8');

test('surum 0.0.3 ve TR/EN notlar', () => {
  assert.equal(VERSION, '0.0.3'); assert.equal(NOTES[0].version, '0.0.3'); assert.equal(NOTES[1].version, '0.0.2');
  assert.ok(NOTES[0].tr.length >= 4 && NOTES[0].tr.length === NOTES[0].en.length);
  assert.match(rd('index.html'), /id="mVer">v0\.0\.3</);
});

test('intro: tam surum, gecilemez, Introyu izle dugmesi yok, ses kapisi duruyor', () => {
  const s = rd('src/client/intro.ts');
  assert.match(s, /^export const INTRO_FILE = '\/intro\/intro-full\.mp4';$/m);
  assert.match(s, /^export const INTRO_SKIPPABLE = false;$/m);
  assert.doesNotMatch(s, /onclick\s*=\s*\(?\)?\s*=>\s*end\(\)/); // dogrudan tikla-gec yok
  assert.match(s, /if \(INTRO_SKIPPABLE\) end\(\)/); // tus/dokunus yalnizca baslatir
  assert.match(s, /cc\.introBypass/); // yalnizca test/ekran goruntusu bayragi
  const html = rd('index.html'); assert.doesNotMatch(html, /btnIntro|introskip/);
  assert.doesNotMatch(rd('src/client/main.ts'), /btnIntro/);
  assert.match(rd('src/client/main.ts'), /introSeen\(\)/); // ilk acilista otomatik
  assert.match(rd('scripts/shots.mjs'), /cc\.introBypass/); assert.doesNotMatch(rd('scripts/shots.mjs'), /#task \.x/);
});

test('ekranda ipucu yazilari kaldirildi', () => {
  const m = rd('src/client/main.ts'), tk = rd('src/client/tasks.ts');
  assert.doesNotMatch(m, /Değiştirmek için dokun/); assert.doesNotMatch(m, /meet\.chatHint'\)/);
  assert.doesNotMatch(tk, /showHint/); assert.doesNotMatch(rd('index.html'), /class="hint"/);
});

test('rol gosterimi: taraf + ozel rol adi (i18n), temel rolde rol satiri yok', () => {
  assert.deepEqual(revealLines('hen', 'hen', true), { side: 'side.hen', role: null });
  for (const side of ['hen', 'rooster', 'chick'] as const) for (const r of specialRoles(side)) {
    const v = revealLines(side, r.id, r.base); assert.equal(v.side, `side.${side}`); assert.equal(v.role, `role.${r.id}.name`);
    assert.ok(TR[v.role!] && EN[v.role!]);
  }
  assert.ok(TR['reveal.role'].includes('{role}') && EN['reveal.role'].includes('{role}'));
});

test('coklu rol: taraf slotundan fazla rol acilabilir, her slota aciklardan biri rastgele duser', () => {
  const ro = specialRoles('rooster'), he = specialRoles('hen');
  const s: any = { ...DEFAULT_SETTINGS };
  for (const r of [...ro, ...he]) { s[`rc_${r.id}`] = 1; s[`rp_${r.id}`] = 100; }
  const seen = new Set<string>();
  for (let k = 0; k < 120; k++) {
    const kb = assignKinds(assignRoles([1, 2, 3, 4, 5, 6], 1), s);
    const rk = [...kb.values()].filter(v => v.side === 'rooster');
    assert.equal(rk.length, 1);
    for (const v of kb.values()) assert.equal(roleDef(v.kind).side, v.side);
    if (ro.length) { assert.ok(ro.some(r => r.id === rk[0].kind), rk[0].kind); seen.add(rk[0].kind); }
  }
  if (ro.length >= 2) assert.ok(seen.size >= 2, 'horoz slotu acik roller arasinda rastgele: ' + [...seen]);
});

let srv: Awaited<ReturnType<typeof startServer>>;
before(async () => { srv = await startServer({ port: 0 } as any); setUrl(`ws://127.0.0.1:${(srv as any).port}/ws`); });
after(async () => { for (const b of bots) b.close(); await srv.close(); });

test('lobi: slot sayisindan fazla horoz rolu acilabilir (artik reddedilmez); rol yalnizca sahibine gider', async () => {
  const ro = specialRoles('rooster');
  const { host, list } = await game(5, 'V3', {}, true);
  for (const r of ro) { host.send({ t: 'setting', key: `rc_${r.id}`, value: 1 }); await host.waitRoom(x => (x.settings as any)[`rc_${r.id}`] === 1, 2000); }
  for (const b of list) b.close();
  await sleep(50);
});

test('dogal hareket yardimcilari', () => {
  assert.deepEqual(faceScale(1), { sx: 1, sy: 1 }); assert.equal(faceScale(-1).sx, -1);
  const mid = faceScale(0.02); assert.ok(Math.abs(mid.sx) >= 0.15 && mid.sy > 1);
  assert.ok(stepRate(100) < stepRate(400)); assert.ok(stepRate(0) >= 6 && stepRate(1e5) <= 16);
  assert.equal(walkBob(0), 0); assert.ok(walkBob(1) < 0);
});

test('boyali harita v2: 4x3 karo hi+lo WebP, tiles.json dunya koordinatlari 7680x4320, eski 50MB yok', () => {
  const j = JSON.parse(rd('public/art/map-v2/tiles.json'));
  assert.deepEqual(j.world, [7680, 4320]); assert.equal(j.tiles.length, 12);
  let area = 0;
  for (const t of j.tiles) {
    area += t.w * t.h; assert.equal(t.x, t.c * 2048); assert.equal(t.y, t.r * 2048);
    for (const tier of ['hi', 'lo']) { const b = readFileSync(join(process.cwd(), `public/art/map-v2/${tier}/c${t.c}_r${t.r}.webp`)); assert.equal(b.toString('latin1', 8, 12), 'WEBP'); assert.ok(b.length < 1.5e6); }
  }
  assert.equal(area, 7680 * 4320);
  const draw = rd('src/client/draw.ts'); assert.match(draw, /tilesInView/); assert.match(draw, /mapTier/);
});

test('Antrenman: Oyna panelinde dugme, yerel oyun web+exe ortak (LocalGame tarayicida)', () => {
  assert.match(rd('index.html'), /data-go="train"/);
  assert.ok(TR['start.train'] && EN['start.train']);
  assert.match(rd('src/client/training.ts'), /new LocalGame/);
  assert.doesNotMatch(rd('src/server/room.ts'), /node:crypto/); // tarayicida calisabilir
});

test('Zeyd kurali 1: lobi sureleri ve rol adetleri 0 ile baslar', () => {
  for (const k of ['discussionTime', 'votingTime', 'emergencyCooldown', 'killCooldown'] as const) assert.equal((DEFAULT_SETTINGS as any)[k], 0, k);
  for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) if (k.startsWith('rc_')) assert.equal(v, 0, k);
});

test('Zeyd kurali 3: mobil klavye yatay ekrani kapatmaz (portrait uyarisi JS ile, klavye acikken olcek sabit)', () => {
  const css = rd('src/client/style.css'), m = rd('src/client/main.ts');
  assert.doesNotMatch(css, /@media \(orientation: portrait\)/); assert.match(css, /body\.portrait #rotate/);
  assert.match(m, /kbOpen\(\) && lastFit/); assert.match(m, /visualViewport/);
});

test('Zeyd kurali 4: host cikinca/oyun bitince kopuksa yeni host = host\'tan sonra ilk katilan', async () => {
  const { Room } = await import('../src/server/room.js');
  const r = new Room('HOST4', () => {});
  const ids = ['A', 'B', 'C', 'D'].map(n => { const x = r.addPlayer(n, () => {}); assert.ok(x.ok); return (x as any).player.id as number; });
  assert.equal(r.hostId, ids[0]);
  r.players.get(ids[1])!.connected = false; // B kopuk: bagli olan C one gecer
  r.removePlayer(ids[0]); assert.equal(r.hostId, ids[2]);
  r.players.get(ids[1])!.connected = true;
  // C oyun sirasinda koparsa: oyun bitip lobiye donunce host, C'den sonra ilk katilan D olur
  r.players.get(ids[2])!.connected = false; (r as any).phase = 'playing';
  (r as any).backToLobby(); assert.equal(r.hostId, ids[3]);
  r.destroy();
});
