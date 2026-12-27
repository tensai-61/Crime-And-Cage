// v0.0.9 (2) Ninja atil (dash) gorsel efekti + 3 cesit rastgele olum animasyonu (yalniz oldurulen oyuncunun ekraninda).
import { drawChicken } from './chicken.js';
import { COLORS } from '../shared/constants.js';
import type { Cos } from '../shared/cosmetics.js';
import { loadImg, imgOk } from './imgload.js';

type Ctx = CanvasRenderingContext2D;

// ---------- 1) Ninja atil (dash) efekti ----------
export interface DashFx { x0: number; y0: number; x1: number; y1: number; color: number; at: number }
const dashFxs: DashFx[] = [];
const DASH_MS = 460;

export function addDashFx(fx: Omit<DashFx, 'at'>, now = performance.now()) {
  dashFxs.push({ ...fx, at: now });
  while (dashFxs.length > 24) dashFxs.shift();
}
export function clearDashFxs() { dashFxs.length = 0; }

/** Dunya koordinatinda Ninja atil izi: ardil siluetler + hiz cizgileri + duman bulutlari. */
export function drawDashFxs(c: Ctx, now = performance.now()) {
  for (let i = dashFxs.length - 1; i >= 0; i--) {
    const f = dashFxs[i], p = (now - f.at) / DASH_MS;
    if (p >= 1) { dashFxs.splice(i, 1); continue; }
    const dx = f.x1 - f.x0, dy = f.y1 - f.y0, len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
    const hex = COLORS[f.color]?.hex ?? '#e63946';
    const fade = 1 - p;
    c.save();
    // 1) hiz cizgileri
    c.lineCap = 'round';
    for (let s = -2; s <= 2; s++) {
      const off = s * 22;
      const t0 = Math.max(0, p * 0.7 - 0.15), t1 = Math.min(1, p * 1.4 + 0.15);
      c.strokeStyle = s === 0 ? 'rgba(255,255,255,' + (0.75 * fade) + ')' : 'rgba(255,95,95,' + (0.55 * fade) + ')';
      c.lineWidth = s === 0 ? 7 : 4;
      c.beginPath();
      c.moveTo(f.x0 + dx * t0 + nx * off, f.y0 - 52 + dy * t0 + ny * off);
      c.lineTo(f.x0 + dx * t1 + nx * off, f.y0 - 52 + dy * t1 + ny * off);
      c.stroke();
    }
    // 2) 4 ardil siluet (afterimage)
    for (let g = 0; g < 4; g++) {
      const frac = g / 4;
      const gx = f.x0 + dx * frac, gy = f.y0 + dy * frac;
      const a = Math.max(0, (0.45 - g * 0.08) * fade);
      if (a <= 0.02) continue;
      c.globalAlpha = a;
      c.fillStyle = hex;
      c.beginPath();
      c.ellipse(gx, gy - 54, 42 * (1 - g * 0.05), 54 * (1 - g * 0.05), 0, 0, Math.PI * 2);
      c.fill();
    }
    // 3) baslangic & bitis duman halkalari
    c.globalAlpha = 0.55 * fade;
    c.fillStyle = '#e8eef7';
    for (let k = 0; k < 5; k++) {
      const ang = (k / 5) * Math.PI * 2 + p * 1.2;
      const rr = 14 + p * 38;
      c.beginPath(); c.arc(f.x0 + Math.cos(ang) * rr, f.y0 - 30 + Math.sin(ang) * rr * 0.6, 18 * fade, 0, Math.PI * 2); c.fill();
    }
    c.globalAlpha = 0.45 * fade;
    c.strokeStyle = '#ff6b6b'; c.lineWidth = 5;
    c.beginPath(); c.ellipse(f.x1, f.y1 - 12, 24 + p * 54, 10 + p * 22, 0, 0, Math.PI * 2); c.stroke();
    c.restore();
  }
}

// ---------- 2) 3 cesit rastgele olum animasyonu (yalniz kurbanin ekraninda) ----------
export const KILL_ANIM_MS = 2100;
export interface KillAnimOpts {
  W: number; H: number;
  variant: 0 | 1 | 2;
  elapsedMs: number;
  title: string;
  subtitle: string;
  killer: { color: string; cos?: Cos; name?: string };
  victim: { color: string; cos?: Cos; name?: string };
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOut = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);

