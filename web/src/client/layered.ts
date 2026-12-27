// True-layered task screens: bg -> items -> fg depth/glass masks, driven by each task's manifest.json.
import { loadImg, imgOk } from './imgload.js';

export type Ctx = CanvasRenderingContext2D;
export interface Rect { x: number; y: number; w: number; h: number }
export interface LayerItem {
  id: string; file: string; x?: number; y?: number; w?: number; h?: number;
  pivot?: [number, number]; role?: string; [k: string]: unknown;
}
export interface FgLayer { id: string; file: string; x?: number; y?: number; w?: number; h?: number }
export interface LayerManifest {
  taskId?: string; canvas: { w: number; h: number };
  activePanel?: Rect; uiSlots?: { progress?: Rect; close?: Rect };
  zOrder?: string[]; items?: LayerItem[]; foregroundLayers?: FgLayer[]; fgLayers?: FgLayer[];
  zones?: Record<string, unknown>; [k: string]: unknown;
}
export type LayerMap = 'farm' | 'mars' | 'cargo';
export interface LayerPack {
  map: LayerMap; id: string; man: LayerManifest;
  bg: HTMLImageElement; items: Map<string, HTMLImageElement>; fgs: { id: string; img: HTMLImageElement; layer: FgLayer }[];
}

const cache = new Map<string, LayerPack>();
const pending = new Map<string, Promise<LayerPack>>();
const imgs = new Map<string, HTMLImageElement>();

const img = (src: string) => loadImg(imgs, src);
const ready = (im: HTMLImageElement | undefined) => imgOk(im);

export function layeredBase(map: LayerMap, id: string) {
  return `/art/tasks/layered/${map}/${id}`;
}

export function loadLayered(map: LayerMap, id: string): Promise<LayerPack> {
  const key = `${map}:${id}`;
  const hit = cache.get(key); if (hit) return Promise.resolve(hit);
  const wait = pending.get(key); if (wait) return wait;
  const p = (async () => {
    const base = layeredBase(map, id);
    const man = await (await fetch(`${base}/manifest.json`)).json() as LayerManifest;
    const bg = img(`${base}/bg.webp`);
    const items = new Map<string, HTMLImageElement>();
    for (const it of man.items ?? []) items.set(it.id, img(`${base}/items/${it.id}.webp`));
    const fgList = [...(man.foregroundLayers ?? []), ...(man.fgLayers ?? [])];
    const fgs = fgList.map(layer => {
      const file = layer.file.replace(/\.png$/i, '.webp');
      return { id: layer.id, img: img(`${base}/${file}`), layer };
    });
    const pack: LayerPack = { map, id, man, bg, items, fgs };
    cache.set(key, pack);
    return pack;
  })();
  pending.set(key, p);
  return p;
}

export function itemOf(man: LayerManifest, id: string): LayerItem | undefined {
  return (man.items ?? []).find(i => i.id === id);
}
export function itemRect(it: LayerItem | undefined): Rect {
  return { x: it?.x ?? 0, y: it?.y ?? 0, w: it?.w ?? 0, h: it?.h ?? 0 };
}
export function zoneRect(z: unknown): Rect | null {
  if (!z || typeof z !== 'object') return null;
  const o = z as Record<string, number>;
  if (typeof o.x === 'number' && typeof o.w === 'number') return { x: o.x, y: o.y, w: o.w, h: o.h };
  if (typeof o.cx === 'number' && typeof o.r === 'number') return { x: o.cx - o.r, y: o.cy - o.r, w: o.r * 2, h: o.r * 2 };
  return null;
}

export function drawItem(c: Ctx, pack: LayerPack, id: string, opt: { x?: number; y?: number; rot?: number; sx?: number; sy?: number; alpha?: number; clip?: Rect } = {}) {
  const it = itemOf(pack.man, id), im = pack.items.get(id);
  if (!it || !ready(im)) return;
  const w = it.w ?? im.naturalWidth, h = it.h ?? im.naturalHeight;
  const px = it.pivot?.[0] ?? 0.5, py = it.pivot?.[1] ?? 0.5;
  const x = opt.x ?? ((it.x ?? 0) + w * px), y = opt.y ?? ((it.y ?? 0) + h * py);
  c.save();
  if (opt.clip) { c.beginPath(); c.rect(opt.clip.x, opt.clip.y, opt.clip.w, opt.clip.h); c.clip(); }
  c.globalAlpha = opt.alpha ?? 1;
  c.translate(x, y); if (opt.rot) c.rotate(opt.rot); c.scale(opt.sx ?? 1, opt.sy ?? 1);
  c.drawImage(im, -w * px, -h * py, w, h);
  c.restore();
}

export function drawFillColumn(c: Ctx, pack: LayerPack, id: string, fill: number, mask?: Rect | null) {
  const it = itemOf(pack.man, id), im = pack.items.get(id);
  if (!it || !ready(im)) return;
  const box = mask ?? itemRect(it);
  const t = Math.max(0, Math.min(1, fill));
  const h = box.h * t;
  c.save();
  c.beginPath(); c.rect(box.x, box.y, box.w, box.h); c.clip();
  c.drawImage(im, box.x, box.y + box.h - h, box.w, h);
  c.restore();
}

export function drawBg(c: Ctx, pack: LayerPack) {
  if (ready(pack.bg)) c.drawImage(pack.bg, 0, 0, 1920, 1080);
}
export function drawFgs(c: Ctx, pack: LayerPack) {
  for (const fg of pack.fgs) if (ready(fg.img)) c.drawImage(fg.img, fg.layer.x ?? 0, fg.layer.y ?? 0, fg.layer.w ?? 1920, fg.layer.h ?? 1080);
}

export function drawProgress(c: Ctx, bar: Rect, pr: number, gold = false) {
  const ix = bar.x + 12, iy = bar.y + 12, iw = bar.w - 24, ih = Math.max(8, bar.h - 24);
  c.fillStyle = '#1a0f05'; c.beginPath(); c.roundRect(ix, iy, iw, ih, ih / 2); c.fill();
  if (pr > 0) {
    const g = c.createLinearGradient(0, iy, 0, iy + ih);
    if (gold) { g.addColorStop(0, '#ffe27a'); g.addColorStop(1, '#e0a020'); }
    else { g.addColorStop(0, '#7ef06a'); g.addColorStop(1, '#2f9a35'); }
    c.fillStyle = g; c.beginPath(); c.roundRect(ix, iy, Math.max(ih, iw * pr), ih, ih / 2); c.fill();
  }
}

export function drawCheck(c: Ctx, x: number, y: number, s = 1) {
  c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = '#2f9a35'; c.strokeStyle = '#fff'; c.lineWidth = 8;
  c.beginPath(); c.arc(0, 0, 44, 0, Math.PI * 2); c.fill(); c.stroke();
  c.lineWidth = 12; c.lineCap = 'round'; c.beginPath(); c.moveTo(-20, 2); c.lineTo(-5, 18); c.lineTo(22, -14); c.stroke(); c.restore();
}

export function hit(q: Rect, x: number, y: number) {
  return q.w > 0 && x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h;
}

export async function preloadLayered(): Promise<void> {
  const idx = await (await fetch('/art/tasks/layered/index.json')).json() as { farm: string[]; mars: string[]; cargo?: string[] };
  await Promise.all([
    ...idx.farm.map(id => loadLayered('farm', id)),
    ...idx.mars.map(id => loadLayered('mars', id)),
    ...(idx.cargo ?? []).map(id => loadLayered('cargo', id)),
  ]);
}
