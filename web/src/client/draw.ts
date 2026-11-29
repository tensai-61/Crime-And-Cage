// Tum cizimler bize ait: prosedurel robot karakter, ust-goru gemi, HUD ikonlari.
import { MapDef, Room } from '../shared/map.js';
import { drawSprite, spriteDef, floorPattern } from './art.js';
import { rr } from './procart.js';
import { drawCosBody, drawCosTop } from './cosmetics.js';
import type { Cos } from '../shared/cosmetics.js';
export { rr };

export const W = 1920, H = 1080;
type Ctx = CanvasRenderingContext2D;


/** Robot karakter: arka (tekerlek) + renk maskesi (govde) + on (yuz/anten) katmanlari. (x,y) = ayak hizasi. */
export function drawBot(c: Ctx, x: number, y: number, hex: string, facing: number, walk: number, s = 1, ghost = false, cos?: Cos) {
  c.save();
  if (ghost) c.globalAlpha *= 0.5;
  const bob = Math.abs(Math.sin(walk)) * 4 * s, fl = facing < 0;
  const frame = walk === 0 ? 'idle' : Math.sin(walk) > 0 ? 'walk1' : 'walk2';
  const d = spriteDef('orbi.mask')!, W2 = d.w * s, H2 = d.h * s;
  if (ghost) {
    // hayalet: tekerleksiz suzulur, hafif mavi parilti ve hale
    const fy = y - (18 + Math.sin(performance.now() / 380 + x * 0.01) * 9) * s;
    c.shadowColor = '#bfe8ff'; c.shadowBlur = 24 * s;
    drawSprite(c, 'orbi.mask', x, fy, { w: W2, h: H2, flip: fl, tint: hex });
    drawSprite(c, 'orbi.front', x, fy, { w: W2, h: H2, flip: fl });
    c.shadowBlur = 0; c.strokeStyle = '#ffe9a8'; c.lineWidth = 5 * s;
    c.beginPath(); c.ellipse(x, fy - H2 * 0.92, W2 * 0.22, W2 * 0.07, 0, 0, Math.PI * 2); c.stroke();
    c.restore(); return;
  }
  drawSprite(c, `orbi.back.${frame}`, x, y, { w: W2, h: H2, flip: fl });
  drawSprite(c, 'orbi.mask', x, y - bob, { w: W2, h: H2, flip: fl, tint: hex });
  if (cos) drawCosBody(c, x, y - bob, s, cos, fl);
  drawSprite(c, 'orbi.front', x, y - bob, { w: W2, h: H2, flip: fl });
  if (cos) drawCosTop(c, x, y - bob, s, cos, fl, performance.now());
  c.restore();
}

const WALL = 46;
/** Harita: once duvar (genisletilmis), sonra zemin, desen, esyalar, etiketler. */
export function drawMap(c: Ctx, m: MapDef, view: { x0: number; y0: number; x1: number; y1: number }, labels = true) {
  const all = [...m.rooms, ...m.corridors];
  const vis = (r: { x0: number; y0: number; x1: number; y1: number }) => r.x1 + WALL > view.x0 && r.x0 - WALL < view.x1 && r.y1 + WALL > view.y0 && r.y0 - WALL < view.y1;
  // Arka plan gorseli (manifest, ornek: map.farm) varsa oda zemini yerine o cizilir.
  if (m.bg && spriteDef(m.bg)) { const B = m.bounds; c.fillStyle = '#1a1410'; c.fillRect(B.x0 - 2000, B.y0 - 2000, B.x1 - B.x0 + 4000, B.y1 - B.y0 + 4000); drawSprite(c, m.bg, B.x0, B.y0, { w: B.x1 - B.x0, h: B.y1 - B.y0 }); return; }
  c.fillStyle = '#9aa7ba';
  for (const r of all) if (vis(r)) c.fillRect(r.x0 - WALL, r.y0 - WALL, r.x1 - r.x0 + WALL * 2, r.y1 - r.y0 + WALL * 2);
  c.fillStyle = '#566173';
  for (const r of all) if (vis(r)) c.fillRect(r.x0 - WALL + 12, r.y0 - WALL + 12, r.x1 - r.x0 + WALL * 2 - 24, r.y1 - r.y0 + WALL * 2 - 24);
  c.fillStyle = '#3d4655';
  for (const r of m.corridors) if (vis(r)) c.fillRect(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0);
  for (const r of m.rooms) if (vis(r)) floor(c, r);
  // koridor zemini oda kapisi uzerinde kalsin diye kenar seritleri
  c.strokeStyle = '#ffd34d33'; c.lineWidth = 6;
  for (const r of m.corridors) if (vis(r)) { c.strokeRect(r.x0 + 20, r.y0 + 20, r.x1 - r.x0 - 40, r.y1 - r.y0 - 40); }
  for (const p of m.props) if (p.x + p.w > view.x0 && p.x - p.w < view.x1 && p.y + p.h > view.y0 && p.y - p.h < view.y1) drawSprite(c, p.s, p.x, p.y, { w: p.w, h: p.h, tint: p.tint });
  if (labels && m.labels) {
    c.font = '700 64px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const r of m.rooms) if (vis(r) && r.label) {
      c.fillStyle = '#ffffff30'; c.fillText(r.label.toUpperCase(), (r.x0 + r.x1) / 2, r.y0 + 90);
    }
  }
}

function floor(c: Ctx, r: Room) {
  c.fillStyle = r.floor; c.fillRect(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0);
  const p = floorPattern(c);
  if (p) { c.fillStyle = p; c.fillRect(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0); return; }
  c.strokeStyle = 'rgba(255,255,255,0.05)'; c.lineWidth = 3; c.beginPath();
  for (let x = Math.ceil(r.x0 / 150) * 150; x < r.x1; x += 150) { c.moveTo(x, r.y0); c.lineTo(x, r.y1); }
  for (let y = Math.ceil(r.y0 / 150) * 150; y < r.y1; y += 150) { c.moveTo(r.x0, y); c.lineTo(r.x1, y); }
  c.stroke();
}

/** HUD dugmesi: kendi vektor ikonlarimiz. */
export function drawButton(c: Ctx, b: { x: number; y: number; w: number; h: number }, icon: string, label: string, enabled: boolean, accent = '#e8eef7') {
  c.save();
  c.globalAlpha = enabled ? 1 : 0.38;
  c.fillStyle = '#0b0f1acc'; rr(c, b.x, b.y, b.w, b.h, 26); c.fill();
  c.strokeStyle = accent; c.lineWidth = 6; c.stroke();
  const cx = b.x + b.w / 2, cy = b.y + b.h * 0.42, sz = b.w * 0.667;
  drawSprite(c, `icon.${icon}`, cx, cy, { w: sz, h: sz, tint: accent });
  c.fillStyle = accent;
  if (label) {
    c.font = `800 ${Math.round(b.h * 0.15)}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(label, cx, b.y + b.h * 0.84);
  }
  c.restore();
}

export function text(c: Ctx, s: string, x: number, y: number, size: number, color = '#fff', align: CanvasTextAlign = 'center', weight = 700) {
  c.font = `${weight} ${size}px system-ui, sans-serif`; c.textAlign = align; c.textBaseline = 'middle';
  c.lineWidth = Math.max(3, size / 8); c.strokeStyle = '#000a'; c.strokeText(s, x, y);
  c.fillStyle = color; c.fillText(s, x, y);
}
