// Tum cizimler bize ait: prosedurel tavuk karakter (chicken.ts), harita, HUD ikonlari.
import { loadImg, imgOk } from './imgload.js';
import { MapDef, Room } from '../shared/map.js';
import { drawSprite, spriteDef, floorPattern } from './art.js';
import { rr } from './procart.js';
import { drawChicken } from './chicken.js';
export { rr };

export const W = 1920, H = 1080;
type Ctx = CanvasRenderingContext2D;


/** Oyuncu karakteri: prosedurel tavuk / horoz / civciv (chicken.ts). (x,y) = ayak hizasi. */
export { drawChicken };

const WALL = 46;
// ---- Boyali harita karolari (map-v2) ----
type TileInfo = { c: number; r: number; x: number; y: number; w: number; h: number };
/** v0.0.6: Muammer'in map-v5'i (3/4 ustten duvar yuzleri, dikis duzeltmesi, keskin esyalar). */
export const MAP_ART = 'map-v5';
/** v0.0.6 dikis duzeltmesi (tiles.json drawHint): karo hedefini cihaz pikselinde TAM SAYIYA yuvarla ve +1 px bindir;
 *  zoom 1.1'de karo sinirinda ince cizgi kalmaz. a/d = olcek, e/f = oteleme (ctx.getTransform). */
export function tileDest(t: { x: number; y: number; w: number; h: number }, a: number, d: number, e: number, f: number) {
  const dx = Math.floor(t.x * a + e), dy = Math.floor(t.y * d + f);
  return { dx, dy, dw: Math.floor((t.x + t.w) * a + e) - dx + 1, dh: Math.floor((t.y + t.h) * d + f) - dy + 1 };
}
let tileList: TileInfo[] | null = null, tileReq = false, farmTileSize = 2048;
/** v0.0.6 (2) Hata 6 (gorunmez duvar): kenar karolari (sag sutun 1536 genis, alt satir 224 yuksek) DOSYADA 2048x2048 (dolgu).
 *  Eskiden kaynak = tum dosya (naturalWidth x naturalHeight) aliniyordu: sag sutun %75 yatayda, alt satir dikeyde EZILIYOR,
 *  Havuz/Banyolar/Saglik/Market dogusunda gorsel duvarlar carpismadan 380 px'e kadar kayiyordu (duvardan gecme + bos yerde
 *  takilma). Kaynak = karonun gercek w/h'si (dosya olcegine gore: hi 2048, lo 1024). */
