// v0.1.0 (1): Kargo Gemisi, 5 olum animasyonu, IP dil, Kostum onizleme, surum.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { MAPS, walkable, spawnPoint, gameMapOf } from '../src/shared/map.js';
import { MAP_REGISTRY } from '../src/shared/maps/index.js';
import { stationsOf } from '../src/shared/tasks.js';
import { sabKinds, doorRooms } from '../src/shared/sabotage.js';
import { camerasOf, camConsoleOf } from '../src/shared/cameras.js';
import { VERSION, NOTES } from '../src/shared/version.js';
import { langForCountry, countryFromHeaders, geoClientIp } from '../src/server/geolang.js';
import { startServer } from '../src/server/server.js';
import { TR } from '../src/shared/i18n/tr.js';
import { EN } from '../src/shared/i18n/en.js';

const rd = (p: string) => readFileSync(join(process.cwd(), p), 'utf8');

test('v0.1.0 (1) surum ve notlar', () => {
  const n = NOTES.find(x => x.version === '0.1.0' && x.part === 1)!;
  assert.ok(n);
  assert.equal(n.part, 1);
  assert.ok(n.tr.some(l => /Kargo Gemisi/.test(l)));
  assert.ok(n.en.some(l => /Cargo Ship/.test(l)));
  assert.ok(!n.tr.join(' ').includes('Mod Menu') && !n.en.join(' ').includes('Mod Menu'));
});

test('Kargo Gemisi: kayit, izgara, 9 kapak, 15 gorev, 4 kamera, 7 kapi, 4 sabotaj, dogus yurunur', () => {
  assert.ok(MAP_REGISTRY.has('cargo'));
  const M = MAPS.cargo;
  assert.equal(M.id, 'cargo');
  assert.equal(M.bg, 'map.cargo');
  assert.equal(M.vents.length, 9);
  assert.equal(M.stations.length, 15);
  assert.equal(stationsOf('cargo').length, 15);
  assert.equal(camerasOf(M).length, 4);
  assert.ok(camConsoleOf(M).x > 0);
  assert.equal(doorRooms(M).length, 7);
  assert.deepEqual(sabKinds(M), ['reactor', 'o2', 'lights', 'comms']);
  assert.ok(M.adminConsole && M.vitalsConsole);
  assert.equal(M.meetingBanner?.tr, 'İSTİŞARE YAPILIYOR');
  assert.equal(M.meetingBanner?.en, 'COUNCIL IN SESSION');
  assert.ok(walkable(M, M.spawn.x, M.spawn.y), 'salon dogus');
  for (let i = 0; i < 8; i++) { const p = spawnPoint('cargo', i, 8); assert.ok(walkable(M, p.x, p.y), 'spawn ' + i); }
  for (const v of M.vents) assert.ok(walkable(M, v.x, v.y), 'hatch ' + v.id);
  for (const s of M.stations) assert.ok(walkable(M, s.x, s.y), s.id);
  assert.equal(gameMapOf(2), 'cargo');
  assert.ok(existsSync('public/art/map-cargo.webp'));
  assert.ok(JSON.parse(rd('public/art/manifest.json')).sprites['map.cargo']);
  for (const k of ['map.cargo', 'splash.council', 'sab.cargo.reactor', 'task.c.task_helm']) assert.ok(TR[k] && EN[k], k);
});

test('Kargo vent aglari 3x3', () => {
  const V = MAPS.cargo.vents;
  for (const v of V) assert.equal(v.links.length, 2, 'vent ' + v.id);
});

test('IP dil: yalniz TR Turkce; XFF ilk hop; cf-ipcountry', async () => {
  assert.equal(langForCountry('TR'), 'tr');
  assert.equal(langForCountry('US'), 'en');
  assert.equal(langForCountry('DE'), 'en');
  assert.equal(langForCountry(null), 'en');
  const req = { headers: { 'cf-ipcountry': 'TR', 'x-forwarded-for': '1.2.3.4, 8.8.8.8' }, socket: { remoteAddress: '9.9.9.9' } } as any;
  assert.equal(countryFromHeaders(req), 'TR');
  assert.equal(geoClientIp(req), '1.2.3.4');
  const srv = await startServer({ port: 0 });
  try {
    const r = await fetch(`http://127.0.0.1:${srv.port}/api/geo-lang`, { headers: { 'cf-ipcountry': 'TR' } });
    const j = await r.json() as { ok: boolean; lang: string; country: string };
    assert.equal(j.ok, true); assert.equal(j.lang, 'tr'); assert.equal(j.country, 'TR');
    const r2 = await fetch(`http://127.0.0.1:${srv.port}/api/geo-lang`, { headers: { 'cf-ipcountry': 'US' } });
    const j2 = await r2.json() as { lang: string };
    assert.equal(j2.lang, 'en');
  } finally { srv.close(); }
});

test('istemci: manuel dil localStorage, geo-lang yalniz ilk ziyaret, kostum onizleme kirpma', () => {
  const main = rd('src/client/main.ts'), menu = rd('src/client/menu.ts');
  assert.ok(main.includes('/api/geo-lang'));
  assert.ok(main.includes("localStorage.getItem('cc.lang')"));
  assert.ok(menu.includes("localStorage.setItem('cc.lang', l)"));
  assert.ok(menu.includes('c.clip()'));
  assert.ok(menu.includes('noPet: true'));
  assert.ok(rd('src/client/killanim.ts').includes('KILL_ANIM_COUNT = 5'));
  assert.ok(rd('src/client/main.ts').includes('openCargoTaskScreen'));
  assert.ok(rd('src/client/cargoTasks.ts').includes('01-bow-spotlight') && rd('src/client/cargoTasks.ts').includes('15-check-lifebuoy'));
  assert.ok(existsSync('public/art/chars/ov/rooster_hat_detectiveDeerstalker.png'));
  assert.ok(existsSync('public/art/chars/detective-manifest.json'));
  assert.ok(rd('src/client/main.ts').includes('drawMapVents'));
  assert.ok(existsSync('public/icons/icon-192.png') && existsSync('public/icons/icon-512.png') && existsSync('public/favicon.ico'));
  assert.ok(rd('public/manifest.webmanifest').includes('/icons/icon-192.png'));
  assert.ok(!rd('public/icon.svg').includes('#c51111'));
  assert.ok(rd('index.html').includes('apple-touch-icon'));
});
