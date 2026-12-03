// Kozmetik slotlari (kostum). Esyalar su an kodla cizilen yer tutucular; ileride art manifest'te
// 'cos.<slot>.<id>' sprite'i varsa o kullanilir (client/cosmetics.ts). Secim localStorage 'cc.cos'.
export const COS_SLOTS = ['skin', 'pet', 'plate', 'pants', 'hat', 'glasses'] as const;
export type CosSlot = typeof COS_SLOTS[number];
export type Cos = Record<CosSlot, number>;
/** Her slotun esya kimlikleri; 0 = yok/varsayilan. */
export const COS_ITEMS: Record<CosSlot, string[]> = {
  skin: ['plain', 'spots', 'stripes', 'shiny'],
  pet: ['none', 'chick', 'egg', 'worm'],
  plate: ['plain', 'wood', 'gold', 'night'],
  pants: ['none', 'jeans', 'shorts', 'overalls'],
  hat: ['none', 'tophat', 'straw', 'cap', 'crown'],
  glasses: ['none', 'round', 'shades', 'star'],
};
export const DEFAULT_COS: Cos = { skin: 0, pet: 0, plate: 0, pants: 0, hat: 0, glasses: 0 };
/** Guvenilmeyen girdiden gecerli kozmetik (bilinmeyen/yanlis alanlar 0). */
export function sanitizeCos(raw: unknown): Cos {
  const out = { ...DEFAULT_COS };
  if (raw && typeof raw === 'object') for (const s of COS_SLOTS) {
    const v = (raw as Record<string, unknown>)[s];
    if (Number.isInteger(v) && (v as number) >= 0 && (v as number) < COS_ITEMS[s].length) out[s] = v as number;
  }
  return out;
}
/** v0.0.4 (Zeyd): atilma ekraninda evcil hayvan gosterilmez. */
export const withoutPet = <T extends Cos | undefined>(c: T): T => (c ? { ...c, pet: 0 } : c) as T;
