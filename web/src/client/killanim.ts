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

// ---------- 2) 5 cesit rastgele olum animasyonu (yalniz kurbanin ekraninda) ----------
export const KILL_ANIM_MS = 2100;
export const KILL_ANIM_COUNT = 5;
export interface KillAnimOpts {
  W: number; H: number;
  variant: 0 | 1 | 2 | 3 | 4;
  elapsedMs: number;
  title: string;
  subtitle: string;
  killer: { color: string; cos?: Cos; name?: string };
  victim: { color: string; cos?: Cos; name?: string };
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOut = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);

const killImgs = new Map<string, HTMLImageElement>();
const killImg = (folder: string, name: string) => loadImg(killImgs, `/art/kill/${folder}/${name}.webp`);
const cageImg = (name: string) => killImg('02-cage-drop', name);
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

function stage(c: Ctx, W: number, H: number) {
  const sx = W / 1920, sy = H / 1080;
  c.save(); c.scale(sx, sy);
  return { sx, sy };
}

function drawSlash(c: Ctx, o: { W: number; H: number; t: number; killer: KillAnimOpts['killer']; victim: KillAnimOpts['victim'] }) {
  const { W, H, t, killer, victim } = o;
  stage(c, W, H);
  const bg = killImg('01-slash', 'bg'); if (imgOk(bg)) c.drawImage(bg, 0, 0, 1920, 1080);
  const lunge = easeOut(t / 0.32);
  const hit = clamp01((t - 0.30) / 0.65);
  const kx = 660 + lunge * 40;
  const vx = 1110 + easeOut(hit) * 220;
  const vrot = easeOut(hit) * 0.85;
  const shake = t > 0.28 && t < 0.48 ? Math.sin(t * 160) * 16 * (1 - (t - 0.28) / 0.2) : 0;
  c.save(); c.translate(shake, shake * 0.4);
  drawChicken(c, kx, 891, killer.color, 1, t < 0.34 ? t * 18 : 0, 1.95, false, killer.cos, 'rooster', 'end');
  c.save(); c.translate(vx, 891); c.rotate(vrot);
  drawChicken(c, 0, 0, victim.color, -1, hit > 0 ? 0 : 0.2, 1.85, hit > 0.45, victim.cos, 'hen', 'end');
  c.restore();
  if (t > 0.26 && t < 0.72) {
    const sf = 1 - clamp01((t - 0.44) / 0.28);
    const glow = killImg('01-slash', 'items/slash-glow'), main = killImg('01-slash', 'items/slash-main');
    c.save(); c.globalCompositeOperation = 'lighter';
    drawSpr(c, glow, 1115, 690, 0.5, 0.5, 1, sf * 0.9);
    c.restore();
    drawSpr(c, main, 1115, 690, 0.5, 0.5, 1, sf);
    if (t > 0.30 && t < 0.55) {
      const sp = clamp01((t - 0.30) / 0.2);
      drawSpr(c, killImg('01-slash', 'items/impact-spark'), 1145, 665, 0.5, 0.5, 0.35 + sp * 0.4, 1 - sp);
    }
  }
  if (t > 0.30) {
    const p = clamp01((t - 0.30) / 0.65);
    const feathers = ['items/feather-1', 'items/feather-2', 'items/feather-3'] as const;
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3;
      const dist = (50 + (i % 3) * 40) * easeOut(p);
      drawSpr(c, killImg('01-slash', feathers[i % 3]), 1110 + Math.cos(a) * dist, 700 + Math.sin(a) * dist * 0.7 + p * p * 80, 0.5, 0.5, 0.9, 1 - p * 0.85);
    }
  }
  c.restore();
  c.restore();
}

