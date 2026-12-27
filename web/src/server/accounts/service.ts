// v0.0.5 hesap servisi: kayit + e-posta dogrulama, giris, sifre sifirlama, oturumlar, Saman/envanter/market (SUNUCUDA).
// Guvenlik: scrypt (kullanici basina tuz), 6 haneli kodlar hash'li + 10 dk + 5 deneme + 60 sn yeniden gonderme,
// giris hiz siniri (IP+e-posta ve IP), oturum jetonu rastgele 32 bayt (depoda sadece SHA-256), genel hata mesajlari.
import { randomBytes, randomInt, scrypt as scryptCb, createHash, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { sanitizeCos, cosToIds, idsToCos, type Cos } from '../../shared/cosmetics.js';
import { sanitizeName } from '../../shared/constants.js';
import { CATALOG, parseKey, isFree, xpToNext, type RewardResult, applyReward, buyItem, buyOffer, buyCubeItem, setActiveCube, equipAllowed, newWallet, sanitizeWallet, type MatchReward, type Wallet } from '../../shared/economy.js';
import type { KV } from './store.js';
import type { Mailer } from './mail.js';

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number, o: object) => Promise<Buffer>;
export const SCRYPT = { N: 16384, r: 8, p: 1, len: 64 };
export const CODE_TTL_MS = 10 * 60_000, CODE_MAX_TRIES = 5, RESEND_MS = 60_000, SESSION_TTL_MS = 30 * 24 * 3600_000;
export const LOGIN_LIMIT = { perKey: 5, perIp: 30, windowMs: 15 * 60_000 };
export { ANON as ANON_NAME } from '../../shared/economy.js';
import { ANON as ANON_NAME } from '../../shared/economy.js';

