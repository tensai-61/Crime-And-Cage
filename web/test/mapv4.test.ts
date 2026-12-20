// v0.0.5 map-v4 -> v0.0.6 map-v5 (Muammer): karolar + y-sirali esyalar, v4 kati kutular, taburelar kati degil, 10 kayan nokta + erisim.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { MAPS, walkable, VENTS, spawnPoint, moveWithCollision } from '../src/shared/map.js';
import { STATIONS } from '../src/shared/tasks.js';
import { FARM_PROPS, FARM } from '../src/shared/maps/farm.js';
import { SAB_FIX } from '../src/shared/sabotage.js';
import { findPath } from '../src/shared/botpath.js';

const rd = (f: string) => readFileSync(join(process.cwd(), f), 'utf8');
const MOVED: Record<string, [number, number]> = { // alignment-report.json (map-v4)
  'camera-monitors': [4035, 1770], 'trophy-polish': [4920, 2154], 'cash-register': [453, 3078], 'market-shelves': [7200, 3990],
  'feed-machine': [4889, 3980], 'medical-scanner': [7351, 329], scarecrow: [916, 1368], 'hay-bales': [533, 3196],
};

test('map-v5: 115 esya + 4 agac taci (v0.0.6 (2)), hepsi map.farm.v5.* sprite + manifest + dosya; taburelar kati degil; karolar map-v5', () => {
  assert.equal(FARM_PROPS.length, 119); // v0.0.5 (3): ust uste binen 5 esya kaldirildi; v0.0.6 (2): +4 agac taci (kati degil)
  const man = JSON.parse(rd('public/art/manifest.json')).sprites;
  for (const p of FARM_PROPS) {
    assert.match(p.sprite ?? '', /^map\.farm\.v5\./, p.id); assert.ok(man[p.sprite!], p.sprite!); assert.ok(existsSync(join('public/art', man[p.sprite!].file)), p.sprite!);
    assert.ok(Number.isFinite(p.sortY), p.id);
  }
  const stools = FARM_PROPS.filter(p => p.sprite!.endsWith('.stool')); assert.ok(stools.length >= 8); assert.ok(stools.every(p => !p.solid));
  for (const p of FARM_PROPS.filter(p => p.solid)) assert.equal(walkable(MAPS.skeld, (p.rect.x0 + p.rect.x1) / 2, (p.rect.y0 + p.rect.y1) / 2), false, p.id);
  assert.equal(FARM.props.length, 119); assert.ok(FARM.props.every(q => q.sortY !== undefined));
  const tiles = JSON.parse(rd('public/art/map-v5/tiles.json')).tiles; assert.equal(tiles.length, 12);
  for (const t of tiles) for (const tier of ['hi', 'lo']) assert.ok(existsSync(`public/art/map-v5/${tier}/c${t.c}_r${t.r}.webp`));
  assert.match(rd('src/client/draw.ts'), /MAP_ART = 'map-v5'/); assert.match(rd('src/client/draw.ts'), /tileDest\(t, M\.a, M\.d, M\.e, M\.f\)/, 'dikis duzeltmesi');
  assert.match(rd('src/client/main.ts'), /propsUpTo\(d\.y\)/, 'esyalar, karakterler ve petler tek y-sirali listede (v0.0.6)');
});

test('map-v4: 10 kayan nokta Muammer raporuyla ayni (zil masanin onunde) ve oyuncu + bot erisebilir', () => {
  const m = MAPS.skeld, sp = spawnPoint('skeld', 0, 10);
  const pts: { n: string; x: number; y: number }[] = [];
  for (const [id, [x, y]] of Object.entries(MOVED)) { const s = STATIONS.find(s => s.id === id)!; assert.deepEqual([s.x, s.y], [x, y], id); pts.push({ n: id, x, y }); }
  const comms = SAB_FIX.comms; assert.ok(comms.some(f => Math.hypot(f.x - 4017, f.y - 1851) < 2), `comms ${JSON.stringify(comms)}`); pts.push(...comms.map(f => ({ n: `comms ${f.id}`, x: f.x, y: f.y })));
  const bell = FARM.emergency; assert.ok(Math.hypot(bell.x - 5235, bell.y - 2112) < 40 && bell.y > 2060, `zil ${bell.x},${bell.y}`); pts.push({ n: 'bell', x: bell.x, y: bell.y });
  for (const p of [...pts, ...STATIONS.map(s => ({ n: s.id, x: s.x, y: s.y })), ...VENTS.map(v => ({ n: `vent ${v.id}`, x: v.x, y: v.y }))]) {
    assert.ok(walkable(m, p.x, p.y), `${p.n} yurunur`);
    const path = findPath(m, sp, p); assert.ok(path.length > 1, `${p.n}: bot yolu yok`);
    let x = sp.x, y = sp.y;
    for (const w of path) for (let i = 0; i < 500; i++) { const dx = w.x - x, dy = w.y - y, d = Math.hypot(dx, dy); if (d < 8) break; const st = Math.min(12, d), n = moveWithCollision(m, x, y, dx / d * st, dy / d * st); if (n.x === x && n.y === y) break; x = n.x; y = n.y; }
    assert.ok(Math.hypot(x - p.x, y - p.y) < 60, `${p.n}: yurunerek varilamadi (${Math.round(x)},${Math.round(y)})`);
  }
});

test('gorev panelleri v4: 14 panel, isabet kutulari tasks.json elements, cerceve 304,108 1312x864, %35 perde', () => {
  const P = JSON.parse(rd('src/shared/data/task-panels.json'));
  assert.deepEqual(P.panel, [304, 108, 1312, 864]); assert.equal(P.backdrop, 0.35);
  const src = rd('src/client/tasks.ts');
  const used = [...src.matchAll(/E\('([a-z0-9-]+)'\)/g)].map(m => m[1]);
  const all = new Set(Object.values(P.tasks as Record<string, Record<string, number[]>>).flatMap(t => Object.keys(t)));
  for (const k of used) assert.ok(all.has(k), `tasks.ts kutusu tasks.json'da yok: ${k}`);
  assert.equal(Object.keys(P.tasks).length, 14);
  for (const [id, els] of Object.entries(P.tasks as Record<string, Record<string, number[]>>)) {
    assert.ok(els.close && els.progress, id);
    for (const [k, b] of Object.entries(els)) if (!k.startsWith('_') && k !== 'close') assert.ok(b[0] >= 304 && b[1] >= 70 && b[0] + b[2] <= 1616 && b[1] + b[3] <= 972, `${id}.${k} panel icinde`);
  }
  assert.deepEqual(P.tasks['camera-monitors']._zone, [0.72, 0.98]);
  assert.match(rd('src/shared/taskdefs.ts'), /CAM_ZONE: \[number, number\] = \[0\.72, 0\.98\]/);
  assert.match(src, /inR\(PANEL, P\.x, P\.y\)/, 'panel disi dokunus yok sayilir');
});

test('D: P1 bot yolu tikte en fazla bir A* hesabi; N5 guven varsayimi belgeli', () => {
  const b = rd('src/server/bots.ts'); assert.match(b, /if \(p\.alive && this\.pathAt === now\) return;/);
  assert.match(rd('src/server/server.ts'), /N5 GUVEN VARSAYIMI/); assert.ok(existsSync('Docs/security-trust.md'));
});
