// Mars task screens: true-layered composition from public/art/tasks/layered/mars/<key>.
import PANELS from '../shared/data/task-panels.json' with { type: 'json' };
import { FONT, type TaskUI } from './tasks.js';
import { MARS_PANELS, splitOverlaps, shuffleTubes, VIALS, DISK_COLORS, type Box } from '../shared/marsTasks.js';
import {
  loadLayered, drawBg, drawFgs, drawItem, drawFillColumn, drawProgress, drawCheck, hit, itemOf, itemRect, zoneRect,
  type LayerPack, type Rect,
} from './layered.js';

export { marsPanelKey, MARS_PANELS, MARS_PANEL_KEYS, splitOverlaps, boxesOverlap, shuffleTubes, DISK_COLORS } from '../shared/marsTasks.js';

const W = 1920, H = 1080, PANEL: Rect = { x: PANELS.panel[0], y: PANELS.panel[1], w: PANELS.panel[2], h: PANELS.panel[3] };
const CLOSE: Rect = { x: 1542, y: 78, w: 96, h: 96 };
const BAR: Rect = { x: 622, y: 82, w: 676, h: 62 };
const cx = (q: Rect) => q.x + q.w / 2, cy = (q: Rect) => q.y + q.h / 2;
void FONT; void splitOverlaps; void shuffleTubes; void VIALS; void DISK_COLORS;