export async function hashPassword(pw: string): Promise<string> {
  const salt = randomBytes(16), h = await scrypt(pw.normalize('NFKC'), salt, SCRYPT.len, { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p, maxmem: 64 * 1024 * 1024 });
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString('base64')}$${h.toString('base64')}`;
}
export async function verifyPassword(pw: string, stored: string): Promise<boolean> {
  const [alg, N, r, p, s, h] = stored.split('$'); if (alg !== 'scrypt' || !h) return false;
  const want = Buffer.from(h, 'base64');
  const got = await scrypt(pw.normalize('NFKC'), Buffer.from(s, 'base64'), want.length, { N: +N, r: +r, p: +p, maxmem: 64 * 1024 * 1024 });
  return got.length === want.length && timingSafeEqual(got, want);
}
const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const codeHash = (salt: string, email: string, code: string) => sha(`${salt}:${email}:${code}`);
export const normEmail = (e: unknown) => typeof e === 'string' ? e.trim().toLowerCase() : '';
export const validEmail = (e: string) => e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
export const validPassword = (p: unknown): p is string => typeof p === 'string' && p.length >= 8 && p.length <= 128;
/** Avrupa/Istanbul gunu (gunluk ilk mac bonusu). */
export const todayTR = (now: number) => new Date(now + 3 * 3600_000).toISOString().slice(0, 10);

/** cos kimlik bicimde saklanir ({slot: id}); katalog sirasi degisse de bozulmaz. */
export interface Account { id: string; email: string; pass: string; verified: boolean; name: string; cos: Record<string, string>; wallet: Wallet; sv: number; created: number; isAdmin?: boolean }
/** Admin hesabi: 999.999 Saman ve seviye 999 baslangic tabanidir; ustune XP ve Saman birikebilir, geri cekilmez. */
export const ADMIN_SAMAN = 999_999;
interface CodeRec { salt: string; hash: string; exp: number; tries: number; sent: number }
interface SessRec { email: string; sv: number; exp: number }
export type AuthErr = 'invalid' | 'invalid_credentials' | 'invalid_code' | 'not_verified' | 'rate' | 'cooldown' | 'weak_password' | 'bad_email' | 'auth' | 'bad_name';
export type R<T = {}> = ({ ok: true } & T) | { ok: false; err: string };
export interface PublicAccount { email: string; name: string; cos: Cos; saman: number; owned: string[]; level: number; xp: number; xpNext: number; offers: string[]; points: Record<string, number>; active: string; admin?: boolean; /** v0.0.9 (1) */ isAdmin: boolean; isSuperAdmin: boolean }
/** v0.0.9 (1) Terfi paneli satiri: e-posta, sifre hash'i, jeton ASLA yok. */
export interface AccountRow { id: string; username: string; isAdmin: boolean; isSuperAdmin: boolean }
/** Admin: seviye en az 999, Saman en az 999.999, katalogdaki HER sey sahipli. 999 / 999.999 tavan degil tabandir. */
export const ADMIN_LEVEL = 999;
export function adminWallet(w0: Wallet, cat = CATALOG): Wallet {
  const all = cat.items.map(i => i.id).filter(k => !!parseKey(k) && !isFree(k));
  const offers = cat.offers.map(o => o.id), firstCube = cat.offers.find(o => o.type === 'cube')?.id ?? '';
  const level = Math.max(w0.level, ADMIN_LEVEL);
  const xp = w0.level >= ADMIN_LEVEL ? Math.min(w0.xp, xpToNext(level) - 1) : 0;
  return { ...w0, saman: Math.max(w0.saman, ADMIN_SAMAN), level, xp, owned: [...new Set([...w0.owned, ...all])], offers, active: w0.active && offers.includes(w0.active) ? w0.active : firstCube };
}
const effWallet = (a: Account): Wallet => { const w = sanitizeWallet(a.wallet); return a.isAdmin ? adminWallet(w) : w; };
/** v0.0.9 (1) Super-admin: yalniz SUPER_ADMIN_EMAIL ortam degiskeni (kirpilmis, buyuk/kucuk harf duyarsiz). Bos ise kimse super-admin degil. */
export function superAdminEmail(env: NodeJS.ProcessEnv = process.env): string { return String(env.SUPER_ADMIN_EMAIL ?? '').trim().toLowerCase(); }
export function isSuperAdminEmail(email: string, env: NodeJS.ProcessEnv = process.env): boolean { const s = superAdminEmail(env); return !!s && String(email ?? '').trim().toLowerCase() === s; }
export const publicOf = (a: Account): PublicAccount => { const w = effWallet(a); return { email: a.email, name: a.name, cos: equipAllowed(idsToCos(a.cos), w.owned), saman: w.saman, owned: w.owned, level: w.level, xp: w.xp, xpNext: xpToNext(w.level), offers: w.offers, points: w.points, active: w.active, ...(a.isAdmin ? { admin: true } : {}), isAdmin: a.isAdmin === true, isSuperAdmin: isSuperAdminEmail(a.email) }; };

/** Kayan pencere sayaci (bellek; tek sunucu). Anahtar sayisi sinirli: once suresi dolanlar, sonra en uzun suredir
 *  dokunulmayan (LRU) atilir; etkin sinirlar asla toptan sifirlanmaz. */
export class Limiter {
  private hits = new Map<string, number[]>();
  constructor(private max: number, private windowMs: number, private now: () => number, private maxKeys = 50_000) {}
  get size() { return this.hits.size; }
  take(key: string): boolean {
    const t = this.now(), a = (this.hits.get(key) ?? []).filter(x => t - x < this.windowMs);
    this.hits.delete(key); // LRU: son dokunulan sona
    const ok = a.length < this.max; if (ok) a.push(t);
    this.hits.set(key, a);
    if (this.hits.size > this.maxKeys) this.evict(t);
    return ok;
  }
  private evict(t: number) {
    for (const [k, v] of this.hits) if (!v.length || t - v[v.length - 1] >= this.windowMs) this.hits.delete(k);
    for (const k of this.hits.keys()) { if (this.hits.size <= this.maxKeys) break; this.hits.delete(k); }
  }
}

export class Accounts {
  private loginKey: Limiter; private loginIp: Limiter; private mailIp: Limiter;
  private locks = new Map<string, Promise<unknown>>();
  private dummy: Promise<string>;
  /** Posta gonderimini bekle (testler/betikler). Uretimde beklenmez: bilinen/bilinmeyen e-posta ayni surede yanit alir. */
  awaitMail = false;
  /** E-posta basina yeniden gonderme bekleme suresi: hesap VAR OLSUN OLMASIN ayni (hesap varligi sizmaz). */
  private cool = new Map<string, number>();
  private coolTake(key: string): boolean {
    const t = this.now(), last = this.cool.get(key);
    if (last !== undefined && t - last < RESEND_MS) return false;
    this.cool.delete(key); this.cool.set(key, t);
    if (this.cool.size > 50_000) for (const [k, v] of this.cool) { if (this.cool.size <= 50_000) break; if (t - v >= RESEND_MS || this.cool.size > 50_000) this.cool.delete(k); }
    return true;
  }
  private async mailOut(email: string, kind: 'verify' | 'reset', send: boolean) {
    // v0.0.6 (3): gonderim BASARISIZSA 60 sn bekleme dusurulur (kullanici hemen tekrar deneyebilir; sorun duzelince beklemez)
    const p = send ? this.sendCode(email, kind, true).then(r => { if (r === 'failed') this.cool.delete(`${kind}:${email}`); }, () => { this.cool.delete(`${kind}:${email}`); }) : Promise.resolve();
    if (this.awaitMail) await p;
  }
  constructor(public kv: KV, private mail: Mailer, private now: () => number = Date.now, private rng: () => number = () => randomInt(0, 1_000_000) / 1_000_000) {
    this.loginKey = new Limiter(LOGIN_LIMIT.perKey, LOGIN_LIMIT.windowMs, now);
    this.loginIp = new Limiter(LOGIN_LIMIT.perIp, LOGIN_LIMIT.windowMs, now);
    this.mailIp = new Limiter(20, 3600_000, now);
    this.dummy = hashPassword(randomBytes(12).toString('hex'));
  }
  /** Ayni hesaba ait yazmalar sirayla (Saman cift harcanmasin). */
  private lock<T>(email: string, fn: () => Promise<T>): Promise<T> {
    const prev = this.locks.get(email) ?? Promise.resolve();
    const next = prev.then(fn, fn); this.locks.set(email, next.catch(() => {}));
    return next;
  }
  private get(email: string) { return this.kv.get<Account>('acct', email); }
  private save(a: Account) { return this.kv.put('acct', a.email, a); }

  private async sendCode(email: string, kind: 'verify' | 'reset', force = false): Promise<'sent' | 'cooldown' | 'failed'> {
    const key = `${kind}:${email}`, old = await this.kv.get<CodeRec>('code', key), t = this.now();
    if (old && !force && t - old.sent < RESEND_MS) return 'cooldown';
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0'), salt = randomBytes(12).toString('hex');
    await this.kv.put<CodeRec>('code', key, { salt, hash: codeHash(salt, email, code), exp: t + CODE_TTL_MS, tries: 0, sent: t });
    const tr = kind === 'verify'
      ? { subject: 'Crime and Cage doğrulama kodu / verification code', text: `Hesabını etkinleştirmek için kodun: ${code}\nYour verification code: ${code}\n\n10 dakika geçerlidir / valid for 10 minutes.` }
      : { subject: 'Crime and Cage şifre sıfırlama kodu / password reset code', text: `Şifreni sıfırlamak için kodun: ${code}\nYour password reset code: ${code}\n\n10 dakika geçerlidir / valid for 10 minutes. Bu isteği sen yapmadıysan bu e-postayı yok say.` };
    const ok = await this.mail({ to: email, ...tr, devCode: code });
    return ok === false ? 'failed' : 'sent';
  }
  /** Kod kontrolu: hash'li, sureli, en fazla 5 deneme; basarida silinir. */
  async checkCode(email: string, kind: 'verify' | 'reset', code: unknown): Promise<boolean> {
    const key = `${kind}:${email}`, rec = await this.kv.get<CodeRec>('code', key);
    if (!rec || this.now() > rec.exp || rec.tries >= CODE_MAX_TRIES) return false;
    const c = typeof code === 'string' ? code.trim() : '';
    const ok = /^\d{6}$/.test(c) && timingSafeEqual(Buffer.from(codeHash(rec.salt, email, c)), Buffer.from(rec.hash));
    if (ok) { await this.kv.del('code', key); return true; }
    rec.tries++; await this.kv.put('code', key, rec); return false;
  }
  private async newSession(a: Account): Promise<string> {
    const token = randomBytes(32).toString('base64url');
    await this.kv.put<SessRec>('sess', sha(token), { email: a.email, sv: a.sv, exp: this.now() + SESSION_TTL_MS });
    return token;
  }

  /** Kayit: her durumda ayni yanit (hesap var mi sizdirmaz). Dogrulanmis hesap varsa hicbir sey degismez. */
  async register(emailRaw: unknown, pw: unknown, ip = ''): Promise<R> {
    const email = normEmail(emailRaw);
    if (!validEmail(email)) return { ok: false, err: 'bad_email' };
    if (!validPassword(pw)) return { ok: false, err: 'weak_password' };
    if (!this.mailIp.take(ip)) return { ok: false, err: 'rate' };
    return this.lock(email, async () => {
      const a = await this.get(email);
      const pass = await hashPassword(pw); // dogrulanmis hesapta da hesapla (sure farki hesap varligini sizdirmasin)
      const first = this.coolTake(`verify:${email}`);
      if (a?.verified) return { ok: true } as R;
      const acc: Account = a ? { ...a, pass } : { id: randomBytes(9).toString('base64url'), email, pass, verified: false, name: email.split('@')[0].replace(/[^\p{L}\p{N}_ -]/gu, '').slice(0, 12) || 'Oyuncu', cos: {}, wallet: newWallet(), sv: 1, created: this.now() };
      await this.save(acc); await this.mailOut(email, 'verify', first);
      return { ok: true } as R;
    });
  }
  async resend(emailRaw: unknown, kind: unknown, ip = ''): Promise<R> {
    const email = normEmail(emailRaw), k = kind === 'reset' ? 'reset' : 'verify';
    if (!validEmail(email)) return { ok: false, err: 'bad_email' };
    if (!this.mailIp.take(ip)) return { ok: false, err: 'rate' };
    if (!this.coolTake(`${k}:${email}`)) return { ok: false, err: 'cooldown' };
    const a = await this.get(email);
    await this.mailOut(email, k, !!a && (k === 'verify' ? !a.verified : a.verified));
    return { ok: true };
  }
  async verify(emailRaw: unknown, code: unknown): Promise<R<{ token: string; account: PublicAccount }>> {
    const email = normEmail(emailRaw);
    return this.lock(email, async () => {
      const a = await this.get(email);
      if (!a || a.verified || !(await this.checkCode(email, 'verify', code))) return { ok: false, err: 'invalid_code' };
      a.verified = true; await this.save(a);
      return { ok: true, token: await this.newSession(a), account: publicOf(a) };
    });
  }
  async login(emailRaw: unknown, pw: unknown, ip = ''): Promise<R<{ token: string; account: PublicAccount }>> {
    const email = normEmail(emailRaw);
    if (!this.loginIp.take(ip) || !this.loginKey.take(`${ip}|${email}`)) return { ok: false, err: 'rate' };
    const a = validEmail(email) ? await this.get(email) : null;
    const ok = await verifyPassword(typeof pw === 'string' ? pw.slice(0, 128) : '', a?.pass ?? await this.dummy);
    if (!a || !ok) return { ok: false, err: 'invalid_credentials' };
    if (!a.verified) { await this.sendCode(email, 'verify'); return { ok: false, err: 'not_verified' }; }
    return { ok: true, token: await this.newSession(a), account: publicOf(a) };
  }
  async forgot(emailRaw: unknown, ip = ''): Promise<R> {
    const email = normEmail(emailRaw);
    if (!validEmail(email)) return { ok: false, err: 'bad_email' };
    if (!this.mailIp.take(ip)) return { ok: false, err: 'rate' };
    const first = this.coolTake(`reset:${email}`), a = await this.get(email);
    await this.mailOut(email, 'reset', first && !!a?.verified);
    return { ok: true };
  }
  /** Sifre sifirlama: eski tum oturumlar gecersiz (sv artar). */
  async reset(emailRaw: unknown, code: unknown, pw: unknown): Promise<R<{ token: string; account: PublicAccount }>> {
    const email = normEmail(emailRaw);
    if (!validPassword(pw)) return { ok: false, err: 'weak_password' };
    return this.lock(email, async () => {
      const a = await this.get(email);
      if (!a || !a.verified || !(await this.checkCode(email, 'reset', code))) return { ok: false, err: 'invalid_code' };
      a.pass = await hashPassword(pw); a.sv++; await this.save(a);
      return { ok: true, token: await this.newSession(a), account: publicOf(a) };
    });
  }
  async session(token: unknown): Promise<Account | null> {
    if (typeof token !== 'string' || token.length < 20 || token.length > 100) return null;
    const s = await this.kv.get<SessRec>('sess', sha(token)); if (!s || this.now() > s.exp) return null;
    const a = await this.get(s.email); return a && a.verified && a.sv === s.sv ? a : null;
  }
  async logout(token: unknown) { if (typeof token === 'string') await this.kv.del('sess', sha(token)); }

  /** Takma ad + kostum (sadece sahip olunan esyalar). */
  async setProfile(token: unknown, name: unknown, cos: unknown): Promise<R<{ account: PublicAccount }>> {
    const a0 = await this.session(token); if (!a0) return { ok: false, err: 'auth' };
    return this.lock(a0.email, async () => {
      const a = (await this.get(a0.email))!;
      if (name !== undefined) { const n = sanitizeName(name); if (!n || n.toLowerCase() === ANON_NAME.toLowerCase()) return { ok: false, err: 'bad_name' }; a.name = n; }
      if (cos !== undefined) { const c = sanitizeCos(cos), f = equipAllowed(c, effWallet(a).owned); if (JSON.stringify(c) !== JSON.stringify(f)) return { ok: false, err: 'not_owned' }; a.cos = cosToIds(c); }
      await this.save(a); return { ok: true, account: publicOf(a) };
    });
  }
  /** Market: tum fiyat/bakiye kontrolu sunucuda (shared/economy.ts). */
  async buy(token: unknown, kind: unknown, id: unknown, item?: unknown): Promise<R<{ account: PublicAccount; got: string[] }>> {
    const a0 = await this.session(token); if (!a0) return { ok: false, err: 'auth' };
    if (typeof id !== 'string' || id.length > 40) return { ok: false, err: 'unknown' };
    return this.lock(a0.email, async () => {
      const a = (await this.get(a0.email))!;
      const w = effWallet(a);
      const r = kind === 'item' ? buyItem(w, id, CATALOG) : kind === 'offer' ? buyOffer(w, id, CATALOG) : kind === 'active' ? setActiveCube(w, id, CATALOG) : kind === 'cubeItem' && typeof item === 'string' && item.length <= 40 ? buyCubeItem(w, id, item, CATALOG) : { ok: false as const, err: 'unknown' as const };
      if (!r.ok) return { ok: false, err: r.err };
      if (a.isAdmin) { // admin alisverisi Saman dusurmez; tabanin ustundeki bakiye ve seviye korunur
        const st = sanitizeWallet(a.wallet); st.active = r.w.active; st.saman = Math.max(st.saman, ADMIN_SAMAN);
        if (st.level < ADMIN_LEVEL) { st.level = ADMIN_LEVEL; st.xp = 0; }
        a.wallet = st;
      } else a.wallet = r.w; await this.save(a); return { ok: true, account: publicOf(a), got: r.got };
    });
  }
  /** Mac sonu odulu (sadece sunucudaki gercek maclar; antrenman/LAN vermez): Saman + XP + seviye + seviye esyalari. */
  async reward(email: string, r: MatchReward): Promise<Omit<RewardResult, 'w'> & { saman: number } | null> {
    if (r.total <= 0) return null;
    return this.lock(email, async () => {
      const a = await this.get(email); if (!a || !a.verified) return null;
      const base = a.isAdmin ? adminWallet(sanitizeWallet(a.wallet)) : sanitizeWallet(a.wallet);
      const { w, ...x } = applyReward(base, r, CATALOG);
      if (a.isAdmin) { w.saman = Math.max(w.saman, ADMIN_SAMAN); w.level = Math.max(w.level, ADMIN_LEVEL); }
      a.wallet = w; await this.save(a);
      if (a.isAdmin) { const e = adminWallet(w); return { ...x, saman: e.saman, level: e.level, xp: e.xp, xpNext: xpToNext(e.level), unlocked: x.unlocked }; }
      return { ...x, saman: w.saman };
    });
  }
  /** Admin hesabini tohumla (idempotent): yoksa olusturur; varsa sifre hash'ini, dogrulanmis ve admin isaretini, Saman'i
   *  gunceller. E-posta kodu gerekmez (verified). Sifre sadece scrypt hash olarak gelir (CC_ADMIN_PASSWORD_HASH); duz metin yok. */
  async seedAdmin(emailRaw: unknown, passHash: unknown): Promise<'created' | 'updated' | 'unchanged' | 'invalid'> {
    const email = normEmail(emailRaw);
    if (!validEmail(email) || typeof passHash !== 'string' || !/^scrypt\$\d+\$\d+\$\d+\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$/.test(passHash)) return 'invalid';
    return this.lock(email, async () => {
      const a = await this.get(email);
      if (!a) {
        const w = newWallet(); w.saman = ADMIN_SAMAN; w.level = ADMIN_LEVEL;
        await this.save({ id: randomBytes(9).toString('base64url'), email, pass: passHash, verified: true, name: 'Admin', cos: {}, wallet: w, sv: 1, created: this.now(), isAdmin: true });
        return 'created';
      }
      const w = sanitizeWallet(a.wallet);
      const saman = Math.max(w.saman, ADMIN_SAMAN), level = Math.max(w.level, ADMIN_LEVEL);
      if (a.pass === passHash && a.verified && a.isAdmin && w.saman === saman && w.level === level) return 'unchanged';
      if (a.pass !== passHash) a.sv += 1; // sifre degisti: eski oturumlar duser
      a.pass = passHash; a.verified = true; a.isAdmin = true;
      if (w.level < ADMIN_LEVEL) w.xp = 0;
      w.saman = saman; w.level = level; a.wallet = w;
      await this.save(a); return 'updated';
    });
  }

  // ---------- v0.0.9 (1) Super-admin Terfi paneli ----------
  private async allAccounts(): Promise<Account[]> {
    if (this.kv.list) return (await this.kv.list<Account>('acct')).filter(a => a && typeof a.email === 'string');
    return [];
  }
  /** cagiran super-admin mi (oturum jetonundan) */
  async superAdminOf(token: unknown): Promise<Account | null> { const a = await this.session(token); return a && isSuperAdminEmail(a.email) ? a : null; }
  async listAccounts(token: unknown): Promise<R<{ accounts: AccountRow[] }>> {
    if (!(await this.session(token))) return { ok: false, err: 'auth' };
    if (!(await this.superAdminOf(token))) return { ok: false, err: 'forbidden' };
    const rows = (await this.allAccounts()).filter(a => a.verified).map(a => ({ id: a.id, username: a.name, isAdmin: a.isAdmin === true, isSuperAdmin: isSuperAdminEmail(a.email) }));
    rows.sort((a, b) => Number(b.isSuperAdmin) - Number(a.isSuperAdmin) || Number(b.isAdmin) - Number(a.isAdmin) || a.username.localeCompare(b.username));
    return { ok: true, accounts: rows };
  }
  async setAdminById(token: unknown, id: unknown, makeAdmin: boolean): Promise<R<{ account: AccountRow }>> {
    if (!(await this.session(token))) return { ok: false, err: 'auth' };
    if (!(await this.superAdminOf(token))) return { ok: false, err: 'forbidden' };
    if (typeof id !== 'string' || !id || id.length > 64) return { ok: false, err: 'invalid' };
    const target = (await this.allAccounts()).find(a => a.id === id);
    if (!target) return { ok: false, err: 'not_found' };
    if (isSuperAdminEmail(target.email)) return { ok: false, err: 'super_admin' }; // v0.0.9 (1) N2: kurucu hesabi ne terfi ne tenzil edilir
    return this.lock(target.email, async () => {
      const a = await this.get(target.email);
      if (!a) return { ok: false, err: 'not_found' } as R<{ account: AccountRow }>;
      a.isAdmin = makeAdmin; await this.save(a);
      return { ok: true, account: { id: a.id, username: a.name, isAdmin: a.isAdmin === true, isSuperAdmin: isSuperAdminEmail(a.email) } } as R<{ account: AccountRow }>;
    });
  }
}