const cageImgs = new Map<string, HTMLImageElement>();
const cageImg = (name: string) => loadImg(cageImgs, `/art/kill/02-cage-drop/${name}.webp`);
function drawSpr(c: Ctx, im: HTMLImageElement, ax: number, ay: number, px: number, py: number, scale: number, alpha = 1) {
  if (!imgOk(im)) return;
  c.save(); c.globalAlpha *= alpha;
  c.drawImage(im, ax - im.naturalWidth * px * scale, ay - im.naturalHeight * py * scale, im.naturalWidth * scale, im.naturalHeight * scale);
  c.restore();
}
function drawCageDrop(c: Ctx, o: { W: number; H: number; t: number; alpha: number; killer: KillAnimOpts['killer']; victim: KillAnimOpts['victim'] }) {
  const { W, H, t, killer, victim } = o;
  const sx = W / 1920, sy = H / 1080;
  c.save(); c.scale(sx, sy);
  const bg = cageImg('bg'); if (imgOk(bg)) c.drawImage(bg, 0, 0, 1920, 1080);
  const drop = easeOut(clamp01((t - 0.16) / 0.22));
  const landed = t >= 0.38;
  const shake = landed && t < 0.58 ? Math.sin(t * 180) * 18 * (1 - (t - 0.38) / 0.2) : 0;
  c.save(); c.translate(0, shake);
  drawChicken(c, 640, 891, killer.color, 1, t < 0.18 ? t * 10 : 0, 1.9, false, killer.cos, 'rooster', 'end');
  const cageY = -120 + drop * (905 + 120);
  const cageScale = 0.86;
  drawSpr(c, cageImg('items/cage-back'), 1060, cageY, 0.5, 0.92, cageScale);
  const squash = landed ? Math.max(0.84, 1 - Math.sin(clamp01((t - 0.38) / 0.18) * Math.PI) * 0.16) : 1;
  c.save(); c.translate(1075, 891); c.scale(2 - squash, squash);
  drawChicken(c, 0, 0, victim.color, -1, 0, 2.95, t > 0.62, victim.cos, 'hen', 'end');
  c.restore();
  drawSpr(c, cageImg('items/cage-front'), 1060, cageY, 0.5, 0.92, cageScale);
  if (landed) {
    const dp = clamp01((t - 0.38) / 0.45);
    const ringS = 0.55 + dp * 0.6;
    drawSpr(c, cageImg('items/impact-ring'), 1060, 905, 0.5, 0.5, ringS, (1 - dp) * 0.95);
    const lx = 1060 + (760 - 1060) * dp, rx = 1060 + (1360 - 1060) * dp;
    drawSpr(c, cageImg('items/dust-left'), lx, 865 - dp * 18, 1.0, 0.8, 1.45, 1 - dp);
    drawSpr(c, cageImg('items/dust-right'), rx, 865 - dp * 18, 0.0, 0.8, 1.45, 1 - dp);
    drawFeatherBurst(c, 1075, 820, victim.color, (t - 0.38) / 0.58, 14);
  }
  c.restore();
  c.restore();
}

function drawFeatherBurst(c: Ctx, cx: number, cy: number, color: string, t: number, count = 16) {
  if (t <= 0) return;
  const p = clamp01(t);
  c.save();
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + (i % 3) * 0.25;
    const dist = (60 + (i % 4) * 55) * easeOut(p);
    const x = cx + Math.cos(a) * dist;
    const y = cy + Math.sin(a) * dist * 0.72 + p * p * 90;
    c.save();
    c.translate(x, y);
    c.rotate(a + p * 4);
    c.globalAlpha = 1 - p * 0.85;
    c.fillStyle = i % 3 === 0 ? '#fff' : color;
    c.beginPath(); c.ellipse(0, 0, 18, 7, 0, 0, Math.PI * 2); c.fill();
    c.restore();
  }
  c.restore();
}

