// v0.0.7 (2): Mars gorev ekranlari (sahibin onayladigi final paneller, public/art/tasks/mars/*.webp, 1920x1080).
// Ciftlik panelleriyle ayni cerceve: panel 304,108 1312x864, arka plan %35 siyah, ilerleme cubugunu oyun cizer.
// Etkilesim bu dosyada; cozum (answer) sunucunun dogruladigi gecici Ciftlik panel kuralina (MARS_TASK_GAME) uygun uretilir.
import { loadImg } from './imgload.js';
import PANELS from '../shared/data/task-panels.json' with { type: 'json' };
import { FONT, type TaskUI } from './tasks.js';
type Ctx = CanvasRenderingContext2D;
interface R { x: number; y: number; w: number; h: number }

const r = (x: number, y: number, w: number, h: number): R => ({ x, y, w, h });
const rr = (b: Box): R => r(b[0], b[1], b[2], b[3]);
const inR = (q: R, x: number, y: number) => q.w > 0 && x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h;
const cx = (q: R) => q.x + q.w / 2, cy = (q: R) => q.y + q.h / 2;
const W = 1920, H = 1080, PANEL = r(...(PANELS.panel as [number, number, number, number]));
import { MARS_PANELS, splitOverlaps, shuffleTubes, VIALS, DISK_COLORS, type Box } from '../shared/marsTasks.js';
export { marsPanelKey, MARS_PANELS, MARS_PANEL_KEYS, splitOverlaps, boxesOverlap, shuffleTubes, DISK_COLORS } from '../shared/marsTasks.js';
const imgs = new Map<string, HTMLImageElement>();
function marsImage(file: string) { let im = imgs.get(file); if (!im) { im = loadImg(imgs, '/art/tasks/mars/' + file + '.webp'); } return im; }

