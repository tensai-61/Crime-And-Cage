// Tum cizimler bize ait: prosedurel robot karakter, ust-goru gemi, HUD ikonlari.
import { MapDef, Room, CAF_TABLE, CAF_SIDE_TABLES, LOBBY_LAPTOP } from '../shared/map.js';

export const W = 1920, H = 1080;
type Ctx = CanvasRenderingContext2D;

export function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f)));
  return `rgb(${ch(n >> 16)},${ch((n >> 8) & 255)},${ch(n & 255)})`;
}

/** "Orbi": yuvarlak govdeli, anten + ekran yuzlu kucuk robot. (x,y) = ayak hizasi. */
export function drawBot(c: Ctx, x: number, y: number, hex: string, facing: number, walk: number, s = 1, ghost = false) {
  c.save();
  c.translate(x, y); c.scale(s * (facing < 0 ? -1 : 1), s);
  if (ghost) c.globalAlpha = 0.5;
  const bob = Math.abs(Math.sin(walk)) * 4;
  // golge
  c.fillStyle = 'rgba(0,0,0,0.28)'; c.beginPath(); c.ellipse(0, 0, 34, 10, 0, 0, Math.PI * 2); c.fill();
  // tekerlek-ayaklar
  const lf = Math.sin(walk) * 7;
  c.fillStyle = '#2a2f3a';
  rr(c, -30 + lf, -16, 24, 16, 7); c.fill();
  rr(c, 6 - lf, -16, 24, 16, 7); c.fill();
  c.translate(0, -bob);
  // anten
  c.strokeStyle = '#8e99ab'; c.lineWidth = 5; c.beginPath(); c.moveTo(4, -86); c.quadraticCurveTo(10, -104, 2, -114); c.stroke();
  c.fillStyle = '#ffd34d'; c.beginPath(); c.arc(2, -117, 8, 0, Math.PI * 2); c.fill();
  // yan civatalar
  c.fillStyle = shade(hex, -0.45);
  c.beginPath(); c.arc(-44, -50, 9, 0, Math.PI * 2); c.arc(44, -50, 9, 0, Math.PI * 2); c.fill();
  // govde (renkli kure)
  const g = c.createRadialGradient(-12, -66, 6, 0, -50, 50);
  g.addColorStop(0, shade(hex, 0.35)); g.addColorStop(0.65, hex); g.addColorStop(1, shade(hex, -0.4));
  c.fillStyle = g; c.strokeStyle = '#0b0f1a'; c.lineWidth = 5;
  c.beginPath(); c.arc(0, -50, 42, 0, Math.PI * 2); c.fill(); c.stroke();
  // gobek seridi
  c.strokeStyle = shade(hex, -0.3); c.lineWidth = 4; c.beginPath(); c.arc(0, -50, 42, 0.35 * Math.PI, 0.65 * Math.PI); c.stroke();
  // yuz ekrani + iki goz (yuruyunce yone kayar)
  c.fillStyle = '#14202e'; rr(c, -24, -74, 48, 30, 13); c.fill();
  c.fillStyle = '#6ff7ff';
  const ex = 5;
  c.beginPath(); c.arc(-9 + ex, -59, 5, 0, Math.PI * 2); c.arc(9 + ex, -59, 5, 0, Math.PI * 2); c.fill();
  c.restore();
}

export function rr(c: Ctx, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}

const WALL = 46;
/** Harita: once duvar (genisletilmis), sonra zemin, desen, esyalar, etiketler. */
export function drawMap(c: Ctx, m: MapDef, view: { x0: number; y0: number; x1: number; y1: number }, labels = true) {
  const all = [...m.rooms, ...m.corridors];
  const vis = (r: { x0: number; y0: number; x1: number; y1: number }) => r.x1 + WALL > view.x0 && r.x0 - WALL < view.x1 && r.y1 + WALL > view.y0 && r.y0 - WALL < view.y1;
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
  if (m.id === 'skeld') props(c);
  else lobbyProps(c);
  if (labels) {
    c.font = '700 64px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const r of m.rooms) if (vis(r) && r.label) {
      c.fillStyle = '#ffffff30'; c.fillText(r.label.toUpperCase(), (r.x0 + r.x1) / 2, r.y0 + 90);
    }
  }
}

