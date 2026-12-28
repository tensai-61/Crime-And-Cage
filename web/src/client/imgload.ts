// v0.0.9 (1) guvenilir gorsel yukleme: dokular / karolar / sprite'lar bazen (ag kesintisi, mobil baglanti, gecici 5xx)
// yuklenmiyordu ve basarisiz <img> onbellekte sonsuza kadar kaliyordu; o doku sayfa yenilenene kadar hic gelmiyordu.
// Cozum: hata olursa artan bekleme (0,6 / 1,5 / 3,5 / 7 sn) ile ve onbellek kirici '?r=' parametresiyle yeniden denenir.
// Basarisiz gorsel asla "yuklendi" sayilmaz (imgOk). Bazi denemelerden sonra elle "Tekrar dene" dugmesi gosterilir.
let artResolver: (src: string) => string = s => s;
/** v0.1.0 (2) Texture Pack+: etkin paket yolu varsa onu, yoksa varsayilan yolu kullan. */
export function setArtResolver(f: (src: string) => string) { artResolver = f; }
export function resolveArtSrc(src: string) { try { return artResolver(src) || src; } catch { return src; } }

const MAX_TRIES = 5;
const DELAYS = [600, 1500, 3500, 7000];
interface Ent { img: HTMLImageElement; src: string; tries: number; failed: boolean; timer: number }
const ents = new Map<HTMLImageElement, Ent>();
const byKey = new Map<string, Ent>();
const failedKeys = new Set<string>();
const listeners = new Set<() => void>();
export const imgStats = { failed: 0, retried: 0, recovered: 0 };

function notify() { imgStats.failed = failedKeys.size; for (const f of listeners) f(); }
export function onImgStatus(f: () => void) { listeners.add(f); f(); }

const bust = (src: string, n: number) => n === 0 ? src : src + (src.includes('?') ? '&' : '?') + 'r=' + n + '_' + Date.now().toString(36);

function start(e: Ent) {
  e.img.onload = () => {
    if (!(e.img.naturalWidth > 0)) { fail(e); return; }
    if (e.failed || e.tries) imgStats.recovered++;
    e.failed = false; failedKeys.delete(e.src); notify();
  };
  e.img.onerror = () => fail(e);
  e.img.src = bust(e.src, e.tries);
}
function fail(e: Ent) {
  e.failed = true;
  if (e.tries < MAX_TRIES) {
    const d = DELAYS[Math.min(e.tries, DELAYS.length - 1)];
    e.tries++; imgStats.retried++;
    clearTimeout(e.timer);
    e.timer = window.setTimeout(() => start(e), d);
  } else failedKeys.add(e.src);
  notify();
}

/** Onbellekten ya da yeni: ayni anahtar icin hep ayni <img>. Anahtar = sorgu parametresiz kaynak. */
export function loadImg(cache: Map<string, HTMLImageElement>, src: string, decoding: 'async' | 'auto' = 'async'): HTMLImageElement {
  let im = cache.get(src);
  if (im) return im;
  im = new Image(); im.decoding = decoding;
  const e: Ent = { img: im, src: resolveArtSrc(src), tries: 0, failed: false, timer: 0 };
  ents.set(im, e); byKey.set(src, e); cache.set(src, im);
  start(e);
  return im;
}
/** Cizim korumasi: yalniz gercekten yuklenmis (naturalWidth > 0) gorsel cizilir. */
export const imgOk = (im: HTMLImageElement | null | undefined): im is HTMLImageElement => !!im && im.complete && im.naturalWidth > 0;

/** Kalici olarak basarisiz olanlari hemen yeniden dene (Tekrar dene dugmesi / tekrar baglanti). */
export function retryFailedImages() {
  for (const k of [...failedKeys]) { const e = byKey.get(k); if (!e) continue; failedKeys.delete(k); e.tries = 0; e.failed = true; start(e); }
  notify();
}
export const failedImageCount = () => failedKeys.size;
if (typeof addEventListener === 'function') addEventListener('online', () => retryFailedImages());