export function openMarsTaskScreen(host: HTMLElement, key: string, o: { onDone(a: unknown): void; onClose(): void; sfx?(n: string): void }): TaskUI {
  const def = MARS_PANELS[key], img = marsImage(def.file);
  let els: Record<string, Box> = def.elements;
  if (key === '09') els = splitOverlaps(splitOverlaps(els, ['slot-kirmizi', 'slot-mavi', 'slot-yesil', 'slot-sari']), ['disk-1', 'disk-2', 'disk-3', 'disk-4']);
  const E = (k: string): R => { const b = els[k]; return b ? rr(b) : r(0, 0, 0, 0); };
  const CLOSE = E('close'), BAR = E('progress');
  host.innerHTML = ''; const cv = document.createElement('canvas'); cv.className = 'tcanvas'; host.appendChild(cv);
  const c = cv.getContext('2d')!;
  cv.title = def.title; // Turkce baslik ipucu (ekranda yazi yok)
  let alive = true, doneAt = 0, shake = 0, last = performance.now(), t = 0;
  const P = { x: 0, y: 0, down: false };
  const fail = () => { shake = performance.now(); };
  const finish = (a: unknown) => { if (doneAt) return; doneAt = performance.now(); o.sfx?.('task_complete'); setTimeout(() => { if (alive) o.onDone(a); }, 450); };
  const click = () => o.sfx?.('ui_click');
  // ---- durum ----
  const placed = new Set<string>();
  let drag: { id: string; from: R; ox: number; oy: number; src: R } | null = null;
  let holding = false, slider: string | null = null;
  // 01: her kaydiricinin hedefi; baslangicta hedeften uzak
  const sTarget = [0, 1, 2].map(() => 0.3 + Math.random() * 0.4);
  const sVal = sTarget.map(v => v > 0.5 ? v - 0.3 - Math.random() * 0.15 : v + 0.3 + Math.random() * 0.15);
  const SL = ['slider-1', 'slider-2', 'slider-3'];
  const sOk = (i: number) => Math.abs(sVal[i] - sTarget[i]) <= 0.06;
  // 03
  let pumps = 0, pumpAnim = 0;
  // 04
  let pouchIn = false, heat = 0;
  // 05
  let scan = 0;
  // 06
  const tubeOrder = shuffleTubes(3);
  const vialHome = VIALS.map(v => E('vial-' + v));
  const vialSrc = (v: number) => vialHome[v];
  const vialAt = (slot: number) => vialHome[slot];
  // 07/08
  const hit = new Set<string>();
  // 09
  const diskPlaced = new Map<string, string>(); // disk -> renk
  // 10
  let camX = Math.random() < 0.5 ? 0.05 + Math.random() * 0.15 : 0.8 + Math.random() * 0.15;
  let camY = Math.random() < 0.5 ? 0.05 + Math.random() * 0.15 : 0.8 + Math.random() * 0.15;
  // 11a/11b
  let dl = 0;
  const DEBRIS = ['debris-algae', 'debris-leaf', 'debris-pebble', 'debris-weeds', 'debris-bolt'];
  const METEORS = [1, 2, 3, 4, 5].map(i => 'meteor-' + i), CAPS = [1, 2, 3, 4].map(i => 'capsule-' + i);
  const diskColor = (id: string) => DISK_COLORS[+id.slice(5) - 1];

  const progress = (): number => {
    switch (key) {
      case '01': return SL.filter((_, i) => sOk(i)).length / 3;
      case '02': return placed.size / DEBRIS.length;
      case '03': return Math.min(1, pumps / 8);
      case '04': return pouchIn ? 0.3 + 0.7 * heat : 0;
      case '05': return scan / 10000;
      case '06': return placed.size / 3;
      case '07': return hit.size / 5;
      case '08': return hit.size / 4;
      case '09': return diskPlaced.size / 4;
      case '10': return doneAt ? 1 : Math.max(0, 1 - Math.hypot(camX - 0.5, camY - 0.5) * 1.6);
      case '11a': return dl;
      case '11b': return placed.has('cartridge') ? 1 : 0;
    }
    return 0;
  };
  const sliderAt = (id: string, v: number) => { const q = E(id); return q.y + (1 - v) * q.h; };
  // ---- giris ----
  const toLogical = (e: PointerEvent) => { const b = cv.getBoundingClientRect(); P.x = (e.clientX - b.left) / b.width * W; P.y = (e.clientY - b.top) / b.height * H; };
  const setSlider = (id: string) => {
    if (key === '01') { const i = SL.indexOf(id), q = E(id); sVal[i] = Math.max(0, Math.min(1, 1 - (P.y - q.y) / q.h)); if (SL.every((_, j) => sOk(j))) finish(['A1', 'B3']); }
    if (key === '10') { if (id === 'slider-x') { const q = E(id); camX = Math.max(0, Math.min(1, (P.x - q.x) / q.w)); } else { const q = E(id); camY = Math.max(0, Math.min(1, 1 - (P.y - q.y) / q.h)); } }
  };
  const camOk = () => { const T = E('target-ring'), M = E('monitor'); const x = M.x + camX * M.w, y = M.y + camY * M.h; return Math.hypot((x - cx(T)) / (T.w / 2), (y - cy(T)) / (T.h / 2)) <= 1; };
  function close() { alive = false; host.innerHTML = ''; }
  cv.onpointerdown = e => {
    toLogical(e); P.down = true; cv.setPointerCapture(e.pointerId);
    if (inR(CLOSE, P.x, P.y)) { close(); o.onClose(); return; }
    if (!inR(PANEL, P.x, P.y)) { P.down = false; cv.releasePointerCapture?.(e.pointerId); document.getElementById('cv')?.dispatchEvent(new PointerEvent('pointerdown', e)); return; }
    if (doneAt) return;
    const startDrag = (id: string, from: R, src = from) => { drag = { id, from, src, ox: P.x - cx(from), oy: P.y - cy(from) }; };
    if (key === '01') { const k = SL.find(s => { const q = E(s); return inR(r(q.x - 30, q.y - 40, q.w + 60, q.h + 80), P.x, P.y); }); if (k) { slider = k; setSlider(k); } }
    if (key === '10') { const k = ['slider-x', 'slider-y'].find(s => { const q = E(s); return inR(r(q.x - 30, q.y - 30, q.w + 60, q.h + 60), P.x, P.y); }); if (k) { slider = k; setSlider(k); } }
    if (key === '02') { const k = DEBRIS.find(d => !placed.has(d) && inR(E(d), P.x, P.y)); if (k) startDrag(k, E(k)); }
    if (key === '03' && inR(E('btn-pompala'), P.x, P.y)) { pumps++; pumpAnim = 220; click(); if (pumps >= 8) finish({ 'bolt-2': 360, 'bolt-4': 360 }); }
    if (key === '04') { if (!pouchIn && inR(E('food-pouch'), P.x, P.y)) startDrag('pouch', E('food-pouch')); else if (pouchIn && inR(E('btn-basili-tut'), P.x, P.y)) holding = true; }
    if (key === '06') { const slot = [0, 1, 2].find(s => !placed.has(VIALS[tubeOrder[s]]) && inR(vialAt(s), P.x, P.y)); if (slot !== undefined) startDrag(VIALS[tubeOrder[slot]], vialAt(slot), vialSrc(tubeOrder[slot])); }
    if (key === '07') { const k = METEORS.find(m => !hit.has(m) && inR(E(m), P.x, P.y)); if (k) { hit.add(k); click(); if (hit.size === 5) finish({ shine: 1 }); } }
    if (key === '08') { const k = CAPS.find(m => !hit.has(m) && inR(E(m), P.x, P.y)); if (k) { hit.add(k); click(); if (hit.size === 4) finish({ pour: 1 }); } }
    if (key === '09') { const k = [1, 2, 3, 4].map(i => 'disk-' + i).find(d => !diskPlaced.has(d) && inR(E(d), P.x, P.y)); if (k) startDrag(k, E(k)); }
    if (key === '11a' && inR(E('btn-indir'), P.x, P.y)) holding = true;
    if (key === '11b' && !placed.has('cartridge') && inR(E('cartridge'), P.x, P.y)) startDrag('cartridge', E('cartridge'));
  };
  cv.onpointermove = e => { toLogical(e); if (slider && P.down) setSlider(slider); };
  cv.onpointerup = cv.onpointercancel = e => {
    toLogical(e); P.down = false; slider = null;
    const wasHolding = holding; holding = false;
    if (key === '10' && wasHolding === false && camOk() && !doneAt) { /* asagida */ }
    if (!drag) return; const d = drag; drag = null;
    if (key === '02') { if (inR(E('bin'), P.x, P.y) || inR(E('bin'), cx(d.from) + P.x - d.ox - cx(d.from), cy(d.from) + P.y - d.oy - cy(d.from))) { placed.add(d.id); click(); if (placed.size === DEBRIS.length) finish({ fill: 0.75 }); } }
    if (key === '04') { if (inR(E('oven'), P.x, P.y)) { pouchIn = true; click(); } }
    if (key === '06') { const pk = ['kirmizi', 'sari', 'yesil'].find(p => inR(E('port-' + p), P.x, P.y)); if (!pk) return; if (pk !== d.id) return fail(); placed.add(d.id); click(); if (placed.size === 3) finish([['bale-buyuk', 'slot-buyuk']]); }
    if (key === '09') { const sk = ['kirmizi', 'mavi', 'yesil', 'sari'].find(p => inR(E('slot-' + p), P.x, P.y)); if (!sk) return; if (sk !== diskColor(d.id)) return fail(); diskPlaced.set(d.id, sk); click();
      if (diskPlaced.size === 4) finish([['product-veg', 'shelf-sebze'], ['product-fruit', 'shelf-meyve']]); }
    if (key === '11b') { const dk = E('dock-slot'); if (inR(r(dk.x - 60, dk.y - 60, dk.w + 120, dk.h + 120), P.x, P.y)) { placed.add('cartridge'); click(); finish(['coin-5a', 'coin-1a', 'coin-1b', 'coin-1c']); } }
  };
  // ---- cizim ----
  const fit = () => { const b = cv.getBoundingClientRect(), k = Math.min(4096, Math.max(960, Math.round(b.width * (devicePixelRatio || 1)))); if (cv.width !== k) { cv.width = k; cv.height = Math.round(k * H / W); } };
  const ready = () => img.complete && img.naturalWidth > 0;
  const crop = (q: R, x: number, y: number, alpha = 1) => { if (!ready()) return; c.save(); c.globalAlpha = alpha; c.drawImage(img, q.x, q.y, q.w, q.h, x - q.w / 2, y - q.h / 2, q.w, q.h); c.restore(); };
  /** q bolgesini yanindaki (dx,dy kaydirilmis) panel parcasiyla ort */
  const cover = (q: R, dx: number, dy: number) => { if (ready()) c.drawImage(img, q.x + dx, q.y + dy, q.w, q.h, q.x, q.y, q.w, q.h); };
  const glow = (q: R, col = 'rgba(120,255,150,0.35)') => { c.save(); c.fillStyle = col; c.beginPath(); c.roundRect(q.x, q.y, q.w, q.h, 18); c.fill(); c.restore(); };
  const check = (x: number, y: number, s = 1) => { c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = '#2f9a35'; c.strokeStyle = '#fff'; c.lineWidth = 8; c.beginPath(); c.arc(0, 0, 44, 0, Math.PI * 2); c.fill(); c.stroke(); c.lineWidth = 12; c.lineCap = 'round'; c.beginPath(); c.moveTo(-20, 2); c.lineTo(-5, 18); c.lineTo(22, -14); c.stroke(); c.restore(); };
  const knob = (x: number, y: number, ok: boolean) => { c.save(); c.fillStyle = ok ? '#7cf08a' : '#3fe0ff'; c.strokeStyle = '#0b2a3a'; c.lineWidth = 6; c.beginPath(); c.roundRect(x - 40, y - 22, 80, 44, 16); c.fill(); c.stroke(); c.restore(); };
  function frame(now: number) {
    if (!alive) return; const dt = Math.min(50, now - last); last = now; t += dt; fit();
    if (!doneAt) {
      if (key === '04' && holding && pouchIn) { heat = Math.min(1, heat + dt / 2500); if (heat >= 1) { holding = false; finish(['havuc', 'patates']); } }
      if (key === '05') { scan += dt; if (scan >= 10000) finish('scan'); }
      if (key === '11a' && holding) { dl = Math.min(1, dl + dt / 3000); if (dl >= 1) { holding = false; finish([['kirmizi', 'kirmizi'], ['yesil', 'yesil']]); } }
      if (key === '11a' && !holding && dl < 1) dl = Math.max(0, dl - dt / 6000);
      if (key === '10' && camOk()) finish({ v: 0.85 });
    }
    pumpAnim = Math.max(0, pumpAnim - dt);
    const k = cv.width / W; c.setTransform(k, 0, 0, k, 0, 0); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    const sh = shake && now - shake < 300 ? Math.sin((now - shake) / 18) * 14 : 0;
    c.clearRect(0, 0, W, H); c.fillStyle = 'rgba(0,0,0,' + PANELS.backdrop + ')'; c.fillRect(0, 0, W, H);
    c.save(); c.translate(sh, 0);
    if (ready()) c.drawImage(img, 0, 0, W, H);
    if (key === '01') SL.forEach((s, i) => {
      const q = E(s), g = E('gauge-' + (i + 1));
      // hedef isareti (rayin yaninda) ve kaydirici tutamaci
      const ty = sliderAt(s, sTarget[i]); c.fillStyle = '#7cf08a'; c.fillRect(q.x - 26, ty - 5, 18, 10); c.fillRect(q.x + q.w + 8, ty - 5, 18, 10);
      knob(cx(q), sliderAt(s, sVal[i]), sOk(i));
      // gosterge ibresi: hedefe uzakliga gore
      const err = sVal[i] - sTarget[i], ang = -Math.PI / 2 + Math.max(-1, Math.min(1, err * 2.5)) * 1.1;
      c.save(); c.translate(cx(g), g.y + g.h * 0.62); c.rotate(ang); c.strokeStyle = sOk(i) ? '#3bd16f' : '#ff5a4a'; c.lineWidth = 8; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -g.h * 0.36); c.stroke(); c.restore();
    });
    if (key === '02') for (const d of placed) { cover(E(d), 0, -E(d).h - 20); crop(E(d), cx(E('bin')) + (DEBRIS.indexOf(d) % 2 - 0.5) * 50, E('bin').y + E('bin').h - 60, 0.6); }
    if (key === '03') { const pl = E('plunger'); if (pumpAnim > 0) { c.save(); c.globalAlpha = 0.25; c.fillStyle = '#000'; c.fillRect(pl.x, pl.y, pl.w, pl.h); c.restore(); } const dn = E('drain'); if (pumps) glow(dn, 'rgba(255,255,255,' + 0.25 * Math.min(1, pumps / 8) + ')'); }
    if (key === '04') { if (pouchIn) { cover(E('food-pouch'), 0, -E('food-pouch').h - 30); crop(E('food-pouch'), cx(E('oven')), cy(E('oven')), 0.6); }
      const hg = E('heat-gauge'); if (heat > 0) { c.fillStyle = 'rgba(255,90,60,0.7)'; const h = hg.h * 0.8 * heat; c.fillRect(hg.x + hg.w * 0.4, hg.y + hg.h * 0.9 - h, hg.w * 0.2, h); } }
    if (key === '05') { const T = E('timer'), R0 = Math.min(T.w, T.h) / 2; c.save(); c.fillStyle = '#1b3b2a'; c.strokeStyle = '#7ef29a'; c.lineWidth = 12; c.beginPath(); c.arc(cx(T), cy(T), R0 * 0.92, 0, Math.PI * 2); c.fill(); c.stroke();
      c.strokeStyle = '#3bd16f'; c.lineWidth = 22; c.beginPath(); c.arc(cx(T), cy(T), R0 * 0.78, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, scan / 10000)); c.stroke();
      c.fillStyle = '#eafff0'; c.font = '800 ' + Math.round(R0 * 0.8) + 'px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(Math.max(0, Math.ceil(10 - scan / 1000))), cx(T), cy(T) + 8); c.restore();
      const B = E('scanner-bed'), yy = B.y + (Math.sin(now / 400) * 0.5 + 0.5) * B.h; c.fillStyle = 'rgba(80,255,140,0.3)'; c.fillRect(B.x, yy - 8, B.w, 16); }
    if (key === '06') {
      // tupler karistirilmis sirayla: once orijinal tupleri ort, sonra karisik sirayla ciz
      vialHome.forEach(q => cover(q, q.w + 6, 0));
      tubeOrder.forEach((v, slot) => { if (placed.has(VIALS[v]) || drag?.id === VIALS[v]) return; const s = vialSrc(v), at = vialAt(slot); crop(s, cx(at), cy(at)); });
      for (const v of placed) { const p = E('port-' + v); crop(vialSrc(VIALS.indexOf(v)), cx(p), cy(p), 0.28); check(cx(p), cy(p), 0.6); }
    }
    if (key === '07') for (const m of hit) { glow(E(m), 'rgba(255,220,120,0.45)'); check(cx(E(m)), cy(E(m)), 0.6); }
    if (key === '08') for (const m of hit) { glow(E(m), 'rgba(120,255,150,0.3)'); check(cx(E(m)), cy(E(m)), 0.6); }
    if (key === '09') { for (const [d, col] of diskPlaced) { cover(E(d), 0, E(d).h + 14); const s = E('slot-' + col); crop(E(d), cx(s), cy(s), 0.9); } }
    if (key === '10') {
      const M = E('monitor'), RT = E('reticle'), SX = E('slider-x'), SY = E('slider-y');
      c.save(); c.beginPath(); c.rect(M.x, M.y, M.w, M.h); c.clip();
      // boyali arti isaretini cevresindeki ekran dokusuyla ort
      if (ready()) c.drawImage(img, RT.x, RT.y - RT.h - 10, RT.w, RT.h, RT.x, RT.y, RT.w, RT.h);
      const x = M.x + camX * M.w, y = M.y + camY * M.h;
      c.strokeStyle = camOk() ? '#7cf08a' : '#ffb13b'; c.lineWidth = 7; c.beginPath(); c.arc(x, y, 34, 0, Math.PI * 2); c.moveTo(x - 52, y); c.lineTo(x + 52, y); c.moveTo(x, y - 52); c.lineTo(x, y + 52); c.stroke(); c.restore();
      knob(SX.x + camX * SX.w, cy(SY) * 0 + cy(SX), false);
      c.save(); c.fillStyle = '#3fe0ff'; c.strokeStyle = '#0b2a3a'; c.lineWidth = 6; c.beginPath(); c.roundRect(cx(SY) - 22, SY.y + (1 - camY) * SY.h - 40, 44, 80, 16); c.fill(); c.stroke(); c.restore();
    }
    if (key === '11a') { const S = E('terminal-screen'); c.fillStyle = 'rgba(10,20,30,0.8)'; c.fillRect(S.x + 30, S.y + S.h - 50, S.w - 60, 26); c.fillStyle = '#3fe0ff'; c.fillRect(S.x + 30, S.y + S.h - 50, (S.w - 60) * dl, 26); if (holding) glow(E('btn-indir'), 'rgba(255,255,255,0.18)'); }
    if (key === '11b' && placed.has('cartridge')) { cover(E('cartridge'), 0, E('cartridge').h + 30); crop(E('cartridge'), cx(E('dock-slot')), cy(E('dock-slot')), 0.8); }
    if (drag) { if (key !== '06') cover(drag.src, 0, key === '02' ? -drag.src.h - 20 : drag.src.h + 20); crop(drag.src, P.x - drag.ox, P.y - drag.oy, 0.95); }
    c.restore();
    // ilerleme cubugu: boyali cubugun icine sadece dolgu (gorsel gorev altin, digerleri yesil)
    { const pr = Math.max(0, Math.min(1, doneAt ? 1 : progress()));
      const ix = BAR.x + 12, iy = BAR.y + 12, iw = BAR.w - 24, ih = BAR.h - 24;
      c.fillStyle = '#1a0f05'; c.beginPath(); c.roundRect(ix, iy, iw, ih, ih / 2); c.fill();
      if (pr > 0) { const g = c.createLinearGradient(0, iy, 0, iy + ih); if (def.visual) { g.addColorStop(0, '#ffe27a'); g.addColorStop(1, '#e0a020'); } else { g.addColorStop(0, '#7ef06a'); g.addColorStop(1, '#2f9a35'); } c.fillStyle = g; c.beginPath(); c.roundRect(ix, iy, Math.max(ih, iw * pr), ih, ih / 2); c.fill(); } }
    if (doneAt) { const a = Math.min(1, (now - doneAt) / 250); c.fillStyle = 'rgba(0,0,0,' + 0.35 * a + ')'; c.beginPath(); c.roundRect(PANEL.x, PANEL.y, PANEL.w, PANEL.h, 40); c.fill(); check(cx(PANEL), cy(PANEL), 2.4 * a); }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return { close };
}
