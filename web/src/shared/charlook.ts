// Karakter gorunumu kurali (rol sizmasin): oyun icinde HERKES ayni tavuk govdesiyle cizilir.
// Horoz kaslari ve kucuk civciv govdesi yalnizca rol gosterimi (reveal), kazanma ekrani (end) ve ana menunun
// oyuncu olmayan sus karakterlerinde (menu) gorunur; 'play' ve 'meeting' daima sade tavuk.
export type ChickKind = 'hen' | 'rooster' | 'chick';
export type LookCtx = 'play' | 'meeting' | 'menu' | 'reveal' | 'end';
export function charLook(kind: ChickKind, ctx: LookCtx): { kind: ChickKind; brows: boolean } {
  const reveal = ctx === 'reveal' || ctx === 'end' || ctx === 'menu'; // menu: oyuncu olmayan sus karakterleri (FARMER)
  if (!reveal) return { kind: 'hen', brows: false };
  return { kind, brows: kind === 'rooster' };
}
/** Yurume karesi: duruyorsa idle, yururken walk0..3 (faz/ (PI/2)). */
export function walkFrame(walk: number): 'idle' | 'walk0' | 'walk1' | 'walk2' | 'walk3' {
  if (!walk) return 'idle';
  return (['walk0', 'walk1', 'walk2', 'walk3'] as const)[Math.floor(Math.abs(walk) / (Math.PI / 2)) % 4];
}
/** Rol gosterimi satirlari (v0.0.3): taraf adi + ozel rol adi (temel rolde yok). i18n anahtarlari doner. */
export function revealLines(side: string, kind: string, base: boolean | undefined): { side: string; role: string | null } {
  return { side: `side.${side}`, role: base || kind === side ? null : `role.${kind}.name` };
}
/** Adim dongusu hizi (rad/sn): hiza bagli, yavas yurume = yavas adim. */
export function stepRate(speedPx: number): number { return Math.max(6, Math.min(16, speedPx / 28)); }
/** Yon gecisi: |f|<1 iken gorunen genislik ve ezilme (squash). */
export function faceScale(f: number): { sx: number; sy: number } { const a = Math.max(0.15, Math.min(1, Math.abs(f))); return { sx: (f < 0 ? -1 : 1) * a, sy: 1 + (1 - a) * 0.08 }; }
/** Yurume sirasinda hafif zipla (frame px). */
export function walkBob(walk: number): number { return walk ? -Math.abs(Math.sin(walk)) * 7 : 0; }
/** Sohbet sirasi (v0.0.4): en yeni mesaj en ustte. n verilirse son n mesaj. */
export function newestFirst<T>(list: readonly T[], n = list.length): T[] { return list.slice(Math.max(0, list.length - n)).reverse(); }
/** v0.0.4 hizlanma/yavaslama: girdi vektoru hedefe dogru tik basina en fazla DT/RAMP_S kadar degisir (~0.15 sn rampa).
 *  Istemci rampali (mx,my) gonderir; sunucu ve istemci tahmini ayni girdiyi isledigi icin birebir tutarli. */
export const RAMP_S = 0.15;
export function rampInput(v: { x: number; y: number }, target: { x: number; y: number }, dt: number): { x: number; y: number } {
  const dx = target.x - v.x, dy = target.y - v.y, d = Math.hypot(dx, dy), step = dt / RAMP_S;
  if (d <= step) return { x: target.x, y: target.y };
  return { x: v.x + dx / d * step, y: v.y + dy / d * step };
}
