// v0.0.2: 14 gorev (sunucu dogrulamasi), rol sizmasi kurali (oyunda kas/kucuk civciv yok), intro, menu, surum.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { startServer } from '../src/server/server.js';
import { game, bots, setUrl, sleep, lastMsg, err } from './util.js';
import { TASKS, taskDef } from '../src/shared/taskdefs.js';
import { STATIONS, stationById } from '../src/shared/tasks.js';
import { MAPS, walkable, roomAt } from '../src/shared/map.js';
import { SETTING_SPECS } from '../src/shared/constants.js';
import { charLook, walkFrame } from '../src/shared/charlook.js';
import { VERSION, NOTES } from '../src/shared/version.js';
import { t, setLang } from '../src/shared/i18n/index.js';
const rd = (p: string) => readFileSync(join(process.cwd(), p), 'utf8');

let srv: Awaited<ReturnType<typeof startServer>>;
before(async () => {
  srv = await startServer({ port: 0, timings: { splashMs: 0, graceMs: 600, countdownS: 1, revealMs: 100, loadTimeoutMs: 3000, voteResultMs: 100, ejectMs: 150, endMs: 400, endFx: { holdMs: 0, fadeMs: 0, inMs: 0 }, firstKillCdS: 0, killCdOverrideS: 0, taskMinScale: 0, sabCdMs: 0 } });
  setUrl(`ws://127.0.0.1:${srv.port}/ws`);
});
after(async () => { for (const b of bots) b.close(); await srv.close(); });

test('surum 0.0.2 notlari korunur', () => {
  assert.ok(VERSION); const i = NOTES.findIndex(n => n.version === '0.0.2'); assert.ok(i >= 0); assert.equal(NOTES[i + 1].version, '0.0.1');
});

test('14 gorev: tanim, ekran dosyasi, istasyon, ad/ipucu TR+EN', () => {
  assert.equal(TASKS.length, 14);
  assert.deepEqual(TASKS.map(d => d.num), Array.from({ length: 14 }, (_, i) => i + 1));
  assert.equal(STATIONS.length, 14);
  for (const d of TASKS) {
    const f = join(process.cwd(), 'public/art/tasks', `${d.file}.webp`);
    assert.ok(existsSync(f) && statSync(f).size > 20000, `ekran ${d.file}`);
    const s = stationById(d.id)!; assert.ok(s, d.id);
    assert.ok(walkable(MAPS.skeld, s.x, s.y), `yurunur ${d.id}`);
    assert.equal(s.kind, d.kind); assert.equal(s.minMs, d.minMs);
    for (const l of ['tr', 'en'] as const) { setLang(l); assert.notEqual(t(`task.${d.id}`), `task.${d.id}`); assert.notEqual(t(`taskHint.${d.id}`), `taskHint.${d.id}`); }
  }
  setLang('tr');
  // her tur icin ayarlarin en yuksek degerine yetecek kadar gorev
  for (const k of ['common', 'long', 'short'] as const) assert.ok(TASKS.filter(d => d.kind === k).length >= (SETTING_SPECS[`${k}Tasks`] as { max: number }).max, k);
  assert.equal(roomAt(MAPS.skeld, stationById('hay-bales')!.x, stationById('hay-bales')!.y)?.name !== undefined, true);
});

test('gorev cozum dogrulamasi (sunucu yetkili): dogru gecer, yanlis/bos/bozuk reddedilir', () => {
  const junk: unknown[] = [undefined, null, 0, 'x', {}, [], [1, 2], { v: 'a' }, { v: NaN }, new Array(40).fill('a')];
  for (const d of TASKS) {
    assert.ok(d.check(d.solve()), `${d.id} cozum`);
    for (const j of junk) assert.ok(!d.check(j), `${d.id} cop ${JSON.stringify(j)}`);
  }
  const k = taskDef('kitchen-stove')!; assert.ok(!k.check(['patates', 'havuc']), 'sira onemli');
  const cam = taskDef('camera-monitors')!; assert.ok(!cam.check({ v: 0.3 })); assert.ok(cam.check({ v: 0.72 })); assert.ok(!cam.check({ v: 0.65 }));
  const cash = taskDef('cash-register')!;
  assert.ok(cash.check(['coin-5b', 'coin-1a', 'coin-1b', 'coin-1c'])); assert.ok(!cash.check(['coin-5a', 'coin-5b']), '10 fazla');
  assert.ok(!cash.check(['coin-5a', 'coin-1a', 'coin-1a', 'coin-1a']), 'ayni para iki kez');
  const w = taskDef('wiring-panel')!; assert.ok(w.check([['yesil', 'yesil'], ['kirmizi', 'kirmizi']])); assert.ok(!w.check([['kirmizi', 'yesil'], ['yesil', 'kirmizi']]));
  const fu = taskDef('fuse-box')!; assert.ok(!fu.check(['A1', 'A1'])); assert.ok(!fu.check(['A1', 'B3', 'A2']));
  const tr = taskDef('tractor-repair')!; assert.ok(!tr.check({ 'bolt-2': 360 }));
  const m = taskDef('market-shelves')!; assert.ok(!m.check([['product-veg', 'shelf-meyve'], ['product-fruit', 'shelf-sebze']]));
});

