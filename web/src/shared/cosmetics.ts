// Kozmetik slotlari ve esyalari: TAMAMEN VERIDEN (v0.0.5). Kaynak: shared/data/catalog.json (Muammer'in market katalogu).
// Slotlar = catalog.slots (+ esyalarda gecen yeni slotlar, ornek 'isimlik'); her slotun 0. esyasi varsayilan/bedava.
// Cizim: public/art/chars/characters.json (overlays / plates). Iki dosya + ov/ klasoru degistirilince kod degismez.
import CATALOG_JSON from './data/catalog.json' with { type: 'json' };

interface CatItem { id: string; slot?: string }
const CAT = CATALOG_JSON as unknown as { slots?: string[]; items?: CatItem[]; slotDefaults?: Record<string, string>; slotTypes?: Record<string, string> };
const ITEMS = (CAT.items ?? []).filter(i => typeof i.id === 'string' && i.id.includes('.'));
/** Eski kayitlarla uyum: desen ve isimligin varsayilani 'plain', digerleri 'none'. Katalog slotDefaults ile degistirilebilir. */
const DEFAULTS: Record<string, string> = { skin: 'plain', plate: 'plain', ...(CAT.slotDefaults ?? {}) };

export type CosSlot = string;
export type Cos = Record<string, number>;
export const COS_SLOTS: string[] = [...new Set([...(CAT.slots ?? []), ...ITEMS.map(i => i.slot ?? i.id.split('.')[0])])];
export const slotDefault = (slot: string) => DEFAULTS[slot] ?? 'none';
/** Her slotun esya kimlikleri; 0 = yok/varsayilan. Sira katalog sirasi. */
export const COS_ITEMS: Record<string, string[]> = Object.fromEntries(COS_SLOTS.map(s => [s, [slotDefault(s), ...ITEMS.filter(i => i.id.split('.')[0] === s).map(i => i.id.slice(s.length + 1)).filter(id => id !== slotDefault(s))]]));
/** Isimlik (nameplate) slotlari: oyuncu adinin arkasinda cizilir. Katalog slotTypes ile isaretlenebilir. */
export const NAMEPLATE_SLOTS: string[] = COS_SLOTS.filter(s => CAT.slotTypes?.[s] === 'nameplate' || s === 'plate' || s === 'isimlik');
export const DEFAULT_COS: Cos = Object.fromEntries(COS_SLOTS.map(s => [s, 0]));
/** Guvenilmeyen girdiden gecerli kozmetik (bilinmeyen/yanlis alanlar 0). */
export function sanitizeCos(raw: unknown): Cos {
  const out = { ...DEFAULT_COS };
  if (raw && typeof raw === 'object') for (const s of COS_SLOTS) {
    const v = (raw as Record<string, unknown>)[s];
    if (Number.isInteger(v) && (v as number) >= 0 && (v as number) < COS_ITEMS[s].length) out[s] = v as number;
  }
  return out;
}
/** Kalici kayit icin kimlik bicimi ({slot: id}); katalog sirasi degisse de bozulmaz. */
export const cosToIds = (c: Cos): Record<string, string> => Object.fromEntries(COS_SLOTS.filter(s => c[s]).map(s => [s, COS_ITEMS[s][c[s]]]));
export function idsToCos(ids: unknown): Cos {
  const out = { ...DEFAULT_COS };
  if (ids && typeof ids === 'object') for (const [s, id] of Object.entries(ids as Record<string, unknown>)) { const i = COS_ITEMS[s]?.indexOf(String(id)) ?? -1; if (i > 0) out[s] = i; }
  return out;
}
/** Oyuncunun isimligi (ilk dolu isimlik slotu): { slot, id } ya da null. */
export function nameplateOf(c: Cos | undefined): { slot: string; id: string } | null {
  if (!c) return null; for (const s of NAMEPLATE_SLOTS) if (c[s]) return { slot: s, id: COS_ITEMS[s][c[s]] }; return null;
}
/** v0.0.4 (Zeyd): atilma ekraninda evcil hayvan gosterilmez. */
export const withoutPet = <T extends Cos | undefined>(c: T): T => (c ? { ...c, pet: 0 } : c) as T;
