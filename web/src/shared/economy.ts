// v0.0.5 Market ekonomisi: yalnizca oyun ici yumusak para "Saman". GERCEK PARA / IAP YOK.
// Saf (yan etkisiz) modul: cuzdan durumu disaridan verilir, yeni durum doner. Hesaplar gelince ayni
// fonksiyonlar sunucuda calisir (depolama client/wallet.ts'te, burada degil).
import CATALOG_JSON from './data/catalog.json' with { type: 'json' };
import { COS_ITEMS, COS_SLOTS, type Cos, type CosSlot } from './cosmetics.js';

export interface CatalogItem { id: string; price: number; icon: string | null }
export interface CatalogBundle { id: string; items: string[]; price: number; icon: string | null }
export interface CatalogCube { id: string; icon: string | null; steps: { item: string; price: number }[] }
export interface Catalog { version: number; currency: { id: string; icon: string | null; start: number }; items: CatalogItem[]; bundles: CatalogBundle[]; cubes: CatalogCube[] }
export const CATALOG = CATALOG_JSON as Catalog;

export interface Wallet { v: 1; saman: number; owned: string[]; cubes: Record<string, number>; lastDaily: string; matches: number }
export type BuyErr = 'unknown' | 'owned' | 'funds' | 'done';
export type BuyResult = { ok: true; w: Wallet; got: string[] } | { ok: false; err: BuyErr };

/** Esya anahtari 'slot.id' (ornek 'hat.crown'). Her slotun 0. esyasi (yok/varsayilan) herkese bedava. */
export const itemKey = (slot: CosSlot, i: number) => `${slot}.${COS_ITEMS[slot][i]}`;
export function parseKey(key: string): { slot: CosSlot; i: number } | null {
  const [s, id] = key.split('.'); const slot = s as CosSlot;
  if (!COS_SLOTS.includes(slot)) return null;
  const i = COS_ITEMS[slot].indexOf(id); return i < 0 ? null : { slot, i };
}
/** Hesapsiz oyuncunun gorunen adi (v0.0.5). */
export const ANON = 'Anonymous';
export const isFree = (key: string) => parseKey(key)?.i === 0;
export function newWallet(cat: Catalog = CATALOG): Wallet { return { v: 1, saman: cat.currency.start, owned: [], cubes: {}, lastDaily: '', matches: 0 }; }
/** Guvenilmeyen kayittan gecerli cuzdan. */
export function sanitizeWallet(raw: unknown, cat: Catalog = CATALOG): Wallet {
  const w = newWallet(cat); if (!raw || typeof raw !== 'object') return w;
  const r = raw as Partial<Wallet>;
  if (Number.isInteger(r.saman) && r.saman! >= 0) w.saman = Math.min(r.saman!, 1e7);
  if (Array.isArray(r.owned)) w.owned = [...new Set(r.owned.filter((k): k is string => typeof k === 'string' && !!parseKey(k) && !isFree(k)))];
  if (r.cubes && typeof r.cubes === 'object') for (const c of cat.cubes) { const n = (r.cubes as Record<string, unknown>)[c.id]; if (Number.isInteger(n)) w.cubes[c.id] = Math.max(0, Math.min(c.steps.length, n as number)); }
  if (typeof r.lastDaily === 'string') w.lastDaily = r.lastDaily.slice(0, 10);
  if (Number.isInteger(r.matches)) w.matches = Math.max(0, r.matches!);
  return w;
}
export const owns = (w: Wallet, key: string) => isFree(key) || w.owned.includes(key);
const grant = (w: Wallet, cost: number, keys: string[]): Wallet => ({ ...w, saman: w.saman - cost, owned: [...new Set([...w.owned, ...keys])] });

export function buyItem(w: Wallet, key: string, cat: Catalog = CATALOG): BuyResult {
  const it = cat.items.find(i => i.id === key); if (!it) return { ok: false, err: 'unknown' };
  if (owns(w, key)) return { ok: false, err: 'owned' };
  if (w.saman < it.price) return { ok: false, err: 'funds' };
  return { ok: true, w: grant(w, it.price, [key]), got: [key] };
}
export function buyBundle(w: Wallet, id: string, cat: Catalog = CATALOG): BuyResult {
  const b = cat.bundles.find(x => x.id === id); if (!b) return { ok: false, err: 'unknown' };
  const missing = b.items.filter(k => !owns(w, k)); if (!missing.length) return { ok: false, err: 'owned' };
  if (w.saman < b.price) return { ok: false, err: 'funds' };
  return { ok: true, w: grant(w, b.price, missing), got: missing };
}
/** Cosmicube: adimlar sirayla acilir (Among Us cosmicube gibi). */
export function cubeNext(w: Wallet, id: string, cat: Catalog = CATALOG) { const c = cat.cubes.find(x => x.id === id); return c ? { cube: c, step: w.cubes[id] ?? 0 } : null; }
export function buyCubeStep(w: Wallet, id: string, cat: Catalog = CATALOG): BuyResult {
  const n = cubeNext(w, id, cat); if (!n) return { ok: false, err: 'unknown' };
  if (n.step >= n.cube.steps.length) return { ok: false, err: 'done' };
  const s = n.cube.steps[n.step];
  if (w.saman < s.price) return { ok: false, err: 'funds' };
  const nw = grant(w, s.price, [s.item]); nw.cubes = { ...w.cubes, [id]: n.step + 1 };
  return { ok: true, w: nw, got: [s.item] };
}
/** Kostum sahiplik suzgeci: sahip olunmayan esya 0'a (varsayilan) duser. owned = null -> suzgec yok. */
export function equipAllowed(cos: Cos, owned: readonly string[] | null): Cos {
  if (!owned) return cos;
  const out = { ...cos };
  for (const s of COS_SLOTS) if (out[s] && !owned.includes(itemKey(s, out[s]))) out[s] = 0;
  return out;
}

// ---- kazanma kurallari (mac sonu; sunucu hesaplar, istemci cuzdana ekler) ----
export const EARN = { play: 10, win: 10, perTask: 1, maxTasks: 10, daily: 20, training: 0 } as const;
export interface MatchReward { play: number; win: number; tasks: number; total: number; training: boolean }
/** Antrenman (botlar) Saman vermez: ciftlik (farm) onlemi. Baglantisi kopuk oyuncu da almaz. */
export function matchReward(o: { won: boolean; tasksDone: number; training: boolean; connected: boolean }): MatchReward {
  if (o.training || !o.connected) return { play: 0, win: 0, tasks: 0, total: 0, training: o.training };
  const play = EARN.play, win = o.won ? EARN.win : 0, tasks = Math.min(EARN.maxTasks, Math.max(0, o.tasksDone)) * EARN.perTask;
  return { play, win, tasks, total: play + win + tasks, training: false };
}
/** Odul cuzdana eklenir; gunun ilk (odullu) macina +EARN.daily. today = 'YYYY-MM-DD' (yerel). */
export function applyReward(w: Wallet, r: MatchReward, today: string): { w: Wallet; daily: number; gained: number } {
  if (r.total <= 0) return { w, daily: 0, gained: 0 };
  const daily = w.lastDaily !== today ? EARN.daily : 0;
  const gained = r.total + daily;
  return { w: { ...w, saman: w.saman + gained, lastDaily: today, matches: w.matches + 1 }, daily, gained };
}
