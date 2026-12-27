// Crime and Cage karakteri (v0.0.2): Muammer'in boyali HD katmanlari (public/art/chars, characters.json v2).
// govde maskesi oyuncu rengiyle carpilir (tint), detay (ibik, gaga, goz, ayak) ustune boyasiz; desenli renkler
// (rainbow, cow, chrome) hazir boyali seritten. Sapka takiliysa *_nocomb katmanlari. 4 kare yurume + idle,
// hayalet (yari saydam + hale) ve ceset. (x,y) = ayak hizasi; s=1 -> 512'lik kare ~170 dunya birimi.
// ROL SIZMASIN: oyun icinde kind daima 'hen' (shared/charlook.ts); kaslar/kucuk civciv sadece reveal/end.
import { loadImg, imgOk } from './imgload.js';
import { COLORS } from '../shared/constants.js';
import { COS_ITEMS, COS_SLOTS, NAMEPLATE_SLOTS, type Cos } from '../shared/cosmetics.js';
import { charLook, walkFrame, faceScale, walkBob, type ChickKind, type LookCtx } from '../shared/charlook.js';
import { drawPet, petOf } from './pets.js';
export type { ChickKind };
type Ctx = CanvasRenderingContext2D;
interface OvFrame { cx: number; cy: number; rot: number; sx: number; sy: number }
interface Ov { x: number; y: number; w: number; h: number; layer: string; hidesComb?: boolean; frames?: Record<string, OvFrame>; file: string }
interface CharJson { frameSize: [number, number]; feet: [number, number]; frames: string[]; kinds: Record<string, { brows?: boolean }>; overlays: Record<string, Record<string, Ov>>; plates: Record<string, { w: number; h: number; file: string }>; corpse: { anchor: [number, number] }; patterns: string[] }
const BASE = '/art/chars/';
let J: CharJson | null = null;
const imgs = new Map<string, HTMLImageElement>();
const tints = new Map<string, HTMLCanvasElement>();
export const CHAR_SCALE = 170 / 512;
function im(path: string): HTMLImageElement | null {
  let i = imgs.get(path);
  if (!i) { i = loadImg(imgs, BASE + path); }
  return imgOk(i) ? i : null;
}
/** characters.json'u yukle ve katmanlari onceden iste (cizim yuklenince gorunur). */
export async function loadChars(): Promise<void> {
  try { const r = await fetch(BASE + 'characters.json'); J = await r.json(); } catch { J = null; return; }
  const j = J!;
  // v0.0.5: Muammer'in birlesik characters.json'u 'frames'/'patterns' tasimayabilir -> veriden turet
  j.frames ??= Object.keys((j.kinds?.hen as { frames?: Record<string, unknown> } | undefined)?.frames ?? {}).length ? Object.keys((j.kinds.hen as { frames: Record<string, unknown> }).frames) : ['idle', 'walk0', 'walk1', 'walk2', 'walk3'];
  j.patterns ??= (COLORS as readonly { pattern?: string }[]).map(c => c.pattern).filter((x): x is string => !!x);
  j.plates ??= {};
  for (const k of ['hen', 'rooster', 'chick']) for (const f of j.frames) for (const n of ['body', 'det', 'body_nocomb', 'det_nocomb']) im(`${k}/${f}_${n}.png`);
  for (const k of ['ghost', 'corpse']) { im(`${k}/body.png`); im(`${k}/det.png`); }
  im('hen/brows.png'); im('rooster/brows.png');
  for (const kind of Object.keys(j.overlays)) for (const o of Object.values(j.overlays[kind])) im(o.file);
  for (const p of Object.values(j.plates)) im(p.file);
  for (const pat of j.patterns) for (const k of ['hen', 'rooster', 'chick']) { im(`pat/${k}_${pat}.png`); im(`pat/${k}_${pat}_nocomb.png`); }
  await Promise.all([...imgs.values()].map(i => i.complete ? null : new Promise(r => { i.addEventListener('load', r, { once: true }); i.addEventListener('error', r, { once: true }); })));
}
export const charsReady = () => !!J;
/** Gri maske x renk (carpma), maskenin alfasi korunur. */
function tinted(path: string, img: HTMLImageElement, hex: string) {
  const key = path + hex; let cv = tints.get(key);
  if (!cv) {
    cv = document.createElement('canvas'); cv.width = img.naturalWidth; cv.height = img.naturalHeight;
    const c = cv.getContext('2d')!; c.drawImage(img, 0, 0);
    c.globalCompositeOperation = 'multiply'; c.fillStyle = hex; c.fillRect(0, 0, cv.width, cv.height);
    c.globalCompositeOperation = 'destination-in'; c.drawImage(img, 0, 0);
    tints.set(key, cv);
  }
  return cv;
}
const patternOf = (hex: string) => (COLORS as readonly { id: string; hex: string; pattern?: string }[]).find(c => c.hex === hex)?.pattern;
function overlay(c: Ctx, o: Ov, frame: string) {
  const i = im(o.file); if (!i) return;
  const f = o.frames?.[frame];
  if (!f) { c.drawImage(i, o.x, o.y, o.w, o.h); return; }
  c.save(); c.translate(f.cx, f.cy); c.rotate(f.rot * Math.PI / 180); c.scale(f.sx, f.sy); c.drawImage(i, -o.w / 2, -o.h / 2, o.w, o.h); c.restore();
}

