// Kostum cizimi: once manifest'te 'cos.<slot>.<id>' sprite'i aranir (sanatci cizimi), yoksa kodla cizilen yer tutucu.
// (x,y) = ayak hizasi, s = olcek (drawChicken ile ayni). Tavuk govdesi ~108x140 * s; govde merkezi ~ y-75s.
import { loadImg } from './imgload.js';
import { COS_ITEMS, nameplateOf, type Cos } from '../shared/cosmetics.js';
import { CATALOG } from '../shared/economy.js';
import { drawSprite, spriteDef } from './art.js';
import { plateImage, plateMeta } from './chicken.js';
type Ctx = CanvasRenderingContext2D;
const art = (c: Ctx, slot: string, id: string, x: number, y: number, w: number, h: number, flip: boolean) => {
  const k = `cos.${slot}.${id}`; if (!spriteDef(k)) return false; drawSprite(c, k, x, y, { w, h, flip }); return true;
};
function circle(c: Ctx, x: number, y: number, r: number, fill: string, stroke?: string, lw = 3) {
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = fill; c.fill(); if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
}
/** Govde ustu katmanlar (desen + pantolon): yuz katmanindan once. */
export function drawCosBody(c: Ctx, x: number, y: number, s: number, cos: Cos, flip: boolean) {
  const cy = y - 75 * s, R = 50 * s;
  const skin = COS_ITEMS.skin[cos.skin], pants = COS_ITEMS.pants[cos.pants];
  if (skin !== 'plain' && !art(c, 'skin', skin, x, y, 128 * s, 160 * s, flip)) {
    c.save(); c.beginPath(); c.arc(x, cy, R, 0, Math.PI * 2); c.clip();
    if (skin === 'spots') for (const [dx, dy, r] of [[-22, -18, 9], [18, -26, 7], [26, 10, 10], [-14, 22, 8], [4, 34, 6]]) circle(c, x + dx * s, cy + dy * s, r * s, '#ffffffaa');
    if (skin === 'stripes') { c.fillStyle = '#0000002e'; for (let i = -3; i <= 3; i++) c.fillRect(x + i * 18 * s - 5 * s, cy - R, 10 * s, R * 2); }
    if (skin === 'shiny') { const g = c.createRadialGradient(x - 18 * s, cy - 20 * s, 2, x, cy, R); g.addColorStop(0, '#ffffffd0'); g.addColorStop(0.35, '#fff3a040'); g.addColorStop(1, '#0000'); c.fillStyle = g; c.fillRect(x - R, cy - R, R * 2, R * 2); }
    c.restore();
  }
  if (pants !== 'none' && !art(c, 'pants', pants, x, y, 128 * s, 160 * s, flip)) {
    c.save(); c.beginPath(); c.arc(x, cy, R + 1, 0, Math.PI * 2); c.clip();
    const col = pants === 'jeans' ? '#3d6fb6' : pants === 'shorts' ? '#c0392b' : '#5b7f3a';
    c.fillStyle = col; c.fillRect(x - R, cy + 18 * s, R * 2, R);
    if (pants === 'overalls') { c.fillRect(x - 24 * s, cy - 6 * s, 48 * s, 30 * s); circle(c, x - 16 * s, cy + 2 * s, 4 * s, '#f1c40f'); circle(c, x + 16 * s, cy + 2 * s, 4 * s, '#f1c40f'); }
    if (pants === 'jeans') { c.strokeStyle = '#ffffff55'; c.lineWidth = 2 * s; c.beginPath(); c.moveTo(x, cy + 22 * s); c.lineTo(x, cy + R); c.stroke(); }
    c.restore();
  }
}
/** Yuz ustu katmanlar (gozluk, sapka) ve evcil hayvan: yuz katmanindan sonra. */
export function drawCosTop(c: Ctx, x: number, y: number, s: number, cos: Cos, flip: boolean, t = 0) {
  const cy = y - 75 * s, f = flip ? -1 : 1;
  const gl = COS_ITEMS.glasses[cos.glasses], hat = COS_ITEMS.hat[cos.hat], pet = COS_ITEMS.pet[cos.pet];
  if (gl !== 'none' && !art(c, 'glasses', gl, x, y, 128 * s, 160 * s, flip)) {
    const ey = cy - 6 * s;
    if (gl === 'round') { c.strokeStyle = '#2b1d0e'; c.lineWidth = 4 * s; for (const dx of [-17, 17]) { c.beginPath(); c.arc(x + dx * s, ey, 12 * s, 0, Math.PI * 2); c.stroke(); } c.beginPath(); c.moveTo(x - 5 * s, ey); c.lineTo(x + 5 * s, ey); c.stroke(); }
    if (gl === 'shades') { c.fillStyle = '#111'; c.beginPath(); c.roundRect(x - 34 * s, ey - 10 * s, 30 * s, 18 * s, 6 * s); c.roundRect(x + 4 * s, ey - 10 * s, 30 * s, 18 * s, 6 * s); c.fill(); c.fillRect(x - 6 * s, ey - 6 * s, 12 * s, 4 * s); }
    if (gl === 'star') for (const dx of [-17, 17]) { c.fillStyle = '#ff5fa2'; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = (i % 2 ? 6 : 14) * s; c.lineTo(x + dx * s + Math.cos(a) * r, ey + Math.sin(a) * r); } c.closePath(); c.fill(); }
  }
  if (hat !== 'none' && !art(c, 'hat', hat, x, y, 128 * s, 160 * s, flip)) {
    const hy = cy - 44 * s;
    if (hat === 'tophat') { c.fillStyle = '#151515'; c.fillRect(x - 36 * s, hy, 72 * s, 9 * s); c.fillRect(x - 22 * s, hy - 40 * s, 44 * s, 42 * s); c.fillStyle = '#c0392b'; c.fillRect(x - 22 * s, hy - 10 * s, 44 * s, 8 * s); }
    if (hat === 'straw') { c.fillStyle = '#e8c35a'; c.beginPath(); c.ellipse(x, hy + 4 * s, 48 * s, 11 * s, 0, 0, Math.PI * 2); c.fill(); c.beginPath(); c.ellipse(x, hy - 6 * s, 24 * s, 18 * s, 0, Math.PI, 0); c.fill(); c.fillStyle = '#b5651d'; c.fillRect(x - 24 * s, hy - 4 * s, 48 * s, 6 * s); }
    if (hat === 'cap') { c.fillStyle = '#2f80ed'; c.beginPath(); c.ellipse(x, hy + 2 * s, 30 * s, 22 * s, 0, Math.PI, 0); c.fill(); c.fillRect(x + (f > 0 ? 0 : -44 * s), hy, 44 * s, 7 * s); }
    if (hat === 'crown') { c.fillStyle = '#f5c518'; c.strokeStyle = '#a07800'; c.lineWidth = 2 * s; c.beginPath(); c.moveTo(x - 26 * s, hy + 6 * s); for (const [dx, dy] of [[-26, -18], [-13, -4], [0, -24], [13, -4], [26, -18], [26, 6]]) c.lineTo(x + dx * s, hy + dy * s); c.closePath(); c.fill(); c.stroke(); circle(c, x, hy - 2 * s, 4 * s, '#e74c3c'); }
  }
  if (pet !== 'none') {
    const px = x - f * 70 * s, py = y - 4 * s + Math.sin(t / 220) * 3 * s;
    if (!art(c, 'pet', pet, px, py, 48 * s, 48 * s, flip)) {
      if (pet === 'chick') { circle(c, px, py - 16 * s, 15 * s, '#ffd93b', '#a07800', 2 * s); circle(c, px + f * 5 * s, py - 20 * s, 2.5 * s, '#111'); c.fillStyle = '#ff8c1a'; c.beginPath(); c.moveTo(px + f * 13 * s, py - 18 * s); c.lineTo(px + f * 21 * s, py - 15 * s); c.lineTo(px + f * 13 * s, py - 12 * s); c.fill(); }
      if (pet === 'egg') { c.fillStyle = '#fff6e0'; c.strokeStyle = '#b9a27a'; c.lineWidth = 2 * s; c.beginPath(); c.ellipse(px, py - 16 * s, 12 * s, 16 * s, 0, 0, Math.PI * 2); c.fill(); c.stroke(); }
      if (pet === 'worm') { c.strokeStyle = '#e88aa8'; c.lineWidth = 8 * s; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i <= 6; i++) c.lineTo(px - 18 * s + i * 6 * s, py - 8 * s + Math.sin(i + t / 150) * 4 * s); c.stroke(); circle(c, px + 18 * s, py - 8 * s, 2 * s, '#111'); }
    }
  }
}
/** Isimlik (nameplate): isim yazisinin arka plani. v0.0.5: veriden (characters.json plates / overlays), herhangi bir isimlik slotu. */
export function drawPlate(c: Ctx, cx: number, cy: number, w: number, h: number, cos: Cos | undefined) {
  const np = nameplateOf(cos); if (!np || np.id === 'plain' || np.id === 'none') return;
  const pi = plateImage(np.id, np.slot); if (pi) { c.drawImage(pi, cx - w / 2 - 12, cy - h / 2 - 8, w + 24, h + 16); return; }
  const id = np.id, fill = id === 'wood' ? '#8a5a2b' : id === 'gold' ? '#d4a017' : '#1c2a4a', edge = id === 'wood' ? '#4e2f12' : id === 'gold' ? '#7a5a00' : '#7fa7ff';
  c.save(); c.fillStyle = fill; c.strokeStyle = edge; c.lineWidth = 3; c.beginPath(); c.roundRect(cx - w / 2, cy - h / 2, w, h, h / 3); c.fill(); c.stroke(); c.restore();
}
/** Isimlik yazi rengi: katalog esyasinin textColor'u, yoksa characters.json plates[..].textColor, yoksa koyu isimlikler icin acik renk. */
const DARK_PLATES: Record<string, string> = { night: '#fff4d6', barn: '#fff4d6' };
export function plateTextColor(cos: Cos | undefined, fallback = '#fff'): string {
  const np = nameplateOf(cos); if (!np) return fallback;
  const it = CATALOG.items.find(i => i.id === `${np.slot}.${np.id}`);
  return it?.textColor ?? plateMeta(np.id)?.textColor ?? DARK_PLATES[np.id] ?? fallback;
}
/** Seviye rozeti (isimligin sagi): catalog.levelBadges kademesi (25 seviyede bir: tahta, bronz, gumus, altin, kraliyet); ortasi bos,
 *  sayi kodda cizilir. Gorsel yoksa cizilmis yer tutucu. */
