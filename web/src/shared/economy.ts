// v0.0.5 Market ekonomisi: yalnizca oyun ici yumusak para "Saman". GERCEK PARA / IAP YOK.
// Saf (yan etkisiz) modul: cuzdan durumu disaridan verilir, yeni durum doner. Hesaplar gelince ayni
// fonksiyonlar sunucuda calisir (depolama client/wallet.ts'te, burada degil).
import CATALOG_JSON from './data/catalog.json' with { type: 'json' };
import { COS_ITEMS, COS_SLOTS, type Cos, type CosSlot } from './cosmetics.js';

// Katalog bicimi (v0.0.5 market yeniden duzeni, Zeyd/Muammer): offers[] = 'bundle' | 'cube'.
// bundle: Saman ile bir kez alinir, tum esyalari verir. cube: Saman ile acilir; her kupun kendi puani vardir (hesapta);
// oyuncu sahip oldugu bir kupu AKTIF secer, her canli hesap macinda aktif kup puan kazanir; kupun esyalari SADECE o
// puanla alinir (istenen sirada). items[].unlockLevel = seviye odulu (satilmaz). Gorsel yollari market/ klasorune gore.
export interface CatalogItem { id: string; slot?: string; rarity?: string; /** tekli Saman fiyati (purchasable !== false ise) */ priceSaman?: number; purchasable?: boolean; /** sadece bu kupun puaniyla */ cube?: string; /** isimlik yazi rengi (koyu isimliklerde acik) */ textColor?: string; /** seviye odulu: satilmaz, bu seviyede verilir */ unlockLevel?: number; nameTr?: string; nameEn?: string; new?: boolean; icon?: string }
interface OfferBase { id: string; priceSaman: number; rarity?: string; nameTr?: string; nameEn?: string; cover?: string;
  /** v0.0.6 sureli teklif: yayin tarihi (ISO, UTC gun basi) + gun sayisi. Sure dolunca marketten kalkar, satin alinamaz/puan kazanmaz (sahip olunan esyalar kalir). */
  availableFrom?: string; durationDays?: number }
export interface BundleOffer extends OfferBase { type: 'bundle'; items: string[] }
export interface CubeItem { id: string; pointsPrice: number }
export interface CubeOffer extends OfferBase { type: 'cube'; items: CubeItem[]; pointsCurrency: { id: string; nameTr?: string; nameEn?: string; icon?: string }; pointsPerMatch?: number; /** Muammer'in adi: pointsPerMatch ile ayni */ earnPerMatch?: number; pointsWinBonus?: number }
export type Offer = BundleOffer | CubeOffer;
export interface Catalog {
  currency: { id: string; icon?: string | null; nameTr?: string; nameEn?: string; start?: number };
  rarities?: Record<string, { card?: string; colorHint?: string }>; slots?: string[];
  items: CatalogItem[]; offers: Offer[]; ui?: Record<string, unknown>;
  /** seviye rozeti gorseli (market/ klasorune gore); yoksa cizilmis yer tutucu */ levelBadge?: string;
  /** seviye rozeti kademeleri (Muammer): her 25 seviyede bir gorunum */ levelBadges?: { tiers?: { id: string; minLevel: number; maxLevel: number | null; file: string }[] };
}
export const CATALOG = CATALOG_JSON as unknown as Catalog;
export const START_SAMAN = CATALOG.currency.start ?? 100;
export const CUBE_POINTS = { perMatch: 100, winBonus: 50 } as const;
export const offerOf = (id: string, cat: Catalog = CATALOG) => cat.offers.find(o => o.id === id);
const DAY_MS = 86_400_000;
/** v0.0.6 sureli teklifin bitis zamani (ms); suresizse null. */
export function offerExpiresAt(o: { availableFrom?: string; durationDays?: number }): number | null {
  if (!o.durationDays || !o.availableFrom) return null;
  const t0 = Date.parse(o.availableFrom); return Number.isFinite(t0) ? t0 + o.durationDays * DAY_MS : null;
}
/** Teklif su an markette mi: baslangic gelmis ve sure dolmamis. */
export function offerActive(o: { availableFrom?: string; durationDays?: number }, now = Date.now()): boolean {
  const t0 = o.availableFrom ? Date.parse(o.availableFrom) : NaN;
  if (Number.isFinite(t0) && now < t0) return false;
  const end = offerExpiresAt(o); return end === null || now < end;
}
/** Kalan tam gun (marketteki "N gun kaldi" rozeti); suresizse null. */
export function offerDaysLeft(o: { availableFrom?: string; durationDays?: number }, now = Date.now()): number | null {
  const end = offerExpiresAt(o); return end === null ? null : Math.max(0, Math.ceil((end - now) / DAY_MS));
}
export const cubeOf = (id: string, cat: Catalog = CATALOG) => { const o = offerOf(id, cat); return o?.type === 'cube' ? o : undefined; };

