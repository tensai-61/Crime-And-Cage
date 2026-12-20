import { MAPS } from '../src/shared/map.js';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from '../src/server/server.js';
import { Bot } from './bot.js';
import { BASE_SPEED } from '../src/shared/constants.js';

let srv: Awaited<ReturnType<typeof startServer>>;
let url = '';
const bots: Bot[] = [];
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

before(async () => {
  srv = await startServer({ port: 0, timings: { splashMs: 0, graceMs: 600, countdownS: 1, revealMs: 200, loadTimeoutMs: 3000, endMs: 60000 } });
  url = `ws://127.0.0.1:${srv.port}/ws`;
});
after(async () => { for (const b of bots) b.close(); await srv.close(); });

async function bot(name: string) { const b = new Bot(url, name); bots.push(b); await b.open(); return b; }
async function makeRoom(n: number, prefix: string) {
  const host = await bot(prefix + '0');
  host.send({ t: 'create', name: host.name });
  await host.wait(m => m.t === 'joined');
  const list = [host];
  for (let i = 1; i < n; i++) {
    const b = await bot(prefix + i);
    b.send({ t: 'join', name: b.name, code: host.code.toLowerCase() });
    await b.wait(m => m.t === 'joined');
    list.push(b);
  }
  await host.waitRoom(r => r.players.length === n);
  return list;
}
async function startGame(list: Bot[]) {
  list[0].send({ t: 'start' });
  await Promise.all(list.map(b => b.wait(m => m.t === 'phase' && m.phase === 'playing', 6000, 'playing')));
}
/** Hicbir istemci, kendisi Impostor degilse, baskasinin rolunu ogrenemez. */
function assertRolePrivacy(list: Bot[]) {
  const impIds = list.filter(b => b.role!.role === 'rooster').map(b => b.id).sort();
  for (const b of list) {
    assert.equal(b.roleMsgs, 1, `${b.name} tek rol mesaji almali`);
    for (const m of b.msgs) if (m.t !== 'role') {
      const { settings: _s, ...rest } = m as any; // ayar adlari ("impostors") rol bilgisi degil
      assert.ok(m.t === 'end' || !/impostor|crewmate|"role"|teammate/i.test(JSON.stringify(rest)), `${b.name} ${m.t} mesajinda rol sizdi`);
    }
    if (b.role!.role === 'rooster') assert.deepEqual(b.role!.teammates.slice().sort(), impIds.filter(i => i !== b.id));
    else assert.deepEqual(b.role!.teammates, []);
  }
  return impIds;
}

