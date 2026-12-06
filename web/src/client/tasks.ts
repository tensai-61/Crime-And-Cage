// Gorev ekranlari (v0.0.2): Muammer'in 14 yazisiz final ekrani (public/art/tasks/*.webp, 1920x1080) arka plan,
// etkilesim bu dosyada. Ekran boyali "baslangic durumu"nu gosterir; oyuncu kalan adimlari yapar.
// Cozum (answer) sunucuya gider; sunucu shared/taskdefs.ts check() ile dogrular.
import { taskDef, CASH_COINS, CASH_LEFT, CAM_ZONE } from '../shared/taskdefs.js';
import PANELS from '../shared/data/task-panels.json' with { type: 'json' };
import CUTS from '../shared/data/task-cutouts.json' with { type: 'json' };
type Ctx = CanvasRenderingContext2D;
interface R { x: number; y: number; w: number; h: number }
const r = (x: number, y: number, w: number, h: number): R => ({ x, y, w, h });
const inR = (q: R, x: number, y: number) => x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h;
const cx = (q: R) => q.x + q.w / 2, cy = (q: R) => q.y + q.h / 2;
// v0.0.5 (2): Muammer'in v4 cerceveli panelleri (1920x1080 RGBA, panel x=304 y=108 1312x864; disi saydam). Canli harita
// arkada %35 siyah perdenin altinda gorunur. Isabet kutulari tasks.json tasks[].elements (src/shared/data/task-panels.json).
const W = 1920, H = 1080, PANEL = r(...(PANELS.panel as [number, number, number, number]));
const EL = PANELS.tasks as Record<string, Record<string, number[]>>;
const imgs = new Map<string, HTMLImageElement>();
export const FONT = "'Baloo 2', system-ui, sans-serif";
/** v0.0.5 (3): hareketli ogelerin arka plansiz kesitleri (scripts/task-cutouts.py); yoksa panel resminden kirpilir. */
const cutImgs = new Map<string, HTMLImageElement>();
function cutFor(task: string, q: { x: number; y: number; w: number; h: number }): HTMLImageElement | null {
  const n = (CUTS as Record<string, string>)[`${task}:${q.x},${q.y},${q.w},${q.h}`]; if (!n) return null;
  let im = cutImgs.get(n); if (!im) { im = new Image(); im.src = `/art/tasks/cut/${n}.webp`; cutImgs.set(n, im); }
  return im.complete && im.naturalWidth ? im : null;
}
export function taskImage(file: string) {
  let im = imgs.get(file); if (!im) { im = new Image(); im.src = `/art/tasks/${file}.webp`; imgs.set(file, im); } return im;
}
export interface TaskUI { close(): void }
interface Drag { id: string; from: R; to: string[]; }
/** Gorev ekranini ac. onDone(answer) cozumde, onClose kapatinca. */
export function openTaskScreen(host: HTMLElement, id: string, o: { onDone(a: unknown): void; onClose(): void; sfx?(n: string): void }): TaskUI {
  const def = taskDef(id)!; const img = taskImage(def.file);
  for (const key of Object.keys(CUTS)) if (key.startsWith(id + ':')) { const [x, y, w, h] = key.slice(id.length + 1).split(',').map(Number); cutFor(id, { x, y, w, h }); }
  const els = EL[id] ?? {}, E = (k: string): R => { const b = els[k]; return b ? r(b[0], b[1], b[2], b[3]) : r(0, 0, 0, 0); };
  const CLOSE = E('close'), BAR = E('progress');
  host.innerHTML = ''; const cv = document.createElement('canvas'); cv.className = 'tcanvas'; host.appendChild(cv);
  const c = cv.getContext('2d')!;
  let alive = true, doneAt = 0, shake = 0, last = performance.now();
  const P = { x: 0, y: 0, down: false };
  // ---- gorev durumu ----
  const placed: string[] = [];                 // birakilan surukle ogeleri (sirali)
  const pairs: [string, string][] = [];        // [oge, hedef]
  let drag: (Drag & { ox: number; oy: number }) | null = null;
  const vals: Record<string, number> = { prog: 0, cam: 0.32, camDir: 1, fill: 0.5, angle: -50, shine: 0, pour: 0, scan: 0, 'bolt-2': 0, 'bolt-4': 0 };
  let rot: { id: string; a: number } | null = null, flipped: string[] = [], holding = false, rubLast: { x: number; y: number } | null = null;
  const fail = () => { shake = performance.now(); };
  const finish = (a: unknown) => { if (doneAt) return; doneAt = performance.now(); o.sfx?.('task_complete'); setTimeout(() => { if (alive) o.onDone(a); }, 450); };
  // her gorevin surukle ogeleri ve hedefleri (tasks.json koordinatlari)
  const drags: Record<string, Drag[]> = {
    'kitchen-stove': [{ id: 'havuc', from: E('ingredient-havuc'), to: ['pot'] }, { id: 'patates', from: E('ingredient-patates'), to: ['pot'] }],
    'egg-basket': ['egg-nest1-1', 'egg-nest1-2', 'egg-nest2-1'].map(k => ({ id: k, from: E(k), to: ['basket'] })),
    'cash-register': Object.keys(CASH_COINS).map(k => ({ id: k, from: E(k), to: ['tray'] })),
    'hay-bales': [{ id: 'bale-buyuk', from: E('bale-buyuk'), to: ['slot-buyuk', 'slot-kucuk', 'slot-orta'] }],
    'market-shelves': [{ id: 'product-veg', from: E('product-veg'), to: ['shelf-sebze', 'shelf-meyve', 'shelf-yumurta', 'shelf-sut'] }, { id: 'product-fruit', from: E('product-fruit'), to: ['shelf-sebze', 'shelf-meyve', 'shelf-yumurta', 'shelf-sut'] }],
    'wiring-panel': [{ id: 'kirmizi', from: E('wire-left-kirmizi'), to: ['kirmizi', 'sari', 'yesil', 'mavi'] }, { id: 'yesil', from: E('wire-left-yesil'), to: ['kirmizi', 'sari', 'yesil', 'mavi'] }],
    'feed-machine': [{ id: 'sack', from: E('sack'), to: [] }],
    'trophy-polish': [{ id: 'cloth', from: E('cloth'), to: [] }],
  };
  const targets: Record<string, R> = {
    pot: E('pot'), basket: E('basket'), tray: E('paid-tray'),
    'slot-kucuk': E('slot-kucuk'), 'slot-orta': E('slot-orta'), 'slot-buyuk': E('slot-buyuk'),
    'shelf-yumurta': E('shelf-yumurta'), 'shelf-sut': E('shelf-sut'), 'shelf-sebze': E('shelf-sebze'), 'shelf-meyve': E('shelf-meyve'),
    kirmizi: E('wire-right-kirmizi'), sari: E('wire-right-sari'), yesil: E('wire-right-yesil'), mavi: E('wire-right-mavi'),
    hopper: E('hopper'), trophy: E('trophy'),
  };
  const FUSE: Record<string, R> = Object.fromEntries(['A1', 'A2', 'A3', 'A4', 'B1', 'B2', 'B3', 'B4'].map(k => [k, E(`fuse-${k}`)]));
  const BOLT: Record<string, R> = { 'bolt-2': E('bolt-2'), 'bolt-4': E('bolt-4') };
  const TRACK = E('signal-track'), CUR = E('signal-cursor'), STOP = E('btn-durdur');
  const camX = (v: number) => TRACK.x + v * TRACK.w; // imlec merkezi; yesil bolge [0.72, 0.98] ayni olcekte (tasks.json range)
  const DR = drags[id] ?? [];
  const progress = (): number => {
    switch (id) {
      case 'kitchen-stove': return (1 + placed.length) / 3;
      case 'medical-scanner': return vals.scan / 10000;
      case 'camera-monitors': return doneAt ? 1 : 0;
      case 'fuse-box': return (1 + flipped.length) / 3;
      case 'water-pump': return (vals.fill - 0.5) / 0.25;
      case 'tractor-repair': return (2 + Math.min(1, vals['bolt-2'] / 360) + Math.min(1, vals['bolt-4'] / 360)) / 4;
      case 'egg-basket': return (2 + placed.length) / 5;
      case 'feed-machine': return 0.5 + vals.pour / 2;
      case 'wiring-panel': return (2 + pairs.length) / 4;
      case 'cash-register': return (10 + paid()) / 18;
      case 'scarecrow': return 0.5 + (vals.angle + 50) / 100;
      case 'trophy-polish': return 0.6 + vals.shine * 0.4;
      case 'hay-bales': return (2 + pairs.length) / 3;
      case 'market-shelves': return (2 + pairs.length) / 4;
    }
    return 0;
  };
  const paid = () => placed.reduce((s, k) => s + (CASH_COINS[k] ?? 0), 0);
  // ---- giris ----
  const toLogical = (e: PointerEvent) => { const b = cv.getBoundingClientRect(); P.x = (e.clientX - b.left) / b.width * W; P.y = (e.clientY - b.top) / b.height * H; };
  const used = (k: string) => placed.includes(k) || pairs.some(p => p[0] === k);
  cv.onpointerdown = e => {
    toLogical(e); P.down = true; cv.setPointerCapture(e.pointerId);
    if (inR(CLOSE, P.x, P.y)) { close(); o.onClose(); return; }
    // v0.0.5 (3): panel disi dokunus alttaki oyun tuvaline gecer (Kullan/Bildir/Oldur/Sabotaj panelin altinda kalmasin)
    if (!inR(PANEL, P.x, P.y)) { P.down = false; cv.releasePointerCapture?.(e.pointerId); document.getElementById('cv')?.dispatchEvent(new PointerEvent('pointerdown', e)); return; }
    if (doneAt) return;
    const d = DR.find(d => !used(d.id) && inR(d.from, P.x, P.y));
    if (d) { drag = { ...d, ox: P.x - d.from.x, oy: P.y - d.from.y }; rubLast = { x: P.x, y: P.y }; return; }
    if (id === 'fuse-box') {
      const F = FUSE;
      const k = Object.keys(F).find(k => inR(F[k], P.x, P.y));
      if (k && (k === 'A1' || k === 'B3') && !flipped.includes(k)) { flipped.push(k); o.sfx?.('ui_click'); if (flipped.length === 2) finish(flipped.slice()); }
      else if (k && k !== 'A2') fail();
    }
    if (id === 'camera-monitors' && inR(STOP, P.x, P.y)) { if (vals.cam >= CAM_ZONE[0] && vals.cam <= CAM_ZONE[1]) finish({ v: vals.cam }); else fail(); }
    if (id === 'water-pump' && (inR(E('lever'), P.x, P.y) || inR(E('btn-basili-tut'), P.x, P.y))) holding = true;
    if (id === 'scarecrow' && (inR(E('btn-kaldir'), P.x, P.y) || inR(E('scarecrow'), P.x, P.y))) holding = true;
    if (id === 'tractor-repair') for (const b of ['bolt-2', 'bolt-4']) { const R2 = BOLT[b]; if (inR(R2, P.x, P.y) && vals[b] < 360) rot = { id: b, a: Math.atan2(P.y - cy(R2), P.x - cx(R2)) }; }
  };
  cv.onpointermove = e => {
    toLogical(e);
    if (rot) { const R2 = BOLT[rot.id], a = Math.atan2(P.y - cy(R2), P.x - cx(R2));
      let d = a - rot.a; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; rot.a = a;
      if (d > 0) vals[rot.id] = Math.min(360, vals[rot.id] + d * 180 / Math.PI); // saat yonunde sik
      if (vals['bolt-2'] >= 360 && vals['bolt-4'] >= 360) finish({ 'bolt-2': 360, 'bolt-4': 360 }); }
    if (drag && id === 'trophy-polish' && rubLast && inR(targets.trophy, P.x, P.y)) { vals.shine = Math.min(1, vals.shine + Math.hypot(P.x - rubLast.x, P.y - rubLast.y) / 7000); if (vals.shine >= 1) { drag = null; finish({ shine: 1 }); } }
    rubLast = { x: P.x, y: P.y };
  };
  cv.onpointerup = cv.onpointercancel = e => {
    toLogical(e); P.down = false; holding = false; rot = null;
    if (!drag) return; const d = drag; drag = null;
    const tk = d.to.find(k => inR(targets[k], P.x, P.y)); if (!tk) return;
    if (id === 'kitchen-stove') { const want = ['havuc', 'patates'][placed.length]; if (d.id !== want) return fail(); placed.push(d.id); o.sfx?.('ui_click'); if (placed.length === 2) finish(placed.slice()); }
    else if (id === 'egg-basket') { placed.push(d.id); o.sfx?.('ui_click'); if (placed.length === 3) finish(placed.slice()); }
    else if (id === 'cash-register') { placed.push(d.id); o.sfx?.('ui_click'); const s = paid(); if (s > CASH_LEFT) { placed.length = 0; fail(); } else if (s === CASH_LEFT) finish(placed.slice()); }
    else { // eslestirme
      const ok = id === 'wiring-panel' ? d.id === tk : id === 'hay-bales' ? tk === 'slot-buyuk' : (d.id === 'product-veg' ? tk === 'shelf-sebze' : tk === 'shelf-meyve');
      if (!ok) return fail(); pairs.push([d.id, tk]); o.sfx?.('ui_click');
      const need = id === 'hay-bales' ? 1 : 2; if (pairs.length === need) finish(pairs.slice());
    }
  };
  // ---- cizim ----
  const fit = () => { const b = cv.getBoundingClientRect(), k = Math.min(4096, Math.max(960, Math.round(b.width * (devicePixelRatio || 1)))); if (cv.width !== k) { cv.width = k; cv.height = Math.round(k * H / W); } };
  const crop = (q: R, x: number, y: number, s = 1, a = 0, alpha = 1) => { c.save(); c.globalAlpha = alpha; c.translate(x, y); c.rotate(a); c.scale(s, s); const cu = cutFor(id, q); if (cu) c.drawImage(cu, -q.w / 2, -q.h / 2, q.w, q.h); else c.drawImage(img, q.x, q.y, q.w, q.h, -q.w / 2, -q.h / 2, q.w, q.h); c.restore(); };
  const dim = (q: R) => { c.save(); c.fillStyle = 'rgba(40,24,8,0.55)'; c.beginPath(); c.roundRect(q.x + 10, q.y + 10, q.w - 20, q.h - 20, 30); c.fill(); c.restore(); };
  const check = (x: number, y: number, s = 1) => { c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = '#2f9a35'; c.strokeStyle = '#fff'; c.lineWidth = 8; c.beginPath(); c.arc(0, 0, 44, 0, Math.PI * 2); c.fill(); c.stroke(); c.lineWidth = 12; c.lineCap = 'round'; c.beginPath(); c.moveTo(-20, 2); c.lineTo(-5, 18); c.lineTo(22, -14); c.stroke(); c.restore(); };
  const WIRE: Record<string, string> = { kirmizi: '#e53935', sari: '#fdd835', yesil: '#43a047', mavi: '#1e88e5' };
  const wire = (from: R, x: number, y: number, col: string) => { const sx = from.x + from.w - 40, sy = cy(from); c.save(); c.lineCap = 'round'; c.strokeStyle = '#0006'; c.lineWidth = 38; const path = () => { c.beginPath(); c.moveTo(sx, sy); c.bezierCurveTo(sx + 250, sy, x - 250, y, x, y); c.stroke(); }; path(); c.strokeStyle = col; c.lineWidth = 28; path(); c.restore(); };
  function frame(now: number) {
    if (!alive) return; const dt = Math.min(50, now - last); last = now; fit();
    // zamanla ilerleyenler
    if (!doneAt) {
      if (id === 'medical-scanner') { vals.scan += dt; if (vals.scan >= 10000) finish('scan'); }
      if (id === 'camera-monitors') { vals.cam += vals.camDir * dt / 1100; if (vals.cam > 1) { vals.cam = 1; vals.camDir = -1; } if (vals.cam < 0) { vals.cam = 0; vals.camDir = 1; } }
      if (id === 'water-pump' && holding) { vals.fill = Math.min(0.75, vals.fill + dt / 12000); if (vals.fill >= 0.75) finish({ fill: 0.75 }); }
      if (id === 'scarecrow' && holding) { vals.angle = Math.min(0, vals.angle + dt / 50); if (vals.angle >= 0) finish({ angle: 0 }); }
      if (id === 'feed-machine' && drag && inR(targets.hopper, P.x, P.y)) { vals.pour = Math.min(1, vals.pour + dt / 2200); if (vals.pour >= 1) { drag = null; finish({ pour: 1 }); } }
    }
    const k = cv.width / W; c.setTransform(k, 0, 0, k, 0, 0); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    const sh = shake && now - shake < 300 ? Math.sin((now - shake) / 18) * 14 : 0;
    c.clearRect(0, 0, W, H); c.fillStyle = `rgba(0,0,0,${PANELS.backdrop})`; c.fillRect(0, 0, W, H); // canli harita arkada
    c.save(); c.translate(sh, 0);
    if (img.complete && img.naturalWidth) c.drawImage(img, 0, 0, W, H);
    // gorev ozel katmanlar
    if (id === 'medical-scanner') {
      const T = E('timer'), R0 = Math.min(T.w, T.h) / 2; c.save(); c.fillStyle = '#1b3b2a'; c.strokeStyle = '#7ef29a'; c.lineWidth = 12; c.beginPath(); c.arc(cx(T), cy(T), R0 * 0.92, 0, Math.PI * 2); c.fill(); c.stroke();
      c.strokeStyle = '#3bd16f'; c.lineWidth = 22; c.beginPath(); c.arc(cx(T), cy(T), R0 * 0.78, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, vals.scan / 10000)); c.stroke();
      c.fillStyle = '#eafff0'; c.font = `800 ${Math.round(R0 * 0.8)}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(Math.max(0, Math.ceil(10 - vals.scan / 1000))), cx(T), cy(T) + 8); c.restore();
      const B = E('scanner-bed'), Pl = E('player'), y0 = Pl.y, y1 = B.y + B.h, yy = y0 + (Math.sin(now / 400) * 0.5 + 0.5) * (y1 - y0); c.fillStyle = 'rgba(80,255,140,0.35)'; c.fillRect(B.x, yy - 8, B.w, 16);
    }
    if (id === 'camera-monitors') {
      const pad = r(CUR.x - CUR.w - 24, CUR.y, CUR.w, CUR.h); // boyali imleci solundaki ray parcasiyla ort
      c.drawImage(img, pad.x, pad.y, pad.w, pad.h, CUR.x, CUR.y, CUR.w, CUR.h);
      crop(CUR, camX(vals.cam), cy(CUR));
    }
    if (id === 'fuse-box') for (const f of flipped) { const q = FUSE[f], u = FUSE.A2; c.drawImage(img, u.x, u.y, u.w, u.h, q.x, q.y, q.w, q.h); }
    if (id === 'water-pump') { const T = E('tank'), L = E('fill-line'), bot = T.y + T.h, lvl = (f: number) => bot - f / 0.75 * (bot - cy(L)); const top = lvl(vals.fill), base = lvl(0.5); if (vals.fill > 0.5) { c.fillStyle = 'rgba(60,150,230,0.75)'; c.fillRect(T.x + 10, top, T.w - 20, base - top); } if (holding) { const Bh = E('btn-basili-tut'); c.fillStyle = 'rgba(255,255,255,0.18)'; c.beginPath(); c.roundRect(Bh.x, Bh.y, Bh.w, Bh.h, 40); c.fill(); } }
    if (id === 'tractor-repair') for (const b of ['bolt-2', 'bolt-4']) { const R2 = BOLT[b]; const rad = Math.min(R2.w, R2.h) * 0.42;
      c.save(); c.beginPath(); c.arc(cx(R2), cy(R2), rad, 0, Math.PI * 2); c.clip(); crop(R2, cx(R2), cy(R2), 1, vals[b] * Math.PI / 180); c.restore();
      if (vals[b] >= 360) check(cx(R2) + rad * 0.7, R2.y + 30, 0.8); else { c.save(); c.strokeStyle = '#ffd34dcc'; c.lineWidth = 10; c.setLineDash([24, 18]); c.beginPath(); c.arc(cx(R2), cy(R2), rad + 12, 0, Math.PI * 2 * vals[b] / 360 || 0.001); c.stroke(); c.restore(); } }
    if (id === 'scarecrow' && vals.angle > -50) { const S = E('scarecrow'); dim(S); c.save(); c.translate(S.x + S.w * 0.35, S.y + S.h); c.rotate((vals.angle + 50) * Math.PI / 180); { const cu = cutFor(id, S); if (cu) c.drawImage(cu, -S.w * 0.35, -S.h, S.w, S.h); else c.drawImage(img, S.x, S.y, S.w, S.h, -S.w * 0.35, -S.h, S.w, S.h); } c.restore(); }
    if (id === 'trophy-polish' && vals.shine > 0) { const T = targets.trophy; c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(cx(T), cy(T) - 40, 10, cx(T), cy(T), Math.max(T.w, T.h) * 0.6); g.addColorStop(0, `rgba(255,240,180,${0.5 * vals.shine})`); g.addColorStop(1, 'rgba(255,240,180,0)'); c.fillStyle = g; c.fillRect(T.x, T.y, T.w, T.h); c.restore(); }
    if (id === 'wiring-panel') for (const [l] of pairs) wire(DR.find(d => d.id === l)!.from, targets[l].x + 30, cy(targets[l]), WIRE[l]);
    // birakilan ogeler: kaynak soner, hedefte kucuk kopya
    for (const d of DR) if (used(d.id)) {
      dim(d.from); check(cx(d.from), cy(d.from), 0.8);
      const tk = pairs.find(p => p[0] === d.id)?.[1] ?? d.to[0];
      if (id !== 'wiring-panel' && targets[tk]) { const i = placed.indexOf(d.id); crop(d.from, cx(targets[tk]) + (i >= 0 ? (i - 1) * 60 : 0), cy(targets[tk]) + 20, 0.8); }
    }
    if (id === 'feed-machine' && vals.pour > 0) { c.fillStyle = 'rgba(214,170,90,0.9)'; const T = targets.hopper; c.fillRect(T.x + 30, T.y + T.h * (1 - vals.pour), T.w - 60, T.h * vals.pour); }
    if (drag) { dim(drag.from);
      if (id === 'wiring-panel') wire(drag.from, P.x, P.y, WIRE[drag.id]);
      else crop(drag.from, P.x - drag.ox + drag.from.w / 2, P.y - drag.oy + drag.from.h / 2, id === 'feed-machine' && inR(targets.hopper, P.x, P.y) ? 0.9 : 1, id === 'feed-machine' && inR(targets.hopper, P.x, P.y) ? -0.9 : 0, 0.95); }
    c.restore();
    // ilerleme cubugu (boyalinin ustune)
    const pr = Math.max(0, Math.min(1, doneAt ? 1 : progress()));
    // ilerleme: boyali cubugun ICINE sadece dolgu (PANEL-SPEC: numara yok)
    { const ix = BAR.x + 12, iy = BAR.y + 12, iw = BAR.w - 24, ih = BAR.h - 24;
      c.fillStyle = '#1a0f05'; c.beginPath(); c.roundRect(ix, iy, iw, ih, ih / 2); c.fill();
      if (pr > 0) { const g = c.createLinearGradient(0, iy, 0, iy + ih); g.addColorStop(0, '#7ef06a'); g.addColorStop(1, '#2f9a35'); c.fillStyle = g; c.beginPath(); c.roundRect(ix, iy, Math.max(ih, iw * pr), ih, ih / 2); c.fill(); } }
    // v0.0.3: ekranda ipucu/bilgi yazisi yok (Zeyd)
    if (doneAt) { const a = Math.min(1, (now - doneAt) / 250); c.fillStyle = `rgba(0,0,0,${0.35 * a})`; c.beginPath(); c.roundRect(PANEL.x, PANEL.y, PANEL.w, PANEL.h, 40); c.fill(); check(cx(PANEL), cy(PANEL), 2.4 * a); }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  function close() { alive = false; host.innerHTML = ''; }
  return { close };
}