/** offers: alinan paket/kup kimlikleri; points: kup kimligi -> puan; active: aktif kup (yoksa ''). */
export interface Wallet { v: 1; saman: number; owned: string[]; offers: string[]; points: Record<string, number>; active: string; matches: number; level: number; xp: number }
export type BuyErr = 'unknown' | 'owned' | 'funds' | 'points' | 'locked' | 'level' | 'expired';
export type BuyResult = { ok: true; w: Wallet; got: string[] } | { ok: false; err: BuyErr };

/** Esya anahtari 'slot.id' (ornek 'hat.crown'). Her slotun 0. esyasi (yok/varsayilan) herkese bedava. */
export const itemKey = (slot: CosSlot, i: number) => `${slot}.${COS_ITEMS[slot]?.[i]}`;
export function parseKey(key: string): { slot: CosSlot; i: number } | null {
  const d = key.indexOf('.'); if (d < 1) return null;
  const slot = key.slice(0, d), id = key.slice(d + 1);
  if (!COS_SLOTS.includes(slot)) return null;
  const i = COS_ITEMS[slot].indexOf(id); return i < 0 ? null : { slot, i };
}
/** Hesapsiz oyuncunun gorunen adi (v0.0.5). */
export const ANON = 'Anonymous';
export const isFree = (key: string) => parseKey(key)?.i === 0;
export function newWallet(cat: Catalog = CATALOG): Wallet { return { v: 1, saman: cat.currency.start ?? START_SAMAN, owned: [], offers: [], points: {}, active: '', matches: 0, level: 1, xp: 0 }; }
/** Guvenilmeyen kayittan gecerli cuzdan (eski v0.0.5 taslak kayitlari da okunur). */
export function sanitizeWallet(raw: unknown, cat: Catalog = CATALOG): Wallet {
  const w = newWallet(cat); if (!raw || typeof raw !== 'object') return w;
  const r = raw as Partial<Wallet>;
  if (Number.isInteger(r.saman) && r.saman! >= 0) w.saman = Math.min(r.saman!, 1e7);
  if (Array.isArray(r.owned)) w.owned = [...new Set(r.owned.filter((k): k is string => typeof k === 'string' && !!parseKey(k) && !isFree(k)))];
  if (Array.isArray(r.offers)) w.offers = [...new Set(r.offers.filter((k): k is string => typeof k === 'string' && !!offerOf(k, cat)))];
  if (r.points && typeof r.points === 'object') for (const [k, v] of Object.entries(r.points)) if (cubeOf(k, cat) && w.offers.includes(k) && Number.isInteger(v) && v >= 0) w.points[k] = Math.min(v, 1e7);
  if (typeof r.active === 'string' && cubeOf(r.active, cat) && w.offers.includes(r.active)) w.active = r.active;
  if (Number.isInteger(r.matches)) w.matches = Math.max(0, r.matches!);
  if (Number.isInteger(r.level) && r.level! >= 1) w.level = Math.min(r.level!, 10000);
  if (Number.isInteger(r.xp) && r.xp! >= 0) w.xp = Math.min(r.xp!, xpToNext(w.level) - 1);
  return w;
}
export const owns = (w: Wallet, key: string) => isFree(key) || w.owned.includes(key);
const levelOnly = (key: string, cat: Catalog) => !!cat.items.find(i => i.id === key)?.unlockLevel;