test('5 oyuncu: renkler, host kurallari, baslatma, roller, hareket', async () => {
  const list = await makeRoom(3, 'A');
  const [host, b1, b2] = list;
  assert.match(host.code, /^[A-Z]{6}$/);
  assert.deepEqual(host.room!.players.map(p => p.color), [0, 1, 2]);
  assert.equal(host.room!.players.filter(p => p.host).length, 1);
  // 3 kisiyle baslamaz (en az 4)
  host.send({ t: 'start' });
  assert.equal((await host.wait(m => m.t === 'error')).t, 'error');
  assert.equal(host.errors.at(-1)!.code, 'not_enough');
  const a3 = await bot('A3'); a3.send({ t: 'join', name: 'A3', code: host.code }); await a3.wait(m => m.t === 'joined'); list.push(a3);
  const a4 = await bot('A4'); a4.send({ t: 'join', name: 'A4', code: host.code }); await a4.wait(m => m.t === 'joined'); list.push(a4);
  await host.waitRoom(r => r.players.length === 5);
  assert.equal(a4.me()!.color, 4);
  // alinmis renk reddedilir, bos renk alinir
  b1.send({ t: 'color', color: 0 });
  await b1.wait(m => m.t === 'error' && m.code === 'color_taken');
  b1.send({ t: 'color', color: 11 });
  await host.waitRoom(r => r.players.find(p => p.id === b1.id)!.color === 11);
  b2.send({ t: 'color', color: 1 }); // b1 birakti, artik bos
  await host.waitRoom(r => r.players.find(p => p.id === b2.id)!.color === 1);
  const colors = host.room!.players.map(p => p.color);
  assert.equal(new Set(colors).size, colors.length);
  // host olmayan ayar ve baslatma yapamaz
  b1.send({ t: 'setting', key: 'impostors', value: 2 });
  await b1.wait(m => m.t === 'error' && m.code === 'not_host');
  b1.send({ t: 'start' });
  await b1.wait(m => m.t === 'error' && m.code === 'not_host');
  host.send({ t: 'setting', key: 'playerSpeed', value: 1.5 });
  await b2.waitRoom(r => r.settings.playerSpeed === 1.5);
  host.send({ t: 'setting', key: 'playerSpeed', value: 1 });
  host.send({ t: 'setting', key: 'impostors', value: 2 }); // 5 kiside 2 horoz secilemez
  assert.equal((await host.wait<any>(m => m.t === 'error')).code, 'denied');
  host.send({ t: 'setting', key: 'crewVision', value: 3 }); host.send({ t: 'setting', key: 'impostorVision', value: 3 });
  await b2.waitRoom(r => r.settings.impostors === 1 && r.settings.playerSpeed === 1 && r.settings.impostorVision === 3);
  await startGame(list);
  const imps = assertRolePrivacy(list);
  assert.equal(imps.length, 1);
  for (const b of list) assert.equal(b.role!.impostorCount, 1);
  // 6. kisi oyun sirasinda giremez
  const late = await bot('late'); late.send({ t: 'join', name: 'late', code: host.code });
  assert.equal((await late.wait<any>(m => m.t === 'error')).code, 'in_progress');
  // hareket: b1 1 sn saga yurur, b2 gorur
  await b2.wait(m => m.t === 'snap');
  const startX = b2.snaps.at(-1)!.players.find(p => p.id === b1.id)!.x;
  for (let i = 0; i < 30; i++) { b1.send({ t: 'input', seq: ++b1.seq, mx: 1, my: 0 }); await sleep(33); }
  await sleep(400);
  const s = b2.snaps.at(-1)!.players.find(p => p.id === b1.id)!;
  assert.ok(s.x > startX + 100, `hareket senkron degil (${startX} -> ${s.x})`);
  assert.ok(s.x - startX <= BASE_SPEED * 1.05 + 1, 'hiz siniri asildi');
  assert.equal(b1.snaps.at(-1)!.players.find(p => p.id === b1.id)!.ack, b1.seq);
  // hile: buyuk vektor normalize edilir, 150 girdi seli hiz sinirini asmaz
  const x0 = b1.snaps.at(-1)!.players.find(p => p.id === b1.id)!.x;
  for (let i = 0; i < 150; i++) b1.send({ t: 'input', seq: ++b1.seq, mx: -50, my: 0 });
  await sleep(1000);
  const x1 = b2.snaps.at(-1)!.players.find(p => p.id === b1.id)!.x;
  assert.ok(x0 - x1 <= BASE_SPEED * (20 + 40 * 1.1) / 30 + 5, `sel hizi cok yuksek: ${x0 - x1}`);
  // oyun ortasi kopma (Crewmate'ler secilir ki oyun bitmesin)
  const crews = list.slice(1).filter(b => b.role!.role === 'hen');
  const b3 = crews[0], b2r = crews[1];
  b3.close();
  await host.waitRoom(r => r.players.find(p => p.id === b3.id)?.connected === false, 2000, 'kopuk');
  await host.waitRoom(r => !r.players.some(p => p.id === b3.id), 2000, 'silindi');
  assert.equal(host.room!.players.length, 4);
  // yeniden baglanma: b2 duser, token ile geri doner, rolu ve haritasi tekrar gelir
  const role2 = b2r.role!.role; b2r.close();
  await host.waitRoom(r => r.players.find(p => p.id === b2r.id)?.connected === false);
  const r2 = await bot('A2r'); r2.send({ t: 'resume', code: host.code, token: b2r.token });
  await r2.wait(m => m.t === 'role');
  assert.equal(r2.role!.role, role2);
  assert.equal(r2.id, b2r.id);
  assert.ok(r2.loadMaps.some(m => m.map === 'skeld'));
  await host.waitRoom(r => r.players.find(p => p.id === b2r.id)?.connected === true);
  // host lobiye dondurur
  host.send({ t: 'toLobby' });
  await host.waitRoom(r => r.phase === 'lobby' && r.map === 'lobby');
  // sahte token reddedilir
  const fake = await bot('fake'); fake.send({ t: 'resume', code: host.code, token: 'x'.repeat(32) });
  assert.equal((await fake.wait<any>(m => m.t === 'error')).code, 'bad_token');
});

