// v0.0.7 (1) 4. Buyuk Guncelleme istemci yardimcilari: vent/isinlanma animasyonlari, Scout ayak izleri, Photographer
// kanvas goruntusu, haritaya gore sabotaj adlari.
import { loadImg, imgOk } from './imgload.js';
import farmVent from '../shared/data/farm-vent-anim.json' with { type: 'json' };
import marsTp from '../shared/data/mars-teleport-anim.json' with { type: 'json' };
import { PHOTO_W, PHOTO_H, PHOTO_Q, PHOTO_MAX_CHARS, PRINT_COLOR, PRINT_LIFE_MS, type PrintMode } from '../shared/v007.js';
import { SAB_LABEL, SAB_BANNER, type SabKind } from '../shared/sabotage.js';
import { t } from '../shared/i18n/index.js';
import type { MapId } from '../shared/constants.js';

type Ctx = CanvasRenderingContext2D;
// ---- animasyonlar (farm-vent 8 kare @16 fps; mars-teleport: kalkista ileri, varista geri) ----
type AnimDef = { frameW: number; frameH: number; frames: number; fps: number; anchor: { x: number; y: number }; sequences: { enter: number[]; exit: number[] }; sheet: string };
const DEFS: Record<'vent' | 'tp', AnimDef> = { vent: farmVent as unknown as AnimDef, tp: marsTp as unknown as AnimDef };
/** karakter gizleme/gosterme kareleri (JSON timing) */
export const ANIM_TIMING = {
  vent: { hideAt: farmVent.timing.hideCharacterAtFrame, showAt: farmVent.timing.showCharacterAtFrame },
  tp: { hideAt: marsTp.timing.enter.hideCharacterAtFrame, fadeOut: marsTp.timing.enter.fadeCharacterFrames as number[], showAt: marsTp.timing.exit.showCharacterAtFrame, fadeIn: marsTp.timing.exit.fadeInFrames as number[] },
};
const sheets = new Map<string, HTMLImageElement>();
function sheet(src: string) { const key = '/art/' + src; let im = sheets.get(key); if (!im) { im = loadImg(sheets, key); } return imgOk(im) ? im : null; }
/** v0.0.9 (2) Custodian ventleri: Ciftlik haritasina gomulu gercek vent izgarasinin 1:1 aynisi (farm-vent-sheet.webp 0. kare). */
export function drawVentClosed(c: Ctx, x: number, y: number): boolean {
  const d = DEFS.vent, im = sheet(d.sheet);
  if (!im) return false;
  c.drawImage(im, 0, 0, d.frameW, d.frameH, x - d.anchor.x, y - d.anchor.y, d.frameW, d.frameH);
  return true;
}
/** Bu noktada su an aktif bir vent/tp animasyonu oynuyor mu (kapali izgara acik animasyonun altinda gorunmesin). */
export function hasActiveAnimAt(kind: 'vent' | 'tp', x: number, y: number): boolean {
  const now = performance.now();
  return anims.some(a => a.kind === kind && Math.hypot(a.x - x, a.y - y) < 8 && animStep(a, now) >= 0);
}
const anims: { kind: 'vent' | 'tp'; seq: 'enter' | 'exit'; x: number; y: number; at: number; self: boolean }[] = [];
/** animasyonu baslat: x,y = vent noktasi / kapsul cizim merkezi (anchor oraya oturur) */
export function playAnim(kind: 'vent' | 'tp', seq: 'enter' | 'exit', x: number, y: number, self = false) {
  for (let i = anims.length - 1; i >= 0; i--) if (anims[i].self && self) anims.splice(i, 1);
  anims.push({ kind, seq, x, y, at: performance.now(), self }); void sheet(DEFS[kind].sheet);
}
/** animasyonun su anki kare sirasi (0..frames-1) ya da -1 (bitti) */
export function animStep(a: { kind: 'vent' | 'tp'; at: number }, now = performance.now()) { const d = DEFS[a.kind], i = Math.floor((now - a.at) / 1000 * d.fps); return i >= d.frames ? -1 : i; }
/** dunya koordinatinda ciz (Ciftlik ventleri y-sirasindan once; Mars isinlanmasi ust katmanda) */
export function drawAnims(c: Ctx, kind?: 'vent' | 'tp') {
  const now = performance.now();
  for (let i = anims.length - 1; i >= 0; i--) {
    const a = anims[i], d = DEFS[a.kind], step = animStep(a, now);
    if (step < 0) { anims.splice(i, 1); continue; }
    if (kind && a.kind !== kind) continue;
    const im = sheet(d.sheet); if (!im) continue;
    const f = d.sequences[a.seq][step] ?? 0;
    c.drawImage(im, f * d.frameW, 0, d.frameW, d.frameH, a.x - d.anchor.x, a.y - d.anchor.y, d.frameW, d.frameH);
  }
}
/** kendi karakterinin gorunurlugu (0..1): giris animasyonu gizleme karesinden sonra 0, cikista gosterme karesinden sonra 1 */
/** vented: oyuncu su an ventte/kapsulde (v0.0.7 (2) Bug 2: animasyon bitince de ventteyken gorunmez kalir) */
export function selfAlpha(vented = false): number {
  const a = anims.find(q => q.self); if (!a) return vented ? 0 : 1;
  const s = animStep(a); if (s < 0) return vented ? 0 : 1;
  if (a.kind === 'vent') return a.seq === 'enter' ? (s >= ANIM_TIMING.vent.hideAt ? 0 : 1) : (s >= ANIM_TIMING.vent.showAt ? 1 : 0);
  const T = ANIM_TIMING.tp;
  if (a.seq === 'enter') { if (s >= T.hideAt) return 0; const [f0, f1] = T.fadeOut; return s < f0 ? 1 : 1 - (s - f0) / Math.max(1, f1 - f0); }
  if (s < T.showAt) return 0; const [g0, g1] = T.fadeIn; return s >= g1 ? 1 : (s - g0 + 1) / Math.max(1, g1 - g0 + 1);
}
export function animsBusy() { return anims.length > 0; }
export function clearAnims() { anims.length = 0; }

