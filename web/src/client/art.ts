// Gorsel varlik sistemi: /art/manifest.json + ayni klasordeki PNG'ler. Dosya yoksa prosedurel yedek cizilir.
import { DEFAULT_SPRITES, PROC, SpriteDef } from './procart.js';
import { loadImg, imgOk } from './imgload.js';

type Ctx = CanvasRenderingContext2D;
interface Loaded { def: SpriteDef; img: HTMLImageElement | null; }
const sprites = new Map<string, Loaded>();
const tintCache = new Map<string, HTMLCanvasElement>();
export const ART = { ready: false, base: '/art/', loaded: 0, missing: [] as string[], sprites };
(window as unknown as { __uuArt: typeof ART }).__uuArt = ART;

export async function loadArt(base = '/art/'): Promise<void> {
  ART.base = base;
  let defs: Record<string, SpriteDef> = { ...DEFAULT_SPRITES };
  try {
    let r: Response | null = null;
    for (let i = 0; i < 3 && !(r && r.ok); i++) { // v0.0.9 (1): manifest gecici hatada yeniden denenir
      try { r = await fetch(base + 'manifest.json' + (i ? '?r=' + i : ''), { cache: 'no-cache' }); } catch { r = null; }
      if (!(r && r.ok) && i < 2) await new Promise(ok => setTimeout(ok, 500 * (i + 1)));
    }
    if (!r) throw new Error('manifest');
    if (r && r.ok) { const j = await r.json(); if (j && typeof j.sprites === 'object') defs = { ...defs, ...j.sprites }; }
  } catch { /* manifest yok: varsayilanlar */ }
  // v0.0.9 (1): yukleme zaman asimi + yeniden deneme (imgload). Basarisiz sprite 'null' olarak kalici saklanmaz:
  // ayni <img> yeniden denemeyle sonradan yuklenirse cizimde kendiliginden gorunur.
  const cache = new Map<string, HTMLImageElement>();
  await Promise.all(Object.entries(defs).map(([name, def]) => new Promise<void>(done => {
    const img = loadImg(cache, base + def.file);
    sprites.set(name, { def, img });
    let fin = false; const ok = () => { if (fin) return; fin = true; ART.loaded++; done(); };
    const bad = () => { if (fin) return; fin = true; if (!ART.missing.includes(name)) ART.missing.push(name); done(); };
    if (img.complete && img.naturalWidth > 0) return ok();
    img.addEventListener('load', ok); img.addEventListener('error', bad);
    setTimeout(bad, 12000); // ilk deneme cok uzun surerse oyun beklemesin (yukleme arkada yeniden denenir)
  })));
  tintCache.clear();
  ART.ready = true;
}

/** Renk maskesi: gri tonlu maske x oyuncu rengi (carpma), maskenin saydamligi korunur. */
function tinted(name: string, img: HTMLImageElement, color: string) {
  const key = name + color;
  let cv = tintCache.get(key);
  if (!cv) {
    cv = document.createElement('canvas'); cv.width = img.naturalWidth; cv.height = img.naturalHeight;
    const c = cv.getContext('2d')!;
    c.drawImage(img, 0, 0);
    c.globalCompositeOperation = 'multiply'; c.fillStyle = color; c.fillRect(0, 0, cv.width, cv.height);
    c.globalCompositeOperation = 'destination-in'; c.drawImage(img, 0, 0);
    tintCache.set(key, cv);
  }
  return cv;
}

export function spriteDef(name: string): SpriteDef | undefined { return sprites.get(name)?.def ?? DEFAULT_SPRITES[name]; }

/** Sprite'i (x,y) capa noktasina ciz. w/h verilmezse manifest boyutu. Dosya yoksa prosedurel yedek. */
export function drawSprite(c: Ctx, name: string, x: number, y: number, o: { w?: number; h?: number; tint?: string; flip?: boolean; rot?: number } = {}) {
  const L = sprites.get(name), def = L?.def ?? DEFAULT_SPRITES[name];
  if (!def) return;
  const w = o.w ?? def.w, h = o.h ?? def.h;
  c.save(); c.translate(x, y);
  if (o.rot) c.rotate(o.rot);
  if (o.flip) c.scale(-1, 1);
  if (L?.img && imgOk(L.img)) {
    const src = def.tint === 'mask' ? tinted(name, L.img, o.tint ?? '#ffffff') : L.img;
    c.drawImage(src, -def.ax / def.w * w, -def.ay / def.h * h, w, h);
  } else {
    const proc = PROC[name];
    if (proc) { c.scale(w / def.w, h / def.h); proc(c, o.tint ?? '#ffffff'); }
  }
  c.restore();
}

/** Zemin dokusu (desen). */
export function floorPattern(c: Ctx): CanvasPattern | null {
  const L = sprites.get('tile.floor');
  if (!L?.img || !imgOk(L.img)) return null;
  const p = c.createPattern(L.img, 'repeat');
  p?.setTransform(new DOMMatrix().scale(L.def.w / L.img.naturalWidth, L.def.h / L.img.naturalHeight));
  return p;
}