export function openMarsTaskScreen(host: HTMLElement, key: string, o: { onDone(a: unknown): void; onClose(): void; sfx?(n: string): void }): TaskUI {
  const def = MARS_PANELS[key];
  host.innerHTML = ''; const cv = document.createElement('canvas'); cv.className = 'tcanvas'; host.appendChild(cv);
  const c = cv.getContext('2d')!;
  cv.title = def.title;
  let alive = true, doneAt = 0, shake = 0, last = performance.now(), t = 0;
  let pack: LayerPack | null = null;
  void loadLayered('mars', key).then(p => { pack = p; });
  const P = { x: 0, y: 0, down: false };
  const fail = () => { shake = performance.now(); };
  const finish = (a: unknown) => { if (doneAt) return; doneAt = performance.now(); o.sfx?.('task_complete'); setTimeout(() => { if (alive) o.onDone(a); }, 450); };
  const click = () => o.sfx?.('ui_click');
  const placed = new Set<string>();
  let drag: { id: string; ox: number; oy: number } | null = null;
  let holding = false, slider: string | null = null;
  const sTarget = [0.72, 0.68, 0.75];
  const sVal = [0.28, 0.22, 0.31];
  const SL = ['slider-1', 'slider-2', 'slider-3'];
  const sOk = (i: number) => Math.abs(sVal[i] - sTarget[i]) <= 0.14;
  let fill = 0.35, heat = 0, pouchIn = false, scan = 0, dl = 0;
  const hitSet = new Set<string>();
  const diskPlaced = new Map<string, string>();
  let cam = 0.12, camDir = 1;
  const wastes = ['waste-1', 'waste-2', 'waste-3', 'waste-4', 'waste-5'];
  const meteors = ['meteor-1', 'meteor-2', 'meteor-3', 'meteor-4', 'meteor-5'];
  const capsules = ['capsule-1', 'capsule-2', 'capsule-3', 'capsule-4'];
  const tubeOrder = shuffleTubes(3);
  const tubes = ['tube-red', 'tube-green', 'tube-blue'];
  const tubeAns: Record<string, string> = { 'tube-red': 'kirmizi', 'tube-green': 'yesil', 'tube-blue': 'sari' };
  const disks = ['disk-green', 'disk-blue', 'disk-red', 'disk-yellow'];
  const diskAns: Record<string, [string, string]> = {
    'disk-green': ['product-veg', 'shelf-sebze'],
    'disk-yellow': ['product-fruit', 'shelf-meyve'],
  };

  const man = () => pack?.man;
  const IR = (iid: string): Rect => itemRect(itemOf(man() ?? { canvas: { w: W, h: H } }, iid));
  const ZR = (k: string): Rect => zoneRect(man()?.zones?.[k]) ?? zoneRect((man() as Record<string, unknown> | undefined)?.[k]) ?? { x: 0, y: 0, w: 0, h: 0 };

  const progress = (): number => {
    switch (key) {
      case '01': return SL.filter((_, i) => sOk(i)).length / 3;
      case '02': return placed.size / 5;
      case '03': return Math.min(1, fill);
      case '04': return pouchIn ? 0.3 + 0.7 * heat : 0;
      case '05': return scan / 10000;
      case '06': return placed.size / 3;
      case '07': return hitSet.size / 5;
      case '08': return placed.size / 4;
      case '09': return diskPlaced.size / 4;
      case '10': return doneAt ? 1 : 0;
      case '11a': return dl;
      case '11b': return placed.has('cartridge') ? 1 : 0;
    }
    return 0;
  };

  const toLogical = (e: PointerEvent) => { const b = cv.getBoundingClientRect(); P.x = (e.clientX - b.left) / b.width * W; P.y = (e.clientY - b.top) / b.height * H; };
  function close() { alive = false; host.innerHTML = ''; }
  const startDrag = (iid: string) => { const q = IR(iid); drag = { id: iid, ox: P.x - cx(q), oy: P.y - cy(q) }; };

  cv.onpointerdown = e => {
    toLogical(e); P.down = true; cv.setPointerCapture(e.pointerId);
    if (hit(CLOSE, P.x, P.y)) { close(); o.onClose(); return; }
    if (!hit(PANEL, P.x, P.y)) { P.down = false; cv.releasePointerCapture?.(e.pointerId); document.getElementById('cv')?.dispatchEvent(new PointerEvent('pointerdown', e)); return; }
    if (doneAt || !pack) return;
    if (key === '01') {
      const sliders = (pack.man.zones?.sliders as { id: string; hitbox: Rect }[]) ?? [];
      const k = sliders.find(s => hit(s.hitbox, P.x, P.y));
      if (k) { slider = k.id; const i = SL.indexOf(k.id); const tr = ((pack.man.zones?.sliders as { trackRect: Rect }[])[i]).trackRect; sVal[i] = Math.max(0, Math.min(1, 1 - (P.y - tr.y) / tr.h)); if (SL.every((_, j) => sOk(j))) finish(['A1', 'B3']); }
    }
    if (key === '02') { const k = wastes.find(d => !placed.has(d) && hit(IR(d), P.x, P.y)); if (k) startDrag(k); }
    if (key === '03' && (hit(IR('btn-hold'), P.x, P.y) || hit(IR('lever'), P.x, P.y))) holding = true;
    if (key === '04') { if (!pouchIn && hit(IR('food-pack'), P.x, P.y)) startDrag('food-pack'); else if (pouchIn) holding = true; }
    if (key === '06') { const k = tubes.find((d, i) => !placed.has(d) && hit(IR(tubes[tubeOrder[i]]), P.x, P.y)); if (k) startDrag(k); }
    if (key === '07') { const k = meteors.find(m => !hitSet.has(m) && hit(IR(m), P.x, P.y)); if (k) { hitSet.add(k); click(); if (hitSet.size === 5) finish({ shine: 1 }); } }
    if (key === '08') { const k = capsules.find(m => !placed.has(m) && hit(IR(m), P.x, P.y)); if (k) startDrag(k); }
    if (key === '09') { const k = disks.find(d => !diskPlaced.has(d) && hit(IR(d), P.x, P.y)); if (k) startDrag(k); }
    if (key === '10' && hit(IR('btn-stop'), P.x, P.y)) { if (cam >= 0.42 && cam <= 0.68) finish({ v: 0.85 }); else fail(); }
    if (key === '11a' && hit(IR('btn-download'), P.x, P.y)) holding = true;
    if (key === '11b' && !placed.has('cartridge') && hit(IR('cartridge'), P.x, P.y)) startDrag('cartridge');
  };
  cv.onpointermove = e => {
    toLogical(e);
    if (slider && P.down && pack && key === '01') {
      const i = SL.indexOf(slider); const tr = ((pack.man.zones?.sliders as { trackRect: Rect }[])[i]).trackRect;
      sVal[i] = Math.max(0, Math.min(1, 1 - (P.y - tr.y) / tr.h));
      if (SL.every((_, j) => sOk(j))) finish(['A1', 'B3']);
    }
  };
  cv.onpointerup = cv.onpointercancel = e => {
    toLogical(e); P.down = false; slider = null; holding = false;
    if (!drag) return; const d = drag; drag = null;
    if (key === '02') { if (hit(ZR('binDropZone'), P.x, P.y) || P.x > 1100) { placed.add(d.id); click(); if (placed.size === 5) finish({ fill: 0.75 }); } }
    if (key === '04') { if (hit(ZR('ovenDropZone'), P.x, P.y)) { pouchIn = true; click(); } }
    if (key === '06') {
      const slots = (pack?.man.zones?.rackDropZones as { id: string; x: number; y: number; w: number; h: number }[]) ?? [];
      const sl = slots.find(s => hit(s, P.x, P.y)); if (!sl) return;
      const want = d.id === 'tube-red' ? 'slot-red' : d.id === 'tube-green' ? 'slot-green' : 'slot-blue';
      if (sl.id !== want) return fail();
      placed.add(d.id); click(); if (placed.size === 3) finish([['bale-buyuk', 'slot-buyuk']]);
    }
    if (key === '08') {
      const bays = (pack?.man.zones?.dockingBays as { id: string; x: number; y: number; w: number; h: number }[]) ?? [];
      const bay = bays.find(b => hit(b, P.x, P.y)); if (!bay) return;
      const want = 'bay-' + d.id.slice(-1);
      if (bay.id !== want) return fail();
      placed.add(d.id); click(); if (placed.size === 4) finish({ pour: 1 });
    }
    if (key === '09') {
      const zones = (pack?.man.dropZones ?? {}) as Record<string, Rect & { color: string }>;
      const sl = Object.entries(zones).find(([, z]) => hit(z, P.x, P.y)); if (!sl) return;
      const it = itemOf(pack!.man, d.id); const col = String(it?.color ?? '');
      if (sl[1].color !== col) return fail();
      diskPlaced.set(d.id, sl[0]); click();
      if (diskPlaced.size === 4) finish([['product-veg', 'shelf-sebze'], ['product-fruit', 'shelf-meyve']]);
    }
    if (key === '11b') {
      const dock = (pack?.man.dockDropZone as Rect) ?? ZR('dockDropZone');
      if (hit(dock, P.x, P.y) || P.x > 1100) { placed.add('cartridge'); click(); finish(['coin-5a', 'coin-1a', 'coin-1b', 'coin-1c']); }
    }
  };

  const fit = () => { const b = cv.getBoundingClientRect(), k = Math.min(4096, Math.max(960, Math.round(b.width * (devicePixelRatio || 1)))); if (cv.width !== k) { cv.width = k; cv.height = Math.round(k * H / W); } };
  function frame(now: number) {
    if (!alive) return; const dt = Math.min(50, now - last); last = now; t += dt; fit();
    if (!doneAt) {
      if (key === '03' && holding) { fill = Math.min(1, fill + dt / 2800); if (fill >= 0.78) { holding = false; finish({ 'bolt-2': 360, 'bolt-4': 360 }); } }
      if (key === '04' && holding && pouchIn) { heat = Math.min(1, heat + dt / 2500); if (heat >= 1) { holding = false; finish(['havuc', 'patates']); } }
      if (key === '05') { scan += dt; if (scan >= 10000) finish('scan'); }
      if (key === '11a' && holding) { dl = Math.min(1, dl + dt / 3000); if (dl >= 1) { holding = false; finish([['kirmizi', 'kirmizi'], ['yesil', 'yesil']]); } }
      if (key === '11a' && !holding && dl < 1) dl = Math.max(0, dl - dt / 6000);
      if (key === '10') { cam += camDir * dt / 1100; if (cam > 1) { cam = 1; camDir = -1; } if (cam < 0) { cam = 0; camDir = 1; } }
    }
    const k = cv.width / W; c.setTransform(k, 0, 0, k, 0, 0); c.imageSmoothingEnabled = true;
    const sh = shake && now - shake < 300 ? Math.sin((now - shake) / 18) * 14 : 0;
    c.clearRect(0, 0, W, H); c.fillStyle = 'rgba(0,0,0,' + PANELS.backdrop + ')'; c.fillRect(0, 0, W, H);
    c.save(); c.translate(sh, 0);
    if (pack) { drawBg(c, pack); drawMarsItems(pack, now); drawFgs(c, pack); }
    c.restore();
    drawProgress(c, BAR, Math.max(0, Math.min(1, doneAt ? 1 : progress())), !!def.visual);
    if (doneAt) { const a = Math.min(1, (now - doneAt) / 250); c.fillStyle = 'rgba(0,0,0,' + 0.35 * a + ')'; c.beginPath(); c.roundRect(PANEL.x, PANEL.y, PANEL.w, PANEL.h, 40); c.fill(); drawCheck(c, cx(PANEL), cy(PANEL), 2.4 * a); }
    requestAnimationFrame(frame);
  }

  function drawMarsItems(pk: LayerPack, now: number) {
    const skip = new Set<string>();
    if (key === '01') {
      const gauges = (pk.man.zones?.gauges as { cx: number; cy: number }[]) ?? [];
      const sliders = (pk.man.zones?.sliders as { id: string; trackRect: Rect; cx: number }[]) ?? [];
      const leds = (pk.man.zones?.leds as { cx: number; cy: number }[]) ?? [];
      sliders.forEach((s, i) => {
        const y = s.trackRect.y + (1 - sVal[i]) * s.trackRect.h;
        drawItem(c, pk, 'slider-knob', { x: s.cx, y });
        const err = sVal[i] - sTarget[i];
        const ang = Math.max(-1, Math.min(1, err * 2.2)) * 1.1;
        drawItem(c, pk, 'needle', { x: gauges[i].cx, y: gauges[i].cy, rot: ang });
        drawItem(c, pk, sOk(i) ? 'led-ok' : 'led-warn', { x: leds[i].cx, y: leds[i].cy });
      });
      skip.add('slider-knob'); skip.add('needle'); skip.add('led-ok'); skip.add('led-warn');
    }
    if (key === '02') {
      for (const d of wastes) {
        if (drag?.id === d) continue;
        if (placed.has(d)) { const z = ZR('binDropZone'); drawItem(c, pk, d, { x: cx(z) + (wastes.indexOf(d) - 2) * 28, y: cy(z) + 20, sx: 0.55, sy: 0.55 }); }
        else drawItem(c, pk, d);
        skip.add(d);
      }
    }
    if (key === '03') {
      drawFillColumn(c, pk, 'fluid-fill', fill, zoneRect(pk.man.zones?.tankInnerMask));
      if (holding) drawItem(c, pk, 'fluid-splash');
      const hinge = pk.man.zones?.leverHingeAnchor as { cx: number; cy: number };
      drawItem(c, pk, 'lever', { x: hinge.cx, y: hinge.cy, rot: (holding ? -42 : 28) * Math.PI / 180 });
      drawItem(c, pk, holding ? 'btn-hold-pressed' : 'btn-hold');
      skip.add('fluid-fill'); skip.add('fluid-splash'); skip.add('lever'); skip.add('btn-hold'); skip.add('btn-hold-pressed');
    }
    if (key === '04') {
      if (pouchIn) drawItem(c, pk, 'oven-glow', { alpha: 0.55 + heat * 0.4 });
      if (drag?.id !== 'food-pack') {
        if (pouchIn) { const a = pk.man.zones?.ovenPlaceAnchor as { cx: number; cy: number }; drawItem(c, pk, 'food-pack', { x: a.cx, y: a.cy, sx: 0.7, sy: 0.7 }); }
        else drawItem(c, pk, 'food-pack');
      }
      drawFillColumn(c, pk, 'heat-fill', heat, zoneRect(pk.man.zones?.gaugeInnerMask));
      skip.add('food-pack'); skip.add('heat-fill'); skip.add('oven-glow');
    }
    if (key === '05') {
      const b = pk.man.scanSweepBounds as Rect;
      drawItem(c, pk, 'scan-beam', { y: b.y + (Math.sin(now / 400) * 0.5 + 0.5) * b.h });
      drawItem(c, pk, 'progress-ring-bg');
      const fillp = Math.min(1, scan / 10000);
      const rc = pk.man.ringCenter as { cx: number; cy: number };
      c.save(); c.beginPath(); c.moveTo(rc.cx, rc.cy); c.arc(rc.cx, rc.cy, (pk.man.ringRadius as number) + 24, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * fillp); c.closePath(); c.clip();
      drawItem(c, pk, 'progress-ring-fill'); c.restore();
      skip.add('scan-beam'); skip.add('progress-ring-bg'); skip.add('progress-ring-fill');
    }
    if (key === '06') {
      tubes.forEach((d, i) => {
        if (drag?.id === d) { skip.add(d); return; }
        if (placed.has(d)) { const it = itemOf(pk.man, d)!; const sp = it.seatedPos as { x: number; y: number }; drawItem(c, pk, d, { x: sp.x, y: sp.y, sx: 0.85, sy: 0.85 }); }
        else { const home = itemRect(itemOf(pk.man, tubes[tubeOrder[i]])); drawItem(c, pk, d, { x: home.x + home.w / 2, y: home.y + home.h / 2 }); }
        skip.add(d);
      });
    }
    if (key === '07') {
      for (const m of meteors) { if (!hitSet.has(m)) drawItem(c, pk, m); else { const q = IR(m); drawItem(c, pk, 'explosion', { x: cx(q), y: cy(q), alpha: 0.9 }); } skip.add(m); }
      skip.add('explosion'); skip.add('crosshair');
      drawItem(c, pk, 'crosshair', { x: P.x || 960, y: P.y || 540, alpha: 0.85 });
    }
    if (key === '08') {
      const leds = (pk.man.zones?.ledPositions as { bayId: string; cx: number; cy: number }[]) ?? [];
      capsules.forEach((id, i) => {
        const on = placed.has(id);
        drawItem(c, pk, on ? 'bay-led-on' : 'bay-led-off', { x: leds[i].cx, y: leds[i].cy });
        if (drag?.id === id) return;
        if (on) { const it = itemOf(pk.man, id)!; const dp = it.dockedPos as { x: number; y: number }; drawItem(c, pk, id, { x: dp.x + (it.w ?? 0) / 2, y: dp.y + (it.h ?? 0) / 2 }); }
        else drawItem(c, pk, id);
        skip.add(id);
      });
      skip.add('bay-led-on'); skip.add('bay-led-off');
    }
    if (key === '09') {
      for (const d of disks) {
        if (drag?.id === d) continue;
        if (diskPlaced.has(d)) { const z = ((pk.man.dropZones as Record<string, Rect>)[diskPlaced.get(d)!]); drawItem(c, pk, d, { x: cx(z), y: cy(z) }); }
        else drawItem(c, pk, d);
        skip.add(d);
      }
    }
    if (key === '10') {
      drawItem(c, pk, 'target-reticle');
      const rail = pk.man.railBounds as { x: number; w: number; trackY: number };
      drawItem(c, pk, 'cursor', { x: rail.x + cam * rail.w, y: rail.trackY });
      drawItem(c, pk, 'btn-stop');
      skip.add('target-reticle'); skip.add('cursor'); skip.add('btn-stop');
    }
    if (key === '11a') {
      drawItem(c, pk, 'data-packet', { y: (IR('data-packet').y + IR('data-packet').h / 2) + Math.sin(now / 240) * 8 });
      drawItem(c, pk, 'progress-bar-bg');
      const bar = pk.man.progressBarRect as Rect;
      c.save(); c.beginPath(); c.rect(bar.x, bar.y, bar.w * dl, bar.h); c.clip(); drawItem(c, pk, 'progress-bar-fill'); c.restore();
      drawItem(c, pk, holding ? 'btn-download-pressed' : 'btn-download');
      skip.add('data-packet'); skip.add('progress-bar-bg'); skip.add('progress-bar-fill'); skip.add('btn-download'); skip.add('btn-download-pressed');
    }
    if (key === '11b') {
      drawItem(c, pk, placed.has('cartridge') ? 'led-on' : 'led-off');
      if (drag?.id !== 'cartridge') {
        if (placed.has('cartridge')) { const s = pk.man.cartridgeSlottedPos as Rect; drawItem(c, pk, 'cartridge', { x: s.x + s.w / 2, y: s.y + s.h / 2 }); }
        else drawItem(c, pk, 'cartridge');
      }
      skip.add('cartridge'); skip.add('led-off'); skip.add('led-on');
    }
    for (const it of pk.man.items ?? []) if (!skip.has(it.id) && drag?.id !== it.id) drawItem(c, pk, it.id);
    if (drag) drawItem(c, pk, drag.id, { x: P.x - drag.ox, y: P.y - drag.oy, alpha: 0.95 });
  }

  requestAnimationFrame(frame);
  return { close };
}