test('oyunda gorev: cozumsuz/yanlis reddedilir, dogru kabul; olu tavuk da gorev yapar', async () => {
  const { host, crew, imp: [imp] } = await game(5, 'TK', { impostors: 1, commonTasks: 1, longTasks: 1, shortTasks: 2 });
  const room = srv.rooms.get(host.code!) as any;
  const [a, b] = crew;
  const place = (id: number, x: number, y: number) => { const p = room.players.get(id); p.x = x; p.y = y; p.inputs = []; };
  const tk = lastMsg(a, 'me').tasks[0], st = stationById(tk.id)!;
  place(a.id, st.x, st.y); await sleep(100);
  a.send({ t: 'taskStart', id: tk.id }); await sleep(30);
  a.send({ t: 'taskDone', id: tk.id }); assert.equal((await err(a)).code, 'denied', 'cozumsuz');
  a.send({ t: 'taskDone', id: tk.id, a: { nope: 1 } }); assert.equal((await err(a)).code, 'denied', 'yanlis cozum');
  a.send({ t: 'taskDone', id: tk.id, a: taskDef(tk.id)!.solve() }); await sleep(200);
  assert.equal(room.players.get(a.id).tasks[0].done, true, 'dogru cozum kabul');
  // olu tavuk (hayalet) gorevine devam eder
  const pb = room.players.get(b.id); pb.alive = false;
  const tb = lastMsg(b, 'me').tasks[0], sb = stationById(tb.id)!;
  place(b.id, sb.x, sb.y); await sleep(100);
  b.send({ t: 'taskStart', id: tb.id }); await sleep(30);
  b.send({ t: 'taskDone', id: tb.id, a: taskDef(tb.id)!.solve() }); await sleep(200);
  assert.equal(pb.tasks[0].done, true, 'olu tavuk gorev yapabilir');
  // horoz dogru cozumle bile sahte gorev bitiremez
  const ti = lastMsg(imp, 'me').tasks[0];
  if (ti) { const si = stationById(ti.id)!; place(imp.id, si.x, si.y); await sleep(100); imp.send({ t: 'taskStart', id: ti.id }); await sleep(30); imp.send({ t: 'taskDone', id: ti.id, a: taskDef(ti.id)!.solve() }); assert.equal((await err(imp)).code, 'denied'); }
});

test('rol sizmasi: oyunda/toplantida kas ve kucuk civciv yok; sadece reveal/end', () => {
  for (const kind of ['hen', 'rooster', 'chick'] as const) for (const ctx of ['play', 'meeting'] as const)
    assert.deepEqual(charLook(kind, ctx), { kind: 'hen', brows: false }, `${kind}/${ctx}`);
  assert.deepEqual(charLook('rooster', 'reveal'), { kind: 'rooster', brows: true });
  assert.deepEqual(charLook('chick', 'end'), { kind: 'chick', brows: false });
  // oyun ici cizim cagrilari tur/ctx gecmez (varsayilan 'hen' + 'play'); 'rooster'/'chick' sadece reveal/end/menu satirlarinda
  const main = rd('src/client/main.ts'), lines = main.split('\n').filter(l => l.includes('drawChicken('));
  for (const l of lines) if (/'rooster'|'chick'/.test(l)) assert.match(l, /'reveal'|'end'/, l.trim().slice(0, 120));
  const ingame = lines.find(l => l.includes('p.info.color'))!; assert.ok(!/'rooster'|'chick'|'reveal'|'end'/.test(ingame), 'oyun ici cagri sade');
  const ch = rd('src/client/chicken.ts');
  assert.match(ch, /look\.brows/); assert.match(ch, /charLook\(kind, ctx\)/);
  assert.equal(walkFrame(0), 'idle'); assert.equal(walkFrame(Math.PI / 2 + 0.01), 'walk1'); assert.equal(walkFrame(Math.PI * 2 + 0.01), 'walk0');
});

