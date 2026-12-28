import { WS_MAX_PAYLOAD, WS_SMALL_MSG, PHOTO_MAX_CHARS } from '../shared/v007.js';
/** B2: buyuk 'photo' mesaji icin ust sinir (veri + kucuk zarf payi); WS_MAX_PAYLOAD bunun ustunde kalir */
const WS_BIG_MSG = PHOTO_MAX_CHARS + 512;
import { sanitizeCos } from '../shared/cosmetics.js';
import { MAX_PLAYERS } from '../shared/constants.js';
import { createServer as httpServer, IncomingMessage, ServerResponse } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { WebSocketServer, WebSocket } from 'ws';
import { TICK_HZ, SNAPSHOT_HZ, sanitizeName } from '../shared/constants.js';
import { ClientMsg, ERR, ServerMsg } from '../shared/protocol.js';
import { Bucket, makeRoomCode, normalizeCode } from './logic.js';
import { DEFAULT_TIMINGS, Player, Room, RoomTimings } from './room.js';
import { dispatchGame } from './dispatch.js';
import { SuperBridge } from './super.js';
import type { AccountGate } from './accounts/http.js';
import type { PublicAccount } from './accounts/service.js';
import { DEFAULT_COS } from '../shared/cosmetics.js';
import { ANON } from '../shared/economy.js';
import { detectGeoLang } from './geolang.js';
import type { ModerationStore } from './moderation.js';
import { banMessage } from './moderation.js';
import { presence } from './presence.js';

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.json': 'application/json', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json',
};

export interface ServerOptions { port: number; staticDir?: string; timings?: Partial<RoomTimings>; rng?: () => number;
  /** v0.0.5 hesaplar: verilirse hesapsiz oyuncu 'Anonymous' + varsayilan kostum olur, odul/market hesaba baglanir. */
  gate?: AccountGate; moderation?: ModerationStore; }
/** Istemci IP'si (hiz sinirlari + Local lobi gruplama icin TEK kaynak). Istemcinin gonderdigi X-Forwarded-For'un SOLDAKI
 *  girdileri sahte olabilir: yalnizca Render'da (env RENDER) vekil basliklarina guvenilir: cf-connecting-ip, true-client-ip,
 *  sonra XFF'nin EN SAGDAKI girdisi (vekilin ekledigi). Diger her yerde sadece soket adresi.
 *  N5 GUVEN VARSAYIMI (Docs/security-trust.md): sunucu YALNIZCA Render'in onundeki Cloudflare + Render vekili uzerinden
 *  erisilir (dogrudan IP erisimi yok). Cloudflare istemcinin gonderdigi cf-connecting-ip'i reddeder (403/1000) ve kendi
 *  degerini yazar; true-client-ip/XFF'nin son girdisini vekil ekler. Bu varsayim bozulursa (baska bir vekil/CDN, Render disi
 *  barindirma) RENDER'a guvenmek sahteciligi acar: o durumda burayi o ortamin guvenilir basligina gore degistir. */
export function clientIp(req: IncomingMessage, env: Record<string, string | undefined> = process.env): string {
  const h = (k: string) => { const v = req.headers[k]; return String(Array.isArray(v) ? v[v.length - 1] : v ?? '').trim(); };
  let ip = '';
  if (env.RENDER) ip = h('cf-connecting-ip') || h('true-client-ip') || h('x-forwarded-for').split(',').map(x => x.trim()).filter(Boolean).pop() || '';
  return (ip || req.socket.remoteAddress || '').replace(/^::ffff:/, '');
}

/** "Ayni ag" anahtari: ozel/yerel IP'ler (LAN, exe host) tek grup 'lan'; digerleri genel IP'nin kendisi.
 *  Tarayici/sunucu surumunde Local = ayni genel IP'den gelenler (ayni ev/ofis NAT'i varsayimi). */