function floor(c: Ctx, r: Room) {
  c.fillStyle = r.floor; c.fillRect(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0);
  c.strokeStyle = 'rgba(255,255,255,0.05)'; c.lineWidth = 3; c.beginPath();
  for (let x = Math.ceil(r.x0 / 150) * 150; x < r.x1; x += 150) { c.moveTo(x, r.y0); c.lineTo(x, r.y1); }
  for (let y = Math.ceil(r.y0 / 150) * 150; y < r.y1; y += 150) { c.moveTo(r.x0, y); c.lineTo(r.x1, y); }
  c.stroke();
}

const VENTS: [number, number][] = [[-3300, -1700], [-4600, -900], [-4600, 500], [-3300, 1900], [-1700, -600], [-2300, 300], [-1800, 800],
  [900, -2900], [1700, 500], [0, 300], [2900, -2600], [4300, -800], [4600, 200], [2800, 1900]];
const CONSOLES: [number, number, number, number][] = [ // x, y, w, h (gorev konsollari, Faz 2'de islevlenecek)
  [-1100, -3150, 160, 60], [2500, -2950, 220, 70], [2300, -1050, 160, 60], [4950, -500, 100, 300], [2800, 2180, 220, 60],
  [1300, 3040, 240, 50], [-650, 2330, 200, 60], [1500, 200, 220, 140], [-2050, 600, 70, 220], [-3900, 1700, 70, 200],
  [-2650, -200, 60, 220], [-5200, -400, 60, 420], [-3900, -2300, 70, 200], [-2300, -900, 160, 160],
];
function props(c: Ctx) {
  // kafeterya masalari: ortadaki acil durum masasi + 4 yan masa
  const T = CAF_TABLE;
  for (const t of CAF_SIDE_TABLES) table(c, t.x, t.y, t.r);
  table(c, T.x, T.y, T.r);
  c.fillStyle = '#d33'; c.beginPath(); c.arc(T.x, T.y, 46, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#fff8'; c.lineWidth = 8; c.stroke();
  for (const [x, y] of VENTS) {
    c.fillStyle = '#2b313b'; rr(c, x - 50, y - 34, 100, 68, 10); c.fill();
    c.strokeStyle = '#6f7a8c'; c.lineWidth = 6; c.beginPath();
    for (let i = -30; i <= 30; i += 15) { c.moveTo(x + i, y - 24); c.lineTo(x + i, y + 24); }
    c.stroke();
  }
  for (const [x, y, w, h] of CONSOLES) {
    c.fillStyle = '#2c3646'; rr(c, x, y, w, h, 12); c.fill();
    c.fillStyle = '#55d6ff55'; rr(c, x + 10, y + 10, w - 20, h - 20, 8); c.fill();
  }
  // reaktor cekirdegi, motorlar
  ring(c, -4900, -200, 170, '#8f6dd6'); ring(c, -3350, -2050, 150, '#d6866d'); ring(c, -3350, 1600, 150, '#d6866d');
  ring(c, 4550, -300, 120, '#6dbad6');
  // depo kasalari
  c.fillStyle = '#7d7056'; for (const [x, y] of [[-500, 900], [300, 1100], [-300, 1800], [400, 2000]]) { rr(c, x, y, 180, 150, 14); c.fill(); }
}
function table(c: Ctx, x: number, y: number, r: number) {
  c.fillStyle = '#00000033'; c.beginPath(); c.arc(x + 10, y + 16, r, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#8b96a8'; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#a9b3c3'; c.beginPath(); c.arc(x, y, r * 0.8, 0, Math.PI * 2); c.fill();
}
function ring(c: Ctx, x: number, y: number, r: number, col: string) {
  c.fillStyle = '#262c36'; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.strokeStyle = col; c.lineWidth = 18; c.beginPath(); c.arc(x, y, r * 0.65, 0, Math.PI * 2); c.stroke();
}
function lobbyProps(c: Ctx) {
  const L = LOBBY_LAPTOP;
  c.fillStyle = '#2c3646'; rr(c, L.x - 80, L.y - 60, 160, 120, 16); c.fill();
  c.fillStyle = '#55d6ff88'; rr(c, L.x - 56, L.y - 44, 112, 64, 8); c.fill();
  c.fillStyle = '#ffffff22';
  for (let i = 0; i < 5; i++) { rr(c, -720 + i * 300, -440, 180, 40, 12); c.fill(); }
}

/** HUD dugmesi: kendi vektor ikonlarimiz. */
export function drawButton(c: Ctx, b: { x: number; y: number; w: number; h: number }, icon: string, label: string, enabled: boolean, accent = '#e8eef7') {
  c.save();
  c.globalAlpha = enabled ? 1 : 0.38;
  c.fillStyle = '#0b0f1acc'; rr(c, b.x, b.y, b.w, b.h, 26); c.fill();
  c.strokeStyle = accent; c.lineWidth = 6; c.stroke();
  const cx = b.x + b.w / 2, cy = b.y + b.h * 0.42, s = b.w * 0.26;
  c.strokeStyle = accent; c.fillStyle = accent; c.lineWidth = 10; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath();
  switch (icon) {
    case 'use': c.arc(cx, cy, s, 0, Math.PI * 2); c.moveTo(cx - s * 0.4, cy); c.lineTo(cx + s * 0.4, cy); c.moveTo(cx, cy - s * 0.4); c.lineTo(cx, cy + s * 0.4); break;
    case 'report': c.moveTo(cx - s, cy - s * 0.3); c.lineTo(cx + s * 0.6, cy - s); c.lineTo(cx + s * 0.6, cy + s); c.lineTo(cx - s, cy + s * 0.3); c.closePath(); break;
    case 'kill': c.moveTo(cx - s, cy - s); c.lineTo(cx + s, cy + s); c.moveTo(cx + s, cy - s); c.lineTo(cx - s, cy + s); break;
    case 'sabotage': c.moveTo(cx + s * 0.3, cy - s); c.lineTo(cx - s * 0.5, cy + s * 0.1); c.lineTo(cx + s * 0.2, cy + s * 0.1); c.lineTo(cx - s * 0.3, cy + s); break;
    case 'vent': c.rect(cx - s, cy - s * 0.7, s * 2, s * 1.4); for (let i = -1; i <= 1; i++) { c.moveTo(cx + i * s * 0.5, cy - s * 0.5); c.lineTo(cx + i * s * 0.5, cy + s * 0.5); } break;
    case 'custom': c.arc(cx, cy - s * 0.2, s * 0.55, 0, Math.PI * 2); c.moveTo(cx - s, cy + s); c.quadraticCurveTo(cx, cy, cx + s, cy + s); break;
    case 'start': c.moveTo(cx - s * 0.6, cy - s); c.lineTo(cx + s, cy); c.lineTo(cx - s * 0.6, cy + s); c.closePath(); c.fill(); break;
    case 'map': c.moveTo(cx - s, cy - s * 0.7); c.lineTo(cx - s * 0.3, cy - s); c.lineTo(cx + s * 0.3, cy - s * 0.7); c.lineTo(cx + s, cy - s); c.lineTo(cx + s, cy + s * 0.7);
      c.lineTo(cx + s * 0.3, cy + s); c.lineTo(cx - s * 0.3, cy + s * 0.7); c.lineTo(cx - s, cy + s); c.closePath(); break;
    case 'gear': c.arc(cx, cy + s * 0.2, s * 0.5, 0, Math.PI * 2); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; c.moveTo(cx + Math.cos(a) * s * 0.7, cy + s * 0.2 + Math.sin(a) * s * 0.7); c.lineTo(cx + Math.cos(a) * s, cy + s * 0.2 + Math.sin(a) * s); } break;
  }
  if (icon !== 'start') c.stroke();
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
