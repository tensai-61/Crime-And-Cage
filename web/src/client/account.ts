// v0.0.5 hesap istemcisi: oturum jetonu (localStorage 'cc.auth'; sunucuda sadece hash'i durur), /api cagrilari.
// Saman, envanter ve satin almalar SUNUCUDA; istemci sadece gosterir. Hesapsiz: 'Anonymous', kostum/isim/market yok.
import { DEFAULT_COS, type Cos } from '../shared/cosmetics.js';
import { ANON } from '../shared/economy.js';

export interface Acct { email: string; name: string; cos: Cos; saman: number; owned: string[]; level: number; xp: number; xpNext: number; offers: string[]; points: Record<string, number>; active: string; admin?: boolean; isAdmin?: boolean; isSuperAdmin?: boolean }
type Res = { ok: boolean; err?: string; token?: string; account?: Acct; got?: string[] };

let token = localStorage.getItem('cc.auth') || '';
export let acct: Acct | null = null;
const subs: (() => void)[] = [];
export const onAcct = (f: () => void) => { subs.push(f); };
const emit = () => { for (const f of subs) f(); };
export const authToken = () => token;
/** v0.0.6: misafir (hesapsiz) takma adi yerelde saklanir; sunucu guestName() ile yeniden dogrular. */
export const GUEST_KEY = 'cc.guestName';
export const guestNick = (): string => { try { return localStorage.getItem(GUEST_KEY) ?? ''; } catch { return ''; } };
export const displayName = () => acct?.name ?? (guestNick() || ANON);
export const myCos = (): Cos => acct?.cos ?? { ...DEFAULT_COS };

export async function api(path: string, body?: Record<string, unknown>): Promise<Res> {
  try {
    const r = await fetch(`/api/${path}`, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({ ok: false, err: 'offline' })) as Res;
    if (j.token) { token = j.token; localStorage.setItem('cc.auth', token); }
    if (j.account) { acct = j.account; emit(); }
    if (r.status === 401 && path !== 'auth/login') setLoggedOut();
    return j;
  } catch { return { ok: false, err: 'offline' }; }
}
function setLoggedOut() { token = ''; localStorage.removeItem('cc.auth'); if (acct) { acct = null; emit(); } }
export async function refreshAcct() { if (token) await api('me'); }
export async function logout() { await api('auth/logout', {}); setLoggedOut(); }
/** Mac sonu odulu geldiginde bakiyeyi guncelle (sunucu degeri). */
export function setSaman(n: number, level?: number, xp?: number, xpNext?: number, unlocked: string[] = []) { if (acct) { acct = { ...acct, saman: n, ...(level ? { level, xp: xp ?? 0, xpNext: xpNext ?? acct.xpNext } : {}), owned: [...new Set([...acct.owned, ...unlocked])] }; emit(); } }
