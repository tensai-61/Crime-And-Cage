// Baslat akislari: Kod gir, Lobi bul (herkese acik liste), Lobi olustur (once ayarlar), Local (ayni ag), profil/kostum.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, netKeyOf } from '../src/server/server.js';
import { Bot } from './bot.js';
import { sanitizeCos, COS_SLOTS, COS_ITEMS } from '../src/shared/cosmetics.js';

let srv: Awaited<ReturnType<typeof startServer>>;
let url = '';
const bots: Bot[] = [];
before(async () => { srv = await startServer({ port: 0 }); url = `ws://127.0.0.1:${srv.port}/ws`; });
after(async () => { for (const b of bots) b.close(); await srv.close(); });
async function bot(name: string, ip?: string) { const b = new Bot(url, name, ip ? { 'x-forwarded-for': ip } : undefined); bots.push(b); await b.open(); return b; }
const list = async (b: Bot) => { b.send({ t: 'list' }); return (await b.wait<any>(m => m.t === 'lobbies')).list as any[]; };

test('kostum dogrulama: bilinmeyen/yanlis degerler 0', () => {
  assert.deepEqual(sanitizeCos({ hat: 2, pet: 99, glasses: -1, skin: 1.5, x: 3 }), { skin: 0, pet: 0, plate: 0, pants: 0, hat: 2, glasses: 0 });
  assert.equal(COS_SLOTS.length, 6);
  for (const s of COS_SLOTS) assert.ok(COS_ITEMS[s].length >= 3, s);
});

test('ag anahtari: ozel IPler lan, genel IP kendisi', () => {
  const req = (ip: string, fwd?: string) => ({ headers: fwd ? { 'x-forwarded-for': fwd } : {}, socket: { remoteAddress: ip } }) as any;
  assert.equal(netKeyOf(req('192.168.1.5')), 'lan');
  assert.equal(netKeyOf(req('::ffff:10.0.0.2')), 'lan');
  assert.equal(netKeyOf(req('127.0.0.1')), 'lan');
  // v0.0.5 (Halis B1): XFF'e sadece Render'da guvenilir ve EN SAGDAKI girdi alinir (soldakiler istemcinin yazdigi)
  assert.equal(netKeyOf(req('10.0.0.1', 'sahte, 88.1.2.3'), { RENDER: 'true' }), '88.1.2.3');
  assert.equal(netKeyOf(req('10.0.0.1', '88.1.2.3'), {}), 'lan', 'Render disi: XFF yok sayilir');
});

test('lobi olustur: once ayarlar; herkese acik ise Lobi bul listesinde, ozel ise degil; kodla katilma', async () => {
  const a = await bot('Ayla');
  a.send({ t: 'create', name: 'Ayla', lang: 'en', cos: { hat: 1 }, settings: { publicLobby: true, impostors: 3, killCooldown: 30, bogus: 1, playerSpeed: 9 } });
  await a.wait(m => m.t === 'joined');
  const r = await a.waitRoom(x => !!x);
  assert.equal(r.settings.publicLobby, true); assert.equal(r.settings.impostors, 3); assert.equal(r.settings.killCooldown, 30);
  assert.equal(r.settings.playerSpeed, 1, 'gecersiz ayar yok sayilir');
  assert.equal(r.players[0].cos.hat, 1);
  const p = await bot('Pelin');
  p.send({ t: 'create', name: 'Pelin', settings: { publicLobby: false } }); await p.wait(m => m.t === 'joined');
  const c = await bot('Cem');
  const l = await list(c);
  const mine = l.find(x => x.code === a.code);
  assert.ok(mine, 'acik lobi listede');
  assert.deepEqual({ host: mine.host, players: mine.players, max: mine.max, roosters: mine.roosters, lang: mine.lang }, { host: 'Ayla', players: 1, max: 20, roosters: 3, lang: 'en' });
  assert.equal(typeof mine.map, 'string');
  assert.ok(!l.some(x => x.code === p.code), 'ozel lobi listede yok');
  // listeden tikla = kodla katil
  c.send({ t: 'join', name: 'Cem', code: mine.code, cos: { glasses: 2 } }); await c.wait(m => m.t === 'joined');
  await a.waitRoom(x => x.players.length === 2 && x.players[1].cos.glasses === 2);
  // host lobiyi ozel yapar -> listeden kalkar
  a.send({ t: 'setting', key: 'publicLobby', value: false });
  await a.waitRoom(x => x.settings.publicLobby === false);
  assert.ok(!(await list(c)).some(x => x.code === a.code));
  // yanlis kod
  const d = await bot('Deniz'); d.send({ t: 'join', name: 'Deniz', code: 'ZZZZZZ' });
  assert.equal((await d.wait<any>(m => m.t === 'error')).code, 'not_found');
});