const badgeImgs = new Map<string, HTMLImageElement>();
const tierOf = (lvl: number) => (CATALOG.levelBadges?.tiers ?? []).find(t => lvl >= t.minLevel && (t.maxLevel == null || lvl <= t.maxLevel));
export function drawLevelBadge(c: Ctx, x: number, y: number, lvl: number, size: number) {
  const tier = tierOf(lvl), src = tier?.file ?? CATALOG.levelBadge; const r = size / 2;
  let bi: HTMLImageElement | undefined;
  if (src) { bi = badgeImgs.get(src); if (!bi) { const f = size <= 64 ? src.replace(/\.png$/, '-64.png') : src.replace(/\.png$/, '-128.png'); bi = loadImg(badgeImgs, f.startsWith('/') ? f : '/art/market/' + f); } }
  c.save();
  if (bi?.complete && bi.naturalWidth) c.drawImage(bi, x - r, y - r, size, size);
  else {
    c.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.closePath();
    c.fillStyle = lvl >= 50 ? '#c9a227' : lvl >= 25 ? '#9fb3c8' : '#c7832f'; c.fill(); c.lineWidth = Math.max(2, size / 14); c.strokeStyle = '#3a2410'; c.stroke();
  }
  const royal = tier?.id === 'royal';
  c.fillStyle = royal ? '#fff4d6' : '#3a2410'; c.strokeStyle = royal ? '#3a2410' : '#fff4d6'; c.lineWidth = Math.max(2, size / 14); c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `900 ${Math.round(size * (lvl >= 100 ? 0.36 : 0.44))}px "Baloo 2", system-ui, sans-serif`;
  c.strokeText(String(lvl), x, y + size * 0.03); c.fillText(String(lvl), x, y + size * 0.03); c.restore();
}