export function tileSrc(t: { w: number; h: number }, natW: number, natH: number, size = 2048) {
  return { sw: Math.min(natW, Math.round(natW * t.w / size)), sh: Math.min(natH, Math.round(natH * t.h / size)) };
}
const tileImgs = new Map<string, HTMLImageElement>();
/** Kalite katmani: dusuk DPR / kucuk ekran (mobil) = yarim cozunurluk (lo), digerleri tam (hi). */
export function mapTier(screenW = innerWidth, screenH = innerHeight, dpr = devicePixelRatio || 1): 'hi' | 'lo' {
  return Math.max(screenW, screenH) * dpr >= 1700 && Math.min(screenW, screenH) * dpr >= 900 ? 'hi' : 'lo';
}
/** view ile kesisen karolar (testlerde de kullanilir). */
export function tilesInView(list: TileInfo[], view: { x0: number; y0: number; x1: number; y1: number }): TileInfo[] {
  return list.filter(t => t.x < view.x1 && t.x + t.w > view.x0 && t.y < view.y1 && t.y + t.h > view.y0);
}
function tileImg(tier: string, t: TileInfo, art = MAP_ART): HTMLImageElement | null {
  const src = `/art/${art}/${tier}/c${t.c}_r${t.r}.webp`;
  let im = tileImgs.get(src); if (!im) { im = loadImg(tileImgs, src); } // v0.0.9 (1): hata olursa yeniden denenir
  return imgOk(im) ? im : null;
}
/** v0.0.7 (1): harita bazli karo klasoru (Ciftlik map-v5, Mars map-mars); tiles.json klasor basina bir kez */
const tileSets = new Map<string, { list: TileInfo[] | null; size: number; req: boolean }>();
function drawTiles(c: Ctx, m: MapDef, view: { x0: number; y0: number; x1: number; y1: number }) {
  const art = m.tiles ?? MAP_ART, bg = m.bg ?? 'map.farm';
  let ts = tileSets.get(art); if (!ts) { ts = { list: null, size: 2048, req: false }; tileSets.set(art, ts); }
  if (art === MAP_ART && tileList) { ts.list = tileList; ts.size = farmTileSize; }
  if (!ts.list && !ts.req) { const T = ts; T.req = true; fetch(`/art/${art}/tiles.json`).then(r => r.json()).then(j => { T.list = j.tiles; T.size = j.tile ?? 2048; if (art === MAP_ART) { tileList = j.tiles; farmTileSize = T.size; } }).catch(() => { T.req = false; }); }
  const B = m.bounds, list = ts.list, tileSize = ts.size;
  if (!list) { drawSprite(c, bg, B.x0, B.y0, { w: B.x1 - B.x0, h: B.y1 - B.y0 }); return; }
  const tier = mapTier();
  const M = c.getTransform(), axisAligned = M.b === 0 && M.c === 0;
  for (const t of tilesInView(list, view)) {
    const im = tileImg(tier, t, art) ?? (tier === 'hi' ? tileImg('lo', t, art) : null);
    if (im && axisAligned) { // cihaz pikselinde tam sayi + 1 px bindirme
      const q = tileDest(t, M.a, M.d, M.e, M.f);
      const sr = tileSrc(t, im.naturalWidth, im.naturalHeight, tileSize);
      c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(im, 0, 0, sr.sw, sr.sh, q.dx, q.dy, q.dw, q.dh); c.restore();
    } else if (im) { const sr = tileSrc(t, im.naturalWidth, im.naturalHeight, tileSize); c.drawImage(im, 0, 0, sr.sw, sr.sh, t.x, t.y, t.w, t.h); }
    else { c.save(); c.beginPath(); c.rect(t.x, t.y, t.w, t.h); c.clip(); drawSprite(c, bg, B.x0, B.y0, { w: B.x1 - B.x0, h: B.y1 - B.y0 }); c.restore(); }
  }
}
/** Harita: once duvar (genisletilmis), sonra zemin, desen, esyalar, etiketler. */
export function drawMap(c: Ctx, m: MapDef, view: { x0: number; y0: number; x1: number; y1: number }, labels = true) {
  const all = [...m.rooms, ...m.corridors];
  const vis = (r: { x0: number; y0: number; x1: number; y1: number }) => r.x1 + WALL > view.x0 && r.x0 - WALL < view.x1 && r.y1 + WALL > view.y0 && r.y0 - WALL < view.y1;
  // Arka plan gorseli (manifest, ornek: map.farm) varsa oda zemini yerine o cizilir.
  if (m.bg && spriteDef(m.bg)) {
    const B = m.bounds; c.fillStyle = '#1a1410'; c.fillRect(B.x0 - 2000, B.y0 - 2000, B.x1 - B.x0 + 4000, B.y1 - B.y0 + 4000);
    // v0.0.3: Muammer'in boyali 7680x4320 haritasi, 2048'lik karolar; yalnizca gorunen karolar cizilir. Karo yuklenmediyse
    // kucuk onizleme (map.farm, 2560) o bolgeye olcekli cizilir.
    if (m.bg === 'map.farm' || m.tiles) { drawTiles(c, m, view); return; } // v0.0.7 (1) Mars karolari
    drawSprite(c, m.bg, B.x0, B.y0, { w: B.x1 - B.x0, h: B.y1 - B.y0 }); return;
  }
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
    c.font = '700 64px "Baloo 2", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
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
  // v0.0.6: ikon kisa kenara gore (genis 'Baslat' dugmesinde ucgen yaziyla cakismasin)
  const cx = b.x + b.w / 2, cy = b.y + b.h * 0.40, sz = Math.min(b.w * 0.667, b.h * 0.62);
  drawSprite(c, `icon.${icon}`, cx, cy, { w: sz, h: sz, tint: accent });
  c.fillStyle = accent;
  if (label) {
    let fs = Math.round(b.h * 0.15); c.font = `800 ${fs}px "Baloo 2", system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    while (fs > 10 && c.measureText(label).width > b.w * 0.9) { fs--; c.font = `800 ${fs}px "Baloo 2", system-ui, sans-serif`; } // v0.0.5 (3): uzun etiket tasmaz
    c.fillText(label, cx, b.y + b.h * 0.84);
  }
  c.restore();
}

export function text(c: Ctx, s: string, x: number, y: number, size: number, color = '#fff', align: CanvasTextAlign = 'center', weight = 700) {
  c.font = `${weight} ${size}px "Baloo 2", system-ui, sans-serif`; c.textAlign = align; c.textBaseline = 'middle';
  c.lineWidth = Math.max(3, size / 8); c.strokeStyle = '#000a'; c.strokeText(s, x, y);
  c.fillStyle = color; c.fillText(s, x, y);
}

/** Ahsap isim tabelasi (main-menu-lobby.jpg): lobide oyuncu adlarinin arkasi. */
export function woodSign(c: Ctx, cx: number, cy: number, w: number, h: number) {
  c.save();
  const g = c.createLinearGradient(0, cy - h / 2, 0, cy + h / 2); g.addColorStop(0, '#9a6634'); g.addColorStop(1, '#7a4b22');
  c.fillStyle = '#2a180a'; rr(c, cx - w / 2, cy - h / 2 + 5, w, h, 9); c.fill();
  c.fillStyle = g; c.strokeStyle = '#4e2f12'; c.lineWidth = 4; rr(c, cx - w / 2, cy - h / 2, w, h, 9); c.fill(); c.stroke();
  c.fillStyle = '#3e250f'; for (const dx of [-w / 2 + 10, w / 2 - 10]) { c.beginPath(); c.arc(cx + dx, cy, 4, 0, Math.PI * 2); c.fill(); }
  c.restore();
}
