// v0.0.5 hesap HTTP API'si (/api/*). JSON govde (en fazla 4 KB), jeton: Authorization: Bearer <token>.
// CORS acik (cerez yok; exe/LAN host buraya vekil olarak gelir). Hata mesajlari genel; hesap varligi sizdirilmaz.
import type { IncomingMessage, ServerResponse } from 'node:http';
import { gunzipSync } from 'node:zlib';
import { CATALOG } from '../../shared/economy.js';
import { Accounts, isSuperAdminEmail, publicOf, type PublicAccount } from './service.js';
import type { ModerationStore } from '../moderation.js';
import { banMessage } from '../moderation.js';
import { formatRemain } from '../../shared/modrules.js';

/** Oyun sunucusunun hesap kapisi: yerel servis (Render) ya da uzak (exe/LAN host -> canli sunucu). */
export interface AccountGate {
  whoami(token: string): Promise<PublicAccount | null>;
  /** sadece yerel servis odul verir (LAN/exe maclari Saman vermez) */
  reward?: Accounts['reward'];
  isSuperAdmin?: (email: string) => boolean;
  api(req: IncomingMessage, res: ServerResponse, ip: string): Promise<void>;
}

const send = (res: ServerResponse, code: number, body: unknown) => {
  res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store', 'access-control-allow-origin': '*', 'x-content-type-options': 'nosniff' });
  res.end(JSON.stringify(body));
};
const cors = (res: ServerResponse) => { res.writeHead(204, { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type, authorization', 'access-control-max-age': '600' }); res.end(); };
async function body(req: IncomingMessage): Promise<Record<string, unknown> | null> {
  let n = 0; const chunks: Buffer[] = [];
  for await (const c of req) { n += (c as Buffer).length; if (n > 4096) return null; chunks.push(c as Buffer); }
  try { const v = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); return v && typeof v === 'object' ? v : null; } catch { return null; }
}
export const bearer = (req: IncomingMessage) => /^Bearer (\S+)$/.exec(String(req.headers.authorization ?? ''))?.[1] ?? '';

let extCache: { raw: string; js: Buffer } | null = null;
function loadSuperExt(): Buffer | null {
  const raw = String(process.env.CC_SA_UI_B64 ?? '').trim();
  if (!raw) return null;
  if (extCache && extCache.raw === raw) return extCache.js;
  const js = gunzipSync(Buffer.from(raw, 'base64'));
  extCache = { raw, js };
  return js;
}

export function localGate(acc: Accounts, moderation?: ModerationStore): AccountGate {
  return {
    async whoami(token) { const a = await acc.session(token); return a ? publicOf(a) : null; },
    reward: (e, r) => acc.reward(e, r),
    isSuperAdmin: email => isSuperAdminEmail(email),
    async api(req, res, ip) {
      if (req.method === 'OPTIONS') return cors(res);
      const path = new URL(req.url ?? '/', 'http://x').pathname.replace(/^\/api\//, '');
      const tok = bearer(req);
      if (moderation && (path === 'moderation' || path.startsWith('moderation/'))) {
        const me = await acc.session(tok);
        if (!me?.isAdmin) return send(res, 403, { ok: false, err: 'forbidden' });
        if (path === 'moderation' && req.method === 'GET') return send(res, 200, { ok: true, ...moderation.snapshot() });
        if (req.method !== 'POST') return send(res, 405, { ok: false, err: 'method' });
        const b = await body(req); if (!b) return send(res, 400, { ok: false, err: 'invalid' });
        if (path === 'moderation/ban') {
          const kind = b.kind === 'ip' ? 'ip' : 'account';
          const rec = await moderation.ban({ kind, target: String(b.target ?? ''), duration: b.duration, reason: b.reason, by: me.email });
          return send(res, 'err' in rec ? 400 : 200, 'err' in rec ? { ok: false, err: rec.err } : { ok: true, ban: rec });
        }
        if (path === 'moderation/unban') { const ok = await moderation.liftBan(String(b.id ?? '')); return send(res, ok ? 200 : 404, { ok }); }
        if (path === 'moderation/mute') {
          const rec = await moderation.mute({ target: String(b.target ?? ''), duration: b.duration, reason: b.reason, by: me.email });
          return send(res, 'err' in rec ? 400 : 200, 'err' in rec ? { ok: false, err: rec.err } : { ok: true, mute: rec });
        }
        if (path === 'moderation/unmute') { const ok = await moderation.liftMute(String(b.id ?? '')); return send(res, ok ? 200 : 404, { ok }); }
        return send(res, 404, { ok: false, err: 'not_found' });
      }
      if (path === 'super/ext.js') {
        if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { ok: false, err: 'method' });
        const sa = await acc.superAdminOf(tok);
        if (!sa) return send(res, 403, { ok: false, err: 'forbidden' });
        let js: Buffer | null;
        try { js = loadSuperExt(); } catch { return send(res, 500, { ok: false, err: 'invalid' }); }
        if (!js) return send(res, 404, { ok: false, err: 'not_found' });
        res.writeHead(200, { 'content-type': 'application/javascript; charset=utf-8', 'cache-control': 'no-store', 'access-control-allow-origin': '*', 'x-content-type-options': 'nosniff' });
        res.end(req.method === 'HEAD' ? undefined : js);
        return;
      }
      // v0.0.9 (1) Terfi paneli: yalniz SUPER_ADMIN_EMAIL hesabi (sunucu dogrular); misafir ve digerleri 403
      if (path === 'admin/accounts' || path === 'admin/promote' || path === 'admin/demote') {
        if (path === 'admin/accounts' ? req.method !== 'GET' : req.method !== 'POST') return send(res, 405, { ok: false, err: 'method' });
        const b = req.method === 'POST' ? await body(req) : {};
        if (!b) return send(res, 400, { ok: false, err: 'invalid' });
        const r = path === 'admin/accounts' ? await acc.listAccounts(tok) : await acc.setAdminById(tok, b.id, path === 'admin/promote');
        return send(res, r.ok ? 200 : r.err === 'auth' || r.err === 'forbidden' ? 403 : r.err === 'not_found' ? 404 : 400, r);
      }
      if (req.method === 'GET') {
        if (path === 'catalog') return send(res, 200, CATALOG);
        if (path === 'me') { const a = await acc.session(tok); return a ? send(res, 200, { ok: true, account: publicOf(a) }) : send(res, 401, { ok: false, err: 'auth' }); }
        if (path === 'friends') { const r = await acc.listFriends(tok); return send(res, r.ok ? 200 : r.err === 'auth' ? 401 : 400, r); }
        return send(res, 404, { ok: false, err: 'not_found' });
      }
      if (req.method !== 'POST') return send(res, 405, { ok: false, err: 'method' });
      const b = await body(req); if (!b) return send(res, 400, { ok: false, err: 'invalid' });
      let r: { ok: boolean; err?: string };
      switch (path) {
        case 'auth/register': r = await acc.register(b.email, b.password, ip); break;
        case 'auth/verify': r = await acc.verify(b.email, b.code); break;
        case 'auth/resend': r = await acc.resend(b.email, b.kind, ip); break;
        case 'auth/login': {
          const ipBan = moderation?.findBan({ ip });
          if (ipBan) { r = { ok: false, err: 'banned', remain: ipBan.until === null ? 'permanent' : formatRemain(ipBan.until), message: banMessage(ipBan) } as typeof r; break; }
          r = await acc.login(b.email, b.password, ip);
          if (r.ok && moderation) {
            const email = String((r as { account?: { email?: string } }).account?.email ?? b.email ?? '');
            const ban = moderation.findBan({ email, ip });
            if (ban) r = { ok: false, err: 'banned', remain: ban.until === null ? 'permanent' : formatRemain(ban.until), message: banMessage(ban) } as typeof r;
          }
          break;
        }
        case 'auth/forgot': r = await acc.forgot(b.email, ip); break;
        case 'auth/reset': r = await acc.reset(b.email, b.code, b.password); break;
        case 'auth/logout': await acc.logout(tok); r = { ok: true }; break;
        case 'profile': r = await acc.setProfile(tok, b.name, b.cos); break;
        case 'shop/buy': r = await acc.buy(tok, b.kind, b.id, b.item); break;
        case 'friends/request': r = await acc.requestFriend(tok, b.name); break;
        case 'friends/accept': r = await acc.acceptFriend(tok, b.id); break;
        case 'friends/decline': r = await acc.declineFriend(tok, b.id); break;
        case 'friends/remove': r = await acc.removeFriend(tok, b.id); break;
        case 'friends/invite': r = await acc.inviteFriend(tok, b.id); break;
        case 'friends/join': r = await acc.joinFriend(tok, b.id); break;
        default: return send(res, 404, { ok: false, err: 'not_found' });
      }
      send(res, r.ok ? 200 : r.err === 'auth' ? 401 : r.err === 'rate' ? 429 : r.err === 'not_found' ? 404 : 400, r);
    },
  };
}

/** exe / LAN host: hesap istekleri canli sunucuya iletilir (bu bilgisayarda hesap verisi tutulmaz). */
export function remoteGate(base: string): AccountGate {
  const root = base.replace(/\/+$/, '');
  return {
    async whoami(token) {
      try { const r = await fetch(`${root}/api/me`, { headers: { authorization: `Bearer ${token}` } }); if (!r.ok) return null; const j = await r.json() as { account?: PublicAccount }; return j.account ?? null; } catch { return null; }
    },
    async api(req, res) {
      if (req.method === 'OPTIONS') return cors(res);
      try {
        const b = req.method === 'POST' ? await body(req) : null;
        if (req.method === 'POST' && !b) return send(res, 400, { ok: false, err: 'invalid' });
        const r = await fetch(root + (req.url ?? '/'), { method: req.method, headers: { 'content-type': 'application/json', ...(req.headers.authorization ? { authorization: String(req.headers.authorization) } : {}) }, body: b ? JSON.stringify(b) : undefined });
        const ct = r.headers.get('content-type') ?? '';
        if (ct.includes('javascript')) {
          const buf = Buffer.from(await r.arrayBuffer());
          res.writeHead(r.status, { 'content-type': 'application/javascript; charset=utf-8', 'cache-control': 'no-store', 'access-control-allow-origin': '*', 'x-content-type-options': 'nosniff' });
          res.end(buf);
          return;
        }
        send(res, r.status, await r.json());
      } catch { send(res, 502, { ok: false, err: 'offline' }); }
    },
  };
}