test('local: ayni agda lobi varsa katilir, yoksa kurar; baska ag ayri oda', async () => {
  const oldRender = process.env.RENDER; process.env.RENDER = 'true'; // vekil arkasi (Render) gibi: XFF en sag girdi
  try {
  const h = await bot('Han', '77.7.7.7'); h.send({ t: 'local', name: 'Han' }); await h.wait(m => m.t === 'joined');
  const g = await bot('Gul', '77.7.7.7'); g.send({ t: 'local', name: 'Gul' }); await g.wait(m => m.t === 'joined');
  assert.equal(g.code, h.code, 'ayni genel IP -> ayni oda');
  const o = await bot('Oz', '99.9.9.9'); o.send({ t: 'local', name: 'Oz' }); await o.wait(m => m.t === 'joined');
  assert.notEqual(o.code, h.code, 'baska ag -> yeni oda');
  // normal (Local olmayan) oda Local eslesmesine girmez
  const n = await bot('Nur', '55.5.5.5'); n.send({ t: 'create', name: 'Nur' }); await n.wait(m => m.t === 'joined');
  const m2 = await bot('Mert', '55.5.5.5'); m2.send({ t: 'local', name: 'Mert' }); await m2.wait(m => m.t === 'joined');
  assert.notEqual(m2.code, n.code);
  // LAN (ozel IP) istemciler tek grup
  const l1 = await bot('L1', '192.168.1.10'); l1.send({ t: 'local', name: 'L1' }); await l1.wait(m => m.t === 'joined');
  const l2 = await bot('L2', '192.168.1.11'); l2.send({ t: 'local', name: 'L2' }); await l2.wait(m => m.t === 'joined');
  assert.equal(l1.code, l2.code);
  } finally { if (oldRender === undefined) delete process.env.RENDER; else process.env.RENDER = oldRender; }
});

test('lobide profil: isim ve kostum degisir, herkese yayilir; oyunda reddedilmez kalir', async () => {
  const a = await bot('Pa'); a.send({ t: 'create', name: 'Pa' }); await a.wait(m => m.t === 'joined');
  const b = await bot('Pb'); b.send({ t: 'join', name: 'Pb', code: a.code }); await b.wait(m => m.t === 'joined');
  b.send({ t: 'profile', name: 'Yeni', cos: { hat: 3, pet: 1 } });
  await a.waitRoom(x => x.players.some(p => p.name === 'Yeni' && p.cos.hat === 3 && p.cos.pet === 1));
  b.send({ t: 'profile', name: '   ' });
  assert.equal((await b.wait<any>(m => m.t === 'error')).code, 'bad_name');
});

test('renkler lobide asla tekrar etmez (20 oyuncu, renk degistirme dahil)', async () => {
  const h = await bot('Host');
  h.send({ t: 'create', name: 'Host' }); const j = await h.wait<any>(m => m.t === 'joined');
  const others: Bot[] = [];
  for (let i = 1; i < 20; i++) { const b = await bot('P' + i); b.send({ t: 'join', code: j.code, name: 'P' + i }); await b.wait(m => m.t === 'joined'); others.push(b); }
  const r = await h.waitRoom(x => x.players.length === 20);
  assert.equal(new Set(r.players.map((p: any) => p.color)).size, 20);
  // baskasinin rengini secmek reddedilir
  others[0].send({ t: 'color', color: r.players[0].color });
  await others[0].wait(m => m.t === 'error' && (m as any).code === 'color_taken');
  for (const b of others) b.close();
});

test('ceset: Horoz kemiksiz, Tavuk/Civciv kemikli', async () => {
  const a = await bot('K1'); a.send({ t: 'create', name: 'K1' }); const j = await a.wait<any>(m => m.t === 'joined');
  const b = await bot('K2'); b.send({ t: 'join', code: j.code, name: 'K2' }); await b.wait(m => m.t === 'joined');
  const room: any = srv.rooms.get(j.code); const [p1, p2] = [...room.players.values()];
  room.checkWin = () => false;
  p1.role = 'rooster'; p2.role = 'chick';
  room.killPlayer(p1, 'shot', p2.id); room.killPlayer(p2, 'kill', p1.id);
  assert.deepEqual(room.bodies.map((x: any) => x.bone), [false, true]);
});