test('20 oyuncu: 4 horoz birbirini gorur, 21. oyuncu reddedilir', async () => {
  const list = await makeRoom(20, 'B');
  const host = list[0];
  const colors = host.room!.players.map(p => p.color);
  assert.deepEqual(colors, [...Array(20).keys()]);
  const x = await bot('B20'); x.send({ t: 'join', name: 'B20', code: host.code });
  assert.equal((await x.wait<any>(m => m.t === 'error')).code, 'full');
  host.send({ t: 'setting', key: 'impostors', value: 4 });
  await list[19].waitRoom(r => r.settings.impostors === 4);
  await startGame(list);
  const imps = assertRolePrivacy(list);
  assert.equal(imps.length, 4);
  // dogus noktalari: masa cevresinde, hepsi farkli
  const pos = list.map(b => b.loadMaps.at(-1)!.spawn);
  assert.equal(new Set(pos.map(p => `${p.x},${p.y}`)).size, 20);
  for (const p of pos) assert.ok(Math.hypot(p.x - MAPS.skeld.spawn.x, p.y - MAPS.skeld.spawn.y) < 450);
});

test('yukleme bekler, geri sayim iptali, host gocu, oda temizligi, gecersiz mesajlar', async () => {
  const list = await makeRoom(4, 'C');
  const [host, b1, b2, b3] = list;
  // geri sayimda biri cikarsa (<4) lobiye doner
  host.send({ t: 'start' });
  await b1.waitRoom(r => r.phase === 'countdown');
  b3.send({ t: 'leave' });
  await b1.waitRoom(r => r.phase === 'lobby' && r.players.length === 3);
  const b4 = await bot('C4'); b4.send({ t: 'join', name: 'C4', code: host.code }); await b4.wait(m => m.t === 'joined');
  assert.equal(b4.room!.players.find(p => p.id === b4.id)!.color, 3, 'en dusuk bos renk (b3 birakti)');
  b4.autoLoad = false;
  const all = [host, b1, b2, b4];
  host.send({ t: 'start' });
  await host.waitRoom(r => r.phase === 'loading', 3000);
  await host.waitRoom(r => r.loaded.length === 3, 2000, '3 yuklendi');
  await sleep(500);
  assert.equal(host.room!.phase, 'loading', 'herkes yuklemeden baslamamali');
  assert.equal(host.roleMsgs, 0);
  b4.send({ t: 'loaded', map: 'skeld' });
  await Promise.all(all.map(b => b.wait(m => m.t === 'phase' && m.phase === 'playing', 3000)));
  // host gocu
  host.send({ t: 'leave' });
  await b1.waitRoom(r => r.players.length === 3 && r.players.find(p => p.id === b1.id)!.host);
  // gecersiz mesajlar sunucuyu dusurmez
  b2.ws.send('not json'); b2.send({ t: 'nope' }); b2.send({ t: 'color', color: 'red' } as any); b2.send({ t: 'input', seq: -5, mx: NaN, my: 1 });
  b2.send({ t: 'setting', key: '__proto__', value: 1 });
  await sleep(200);
  assert.equal(b2.ws.readyState, 1);
  // cok buyuk paket baglantiyi kapatir
  const big = await bot('big'); big.ws.send('x'.repeat(5000));
  await new Promise(r => big.ws.once('close', r));
  // mesaj seli yapan baglanti kapatilir
  const flood = await bot('flood');
  for (let i = 0; i < 1000; i++) flood.send({ t: 'ping', at: i });
  await new Promise(r => flood.ws.once('close', r));
  // herkes cikinca oda silinir
  const code = b1.code;
  assert.ok(srv.rooms.has(code));
  for (const b of [b1, b2, b4]) b.send({ t: 'leave' });
  await sleep(200);
  assert.equal(srv.rooms.has(code), false);
  // baglanti kopup tolerans dolunca da silinir
  const solo = await bot('S'); solo.send({ t: 'create', name: 'S' }); await solo.wait(m => m.t === 'joined');
  const sc = solo.code; solo.close(); await sleep(900);
  assert.equal(srv.rooms.has(sc), false);
});

test('healthz', async () => {
  const r = await fetch(`http://127.0.0.1:${srv.port}/healthz`);
  assert.equal(r.status, 200);
  assert.equal(((await r.json()) as any).ok, true);
});