export function drawKillAnim(c: Ctx, o: KillAnimOpts) {
  const { W, H, variant, elapsedMs, title, subtitle, killer, victim } = o;
  const t = clamp01(elapsedMs / KILL_ANIM_MS);
  if (t >= 1) return;
  const alpha = elapsedMs > KILL_ANIM_MS - 350 ? clamp01((KILL_ANIM_MS - elapsedMs) / 350) : Math.min(1, elapsedMs / 120);
  const cx = W / 2, cy = H * 0.54;

  c.save();
  c.globalAlpha = alpha;

  const bg = c.createRadialGradient(cx, cy, 40, cx, cy, W * 0.62);
  if (variant === 0) { bg.addColorStop(0, '#5a0910ee'); bg.addColorStop(1, '#120306f0'); }
  else if (variant === 1) { bg.addColorStop(0, '#2a1a0eee'); bg.addColorStop(1, '#09090ff0'); }
  else { bg.addColorStop(0, '#4c1808ee'); bg.addColorStop(1, '#16060af0'); }
  c.fillStyle = bg; c.fillRect(0, 0, W, H);

  c.fillStyle = '#00000055';
  c.beginPath(); c.ellipse(cx, cy + 125, 420, 48, 0, 0, Math.PI * 2); c.fill();

  if (variant === 0) {
    // --- CESIT 0: PENCE / BICAK DARBESI ---
    const lunge = easeOut(t / 0.32);
    const hit = clamp01((t - 0.30) / 0.65);
    const kx = cx - 420 + lunge * 310;
    const vx = cx + 110 + easeOut(hit) * 240;
    const vrot = easeOut(hit) * 0.85;
    const shake = t > 0.28 && t < 0.48 ? Math.sin(t * 160) * 16 * (1 - (t - 0.28) / 0.2) : 0;
    c.save(); c.translate(shake, shake * 0.4);
    c.save(); c.translate(vx, cy + 95); c.rotate(vrot);
    drawChicken(c, 0, 0, victim.color, -1, hit > 0 ? 0 : 0.2, 1.85, hit > 0.45, victim.cos, 'hen', 'end');
    c.restore();
    drawChicken(c, kx, cy + 95, killer.color, 1, t < 0.34 ? t * 18 : 0, 1.95, false, killer.cos, 'rooster', 'end');
    if (t > 0.26 && t < 0.72) {
      const sp = clamp01((t - 0.26) / 0.14);
      const sf = 1 - clamp01((t - 0.44) / 0.28);
      c.save(); c.globalAlpha = sf * alpha;
      c.strokeStyle = '#ff3b3b'; c.lineWidth = 28; c.lineCap = 'round';
      c.shadowColor = '#ff2a2a'; c.shadowBlur = 32;
      for (const dy of [-34, 0, 34]) {
        c.beginPath();
        c.moveTo(cx - 120, cy - 110 + dy);
        c.lineTo(cx - 120 + 360 * sp, cy - 110 + dy + 220 * sp);
        c.stroke();
      }
      c.strokeStyle = '#ffffff'; c.lineWidth = 9;
      c.beginPath(); c.moveTo(cx - 110, cy - 110); c.lineTo(cx - 110 + 350 * sp, cy - 110 + 215 * sp); c.stroke();
      c.restore();
    }
    drawFeatherBurst(c, cx + 110, cy - 10, victim.color, (t - 0.30) / 0.65, 18);
    c.restore();
  } else if (variant === 1) {
    drawCageDrop(c, { W, H, t, alpha, killer, victim });
  } else {
    // --- CESIT 2: GAGA NAKAVTI ---
    const zip = easeOut(clamp01(t / 0.28));
    const ko = clamp01((t - 0.26) / 0.65);
    const kx = cx - 440 + zip * 340;
    const vx = cx + 90 + easeOut(ko) * 280;
    const vy = cy + 95 - Math.sin(clamp01(ko * 1.4) * Math.PI) * 110;
    c.save(); c.translate(cx + 30, cy - 10);
    c.strokeStyle = 'rgba(255,211,77,0.16)'; c.lineWidth = 10;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + t * 0.8;
      c.beginPath(); c.moveTo(Math.cos(a) * 140, Math.sin(a) * 140); c.lineTo(Math.cos(a) * 760, Math.sin(a) * 760); c.stroke();
    }
    c.restore();
    drawChicken(c, kx, cy + 95, killer.color, 1, t < 0.3 ? t * 22 : 0, 1.9, false, killer.cos, 'rooster', 'end');
    c.save(); c.translate(vx, vy); c.rotate(easeOut(ko) * 1.35);
    drawChicken(c, 0, 0, victim.color, -1, 0, 1.85, ko > 0.5, victim.cos, 'hen', 'end');
    c.restore();
    if (t > 0.24 && t < 0.66) {
      const sp = clamp01((t - 0.24) / 0.14);
      const sf = 1 - clamp01((t - 0.42) / 0.24);
      c.save(); c.translate(cx + 40, cy - 10); c.scale(0.4 + sp * 0.9, 0.4 + sp * 0.9); c.globalAlpha = sf * alpha;
      c.fillStyle = '#ffd34d'; c.strokeStyle = '#ff4d4d'; c.lineWidth = 8;
      c.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2, r = i % 2 === 0 ? 130 : 62;
        if (i === 0) c.moveTo(Math.cos(a) * r, Math.sin(a) * r); else c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      c.closePath(); c.fill(); c.stroke();
      c.restore();
    }
    if (ko > 0.1) {
      c.save(); c.fillStyle = '#ffe066';
      for (let i = 0; i < 4; i++) {
        const a = t * 9 + (i * Math.PI) / 2;
        const sx = vx + Math.cos(a) * 80, sy = vy - 135 + Math.sin(a) * 24;
        c.beginPath(); c.arc(sx, sy, 10, 0, Math.PI * 2); c.fill();
      }
      c.restore();
    }
    drawFeatherBurst(c, cx + 60, cy - 20, victim.color, (t - 0.26) / 0.65, 20);
  }

  c.font = '900 92px "Baloo 2", system-ui, sans-serif';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.lineWidth = 12; c.strokeStyle = '#000000bb'; c.lineJoin = 'round';
  c.strokeText(title, cx, H * 0.17);
  c.fillStyle = '#ff4d4d'; c.fillText(title, cx, H * 0.17);

  c.font = '700 34px "Baloo 2", system-ui, sans-serif';
  c.lineWidth = 6; c.strokeText(subtitle, cx, H * 0.88);
  c.fillStyle = '#ffffff'; c.fillText(subtitle, cx, H * 0.88);

  c.restore();
}