function drawBeakKo(c: Ctx, o: { W: number; H: number; t: number; killer: KillAnimOpts['killer']; victim: KillAnimOpts['victim'] }) {
  const { W, H, t, killer, victim } = o;
  stage(c, W, H);
  const bg = killImg('03-beak-ko', 'bg'); if (imgOk(bg)) c.drawImage(bg, 0, 0, 1920, 1080);
  const zip = easeOut(clamp01(t / 0.28));
  const ko = clamp01((t - 0.26) / 0.65);
  const kx = 620 + zip * 230;
  const vx = 1060 + easeOut(ko) * 240;
  const vy = 891 - Math.sin(clamp01(ko * 1.4) * Math.PI) * 110;
  if (t > 0.24 && t < 0.42) drawSpr(c, killImg('03-beak-ko', 'items/speedlines'), 960, 540, 0.5, 0.5, 1, 1 - clamp01((t - 0.34) / 0.08));
  drawChicken(c, kx, 891, killer.color, 1, t < 0.3 ? t * 22 : 0, 1.9, false, killer.cos, 'rooster', 'end');
  c.save(); c.translate(vx, vy); c.rotate(easeOut(ko) * 1.35);
  drawChicken(c, 0, 0, victim.color, -1, 0, 1.85, ko > 0.5, victim.cos, 'hen', 'end');
  c.restore();
  if (t > 0.26 && t < 0.64) {
    const sp = clamp01((t - 0.26) / 0.12);
    c.save(); c.globalCompositeOperation = 'lighter';
    drawSpr(c, killImg('03-beak-ko', 'items/shockwave'), 1075, 625, 0.5, 0.5, 0.25 + sp * 1.0, 1 - sp);
    c.restore();
    drawSpr(c, killImg('03-beak-ko', 'items/ko-burst'), 1075, 625, 0.5, 0.5, 0.4 + sp * 0.9, 1 - clamp01((t - 0.42) / 0.24));
  }
  if (ko > 0.1) {
    const hx = vx - 10, hy = vy - 150;
    drawSpr(c, killImg('03-beak-ko', 'items/dizzy-orbit'), hx, hy, 0.5, 0.5, 1, 0.9);
    for (let i = 0; i < 3; i++) {
      const a = t * 9 + (i * Math.PI * 2) / 3;
      drawSpr(c, killImg('03-beak-ko', 'items/dizzy-star'), hx + Math.cos(a) * 150, hy + Math.sin(a) * 42, 0.5, 0.5, Math.sin(a) > 0 ? 0.72 : 0.58, 1);
    }
  }
  c.restore();
}

function drawMarsLaser(c: Ctx, o: { W: number; H: number; t: number; killer: KillAnimOpts['killer']; victim: KillAnimOpts['victim'] }) {
  const { W, H, t, killer, victim } = o;
  stage(c, W, H);
  const bg = killImg('04-mars-laser', 'bg'); if (imgOk(bg)) c.drawImage(bg, 0, 0, 1920, 1080);
  const beam = t > 0.12 && t < 0.52;
  const locked = t >= 0.48;
  if (t > 0.22) drawSpr(c, killImg('04-mars-laser', 'items/floor-scorch'), 1140, 913, 0.5, 0.5, 0.95, clamp01((t - 0.22) / 0.12));
  drawChicken(c, 680, 905, killer.color, 1, t < 0.2 ? t * 10 : 0, 1.9, false, killer.cos, 'rooster', 'end');
  if (beam) {
    c.save(); c.globalCompositeOperation = 'lighter';
    drawSpr(c, killImg('04-mars-laser', 'items/laser-beam'), 1140, 911, 0.5, 1, 0.95, t < 0.42 ? 1 : 1 - clamp01((t - 0.42) / 0.1));
    c.restore();
  }
  const cageY = locked ? 1030 : -160 + easeOut(clamp01((t - 0.34) / 0.14)) * (1030 + 160);
  if (t > 0.34) drawSpr(c, killImg('04-mars-laser', 'items/laser-cage-back'), 1140, cageY, 0.5, 0.9, 0.74);
  drawChicken(c, 1140, 905, victim.color, -1, 0, 1.9, t > 0.62, victim.cos, 'hen', 'end');
  if (t > 0.34) drawSpr(c, killImg('04-mars-laser', 'items/laser-cage-front'), 1140, cageY, 0.5, 0.9, 0.74);
  if (t > 0.28 && t < 0.55) {
    const sp = clamp01((t - 0.28) / 0.18);
    c.save(); c.globalCompositeOperation = 'lighter';
    drawSpr(c, killImg('04-mars-laser', 'items/energy-sparks'), 1140, 860, 0.5, 0.5, 0.4 + sp * 0.3, 1 - sp);
    c.restore();
  }
  c.restore();
}

