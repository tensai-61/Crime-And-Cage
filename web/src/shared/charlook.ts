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
