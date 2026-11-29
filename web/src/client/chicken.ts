// Crime and Cage karakteri (Zeyd'in tasarimi, main-menu-lobby.jpg): yuvarlak, tombul, tuylu tavuk / horoz / civciv.
// Tamamen prosedurel Canvas cizimi: her olcekte keskin, her oyuncu rengine boyanir. (x,y) = ayak hizasi.
// Govde merkezi ~ (x, y-74s), yaricap ~52s: kostumler (cosmetics.ts) bu govdeye gore yerlesir.
import { COLORS } from '../shared/constants.js';
import { shade } from './procart.js';
import { drawCosBody, drawCosTop } from './cosmetics.js';
import type { Cos } from '../shared/cosmetics.js';
type Ctx = CanvasRenderingContext2D;
export type ChickKind = 'hen' | 'rooster' | 'chick';

const BEAK = '#f7a21b', BEAK_D = '#b9650b', FOOT = '#f59a1b', FOOT_D = '#b8600c', COMB = '#e5322b', COMB_D = '#9e1b16';
const BODY_Y = -74, RX = 54, RY = 52;
const patternOf = (hex: string) => (COLORS as readonly { hex: string; pattern?: string }[]).find(c => c.hex === hex)?.pattern;

/** Tuylu govde yolu: elips etrafinda kucuk kabarciklar (alt ve yanlarda daha belirgin). */
function fluffPath(c: Ctx, cx: number, cy: number, rx: number, ry: number, n = 26) {
  c.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = -Math.PI / 2 + (i / n) * Math.PI * 2, am = a - Math.PI / n;
    const px = cx + Math.cos(a) * rx, py = cy + Math.sin(a) * ry;
    if (i === 0) { c.moveTo(px, py); continue; }
    const lower = Math.sin(am) > -0.55, k = lower ? 1.09 : 1.03;
    c.quadraticCurveTo(cx + Math.cos(am) * rx * k, cy + Math.sin(am) * ry * k, px, py);
  }
  c.closePath();
}

function bodyFill(c: Ctx, hex: string, cy: number) {
  const pat = patternOf(hex);
  if (pat === 'rainbow') {
    const g = c.createLinearGradient(0, cy - RY, 0, cy + RY);
    ['#e8463c', '#f39c12', '#f5d400', '#2ecc71', '#3498db', '#9b59b6'].forEach((col, i) => g.addColorStop(i / 5, col));
    return g;
  }
  const g = c.createRadialGradient(-16, cy - 22, 6, 0, cy, RX * 1.15);
  g.addColorStop(0, shade(hex, pat === 'chrome' ? 0.7 : 0.32)); g.addColorStop(0.6, hex); g.addColorStop(1, shade(hex, -0.22));
  return g;
}

function foot(c: Ctx, x: number, lift: number) {
  const y = -lift;
  c.lineCap = 'round'; c.lineJoin = 'round';
  c.strokeStyle = FOOT_D; c.lineWidth = 11;
  c.beginPath(); c.moveTo(x, y - 14); c.lineTo(x, y - 3); c.moveTo(x, y - 3); c.lineTo(x - 11, y + 2); c.moveTo(x, y - 3); c.lineTo(x, y + 4); c.moveTo(x, y - 3); c.lineTo(x + 11, y + 2); c.stroke();
  c.strokeStyle = FOOT; c.lineWidth = 6.5; c.stroke();
}

function wing(c: Ctx, side: number, hex: string, flap: number) {
  c.save(); c.translate(side * 47, BODY_Y + 8); c.rotate(side * (0.32 + flap));
  fluffPath(c, 0, 0, 15, 25, 12);
  c.fillStyle = shade(hex, -0.12); c.fill(); c.strokeStyle = shade(hex, -0.5); c.lineWidth = 3; c.stroke();
  c.strokeStyle = shade(hex, -0.3); c.lineWidth = 2; c.beginPath(); c.arc(0, 8, 8, 0.2, Math.PI - 0.2); c.stroke();
  c.restore();
}

function tail(c: Ctx, f: number, hex: string, kind: ChickKind) {
  const n = kind === 'rooster' ? 3 : 2, L = kind === 'rooster' ? 34 : 20;
  for (let i = 0; i < n; i++) {
    const a = -0.9 + i * 0.45;
    c.save(); c.translate(-f * 44, BODY_Y - 14); c.rotate(-f * a); c.scale(-f, 1);
    c.beginPath(); c.ellipse(L * 0.55, 0, L * 0.6, 9, 0, 0, Math.PI * 2);
    c.fillStyle = i === 1 && kind === 'rooster' ? shade(hex, -0.3) : shade(hex, -0.12); c.fill();
    c.strokeStyle = shade(hex, -0.5); c.lineWidth = 3; c.stroke(); c.restore();
  }
}

function comb(c: Ctx, fx: number, top: number) {
  c.fillStyle = COMB; c.strokeStyle = COMB_D; c.lineWidth = 3;
  c.beginPath(); c.arc(fx - 11, top + 4, 9, 0, Math.PI * 2); c.arc(fx + 1, top - 3, 11, 0, Math.PI * 2); c.arc(fx + 12, top + 5, 8.5, 0, Math.PI * 2);
  c.stroke(); c.fill();
}

