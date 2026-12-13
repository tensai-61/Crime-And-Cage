// B2 regresyonu: WS boyut limiti parse SONRASI uygulanir (tekrarlanan "t" anahtari, buyuk foto-disi mesaj, odasiz buyuk photo).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from '../src/server/server.js';
import { Bot } from './bot.js';
import { PHOTO_MAX_CHARS } from '../src/shared/v007.js';

let srv: Awaited<ReturnType<typeof startServer>>;
let url = '';
const bots: Bot[] = [];
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
before(async () => { srv = await startServer({ port: 0 }); url = `ws://127.0.0.1:${srv.port}/ws`; });
after(async () => { for (const b of bots) b.close(); await srv.close(); });
async function bot(name: string) { const b = new Bot(url, name); bots.push(b); await b.open(); return b; }
/** kapanma kodunu bekler; kapanmazsa null */
function closed(b: Bot, ms = 1500): Promise<number | null> {
  if (b.ws.readyState === 3) return Promise.resolve(-1);
  return new Promise(ok => { const t = setTimeout(() => ok(null), ms); b.ws.once('close', code => { clearTimeout(t); ok(code); }); });
}
const pad = (n: number) => 'x'.repeat(n);
const bigPhoto = (n: number) => JSON.stringify({ t: 'photo', data: 'data:image/jpeg;base64,' + 'A'.repeat(n) });

test('B2: tekrarlanan "t" anahtarli 10 KB mesaj (photo -> ping) 1009 ile kapanir', async () => {
  const b = await bot('dup');
  b.ws.send('{"t":"photo","t":"ping","at":1,"pad":"' + pad(10000) + '"}');
  assert.equal(await closed(b), 1009);
  assert.equal(b.msgs.filter(m => m.t === 'pong').length, 0, 'pong donmemeli');
});
test('B2: 10 KB foto-disi mesaj 1009 ile kapanir (odasiz ve odada)', async () => {
  const a = await bot('np1');
  a.ws.send(JSON.stringify({ t: 'ping', at: 1, pad: pad(10000) }));
  assert.equal(await closed(a), 1009);
  const h = await bot('np2'); h.send({ t: 'create', name: 'np2' }); await h.wait(m => m.t === 'joined');
  h.ws.send(JSON.stringify({ t: 'chat', text: pad(10000) }));
  assert.equal(await closed(h), 1009);
  const c = await bot('np3'); c.ws.send('x'.repeat(5000));
  assert.equal(await closed(c), 1009, 'gecersiz JSON da kapanir');
});
test('B2: giris yapmamis / odada olmayan istemciden buyuk photo 1009 ile kapanir', async () => {
  const a = await bot('nr1');
  a.ws.send(bigPhoto(60000 - 40));
  assert.equal(await closed(a), 1009);
  const b = await bot('nr2');
  b.ws.send(bigPhoto(10000));
  assert.equal(await closed(b), 1009);
  // odadan cikan oyuncu da artik odada degil
  const c = await bot('nr3'); c.send({ t: 'create', name: 'nr3' }); await c.wait(m => m.t === 'joined');
  c.send({ t: 'leave' }); await sleep(200);
  c.ws.send(bigPhoto(10000));
  assert.equal(await closed(c), 1009);
});
test('B2: odadaki oyuncunun sinir icindeki buyuk photosi kabul edilir; sinir ustu ve 64 KB ustu kapanir', async () => {
  const h = await bot('ok1'); h.send({ t: 'create', name: 'ok1' }); await h.wait(m => m.t === 'joined');
  const msg = bigPhoto(20000); assert.ok(msg.length > 2048 && msg.length <= PHOTO_MAX_CHARS + 512);
  h.ws.send(msg);
  await sleep(300);
  assert.equal(h.ws.readyState, 1, 'baglanti acik kalmali');
  // kucuk mesajlar eskisi gibi
  h.send({ t: 'ping', at: 7 }); await h.wait(m => m.t === 'pong');
  // sinir ustu photo (PHOTO_MAX_CHARS + 512 < n <= WS_MAX_PAYLOAD)
  const over = bigPhoto(PHOTO_MAX_CHARS + 1000); assert.ok(over.length > PHOTO_MAX_CHARS + 512 && over.length < 65536);
  h.ws.send(over);
  assert.equal(await closed(h), 1009);
  const huge = await bot('ok2'); huge.send({ t: 'create', name: 'ok2' }); await huge.wait(m => m.t === 'joined');
  huge.ws.send(bigPhoto(70000));
  const code = await closed(huge); assert.ok(code === 1009, 'maxPayload asimi kapanir, kod ' + code);
});
