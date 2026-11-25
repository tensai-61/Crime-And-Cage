// Prosedurel yedek cizimler. Bir sprite dosyasi yoksa bunlar cizilir; scripts/export-art.mjs de
// varsayilan PNG'leri bunlardan uretir. Her fonksiyon (0,0) = capa noktasi etrafinda, manifest boyutunda cizer.
type Ctx = CanvasRenderingContext2D;
export interface SpriteDef { file: string; w: number; h: number; ax: number; ay: number; tint?: 'mask'; }

export function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f)));
  return `rgb(${ch(n >> 16)},${ch((n >> 8) & 255)},${ch(n & 255)})`;
}
export function rr(c: Ctx, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}

const back = (lf: number) => (c: Ctx) => {
  c.fillStyle = 'rgba(0,0,0,0.28)'; c.beginPath(); c.ellipse(0, 0, 34, 10, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#2a2f3a'; rr(c, -30 + lf, -16, 24, 16, 7); c.fill(); rr(c, 6 - lf, -16, 24, 16, 7); c.fill();
};
const mask = (c: Ctx, hex: string) => {
  c.fillStyle = shade(hex, -0.45);
  c.beginPath(); c.arc(-44, -50, 9, 0, Math.PI * 2); c.arc(44, -50, 9, 0, Math.PI * 2); c.fill();
  const g = c.createRadialGradient(-12, -66, 6, 0, -50, 50);
  g.addColorStop(0, shade(hex, 0.35)); g.addColorStop(0.65, hex); g.addColorStop(1, shade(hex, -0.4));
  c.fillStyle = g; c.strokeStyle = '#0b0f1a'; c.lineWidth = 5;
  c.beginPath(); c.arc(0, -50, 42, 0, Math.PI * 2); c.fill(); c.stroke();
  c.strokeStyle = shade(hex, -0.3); c.lineWidth = 4; c.beginPath(); c.arc(0, -50, 42, 0.35 * Math.PI, 0.65 * Math.PI); c.stroke();
};
const front = (c: Ctx) => {
  c.strokeStyle = '#8e99ab'; c.lineWidth = 5; c.beginPath(); c.moveTo(4, -86); c.quadraticCurveTo(10, -104, 2, -114); c.stroke();
  c.fillStyle = '#ffd34d'; c.beginPath(); c.arc(2, -117, 8, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#14202e'; rr(c, -24, -74, 48, 30, 13); c.fill();
  c.fillStyle = '#6ff7ff'; c.beginPath(); c.arc(-4, -59, 5, 0, Math.PI * 2); c.arc(14, -59, 5, 0, Math.PI * 2); c.fill();
};

function icon(kind: string) {
  return (c: Ctx, col: string) => {
    const s = 50, cx = 0, cy = 0;
    c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 10; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath();
    switch (kind) {
      case 'use': c.arc(cx, cy, s, 0, Math.PI * 2); c.moveTo(-s * 0.4, 0); c.lineTo(s * 0.4, 0); c.moveTo(0, -s * 0.4); c.lineTo(0, s * 0.4); break;
      case 'report': c.moveTo(-s, -s * 0.3); c.lineTo(s * 0.6, -s); c.lineTo(s * 0.6, s); c.lineTo(-s, s * 0.3); c.closePath(); break;
      case 'kill': c.moveTo(-s, -s); c.lineTo(s, s); c.moveTo(s, -s); c.lineTo(-s, s); break;
      case 'sabotage': c.moveTo(s * 0.3, -s); c.lineTo(-s * 0.5, s * 0.1); c.lineTo(s * 0.2, s * 0.1); c.lineTo(-s * 0.3, s); break;
      case 'vent': c.rect(-s, -s * 0.7, s * 2, s * 1.4); for (let i = -1; i <= 1; i++) { c.moveTo(i * s * 0.5, -s * 0.5); c.lineTo(i * s * 0.5, s * 0.5); } break;
      case 'custom': c.arc(0, -s * 0.2, s * 0.55, 0, Math.PI * 2); c.moveTo(-s, s); c.quadraticCurveTo(0, 0, s, s); break;
      case 'start': c.moveTo(-s * 0.6, -s); c.lineTo(s, 0); c.lineTo(-s * 0.6, s); c.closePath(); c.fill(); break;
      case 'map': c.moveTo(-s, -s * 0.7); c.lineTo(-s * 0.3, -s); c.lineTo(s * 0.3, -s * 0.7); c.lineTo(s, -s); c.lineTo(s, s * 0.7);
        c.lineTo(s * 0.3, s); c.lineTo(-s * 0.3, s * 0.7); c.lineTo(-s, s); c.closePath(); break;
      case 'chat': c.moveTo(-s, -s * 0.7); c.lineTo(s, -s * 0.7); c.lineTo(s, s * 0.5); c.lineTo(-s * 0.2, s * 0.5); c.lineTo(-s * 0.7, s); c.lineTo(-s * 0.6, s * 0.5); c.lineTo(-s, s * 0.5); c.closePath(); break;
      case 'gear': c.arc(0, 0, s * 0.5, 0, Math.PI * 2); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; c.moveTo(Math.cos(a) * s * 0.7, Math.sin(a) * s * 0.7); c.lineTo(Math.cos(a) * s, Math.sin(a) * s); } break;
      case 'heart': c.moveTo(0, s * 0.8); c.bezierCurveTo(-s * 1.2, -s * 0.1, -s * 0.6, -s, 0, -s * 0.35); c.bezierCurveTo(s * 0.6, -s, s * 1.2, -s * 0.1, 0, s * 0.8); c.moveTo(-s * 0.6, 0); c.lineTo(-s * 0.2, 0); c.lineTo(0, -s * 0.3); c.lineTo(s * 0.15, s * 0.3); c.lineTo(s * 0.3, 0); c.lineTo(s * 0.6, 0); break;
      case 'save': c.rect(-s * 0.3, -s, s * 0.6, s * 2); c.rect(-s, -s * 0.3, s * 2, s * 0.6); break;
      case 'shoot': c.arc(0, 0, s * 0.7, 0, Math.PI * 2); c.moveTo(0, -s); c.lineTo(0, -s * 0.3); c.moveTo(0, s); c.lineTo(0, s * 0.3); c.moveTo(-s, 0); c.lineTo(-s * 0.3, 0); c.moveTo(s, 0); c.lineTo(s * 0.3, 0); break;
    }
    if (kind !== 'start') c.stroke();
  };
}
const ICONS = ['use', 'report', 'kill', 'sabotage', 'vent', 'custom', 'start', 'map', 'chat', 'gear', 'heart', 'save', 'shoot'];

/** Varsayilan sprite tanimlari (manifest yoksa da bunlar gecerli). */
export const DEFAULT_SPRITES: Record<string, SpriteDef> = {
  'orbi.back.idle': { file: 'orbi-back-idle.png', w: 128, h: 160, ax: 64, ay: 148 },
  'orbi.back.walk1': { file: 'orbi-back-walk1.png', w: 128, h: 160, ax: 64, ay: 148 },
  'orbi.back.walk2': { file: 'orbi-back-walk2.png', w: 128, h: 160, ax: 64, ay: 148 },
  'orbi.mask': { file: 'orbi-mask.png', w: 128, h: 160, ax: 64, ay: 148, tint: 'mask' },
  'orbi.front': { file: 'orbi-front.png', w: 128, h: 160, ax: 64, ay: 148 },
  ...Object.fromEntries(ICONS.map(k => [`icon.${k}`, { file: `icon-${k}.png`, w: 128, h: 128, ax: 64, ay: 64, tint: 'mask' as const }])),
  'prop.table': { file: 'prop-table.png', w: 300, h: 300, ax: 150, ay: 150 },
  'prop.button': { file: 'prop-button.png', w: 100, h: 100, ax: 50, ay: 50 },
  'prop.vent': { file: 'prop-vent.png', w: 100, h: 68, ax: 50, ay: 34 },
  'prop.console': { file: 'prop-console.png', w: 90, h: 60, ax: 45, ay: 30 },
  'prop.ring': { file: 'prop-ring.png', w: 300, h: 300, ax: 150, ay: 150, tint: 'mask' },
  'prop.crate': { file: 'prop-crate.png', w: 180, h: 150, ax: 90, ay: 75 },
  'prop.laptop': { file: 'prop-laptop.png', w: 160, h: 120, ax: 80, ay: 60 },
  'prop.bench': { file: 'prop-bench.png', w: 180, h: 40, ax: 90, ay: 20 },
  'tile.floor': { file: 'tile-floor.png', w: 150, h: 150, ax: 0, ay: 0 },
};

/** Sprite adi -> yedek cizim. tint: maskeli spritelarda renk (disa aktarirken beyaz). */
export const PROC: Record<string, (c: Ctx, tint: string) => void> = {
  'orbi.back.idle': back(0), 'orbi.back.walk1': back(7), 'orbi.back.walk2': back(-7),
  'orbi.mask': mask, 'orbi.front': front,
  ...Object.fromEntries(ICONS.map(k => [`icon.${k}`, icon(k)])),
  'prop.table': c => {
    c.fillStyle = '#00000033'; c.beginPath(); c.arc(8, 12, 140, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#8b96a8'; c.beginPath(); c.arc(0, 0, 140, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#a9b3c3'; c.beginPath(); c.arc(0, 0, 112, 0, Math.PI * 2); c.fill();
  },
  'prop.button': c => { c.fillStyle = '#d33'; c.beginPath(); c.arc(0, 0, 44, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#fff8'; c.lineWidth = 8; c.stroke(); },
  'prop.vent': c => {
    c.fillStyle = '#2b313b'; rr(c, -50, -34, 100, 68, 10); c.fill();
    c.strokeStyle = '#6f7a8c'; c.lineWidth = 6; c.beginPath(); for (let i = -30; i <= 30; i += 15) { c.moveTo(i, -24); c.lineTo(i, 24); } c.stroke();
  },
  'prop.console': c => { c.fillStyle = '#2c3646'; rr(c, -45, -30, 90, 60, 10); c.fill(); c.fillStyle = '#55d6ff66'; rr(c, -33, -20, 66, 34, 6); c.fill(); },
  'prop.ring': (c, col) => {
    c.fillStyle = '#262c36'; c.beginPath(); c.arc(0, 0, 148, 0, Math.PI * 2); c.fill();
    c.strokeStyle = col; c.lineWidth = 18; c.beginPath(); c.arc(0, 0, 96, 0, Math.PI * 2); c.stroke();
  },
  'prop.crate': c => { c.fillStyle = '#7d7056'; rr(c, -90, -75, 180, 150, 14); c.fill(); c.strokeStyle = '#5b513e'; c.lineWidth = 6; c.beginPath(); c.moveTo(-80, -65); c.lineTo(80, 65); c.stroke(); },
  'prop.laptop': c => { c.fillStyle = '#2c3646'; rr(c, -80, -60, 160, 120, 16); c.fill(); c.fillStyle = '#55d6ff88'; rr(c, -56, -44, 112, 64, 8); c.fill(); },
  'prop.bench': c => { c.fillStyle = '#ffffff22'; rr(c, -90, -20, 180, 40, 12); c.fill(); },
  'tile.floor': c => { c.strokeStyle = 'rgba(255,255,255,0.05)'; c.lineWidth = 3; c.beginPath(); c.moveTo(1.5, 0); c.lineTo(1.5, 150); c.moveTo(0, 1.5); c.lineTo(150, 1.5); c.stroke(); },
};