export interface DrawOpts { ctx?: LookCtx }
/** Karakter cizimi. kind yalnizca ctx 'reveal'/'end' iken uygulanir (oyunda herkes tavuk; rol sizmaz). */
export function drawChicken(c: Ctx, x: number, y: number, hex: string, facing: number, walk: number, s = 1, ghost = false, cos?: Cos, kind: ChickKind = 'hen', ctx: LookCtx = 'play', opt?: { noPet?: boolean }) {
  if (!J) return;
  const look = charLook(kind, ctx), K = look.kind, frame = ghost ? 'idle' : walkFrame(walk);
  const [fx, fy] = J.feet, k = s * CHAR_SCALE, now = performance.now();
  // v0.0.6: pet artik govdeye yapisik katman degil (pets.ts). Onizlemelerde karakterin arkasinda (bakis yonunun tersi) durur;
  // oyun dunyasinda main.ts petleri bagimsiz takip eder ve buraya withoutPet(cos) gelir.
  const petId = !ghost && !opt?.noPet ? petOf(cos) : null;
  if (petId) drawPet(c, petId, x - (facing >= 0 ? 1 : -1) * 100 * s, y + 4 * s, facing >= 0 ? 1 : -1, { moving: false, anim: now / 1000 }, s);
  c.save();
  { const fs = faceScale(facing); c.translate(x, y); c.scale(fs.sx * k, fs.sy * k); c.translate(-fx, -fy + (ghost ? 0 : walkBob(walk))); }
  if (ghost) {
    c.translate(0, -60 - Math.sin(now / 380 + x * 0.01) * 26);
    const b = im('ghost/body.png'), d = im('ghost/det.png');
    if (b) c.drawImage(tinted('ghost', b, hex), 0, 0); if (d) c.drawImage(d, 0, 0);
    c.restore(); return;
  }
  // v0.0.5: kostumler tamamen veriden: her slotun overlay'i characters.json'dan, katman (layer) 'pet' | 'body' | 'top'
  const OV = J.overlays[K] ?? {};
  const worn = cos ? COS_SLOTS.filter(sl => cos[sl] && !NAMEPLATE_SLOTS.includes(sl)).map(sl => OV[`${sl}.${COS_ITEMS[sl]?.[cos[sl]]}`]).filter((o): o is Ov => !!o) : [];
  const pets = worn.filter(o => o.layer === 'pet'), bodyL = worn.filter(o => o.layer === 'body'), topL = worn.filter(o => o.layer !== 'pet' && o.layer !== 'body').sort((a, b) => Number(!!a.hidesComb) - Number(!!b.hidesComb));
  const nc = topL.some(o => o.hidesComb) ? '_nocomb' : '';
  // yer golgesi
  c.fillStyle = 'rgba(0,0,0,0.22)'; c.beginPath(); c.ellipse(fx, fy, 130, 26, 0, 0, Math.PI * 2); c.fill();
  void pets; // 1) evcil hayvan: v0.0.6'dan beri pets.ts (bagimsiz, animasyonlu sprite)
  // 2) govde: desenli renkler hazir seritten, digerleri boyanir
  const pat = patternOf(hex);
  const sheet = pat ? im(`pat/${K}_${pat}${nc}.png`) : null;
  if (sheet) { const fi = Math.max(0, J.frames.indexOf(frame)); c.drawImage(sheet, fi * 512, 0, 512, 512, 0, 0, 512, 512); }
  else { const b = im(`${K}/${frame}_body${nc}.png`); if (b) c.drawImage(tinted(`${K}/${frame}_body${nc}`, b, hex), 0, 0); }
  // 3) govde ustu kostum (desen, pantolon)
  for (const o of bodyL) overlay(c, o, frame);
  // 4) detay (ibik, gaga, goz, ayak) — desenli seritte zaten var
  if (!sheet) { const d = im(`${K}/${frame}_det${nc}.png`); if (d) c.drawImage(d, 0, 0); }
  // 5) kizgin kaslar: yalnizca reveal/end (charLook)
  if (look.brows && frame === 'idle') { const br = im(`${K}/brows.png`); if (br) c.drawImage(br, 0, 0); }
  // 6) gozluk, sapka
  for (const o of topL) overlay(c, o, frame);
  c.restore();
}
/** Ceset: oyuncu rengindeki govde + detay; bone=true ise yaninda kemik. */
export function drawCorpse(c: Ctx, x: number, y: number, hex: string, s = 1, bone = false) {
  if (!J) return; const [ax, ay] = J.corpse.anchor, k = s * CHAR_SCALE;
  c.save(); c.translate(x, y); c.scale(k, k); c.translate(-ax, -ay);
  const b = im('corpse/body.png'), d = im('corpse/det.png');
  if (b) c.drawImage(tinted('corpse', b, hex), 0, 0); if (d) c.drawImage(d, 0, 0);
  if (bone) { c.translate(ax + 150, ay - 10); c.rotate(-0.5); c.fillStyle = '#f4efe2'; c.strokeStyle = '#7a6a50'; c.lineWidth = 6;
    c.beginPath(); c.roundRect(-55, -11, 110, 22, 10); for (const [bx, by] of [[-55, -12], [-55, 12], [55, -12], [55, 12]]) { c.moveTo(bx + 16, by); c.arc(bx, by, 16, 0, Math.PI * 2); } c.fill(); c.stroke(); }
  c.restore();
}
/** Isimlik gorseli (plate_<id>.png) varsa dondur. */
export function plateMeta(id: string, slot = 'plate'): { textColor?: string } | null { return (J?.plates[`${slot}.${id}`] ?? J?.plates[id] ?? null) as { textColor?: string } | null; }
export function plateImage(id: string, slot = 'plate'): HTMLImageElement | null { const p = J?.plates[`${slot}.${id}`] ?? J?.plates[id] ?? J?.overlays.hen?.[`${slot}.${id}`]; return p ? im(p.file) : null; }