export function netKeyOf(req: IncomingMessage, env: Record<string, string | undefined> = process.env): string {
  const ip = clientIp(req, env);
  if (ip === '::1' || /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|fe80:|fc|fd)/i.test(ip)) return 'lan';
  return ip || 'unknown';
}
/** v0.0.6 misafir takma adi: normal isim kurali; 'Anonymous' ve 'TEST' (NPC adi) ayrilmis. */
export function guestName(raw: unknown): string | null {
  const n = sanitizeName(raw);
  return n && n.toLowerCase() !== ANON.toLowerCase() && n.toUpperCase() !== 'TEST' ? n : null;
}
export function startServer(opts: ServerOptions) {
  const rooms = new Map<string, Room>();
  const superBridge = new SuperBridge({ checkEmail: opts.gate?.isSuperAdmin ?? (() => true) });
  const socks = new WeakMap<object, WebSocket>(); // oyuncu -> soket (ayni hesabin eski baglantisini kapatmak icin)
  const timings = { ...DEFAULT_TIMINGS, ...opts.timings };
  const staticDir = opts.staticDir ? resolve(opts.staticDir) : null;

  async function serveStatic(req: IncomingMessage, res: ServerResponse) {
    const url = new URL(req.url ?? '/', 'http://x');
    if (url.pathname === '/healthz') {
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      res.end(JSON.stringify({ ok: true, rooms: rooms.size, uptime: Math.round(process.uptime()) }));
      return;
    }
    if (url.pathname === '/api/geo-lang') {
      if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); res.end(); return; }
      const geo = await detectGeoLang(req);
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store', 'access-control-allow-origin': '*' });
      res.end(req.method === 'HEAD' ? undefined : JSON.stringify({ ok: true, ...geo }));
      return;
    }
    if (url.pathname.startsWith('/api/')) {
      if (!opts.gate) { res.writeHead(404); res.end(); return; }
      return opts.gate.api(req, res, clientIp(req));
    }
    if (!staticDir || (req.method !== 'GET' && req.method !== 'HEAD')) { res.writeHead(404); res.end(); return; }
    let rel = normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, '');
    let file = join(staticDir, rel);
    if (!file.startsWith(staticDir)) { res.writeHead(403); res.end(); return; }
    try { if (!(await stat(file)).isFile()) throw 0; } catch { file = join(staticDir, 'index.html'); rel = 'index.html'; }
    try {
      const body = await readFile(file);
      const ext = extname(file);
      res.writeHead(200, {
        'content-type': MIME[ext] ?? 'application/octet-stream',
        'cache-control': rel.startsWith('assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
        'x-content-type-options': 'nosniff',
      });
      res.end(req.method === 'HEAD' ? undefined : body);
    } catch { res.writeHead(404); res.end('not found'); }
  }

  const http = httpServer((req, res) => { serveStatic(req, res).catch(() => { res.writeHead(500); res.end(); }); });
  const wss = new WebSocketServer({ server: http, path: '/ws', maxPayload: WS_MAX_PAYLOAD }); // v0.0.7 (1) fotograf mesaji icin; digerleri asagida WS_SMALL_MSG ile sinirli

  wss.on('connection', (ws: WebSocket, req: IncomingMessage) => {
    const netKey = netKeyOf(req);
    let room: Room | null = null;
    let me: Player | null = null;
    const bucket = new Bucket(60, 90);
    let strikes = 0;
    const send = (m: ServerMsg) => { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m)); };
    const err = (code: string, message: string) => send({ t: 'error', code, message });
    const bad = () => { if (++strikes > 20) ws.close(1008, 'bad messages'); };
    let alive = true;
    ws.on('pong', () => { alive = true; });
    const hb = setInterval(() => { if (!alive) { ws.terminate(); return; } alive = false; ws.ping(); }, 10000);

    ws.on('message', (data, isBinary) => {
      if (isBinary) return bad();
      // B2: boyut once bayt olarak olculur; fotograf sinirinin ustundeki her sey parse edilmeden kapanir.
      const n = Array.isArray(data) ? data.reduce((a, b) => a + b.length, 0) : (data as ArrayBuffer).byteLength ?? (data as Buffer).length;
      if (n > WS_BIG_MSG) { ws.close(1009, 'too big'); return; }
      if (!bucket.take()) { strikes++; if (strikes > 200) ws.close(1008, 'rate'); return; }
      let m: ClientMsg;
      try { m = JSON.parse(data.toString()); } catch { if (n > WS_SMALL_MSG) { ws.close(1009, 'too big'); return; } return bad(); }
      if (!m || typeof m !== 'object' || Array.isArray(m) || typeof (m as { t?: unknown }).t !== 'string') { if (n > WS_SMALL_MSG) { ws.close(1009, 'too big'); return; } return bad(); }
      // B2: 2048 bayttan buyuk mesaj yalnizca parse SONRASI turu 'photo' olan, sinir icindeki ve odadaki bir oyuncudan gelirse kabul edilir
      // (tekrarlanan "t" anahtarinda JSON.parse son degeri alir; ham metnin basina bakmak atlatilabiliyordu).
      if (n > WS_SMALL_MSG && !((m as { t: string }).t === 'photo' && n <= WS_BIG_MSG && room && me && room.players.has(me.id))) { ws.close(1009, 'too big'); return; }
      const anyM = m as unknown as Record<string, unknown>;

      if (m.t === 'ping') { if (typeof m.at === 'number') send({ t: 'pong', at: m.at }); return; }
      if (m.t === 'list') {
        const list = [...rooms.values()].filter(r => r.phase === 'lobby' && r.settings.publicLobby && r.size > 0 && r.size < MAX_PLAYERS).slice(0, 100).map(r => r.summary());
        send({ t: 'lobbies', list }); return;
      }
      if (m.t === 'create' || m.t === 'join' || m.t === 'resume' || m.t === 'local') {
        if (room && me) return err(ERR.BAD_MSG, 'Zaten bir odadasın.');
        if (m.t === 'resume') {
          const code = normalizeCode(anyM.code); const r = code ? rooms.get(code) : undefined;
          const p = r && typeof anyM.token === 'string' ? r.findByToken(anyM.token) : undefined;
          if (!r || !p) return err(ERR.BAD_TOKEN, 'Oturum bulunamadı.');
          room = r; me = p; r.resume(p, send);
          if (p.superAdmin) superBridge.onJoin(r, p);
          const tok = typeof anyM.auth === 'string' ? anyM.auth : '';
          if (opts.gate && !p.acct && tok) {
            void opts.gate.whoami(tok).then(a => {
              if (!a || !r.players.has(p.id) || p.acct) return;
              p.acct = { email: a.email, token: tok }; p.owned = a.owned; p.level = a.level; p.admin = a.admin === true; p.superAdmin = a.isSuperAdmin === true;
              presence.set(a.email, { name: a.name, roomCode: r.code, phase: r.phase, connected: true });
              superBridge.onJoin(r, p);
              r.broadcastRoom();
            }).catch(() => {});
          } else if (p.acct) presence.set(p.acct.email, { name: p.name, roomCode: r.code, phase: r.phase, connected: true });
          return;
        }
        const gate = opts.gate;
        if (gate) {
          const token = typeof anyM.auth === 'string' ? anyM.auth : '';
          void (token ? gate.whoami(token) : Promise.resolve(null)).then(acct => { if (ws.readyState === WebSocket.OPEN && !(room && me)) joinFlow(m, anyM, acct, token, clientIp(req)); });
          return;
        }
        joinFlow(m, anyM, null, '', clientIp(req));
        return;
      }
      if (!room || !me || !room.players.has(me.id)) return err(ERR.BAD_MSG, 'Önce bir odaya gir.');
      if (m.t === 'leave') { const r = room; const p = me; room = null; me = null; if (p.acct) presence.del(p.acct.email); r.removePlayer(p.id); return; }
      if ((anyM as { t?: unknown }).t === 'mod') { superBridge.handle(room, me, anyM); return; }
      if (m.t === 'profile' && opts.gate) { void gatedProfile(room, me, anyM); return; }
      const f = dispatchGame(room, me, m, bad);
      if (f) err(f.code, f.message);
    });

    /** Hesapli sunucuda lobi profili: hesapsiz degistiremez; kostum sadece sahip olunanlardan; hesaba da kaydedilir. */
    async function gatedProfile(r: Room, p: Player, anyM: Record<string, unknown>) {
      if (!p.acct) { // v0.0.6: misafir takma adini degistirebilir (kostum hala hesap ister)
        if (anyM.cos !== undefined) return err(ERR.DENIED, 'Karakteri özelleştirmek için giriş yap.');
        const gn = guestName(anyM.name); if (!gn) return err(ERR.BAD_NAME, 'Geçerli bir isim yaz.');
        const f = r.profile(p, gn, null); if (f) err(f.code, f.message); return;
      }
      const a = await opts.gate!.whoami(p.acct.token); if (!a) return err(ERR.DENIED, 'Oturum geçersiz.');
      p.owned = a.owned; p.level = a.level; p.admin = a.admin === true; p.superAdmin = a.isSuperAdmin === true; // v0.0.5 (3): admin/seviye her profilde hesaptan yeniden turetilir
      const nm = anyM.name === undefined ? null : sanitizeName(anyM.name);
      if (anyM.name !== undefined && (!nm || nm.toLowerCase() === ANON.toLowerCase())) return err(ERR.BAD_NAME, 'Geçerli bir isim yaz.');
      const f = r.profile(p, nm, anyM.cos === undefined ? null : sanitizeCos(anyM.cos));
      if (f) return err(f.code, f.message);
    }

    function joinFlow(m: ClientMsg, anyM: Record<string, unknown>, acct: PublicAccount | null, token: string, ip = '') {
      {
        const ban = opts.moderation?.findBan({ email: acct?.email, ip });
        if (ban) return err('banned', banMessage(ban, anyM.lang === 'en' ? 'en' : 'tr'));
        const gated = !!opts.gate;
        // v0.0.6: misafir (hesapsiz) kendi takma adini kullanir; gecersizse 'Anonymous'. Admin rozeti yalnizca hesaptan gelir.
        const name = gated ? (acct ? acct.name : guestName(anyM.name) ?? ANON) : sanitizeName(anyM.name);
        const wantTest = m.t === 'create' && anyM.test === true;
        if (wantTest && !(gated && acct?.admin === true)) return err(ERR.DENIED, 'TEST lobisi sadece admin hesabıyla kurulabilir.');
        if (!name) return err(ERR.BAD_NAME, 'Geçerli bir isim yaz.');
        let r: Room | undefined;
        const lang = anyM.lang === 'en' ? 'en' : 'tr';
        if (m.t === 'local') {
          // ayni agdaki (netKey) lobide bekleyen, yeri olan Local odaya katil; yoksa yeni Local oda kur
          r = [...rooms.values()].find(x => x.localLobby && x.netKey === netKey && x.phase === 'lobby' && x.size > 0 && x.size < MAX_PLAYERS);
        }
        if (m.t === 'create' || (m.t === 'local' && !r)) {
          if (rooms.size >= 500) return err(ERR.FULL, 'Sunucu dolu.');
          const code = makeRoomCode(c => rooms.has(c), opts.rng);
          r = new Room(code, rr => rooms.delete(rr.code), timings, opts.rng);
          r.modHooks = superBridge.hooksFor(r);
          r.moderation = opts.moderation ?? null;
          r.lang = lang; r.netKey = netKey; r.localLobby = m.t === 'local';
          if (m.t === 'create') r.applySettings(anyM.settings);
          rooms.set(code, r);
        } else if (m.t === 'join') {
          const code = normalizeCode(anyM.code);
          r = code ? rooms.get(code) : undefined;
          if (!r) return err(ERR.NOT_FOUND, 'Oda bulunamadı.');
          // v0.0.6 (2) N1 (Halis): TEST lobisine oda koduyla yalnizca admin hesabi girebilir (sunucu dogrular)
          if (r.test && !(gated && acct?.admin === true)) return err(ERR.DENIED, 'TEST lobisine sadece admin girebilir.');
        }
        if (!r) return err(ERR.NOT_FOUND, 'Oda bulunamadı.');
        r.moderation = opts.moderation ?? r.moderation;
        // v0.0.5 (N2): bir hesap = odada tek baglanti. Lobide yeni baglanti eskisini atar; macta yeni baglanti reddedilir.
        // v0.0.5 (2) N2b: hesap TUM odalarda aranir (iki odada ayni anda oynayip iki kez odul alinamaz). Baska odada baglanti
        // kopmus (connected=false) oyuncu engel degil: kopuk oyuncu mac odulu almaz (room.endGame connected sarti).
        let dupRoom: Room | undefined, dup: Player | undefined;
        if (gated && acct) for (const x of rooms.values()) { const q = [...x.players.values()].find(p => p.acct?.email === acct.email && (x === r || p.connected)); if (q) { dupRoom = x; dup = q; break; } }
        if (dup && dupRoom!.phase !== 'lobby') return err('already_in_room', 'Bu hesap zaten bir odada.');
        const res = r.addPlayer(name, send, gated ? (acct ? acct.cos : DEFAULT_COS) : sanitizeCos(anyM.cos));
        if (!res.ok) { if (r.size === 0) r.destroy(); return err(res.code, res.message); }
        if (dup) { dup.send?.({ t: 'error', code: 'replaced', message: 'Bu hesapla başka bir yerden bağlanıldı.' }); const old = socks.get(dup); dupRoom!.removePlayer(dup.id); old?.close(4001, 'replaced'); }
        room = r; me = res.player; me.ip = ip; socks.set(me, ws);
        if (gated) {
          me.acct = acct ? { email: acct.email, token } : null; me.owned = acct ? acct.owned : []; me.level = acct?.level; me.admin = acct?.admin === true; me.superAdmin = acct?.isSuperAdmin === true; // sadece hesap sunucusundan (publicOf)
          if (acct) presence.set(acct.email, { name: acct.name, roomCode: r.code, phase: r.phase, connected: true });
          r.ownership = p => p.owned ?? [];
          r.rewardFor = p => !!p.acct && !!opts.gate!.reward;
          r.rewardReason = p => !p.acct ? 'guest' : !opts.gate!.reward ? 'lan' : null;
          if (opts.gate!.reward) r.onReward = (p, rw) => { if (p.acct) void opts.gate!.reward!(p.acct.email, rw).then(x => { if (x) { p.send?.({ t: 'wallet', ...x }); if (x.level !== p.level) { p.level = x.level; r.broadcastRoom(); } } }).catch(() => {}); };
        }
        if (wantTest && me.admin) { r.settings.publicLobby = false; r.setupTestLobby(9); } // v0.0.6 (1): 9 hareketsiz TEST NPC
        if (gated) superBridge.onJoin(r, me); // TEST lobisi kurulduktan SONRA: TEST lobisinde kapali
        send({ t: 'joined', code: r.code, you: me.id, token: me.token });
        r.broadcastRoom(); // v0.0.5 (3): ADMIN/seviye addPlayer'dan SONRA atandigi icin herkese yeniden yayinlanir (once digerleri rozeti gormuyordu)
        send({ t: 'loadMap', map: 'lobby', spawn: { x: me.x, y: me.y } });
      }
    }

    ws.on('close', () => {
      clearInterval(hb);
      if (room && me && me.send === send) { if (me.acct) presence.del(me.acct.email); room.disconnect(me); }
    });
    ws.on('error', () => {});
  });

  let tick = 0;
  const per = Math.round(TICK_HZ / SNAPSHOT_HZ);
  const loop = setInterval(() => {
    tick++;
    for (const r of rooms.values()) {
      r.step(tick % per === 0);
      for (const p of r.players.values()) if (p.acct && p.connected) presence.set(p.acct.email, { name: p.name, roomCode: r.code, phase: r.phase, connected: true });
    }
  }, 1000 / TICK_HZ);

  return new Promise<{ port: number; rooms: Map<string, Room>; close: () => Promise<void> }>(ok => {
    http.listen(opts.port, () => {
      const addr = http.address();
      const port = typeof addr === 'object' && addr ? addr.port : opts.port;
      ok({
        port, rooms,
        close: () => new Promise<void>(done => {
          clearInterval(loop);
          presence.clear();
          for (const r of [...rooms.values()]) r.destroy();
          for (const c of wss.clients) c.terminate();
          wss.close(); http.close(() => done());
        }),
      });
    });
  });
}