test('HD karakter katmanlari ve kostumler pakette', () => {
  const j = JSON.parse(rd('public/art/chars/characters.json'));
  for (const k of ['hen', 'rooster', 'chick']) for (const f of (j.frames ?? ['idle', 'walk0', 'walk1', 'walk2', 'walk3'])) for (const n of ['body', 'det', 'body_nocomb', 'det_nocomb'])
    assert.ok(existsSync(join(process.cwd(), 'public/art/chars', k, `${f}_${n}.png`)), `${k}/${f}_${n}`);
  for (const k of ['ghost', 'corpse']) assert.ok(existsSync(join(process.cwd(), 'public/art/chars', k, 'body.png')));
  for (const kind of Object.keys(j.overlays)) for (const o of Object.values<any>(j.overlays[kind])) assert.ok(existsSync(join(process.cwd(), 'public/art/chars', o.file)), o.file);
  // v0.0.5: tum sapkalar ibigi gizler (Muammer'in son paketi, veriden)
  assert.ok(Object.entries<any>(j.overlays.hen).filter(([k]) => k.startsWith('hat.')).every(([, o]) => o.hidesComb), 'sapkalar ibigi gizler');
});

test('intro: yalnizca v3 turevleri, varsayilan Unreal kartsiz, tek satir degisim', () => {
  const s = rd('src/client/intro.ts');
  assert.match(s, /^export const INTRO_FILE = '\/intro\/intro-full\.mp4';$/m); // v0.0.3: tam intro
  for (const f of ['intro-no-unreal.mp4', 'intro-full.mp4']) { const p = join(process.cwd(), 'public/intro', f); assert.ok(existsSync(p) && statSync(p).size < 4e6, f); }
  assert.match(s, /cc\.introSeen/); assert.doesNotMatch(rd('index.html'), /id="btnIntro"/); // v0.0.3: kaldirildi
  assert.match(rd('desktop/main.cjs'), /autoplayPolicy: 'no-user-gesture-required'/);
});

test('menu ve goruntu: katmanlar, Baloo 2, 2560 siniri yok, Orbi yok', () => {
  for (const f of ['ui/menu-bg-2560.jpg', 'ui/menu-bg-1920.jpg', 'ui/logo@2x.png', 'ui/btn-start-green.png', 'ui/btn-nick-sign.png', 'ui/btn-code-box.png', 'map-farm.webp'])
    assert.ok(existsSync(join(process.cwd(), 'public/art', f)), f);
  assert.ok(existsSync(join(process.cwd(), 'public/fonts/Baloo2.ttf')));
  assert.match(rd('src/client/style.css'), /font-family: 'Baloo 2'/);
  const main = rd('src/client/main.ts');
  assert.ok(!/2560\)/.test(main), '2560 siniri kalkti'); assert.match(main, /imageSmoothingQuality = 'high'/);
  assert.ok(!/map-farm\.jpg/.test(rd('public/art/manifest.json')));
  for (const f of ['index.html', 'src/client/menu.ts', 'src/client/main.ts', 'src/shared/i18n/tr.ts', 'src/shared/i18n/en.ts', 'src/shared/maps/farm.ts', 'desktop/main.cjs'])
    assert.ok(!/orbi/i.test(rd(f)), f);
});

test('Zeyd kurali 2: olu horoz sabotaj yapabilir', async () => {
  const { host, imp: [imp] } = await game(5, 'DS', { impostors: 1 });
  const room = srv.rooms.get(host.code!) as any;
  room.players.get(imp.id).alive = false;
  imp.send({ t: 'sabotage', kind: 'lights' });
  const m = await host.wait<any>(x => x.t === 'sab' && x.kind === 'lights', 3000, 'sab');
  assert.equal(m.kind, 'lights');
});