function drawGiantEgg(c: Ctx, o: { W: number; H: number; t: number; killer: KillAnimOpts['killer']; victim: KillAnimOpts['victim'] }) {
  const { W, H, t, killer, victim } = o;
  stage(c, W, H);
  const bg = killImg('05-giant-egg', 'bg'); if (imgOk(bg)) c.drawImage(bg, 0, 0, 1920, 1080);
  const smashed = t >= 0.46;
  if (!smashed) {
    const fall = clamp01((t - 0.22) / 0.24);
    drawSpr(c, killImg('05-giant-egg', 'items/drop-shadow'), 1160, 905, 0.5, 0.5, 0.35 + fall * 0.65, 0.4 + fall * 0.6);
  } else {
    const sp = clamp01((t - 0.46) / 0.18);
    drawSpr(c, killImg('05-giant-egg', 'items/yolk-splash'), 1150, 899, 0.5, 0.5, 0.3 + easeOut(sp) * 0.78, 1);
  }
  drawChicken(c, 690, 891, killer.color, 1, 0, 1.9, false, killer.cos, 'rooster', 'end');
  if (!smashed) {
    c.save(); c.translate(1150, 891); c.rotate(-0.24 * clamp01(t / 0.3));
    drawChicken(c, 0, 0, victim.color, -1, 0, 1.85, false, victim.cos, 'hen', 'end');
    c.restore();
    if (t > 0.22) {
      const fall = clamp01((t - 0.22) / 0.24);
      const ey = -340 + fall * fall * (891 + 340);
      drawSpr(c, killImg('05-giant-egg', 'items/egg-whole'), 1156, ey, 0.5, 0.88, 0.9);
    }
  } else {
    const shake = t < 0.62 ? Math.sin(t * 160) * 14 * (1 - (t - 0.46) / 0.16) : 0;
    c.save(); c.translate(shake, 0);
    drawSpr(c, killImg('05-giant-egg', 'items/egg-cracked-shell'), 1220, 885, 0.5, 0.85, 0.95);
    c.save(); c.translate(1030, 905); c.rotate(1.35); c.scale(1.12, 0.62);
    drawChicken(c, 0, 0, victim.color, -1, 0, 1.85, true, victim.cos, 'hen', 'end');
    c.restore();
    const p = clamp01((t - 0.46) / 0.4);
    drawSpr(c, killImg('05-giant-egg', 'items/shell-shard-1'), 1150 + (850 - 1150) * easeOut(p), 860 + (560 - 860) * easeOut(p) + p * p * 80, 0.5, 0.5, 1, 1 - p * 0.4);
    drawSpr(c, killImg('05-giant-egg', 'items/shell-shard-2'), 1150 + (1570 - 1150) * easeOut(p), 860 + (590 - 860) * easeOut(p) + p * p * 80, 0.5, 0.5, 1, 1 - p * 0.4);
    drawSpr(c, killImg('05-giant-egg', 'items/shell-shard-3'), 1150 + (1530 - 1150) * easeOut(p), 860 + (770 - 860) * easeOut(p) + p * p * 60, 0.5, 0.5, 1, 1 - p * 0.4);
    c.restore();
  }
  c.restore();
}

export function drawKillAnim(c: Ctx, o: KillAnimOpts) {
  const { W, H, variant, elapsedMs, title, subtitle, killer, victim } = o;
  const t = clamp01(elapsedMs / KILL_ANIM_MS);
  if (t >= 1) return;
  const alpha = elapsedMs > KILL_ANIM_MS - 350 ? clamp01((KILL_ANIM_MS - elapsedMs) / 350) : Math.min(1, elapsedMs / 120);
  const cx = W / 2;

  c.save();
  c.globalAlpha = alpha;
  if (variant === 0) drawSlash(c, { W, H, t, killer, victim });
  else if (variant === 1) drawCageDrop(c, { W, H, t, alpha, killer, victim });
  else if (variant === 2) drawBeakKo(c, { W, H, t, killer, victim });
  else if (variant === 3) drawMarsLaser(c, { W, H, t, killer, victim });
  else drawGiantEgg(c, { W, H, t, killer, victim });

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
