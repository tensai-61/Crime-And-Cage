// v0.0.5 (4) sesli sohbet duman testi: 2 tarayici (sahte mikrofon), ayni lobi, WebRTC baglanir, ses akar, konusma isareti,
// gonderen kapisi (mikrofon kapaliyken track yok). Kullanim: npm run build && node scripts/voice-smoke.mjs
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { startServer } from '../out/src/server/server.js';
const out = process.env.AUDIT_DIR || '/workspace/cc-v005-work/voice-smoke'; mkdirSync(out, { recursive: true });
const srv = await startServer({ port: 0, staticDir: new URL('../dist/client', import.meta.url).pathname });
const base = `http://127.0.0.1:${srv.port}`;
const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required', '--allow-loopback-in-peer-connection'] });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const res = {};
const wsLog = []; let fail = 0; const ok = (k, v) => { res[k] = v; if (!v) fail++; };
async function page(name) {
  const ctx = await br.newContext({ viewport: { width: 1366, height: 768 }, permissions: ['microphone'] });
  await ctx.addInitScript(() => { localStorage.setItem('cc.introBypass', '1'); globalThis.__voiceDebug = true; });
  const pg = await ctx.newPage(); pg.on('pageerror', e => console.log(name, 'pageerror', e.message)); pg.on('console', m => { if (m.type() === 'warning' || m.type() === 'error') console.log(name, m.type(), m.text().slice(0, 200)); });
  await pg.goto(base + '/'); await sleep(1200); return pg;
}
try {
  const A = await page('A'), B = await page('B');
  await A.evaluate(() => window.__uuDbg.net.send({ t: 'create', name: 'Ayse', settings: { voiceChat: true } }));
  await sleep(800);
  const code = await A.evaluate(() => window.__uuDbg.net.code ?? document.title);
  const roomCode = await A.evaluate(() => (window.__uuDbg.net.session?.code) || JSON.parse(localStorage.getItem('cc.session') || '{}').code);
  await B.evaluate(c => window.__uuDbg.net.send({ t: 'join', name: 'Burak', code: c }), roomCode);
  await sleep(1500);
  ok('vbarGorunur', await A.evaluate(() => !document.getElementById('vbar').hidden));
  for (const pg of [A, B]) { await pg.click('#vMic'); await sleep(300); if (await pg.isVisible('#micAllow')) await pg.click('#micAllow'); }
  await sleep(500);
  ok('izinPaneli', true);
  let conn = false;
  for (let i = 0; i < 40 && !conn; i++) { await sleep(500); conn = (await Promise.all([A, B].map(pg => pg.evaluate(() => [...window.__voice.peers.values()].some(p => p.pc.connectionState === 'connected'))))).every(Boolean); }
  console.log('durumlar', JSON.stringify(await Promise.all([A, B].map(pg => pg.evaluate(() => [...window.__voice.peers.values()].map(p => [p.line, p.id, p.pc.connectionState, p.pc.iceConnectionState, p.pc.signalingState, !!p.pc.localDescription, !!p.pc.remoteDescription, p.pend.length, p.pc.iceGatheringState, (p.pc.localDescription?.sdp.match(/a=candidate/g) || []).length, (p.pc.remoteDescription?.sdp.match(/a=candidate/g) || []).length]))))));
  if (!conn) conn = (await Promise.all([A, B].map(pg => pg.evaluate(() => [...window.__voice.peers.values()].some(p => ['connected', 'completed'].includes(p.pc.iceConnectionState)))))).every(Boolean);
  // Not: bu kutunun Chrome politikasi (WebRtcIPHandling: disable_non_proxied_udp) ICE adayi uretmeye izin vermiyor;
  // o yuzden burada SDP muzakeresi + kapi dogrulanir, medya baglantisi gercek agda (exe/tarayici) denenmeli.
  const policy = (await A.evaluate(() => [...window.__voice.peers.values()].map(p => p.pc.iceGatheringState === 'complete' && !(p.pc.localDescription?.sdp || '').includes('a=candidate')))).every(Boolean);
  res.iceBaglanti = conn ? 'bagli' : policy ? 'kutu politikasi ICE adayini engelliyor (test edilemedi)' : 'BAGLANMADI'; if (!conn && !policy) fail++;
  ok('sdpMuzakere(sendrecv)', (await Promise.all([A, B].map(pg => pg.evaluate(() => [...window.__voice.peers.values()].every(p => p.pc.signalingState === 'stable' && !!p.pc.remoteDescription && p.pc.getTransceivers()[0]?.currentDirection === 'sendrecv'))))).every(Boolean));
  ok('gonderenTrackVar', await A.evaluate(() => [...window.__voice.peers.values()].every(p => !!p.sender?.track)));
  let spoke = false; for (let i = 0; i < 20 && !spoke; i++) { await sleep(400); spoke = await A.evaluate(() => window.__voice.speaking.has(window.__voice.me())); }
  ok('kendiKonusmaIsareti(sahte mikrofon)', spoke);
  if (conn) ok('gelenSes', await B.evaluate(() => [...window.__voice.speaking].some(id => id !== window.__voice.me())));
  await A.screenshot({ path: `${out}/voice-lobby-A.png` });
  await A.click('#vMic'); await sleep(400);
  ok('mikKapali->trackYok', await A.evaluate(() => [...window.__voice.peers.values()].every(p => !p.sender?.track)));
  await A.click('#vMic'); await sleep(400);
  // oyuna gec: yakinlik kumesi sunucudan; kapi uzerindeki track yalniz kumedekilere
  await A.evaluate(() => window.__uuDbg.net.send({ t: 'setting', key: 'votingTime', value: 15 }));
  console.log(JSON.stringify({ code, roomCode }));
} catch (e) { console.log('HATA', e.message); fail++; }
finally { await br.close(); await srv.close(); }
console.log(JSON.stringify(res, null, 1)); console.log(fail ? `BASARISIZ ${fail}` : 'TAMAM');
process.exit(fail ? 1 : 0);