/** Tekli esya (Saman): sadece purchasable !== false, fiyati olan, kup/seviye esyasi olmayanlar. */
export const sellable = (it: CatalogItem | undefined) => !!it && it.purchasable !== false && !it.unlockLevel && !it.cube && Number.isInteger(it.priceSaman) && it.priceSaman! > 0;
export function buyItem(w: Wallet, key: string, cat: Catalog = CATALOG): BuyResult {
  const it = cat.items.find(i => i.id === key); if (!it || !parseKey(key)) return { ok: false, err: 'unknown' };
  if (owns(w, key)) return { ok: false, err: 'owned' };
  if (it.unlockLevel) return { ok: false, err: 'level' };
  if (!sellable(it)) return { ok: false, err: 'unknown' };
  if (w.saman < it.priceSaman!) return { ok: false, err: 'funds' };
  return { ok: true, w: { ...w, saman: w.saman - it.priceSaman!, owned: [...w.owned, key] }, got: [key] };
}
/** Paket veya kup satin al (Saman). Paket: bir kez, tum (seviye odulu olmayan) esyalar. Kup: acilir, puani 0; aktif kup yoksa aktif olur. */
export function buyOffer(w: Wallet, id: string, cat: Catalog = CATALOG, now = Date.now()): BuyResult {
  const o = offerOf(id, cat); if (!o) return { ok: false, err: 'unknown' };
  if (!offerActive(o, now)) return { ok: false, err: 'expired' };
  if (w.offers.includes(id)) return { ok: false, err: 'owned' };
  if (w.saman < o.priceSaman) return { ok: false, err: 'funds' };
  const n: Wallet = { ...w, saman: w.saman - o.priceSaman, offers: [...w.offers, id], points: { ...w.points } };
  if (o.type === 'bundle') {
    const got = o.items.filter(k => parseKey(k) && !levelOnly(k, cat) && !owns(w, k));
    n.owned = [...w.owned, ...got]; return { ok: true, w: n, got };
  }
  n.points[id] = 0; if (!n.active) n.active = id;
  return { ok: true, w: n, got: [] };
}
/** Aktif kup: yalnizca sahip olunan kup. */
export function setActiveCube(w: Wallet, id: string, cat: Catalog = CATALOG, now = Date.now()): BuyResult {
  const c = cubeOf(id, cat); if (!c) return { ok: false, err: 'unknown' };
  if (!offerActive(c, now)) return { ok: false, err: 'expired' };
  if (!w.offers.includes(id)) return { ok: false, err: 'locked' };
  return { ok: true, w: { ...w, active: id }, got: [] };
}
/** Kup esyasi: SADECE o kupun puaniyla (Saman degil), sahip olunan kuptan, istenen sirada. */
export function buyCubeItem(w: Wallet, cubeId: string, key: string, cat: Catalog = CATALOG, now = Date.now()): BuyResult {
  const c = cubeOf(cubeId, cat); const it = c?.items.find(i => i.id === key);
  if (!c || !it || !parseKey(key) || levelOnly(key, cat)) return { ok: false, err: 'unknown' };
  if (!offerActive(c, now)) return { ok: false, err: 'expired' };
  if (!w.offers.includes(cubeId)) return { ok: false, err: 'locked' };
  if (owns(w, key)) return { ok: false, err: 'owned' };
  const pts = w.points[cubeId] ?? 0; if (pts < it.pointsPrice) return { ok: false, err: 'points' };
  return { ok: true, w: { ...w, owned: [...w.owned, key], points: { ...w.points, [cubeId]: pts - it.pointsPrice } }, got: [key] };
}
/** Aktif kupun mac basi puani (veriden; varsayilan 100 + galibiyet 50). */
export const cubePointsFor = (c: CubeOffer, won: boolean) => (c.pointsPerMatch ?? c.earnPerMatch ?? CUBE_POINTS.perMatch) + (won ? c.pointsWinBonus ?? CUBE_POINTS.winBonus : 0);
/** Kostum sahiplik suzgeci: sahip olunmayan esya 0'a (varsayilan) duser. owned = null -> suzgec yok. */
export function equipAllowed(cos: Cos, owned: readonly string[] | null): Cos {
  if (!owned) return cos;
  const out = { ...cos };
  for (const s of COS_SLOTS) if (out[s] && !owned.includes(itemKey(s, out[s]))) out[s] = 0;
  return out;
}