function face(c: Ctx, fx: number, hex: string, kind: ChickKind) {
  const ey = BODY_Y - 10;
  for (const dx of [-17, 17]) {
    c.fillStyle = '#111'; c.beginPath(); c.ellipse(fx + dx, ey, 7.5, 9.5, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(fx + dx + 2.2, ey - 3.4, 2.8, 0, Math.PI * 2); c.fill();
  }
  if (kind === 'rooster') {
    c.strokeStyle = shade(hex, -0.65); c.lineWidth = 5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(fx - 28, ey - 19); c.lineTo(fx - 9, ey - 12); c.moveTo(fx + 28, ey - 19); c.lineTo(fx + 9, ey - 12); c.stroke();
  }
  const by = BODY_Y + 2;
  c.fillStyle = BEAK; c.strokeStyle = BEAK_D; c.lineWidth = 2.5; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(fx - 10, by - 6); c.quadraticCurveTo(fx, by - 11, fx + 10, by - 6); c.lineTo(fx, by + 8); c.closePath(); c.fill(); c.stroke();
  c.strokeStyle = BEAK_D; c.lineWidth = 1.5; c.beginPath(); c.moveTo(fx - 8, by - 4); c.lineTo(fx + 8, by - 4); c.stroke();
}

function chestFluff(c: Ctx, hex: string) {
  c.strokeStyle = shade(hex, -0.2); c.lineWidth = 2.2; c.lineCap = 'round';
  for (const [dx, dy] of [[-12, 20], [0, 26], [12, 20], [-6, 34], [6, 34]]) { c.beginPath(); c.arc(dx, BODY_Y + dy, 6, 0.25, Math.PI - 0.25); c.stroke(); }
}

function cowSpots(c: Ctx) {
  c.save(); fluffPath(c, 0, BODY_Y, RX, RY); c.clip(); c.fillStyle = '#222';
  for (const [dx, dy, r] of [[-28, -20, 12], [24, 8, 14], [-10, 30, 9], [30, -30, 8]]) { c.beginPath(); c.ellipse(dx, BODY_Y + dy, r, r * 0.8, 0.4, 0, Math.PI * 2); c.fill(); }
  c.restore();
}

/** Karakter cizimi. kind: hen (varsayilan), rooster (kizgin kaslar + buyuk kuyruk), chick (kucuk, ibiksiz tutam). */
export function drawChicken(c: Ctx, x: number, y: number, hex: string, facing: number, walk: number, s = 1, ghost = false, cos?: Cos, kind: ChickKind = 'hen') {
  const ks = kind === 'chick' ? 0.74 : 1, S = s * ks, f = facing < 0 ? -1 : 1, fx = f * 3;
  const sw = Math.sin(walk), moving = walk !== 0;
  const bob = moving ? Math.abs(sw) * 5 : 0;
  const by = ghost ? y - (18 + Math.sin(performance.now() / 380 + x * 0.01) * 9) * s : y;
  const top = BODY_Y - RY - 8;
  // govde koordinatlarina gec (ayak hizasi = 0, olcek S, yurume ziplamasi + esneme)
  const enter = () => {
    c.save(); c.translate(x, by); c.scale(S, S); c.translate(0, -bob);
    if (moving) { const q = 1 + Math.abs(sw) * 0.03; c.translate(0, BODY_Y); c.scale(1 / q, q); c.translate(0, -BODY_Y); }
  };
  c.save();
  if (ghost) c.globalAlpha *= 0.5;
  else {
    c.save(); c.translate(x, y); c.scale(S, S);
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.ellipse(0, 0, 42, 10, 0, 0, Math.PI * 2); c.fill();
    foot(c, -17, moving ? Math.max(0, sw) * 8 : 0); foot(c, 17, moving ? Math.max(0, -sw) * 8 : 0);
    c.restore();
  }
  enter();
  if (ghost) { c.shadowColor = '#bfe8ff'; c.shadowBlur = 24 * S; }
  tail(c, f, hex, kind);
  wing(c, -1, hex, moving ? sw * 0.18 : 0); wing(c, 1, hex, moving ? -sw * 0.18 : 0);
  fluffPath(c, 0, BODY_Y, RX, RY);
  c.fillStyle = bodyFill(c, hex, BODY_Y); c.fill();
  c.lineWidth = 3.5; c.strokeStyle = shade(hex, -0.55); c.stroke();
  c.shadowBlur = 0;
  if (patternOf(hex) === 'cow') cowSpots(c);
  chestFluff(c, hex);
  c.restore();
  // kostum govde katmani (desen, pantolon) yuzun altinda kalir
  if (cos && !ghost) drawCosBody(c, x, by - bob * S, S, cos, f < 0);
  enter();
  if (kind === 'chick') { c.strokeStyle = shade(hex, -0.4); c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); for (const a of [-0.4, 0, 0.4]) { c.moveTo(fx, top + 10); c.lineTo(fx + Math.sin(a) * 14, top - 4); } c.stroke(); }
  else comb(c, fx, top);
  face(c, fx, hex, kind);
  if (ghost) { c.strokeStyle = '#ffe9a8'; c.lineWidth = 5; c.beginPath(); c.ellipse(0, top - 16, 24, 7, 0, 0, Math.PI * 2); c.stroke(); }
  c.restore();
  if (cos && !ghost) drawCosTop(c, x, by - bob * S, S, cos, f < 0, performance.now());
  c.restore();
}
