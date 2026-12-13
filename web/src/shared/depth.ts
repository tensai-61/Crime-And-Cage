// v0.0.6 3/4 ustten (Goose Goose Duck / Among Us) derinlik: esyalar, oyuncular ve petler TEK y-sirali listede (ayak hizasi).
// Ayni y'de: zemin < esya < pet < oyuncu (oyuncu one cikar). Saf: testli.
export type DepthLayer = 'ground' | 'prop' | 'pet' | 'player';
const ORDER: Record<DepthLayer, number> = { ground: 0, prop: 1, pet: 2, player: 3 };
export interface Drawable { y: number; layer: DepthLayer }
export function depthSort<T extends Drawable>(list: T[]): T[] {
  return [...list].sort((a, b) => a.y - b.y || ORDER[a.layer] - ORDER[b.layer]);
}
/** Oyuncu bir esyanin arkasinda kaliyor mu (esya oyuncudan sonra ciziliyor ve govdesini kapatiyor): x-ray silueti icin. */
export function occludes(prop: { x: number; y: number; w: number; h: number; sortY?: number }, p: { x: number; y: number }, bodyH = 150): boolean {
  const sy = prop.sortY ?? prop.y; if (sy <= p.y) return false;
  const x0 = prop.x - prop.w / 2, x1 = prop.x + prop.w / 2, y0 = prop.y - prop.h / 2, y1 = prop.y + prop.h / 2;
  return p.x > x0 + 10 && p.x < x1 - 10 && p.y - bodyH * 0.5 < y1 && p.y > y0;
}
