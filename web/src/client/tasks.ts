// Gorev ekranlari (v0.0.2): Muammer'in 14 yazisiz final ekrani (public/art/tasks/*.webp, 1920x1080) arka plan,
// etkilesim bu dosyada. Ekran boyali "baslangic durumu"nu gosterir; oyuncu kalan adimlari yapar.
// Cozum (answer) sunucuya gider; sunucu shared/taskdefs.ts check() ile dogrular.
import { taskDef, CASH_COINS, CASH_LEFT, CAM_ZONE } from '../shared/taskdefs.js';
import { getLang } from '../shared/i18n/index.js';
type Ctx = CanvasRenderingContext2D;
interface R { x: number; y: number; w: number; h: number }
const r = (x: number, y: number, w: number, h: number): R => ({ x, y, w, h });
const inR = (q: R, x: number, y: number) => x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h;
const cx = (q: R) => q.x + q.w / 2, cy = (q: R) => q.y + q.h / 2;
const W = 1920, H = 1080, CLOSE = r(1780, 10, 124, 124), HINT = r(24, 18, 110, 110), BAR = r(80, 1008, 1776, 70);
const imgs = new Map<string, HTMLImageElement>();
export const FONT = "'Baloo 2', system-ui, sans-serif";
export function taskImage(file: string) {
  let im = imgs.get(file); if (!im) { im = new Image(); im.src = `/art/tasks/${file}.webp`; imgs.set(file, im); } return im;
}
export interface TaskUI { close(): void }
interface Drag { id: string; from: R; to: string[]; }
/** Gorev ekranini ac. onDone(answer) cozumde, onClose kapatinca. */
export function openTaskScreen(host: HTMLElement, id: string, o: { onDone(a: unknown): void; onClose(): void; sfx?(n: string): void }): TaskUI {
  const def = taskDef(id)!; const img = taskImage(def.file);
  host.innerHTML = ''; const cv = document.createElement('canvas'); cv.className = 'tcanvas'; host.appendChild(cv);
  const c = cv.getContext('2d')!;
  let alive = true, showHint = false, doneAt = 0, shake = 0, last = performance.now();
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
    'kitchen-stove': [{ id: 'havuc', from: r(160, 520, 360, 380), to: ['pot'] }, { id: 'patates', from: r(500, 500, 400, 400), to: ['pot'] }],
    'egg-basket': [{ id: 'egg-nest1-1', from: r(120, 340, 160, 220), to: ['basket'] }, { id: 'egg-nest1-2', from: r(280, 340, 180, 220), to: ['basket'] }, { id: 'egg-nest2-1', from: r(120, 580, 240, 200), to: ['basket'] }],
    'cash-register': Object.entries({ 'coin-5a': r(1340, 615, 150, 100), 'coin-5b': r(1365, 710, 165, 115), 'coin-1a': r(1515, 610, 150, 100), 'coin-1b': r(1545, 720, 130, 90), 'coin-1c': r(1670, 725, 100, 85) }).map(([id, from]) => ({ id, from, to: ['tray'] })),
    'hay-bales': [{ id: 'bale-buyuk', from: r(1180, 620, 700, 380), to: ['slot-buyuk', 'slot-kucuk', 'slot-orta'] }],
    'market-shelves': [{ id: 'product-veg', from: r(620, 640, 360, 340), to: ['shelf-sebze', 'shelf-meyve', 'shelf-yumurta', 'shelf-sut'] }, { id: 'product-fruit', from: r(1000, 640, 360, 340), to: ['shelf-sebze', 'shelf-meyve', 'shelf-yumurta', 'shelf-sut'] }],
    'wiring-panel': [{ id: 'kirmizi', from: r(400, 180, 300, 180), to: ['kirmizi', 'sari', 'yesil', 'mavi'] }, { id: 'yesil', from: r(400, 720, 300, 180), to: ['kirmizi', 'sari', 'yesil', 'mavi'] }],
    'feed-machine': [{ id: 'sack', from: r(280, 400, 620, 580), to: [] }],
    'trophy-polish': [{ id: 'cloth', from: r(1180, 600, 540, 360), to: [] }],
  };
  const targets: Record<string, R> = {
    pot: r(1050, 280, 650, 440), basket: r(1180, 360, 700, 600), tray: r(600, 620, 670, 260),
    'slot-kucuk': r(80, 200, 540, 600), 'slot-orta': r(620, 200, 560, 600), 'slot-buyuk': r(1180, 200, 520, 600),
    'shelf-yumurta': r(40, 220, 480, 400), 'shelf-sut': r(520, 220, 460, 400), 'shelf-sebze': r(980, 220, 420, 400), 'shelf-meyve': r(1400, 220, 480, 400),
    kirmizi: r(1220, 160, 320, 180), sari: r(1220, 340, 320, 180), yesil: r(1220, 520, 320, 180), mavi: r(1220, 700, 320, 200),
    hopper: r(900, 380, 500, 320), trophy: r(620, 220, 660, 640),
  };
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
    if (inR(HINT, P.x, P.y)) { showHint = !showHint; return; }
    if (doneAt) return;
    const d = DR.find(d => !used(d.id) && inR(d.from, P.x, P.y));
    if (d) { drag = { ...d, ox: P.x - d.from.x, oy: P.y - d.from.y }; rubLast = { x: P.x, y: P.y }; return; }
    if (id === 'fuse-box') {
      const F: Record<string, R> = { A1: r(480, 280, 260, 280), A2: r(780, 280, 260, 280), A3: r(1060, 280, 260, 280), A4: r(1340, 280, 260, 280), B1: r(480, 620, 260, 280), B2: r(780, 620, 260, 280), B3: r(1060, 620, 260, 280), B4: r(1340, 620, 260, 280) };
      const k = Object.keys(F).find(k => inR(F[k], P.x, P.y));
      if (k && (k === 'A1' || k === 'B3') && !flipped.includes(k)) { flipped.push(k); o.sfx?.('ui_click'); if (flipped.length === 2) finish(flipped.slice()); }
      else if (k && k !== 'A2') fail();
    }
    if (id === 'camera-monitors' && inR(r(1525, 715, 236, 241), P.x, P.y)) { if (vals.cam >= CAM_ZONE[0] && vals.cam <= CAM_ZONE[1]) finish({ v: vals.cam }); else fail(); }
    if (id === 'water-pump' && (inR(r(80, 300, 320, 400), P.x, P.y) || inR(r(1260, 590, 280, 300), P.x, P.y))) holding = true;
    if (id === 'scarecrow' && (inR(r(1478, 594, 354, 353), P.x, P.y) || inR(r(200, 300, 900, 680), P.x, P.y))) holding = true;
    if (id === 'tractor-repair') for (const b of ['bolt-2', 'bolt-4']) { const R2 = b === 'bolt-2' ? r(1480, 240, 320, 300) : r(1480, 560, 360, 340); if (inR(R2, P.x, P.y) && vals[b] < 360) rot = { id: b, a: Math.atan2(P.y - cy(R2), P.x - cx(R2)) }; }
  };
  cv.onpointermove = e => {
    toLogical(e);
    if (rot) { const R2 = rot.id === 'bolt-2' ? r(1480, 240, 320, 300) : r(1480, 560, 360, 340), a = Math.atan2(P.y - cy(R2), P.x - cx(R2));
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
  const crop = (q: R, x: number, y: number, s = 1, a = 0, alpha = 1) => { c.save(); c.globalAlpha = alpha; c.translate(x, y); c.rotate(a); c.scale(s, s); c.drawImage(img, q.x, q.y, q.w, q.h, -q.w / 2, -q.h / 2, q.w, q.h); c.restore(); };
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
    c.fillStyle = '#2a180a'; c.fillRect(0, 0, W, H);
    c.save(); c.translate(sh, 0);
    if (img.complete && img.naturalWidth) c.drawImage(img, 0, 0, W, H);
    // gorev ozel katmanlar
    if (id === 'medical-scanner') {
      const T = r(1304, 343, 555, 568); c.save(); c.fillStyle = '#1b3b2a'; c.strokeStyle = '#7ef29a'; c.lineWidth = 14; c.beginPath(); c.arc(cx(T), cy(T), 230, 0, Math.PI * 2); c.fill(); c.stroke();
      c.strokeStyle = '#3bd16f'; c.lineWidth = 26; c.beginPath(); c.arc(cx(T), cy(T), 196, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, vals.scan / 10000)); c.stroke();
      c.fillStyle = '#eafff0'; c.font = `800 190px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(Math.max(0, Math.ceil(10 - vals.scan / 1000))), cx(T), cy(T) + 10); c.restore();
      const yy = 300 + (Math.sin(now / 400) * 0.5 + 0.5) * 620; c.fillStyle = 'rgba(80,255,140,0.35)'; c.fillRect(560, yy - 10, 760, 20);
    }
    if (id === 'camera-monitors') {
      const cur = r(520, 720, 180, 240), x = 80 + vals.cam * (1500 - 180);
      c.drawImage(img, 300, 720, 180, 240, 520, 720, 180, 240); // boyali imleci ort
      crop(cur, x + 90, 840);
    }
    if (id === 'fuse-box') for (const f of flipped) { const q = f === 'A1' ? r(480, 280, 260, 280) : r(1060, 620, 260, 280); c.drawImage(img, 780, 280, 260, 280, q.x, q.y, q.w, q.h); }
    if (id === 'water-pump') { const T = r(740, 300, 260, 600); const top = T.y + T.h * (1 - vals.fill), base = T.y + T.h * 0.5; if (vals.fill > 0.5) { c.fillStyle = 'rgba(60,150,230,0.75)'; c.fillRect(T.x, top, T.w, base - top); } if (holding) { c.fillStyle = 'rgba(255,255,255,0.18)'; c.beginPath(); c.roundRect(1260, 590, 280, 300, 40); c.fill(); } }
    if (id === 'tractor-repair') for (const b of ['bolt-2', 'bolt-4']) { const R2 = b === 'bolt-2' ? r(1480, 240, 320, 300) : r(1480, 560, 360, 340); const rad = Math.min(R2.w, R2.h) * 0.42;
      c.save(); c.beginPath(); c.arc(cx(R2), cy(R2), rad, 0, Math.PI * 2); c.clip(); crop(R2, cx(R2), cy(R2), 1, vals[b] * Math.PI / 180); c.restore();
      if (vals[b] >= 360) check(cx(R2) + rad * 0.7, R2.y + 30, 0.8); else { c.save(); c.strokeStyle = '#ffd34dcc'; c.lineWidth = 10; c.setLineDash([24, 18]); c.beginPath(); c.arc(cx(R2), cy(R2), rad + 12, 0, Math.PI * 2 * vals[b] / 360 || 0.001); c.stroke(); c.restore(); } }
    if (id === 'scarecrow' && vals.angle > -50) { const S = r(200, 300, 900, 680); dim(S); c.save(); c.translate(S.x + S.w * 0.35, S.y + S.h); c.rotate((vals.angle + 50) * Math.PI / 180); c.drawImage(img, S.x, S.y, S.w, S.h, -S.w * 0.35, -S.h, S.w, S.h); c.restore(); }
    if (id === 'trophy-polish' && vals.shine > 0) { const T = targets.trophy; c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(cx(T), cy(T) - 60, 10, cx(T), cy(T), 330); g.addColorStop(0, `rgba(255,240,180,${0.5 * vals.shine})`); g.addColorStop(1, 'rgba(255,240,180,0)'); c.fillStyle = g; c.fillRect(T.x, T.y, T.w, T.h); c.restore(); }
    if (id === 'wiring-panel') for (const [l] of pairs) wire(DR.find(d => d.id === l)!.from, targets[l].x + 60, cy(targets[l]), WIRE[l]);
    // birakilan ogeler: kaynak soner, hedefte kucuk kopya
    for (const d of DR) if (used(d.id)) {
      dim(d.from); check(cx(d.from), cy(d.from), 0.8);
      const tk = pairs.find(p => p[0] === d.id)?.[1] ?? d.to[0];
      if (id !== 'wiring-panel' && targets[tk]) { const i = placed.indexOf(d.id); crop(d.from, cx(targets[tk]) + (i >= 0 ? (i - 1) * 90 : 0), cy(targets[tk]) + 40, 0.55); }
    }
    if (id === 'feed-machine' && vals.pour > 0) { c.fillStyle = 'rgba(214,170,90,0.9)'; const T = targets.hopper; c.fillRect(T.x + 60, T.y + T.h * (1 - vals.pour) * 0.8 + 40, T.w - 120, T.h * vals.pour * 0.8 - 20); }
    if (drag) { dim(drag.from);
      if (id === 'wiring-panel') wire(drag.from, P.x, P.y, WIRE[drag.id]);
      else crop(drag.from, P.x - drag.ox + drag.from.w / 2, P.y - drag.oy + drag.from.h / 2, id === 'feed-machine' && inR(targets.hopper, P.x, P.y) ? 0.9 : 1, id === 'feed-machine' && inR(targets.hopper, P.x, P.y) ? -0.9 : 0, 0.95); }
    c.restore();
    // ilerleme cubugu (boyalinin ustune)
    const pr = Math.max(0, Math.min(1, doneAt ? 1 : progress()));
    c.fillStyle = '#3a2410'; c.beginPath(); c.roundRect(BAR.x, BAR.y, BAR.w, BAR.h, 30); c.fill();
    c.fillStyle = '#1a0f05'; c.beginPath(); c.roundRect(BAR.x + 10, BAR.y + 10, BAR.w - 20, BAR.h - 20, 22); c.fill();
    if (pr > 0) { const g = c.createLinearGradient(0, BAR.y, 0, BAR.y + BAR.h); g.addColorStop(0, '#7ef06a'); g.addColorStop(1, '#2f9a35'); c.fillStyle = g; c.beginPath(); c.roundRect(BAR.x + 10, BAR.y + 10, (BAR.w - 20) * pr, BAR.h - 20, 22); c.fill(); }
    // ipucu (istege bagli): soru isareti
    c.fillStyle = showHint ? '#ffd34d' : '#fff3d6'; c.strokeStyle = '#3e250f'; c.lineWidth = 8; c.beginPath(); c.arc(cx(HINT), cy(HINT), 46, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = '#3e250f'; c.font = `800 70px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', cx(HINT), cy(HINT) + 4);
    if (showHint) { const txt = def.hint[getLang()] ?? def.hint.tr; c.font = `800 46px ${FONT}`; const w = Math.min(1500, c.measureText(txt).width + 80);
      c.fillStyle = '#fff3d6ee'; c.strokeStyle = '#6b4423'; c.lineWidth = 8; c.beginPath(); c.roundRect(150, 28, w, 90, 26); c.fill(); c.stroke(); c.fillStyle = '#3a2410'; c.textAlign = 'left'; c.fillText(txt, 190, 76); }
    if (doneAt) { const a = Math.min(1, (now - doneAt) / 250); c.fillStyle = `rgba(0,0,0,${0.35 * a})`; c.fillRect(0, 0, W, H); check(W / 2, H / 2, 2.4 * a); }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  function close() { alive = false; host.innerHTML = ''; }
  return { close };
}