// ---- Saman + Seviye (v0.0.5, Zeyd): sadece hesapli oyuncular, sadece canli sunucudaki bitmis maclar ----
// Saman: 50 + galibiyet 15 + gorev basina 1 (en cok 10) = 50..75; seviye atlanan macta Saman x2.
// XP: 100 + galibiyet 50 + gorev basina 10 (en cok 10). L -> L+1 icin round(100 * L^1.25) XP.
// Her seviye atlamada catalog'da unlockLevel <= seviye olan esyalar otomatik verilir (bu esyalar satilmaz).
export const EARN = { saman: 50, samanWin: 15, samanPerTask: 1, maxTasks: 10, xp: 100, xpWin: 50, xpPerTask: 10, levelUpMul: 2 } as const;
export const xpToNext = (level: number) => Math.round(100 * Math.pow(Math.max(1, level), 1.25));
export type NoRewardReason = 'guest' | 'lan' | 'disconnected';
export interface MatchReward { saman: number; xp: number; tasks: number; won: boolean; total: number; training: boolean; reason?: NoRewardReason }
/** Antrenman / LAN / baglantisi kopuk: odul yok (total 0). */
export function matchReward(o: { won: boolean; tasksDone: number; training: boolean; connected: boolean; reason?: NoRewardReason }): MatchReward {
  const tasks = Math.min(EARN.maxTasks, Math.max(0, Math.floor(o.tasksDone)));
  if (o.training || !o.connected) return { saman: 0, xp: 0, tasks, won: o.won, total: 0, training: o.training, ...(!o.training && o.reason ? { reason: o.reason } : {}) };
  const saman = EARN.saman + (o.won ? EARN.samanWin : 0) + tasks * EARN.samanPerTask;
  return { saman, xp: EARN.xp + (o.won ? EARN.xpWin : 0) + tasks * EARN.xpPerTask, tasks, won: o.won, total: saman, training: false };
}
export interface RewardResult { w: Wallet; cube: { id: string; gained: number; points: number } | null; gained: number; doubled: boolean; xpGained: number; fromLevel: number; level: number; xp: number; xpNext: number; unlocked: string[] }
/** Seviye kilidi olan esyalar (veriden): unlockLevel <= seviye olanlar. */
export const levelItems = (level: number, cat: Catalog = CATALOG) => cat.items.filter(i => (i.unlockLevel ?? 0) > 0 && i.unlockLevel! <= level && parseKey(i.id)).map(i => i.id);
export function applyReward(w0: Wallet, r: MatchReward, cat: Catalog = CATALOG, now = Date.now()): RewardResult {
  const w = { ...w0 }, fromLevel = w.level;
  if (r.total <= 0) return { w, cube: null, gained: 0, doubled: false, xpGained: 0, fromLevel, level: w.level, xp: w.xp, xpNext: xpToNext(w.level), unlocked: [] };
  w.xp += r.xp;
  while (w.xp >= xpToNext(w.level)) { w.xp -= xpToNext(w.level); w.level++; }
  const doubled = w.level > fromLevel, gained = r.saman * (doubled ? EARN.levelUpMul : 1);
  w.saman += gained; w.matches++;
  const unlocked = levelItems(w.level, cat).filter(k => !w.owned.includes(k));
  if (unlocked.length) w.owned = [...w.owned, ...unlocked];
  const c0 = w.active ? cubeOf(w.active, cat) : undefined, c = c0 && offerActive(c0, now) ? c0 : undefined; let cube: RewardResult['cube'] = null;
  if (c) { const g = cubePointsFor(c, r.won); w.points = { ...w.points, [c.id]: (w.points[c.id] ?? 0) + g }; cube = { id: c.id, gained: g, points: w.points[c.id] }; }
  return { w, cube, gained, doubled, xpGained: r.xp, fromLevel, level: w.level, xp: w.xp, xpNext: xpToNext(w.level), unlocked };
}