// ---- Scout ayak izleri (yalniz Scout'a; siyah / kirmizi (kill sonrasi) / gri (vent cikisi); Ninja hep siyah) ----
const prints: { x: number; y: number; a: number; mode: PrintMode; at: number; n: number }[] = [];
let printN = 0;
export function addPrints(pts: [number, number, number][], mode: PrintMode = 'black') { const now = performance.now(); for (const [x, y, a] of pts) prints.push({ x, y, a, mode, at: now, n: printN++ }); while (prints.length > 400) prints.shift(); }
export function clearPrints() { prints.length = 0; }
export function printCount() { return prints.length; }
export function drawPrints(c: Ctx) {
  const now = performance.now();
  while (prints.length && now - prints[0].at > PRINT_LIFE_MS) prints.shift();
  for (const p of prints) {
    const age = (now - p.at) / PRINT_LIFE_MS, side = p.n % 2 ? 1 : -1;
    c.save(); c.translate(p.x - Math.sin(p.a) * 10 * side, p.y + Math.cos(p.a) * 10 * side); c.rotate(p.a + Math.PI / 2);
    c.globalAlpha = Math.max(0, 0.85 * (1 - age * age)); c.fillStyle = PRINT_COLOR[p.mode];
    // kus ayagi: 3 parmak + topuk
    c.beginPath(); c.ellipse(0, 6, 5, 7, 0, 0, Math.PI * 2); c.fill();
    c.lineWidth = 4; c.strokeStyle = PRINT_COLOR[p.mode]; c.lineCap = 'round';
    c.beginPath(); c.moveTo(0, 2); c.lineTo(0, -14); c.moveTo(0, 2); c.lineTo(-9, -10); c.moveTo(0, 2); c.lineTo(9, -10); c.stroke();
    c.restore();
  }
}

// ---- Photographer: oyun kanvasindan kucuk goruntu (WS limiti: PHOTO_MAX_CHARS) ----
export function capturePhoto(src: HTMLCanvasElement, crop = { x: 0, y: 0, w: 1, h: 1 }): string | null {
  const cv = document.createElement('canvas'); cv.width = PHOTO_W; cv.height = PHOTO_H;
  const g = cv.getContext('2d'); if (!g) return null;
  g.drawImage(src, crop.x * src.width, crop.y * src.height, crop.w * src.width, crop.h * src.height, 0, 0, PHOTO_W, PHOTO_H);
  for (const q of [PHOTO_Q, 0.45, 0.32, 0.22]) {
    let d = cv.toDataURL('image/webp', q); if (!d.startsWith('data:image/webp')) d = cv.toDataURL('image/jpeg', q);
    if (d.length <= PHOTO_MAX_CHARS) return d;
  }
  return null;
}

// ---- haritaya gore sabotaj adi / bandi ----
export function sabLabel(map: MapId, k: SabKind) { return map === 'mars' ? t('sab.mars.' + k) : (SAB_LABEL[k] ?? k); }
export function sabBanner(map: MapId, k: SabKind) { return map === 'mars' ? t('sabBanner.mars.' + k) : (SAB_BANNER[k] ?? k); }
