// Cargo Ship task screens: true-layered composition from public/art/tasks/layered/cargo/<id>.
import PANELS from '../shared/data/task-panels.json' with { type: 'json' };
import { FONT, type TaskUI } from './tasks.js';
import {
  loadLayered, drawBg, drawFgs, drawItem, drawFillColumn, drawProgress, drawCheck, hit, itemOf, itemRect, zoneRect,
  type LayerPack, type Rect,
} from './layered.js';

const W = 1920, H = 1080, PANEL: Rect = { x: PANELS.panel[0], y: PANELS.panel[1], w: PANELS.panel[2], h: PANELS.panel[3] };
const CLOSE: Rect = { x: 1542, y: 78, w: 96, h: 96 };
const BAR: Rect = { x: 622, y: 82, w: 676, h: 62 };
const cx = (q: Rect) => q.x + q.w / 2, cy = (q: Rect) => q.y + q.h / 2;
void FONT;

export const CARGO_PANELS: Record<string, string> = {
  'c.vis_bow_spotlight': '01-bow-spotlight',
  'c.vis_steam_vent': '02-steam-vent',
  'c.vis_trash_chute': '03-trash-chute',
  'c.task_helm': '04-steer-course',
  'c.task_fuel_pressure': '05-fuel-pressure',
  'c.task_monitor_calibration': '06-calibrate-monitors',
  'c.task_bunks': '07-tidy-cabins',
  'c.task_plumbing': '08-fix-plumbing',
  'c.task_tea': '09-brew-tea',
  'c.task_wiring': '10-wire-panel',
  'c.task_logbook': '11-stamp-logbook',
  'c.task_cook': '12-cook-stew',
  'c.task_crates': '13-sort-crates',
  'c.task_fuel_transfer': '14-refuel-engine',
  'c.task_lifebuoy': '15-check-lifebuoy',
};
export const cargoPanelKey = (stationId: string, _step = 0) => CARGO_PANELS[stationId] ?? null;

const SOLVE: Record<string, unknown> = {
  '01-bow-spotlight': 'scan',
  '02-steam-vent': { fill: 0.75 },
  '03-trash-chute': [['bale-buyuk', 'slot-buyuk']],
  '04-steer-course': [['kirmizi', 'kirmizi'], ['yesil', 'yesil']],
  '05-fuel-pressure': ['A1', 'B3'],
  '06-calibrate-monitors': { v: 0.85 },
  '07-tidy-cabins': [['bale-buyuk', 'slot-buyuk']],
  '08-fix-plumbing': { 'bolt-2': 360, 'bolt-4': 360 },
  '09-brew-tea': ['havuc', 'patates'],
  '10-wire-panel': [['kirmizi', 'kirmizi'], ['yesil', 'yesil']],
  '11-stamp-logbook': ['coin-5a', 'coin-1a', 'coin-1b', 'coin-1c'],
  '12-cook-stew': ['havuc', 'patates'],
  '13-sort-crates': [['product-veg', 'shelf-sebze'], ['product-fruit', 'shelf-meyve']],
  '14-refuel-engine': { pour: 1 },
  '15-check-lifebuoy': { shine: 1 },
};

export function openCargoTaskScreen(host: HTMLElement, key: string, o: { onDone(a: unknown): void; onClose(): void; sfx?(n: string): void }, step = 0): TaskUI {
  host.innerHTML = ''; const cv = document.createElement('canvas'); cv.className = 'tcanvas'; host.appendChild(cv);
  const c = cv.getContext('2d')!;
  let alive = true, doneAt = 0, shake = 0, last = performance.now();
  let pack: LayerPack | null = null;
  void loadLayered('cargo', key).then(p => { pack = p; });
  const P = { x: 0, y: 0, down: false };
  const fail = () => { shake = performance.now(); };
  const finish = (a: unknown) => { if (doneAt) return; doneAt = performance.now(); o.sfx?.('task_complete'); setTimeout(() => { if (alive) o.onDone(a); }, 450); };
  const click = () => o.sfx?.('ui_click');
  const placed = new Map<string, { x: number; y: number }>();
  let drag: { id: string; ox: number; oy: number } | null = null;
  let holding = false, rotId: string | null = null;
  const ang: Record<string, number> = {};
  let fill = 0.2, scan = 0, pour = 0;
  const plugged = new Set<string>();
  const cookIn = new Set<string>();

  const man = () => pack?.man;
  const IR = (iid: string): Rect => itemRect(itemOf(man() ?? { canvas: { w: W, h: H } }, iid));
  const ZR = (k: string): Rect => zoneRect(man()?.zones?.[k]) ?? { x: 0, y: 0, w: 0, h: 0 };
  const near = (x: number, y: number, r = 90) => Math.hypot(P.x - x, P.y - y) <= r;
  const zoneC = (k: string) => { const z = man()?.zones?.[k] as { cx?: number; cy?: number; x?: number; y?: number; w?: number; h?: number } | undefined; if (!z) return { x: 0, y: 0 }; if (typeof z.cx === 'number') return { x: z.cx, y: z.cy ?? 0 }; return { x: (z.x ?? 0) + (z.w ?? 0) / 2, y: (z.y ?? 0) + (z.h ?? 0) / 2 }; };

  const progress = (): number => {
    if (key === '01-bow-spotlight') return Math.min(1, scan / 1800);
    if (key === '02-steam-vent') return Math.min(1, Math.abs(ang['valve-wheel'] ?? 0) / 4.2);
    if (key === '03-trash-chute') return placed.has('chute-lever') ? 1 : 0;
    if (key === '04-steer-course') return Math.min(1, Math.abs(ang['helm-wheel'] ?? 0) / 1.2);
    if (key === '05-fuel-pressure') return fill;
    if (key === '06-calibrate-monitors') return Math.min(1, ((ang['tune-knob-1'] ?? 0) + (ang['tune-knob-2'] ?? 0)) / 4);
    if (key === '07-tidy-cabins') return placed.size / 3;
    if (key === '08-fix-plumbing') return placed.size / 2;
    if (key === '09-brew-tea') return fill;
    if (key === '10-wire-panel') return plugged.size / 4;
    if (key === '11-stamp-logbook') return placed.has('wooden-stamp') ? 1 : 0;
    if (key === '12-cook-stew') return cookIn.size / 3;
    if (key === '13-sort-crates') return placed.size / 3;
    if (key === '14-refuel-engine') return step === 0 ? pour : fill;
    if (key === '15-check-lifebuoy') return placed.size / 3;
    return 0;
  };

  const toLogical = (e: PointerEvent) => { const b = cv.getBoundingClientRect(); P.x = (e.clientX - b.left) / b.width * W; P.y = (e.clientY - b.top) / b.height * H; };
  function close() { alive = false; host.innerHTML = ''; }
  const startDrag = (iid: string) => { const q = placed.get(iid) ? { x: placed.get(iid)!.x - (IR(iid).w / 2), y: placed.get(iid)!.y - (IR(iid).h / 2), w: IR(iid).w, h: IR(iid).h } : IR(iid); drag = { id: iid, ox: P.x - cx(q), oy: P.y - cy(q) }; };
  const done = () => finish(step === 1 && key === '14-refuel-engine' ? ['A1', 'B3'] : SOLVE[key]);

  cv.onpointerdown = e => {
    toLogical(e); P.down = true; cv.setPointerCapture(e.pointerId);
    if (hit(CLOSE, P.x, P.y)) { close(); o.onClose(); return; }
    if (!hit(PANEL, P.x, P.y)) { P.down = false; cv.releasePointerCapture?.(e.pointerId); document.getElementById('cv')?.dispatchEvent(new PointerEvent('pointerdown', e)); return; }
    if (doneAt || !pack) return;
    if (key === '01-bow-spotlight' && (hit(IR('lever-handle'), P.x, P.y) || hit(ZR('leverSlotRect'), P.x, P.y))) { holding = true; click(); }
    if (key === '02-steam-vent' && hit(IR('valve-wheel'), P.x, P.y)) rotId = 'valve-wheel';
    if (key === '03-trash-chute' && hit(IR('chute-lever'), P.x, P.y)) startDrag('chute-lever');
    if (key === '04-steer-course' && hit(IR('helm-wheel'), P.x, P.y)) rotId = 'helm-wheel';
    if (key === '05-fuel-pressure' && hit(IR('regulator-lever'), P.x, P.y)) { holding = true; click(); }
    if (key === '06-calibrate-monitors') { if (hit(IR('tune-knob-1'), P.x, P.y)) rotId = 'tune-knob-1'; else if (hit(IR('tune-knob-2'), P.x, P.y)) rotId = 'tune-knob-2'; }
    if (key === '07-tidy-cabins') { const k = ['pillow', 'folded-uniform', 'blanket-crumpled'].find(id => !placed.has(id) && hit(IR(id), P.x, P.y)); if (k) startDrag(k); }
    if (key === '08-fix-plumbing') { const k = ['pipe-elbow', 'seal-ring'].find(id => !placed.has(id) && hit(IR(id), P.x, P.y)); if (k) startDrag(k); else if (hit(IR('wrench'), P.x, P.y)) rotId = 'wrench'; }
    if (key === '09-brew-tea' && hit(IR('tap-handle'), P.x, P.y)) { holding = true; click(); }
    if (key === '10-wire-panel') { const k = ['plug-red', 'plug-blue', 'plug-yellow', 'plug-green'].find(id => !plugged.has(id) && hit(IR(id), P.x, P.y)); if (k) startDrag(k); }
    if (key === '11-stamp-logbook' && !placed.has('wooden-stamp') && hit(IR('wooden-stamp'), P.x, P.y)) startDrag('wooden-stamp');
    if (key === '12-cook-stew') { const k = ['ingredient-carrot', 'ingredient-potato', 'ingredient-fish'].find(id => !cookIn.has(id) && hit(IR(id), P.x, P.y)); if (k) startDrag(k); else if (hit(IR('stove-knob'), P.x, P.y)) rotId = 'stove-knob'; }
    if (key === '13-sort-crates') { const k = ['crate-red', 'crate-blue', 'crate-yellow'].find(id => !placed.has(id) && hit(IR(id), P.x, P.y)); if (k) startDrag(k); }
    if (key === '14-refuel-engine') { if (hit(IR('pump-lever'), P.x, P.y)) { holding = true; click(); } else if (step === 0 && hit(IR('fuel-can'), P.x, P.y)) startDrag('fuel-can'); else if (step === 1 && hit(IR('fuel-nozzle'), P.x, P.y)) startDrag('fuel-nozzle'); }
    if (key === '15-check-lifebuoy') { const k = ['lifebuoy-ring', 'rope-coil', 'flare-stick'].find(id => !placed.has(id) && hit(IR(id), P.x, P.y)); if (k) startDrag(k); }
  };
  cv.onpointermove = e => {
    toLogical(e);
    if (rotId && P.down) {
      const q = IR(rotId); ang[rotId] = Math.atan2(P.y - cy(q), P.x - cx(q));
      if (key === '02-steam-vent' && Math.abs(ang['valve-wheel'] ?? 0) > 4.2) done();
      if (key === '04-steer-course' && Math.abs(ang['helm-wheel'] ?? 0) > 1.1) done();
      if (key === '06-calibrate-monitors' && (ang['tune-knob-1'] ?? 0) + (ang['tune-knob-2'] ?? 0) > 3.6) done();
      if (key === '08-fix-plumbing' && placed.size === 2 && Math.abs(ang.wrench ?? 0) > 2) done();
    }
  };
  cv.onpointerup = cv.onpointercancel = e => {
    toLogical(e); P.down = false; holding = false; rotId = null;
    if (!drag) return; const d = drag; drag = null;
    const drop = (x: number, y: number) => { placed.set(d.id, { x, y }); click(); };
    if (key === '03-trash-chute' && (hit(ZR('leverTrackRect'), P.x, P.y) || P.y > 420)) { drop(1418, 520); done(); }
    if (key === '07-tidy-cabins') {
      const t = d.id === 'pillow' ? zoneC('pillowTarget') : d.id === 'folded-uniform' ? zoneC('uniformTarget') : zoneC('blanketTarget');
      if (near(t.x, t.y, 140) || hit(ZR('mattressRect'), P.x, P.y)) { drop(t.x, t.y); if (placed.size >= 3) done(); } else fail();
    }
    if (key === '08-fix-plumbing') {
      const t = d.id === 'pipe-elbow' ? zoneC('upperFlange') : zoneC('sideFlange');
      if (near(t.x, t.y, 130) || hit(ZR('gapRect'), P.x, P.y)) { drop(t.x, t.y); } else fail();
    }
    if (key === '10-wire-panel') {
      const socks = (man()?.zones?.rightSockets as { color: string; cx: number; cy: number }[]) ?? [];
      const col = d.id.replace('plug-', '');
      const s = socks.find(q => q.color === col);
      if (s && near(s.cx, s.cy, 80)) { plugged.add(d.id); placed.set(d.id, { x: s.cx, y: s.cy }); click(); if (plugged.size === 4) done(); } else fail();
    }
    if (key === '11-stamp-logbook') { const t = zoneC('stampTargetZone'); if (near(t.x, t.y, 130)) { drop(t.x, t.y); done(); } else fail(); }
    if (key === '12-cook-stew') { const t = zoneC('potMouthEllipse'); if (near(t.x, t.y, 180)) { cookIn.add(d.id); placed.set(d.id, { x: t.x, y: t.y }); click(); if (cookIn.size === 3) done(); } else fail(); }
    if (key === '13-sort-crates') {
      const bays = (man()?.zones?.bayDropZones as Record<string, Rect>) ?? {};
      const col = d.id.replace('crate-', '');
      const z = bays[col];
      if (z && hit(z, P.x, P.y)) { drop(cx(z), cy(z)); if (placed.size === 3) done(); } else fail();
    }
    if (key === '14-refuel-engine' && step === 0 && hit(ZR('dripTrayRect'), P.x, P.y)) { drop(cx(ZR('dripTrayRect')), cy(ZR('dripTrayRect'))); }
    if (key === '14-refuel-engine' && step === 1 && (hit(ZR('tankFillRect'), P.x, P.y) || P.x < 900)) { drop(726, 420); }
    if (key === '15-check-lifebuoy') {
      const t = d.id === 'lifebuoy-ring' ? zoneC('lifebuoyCradle') : d.id === 'rope-coil' ? zoneC('ropePeg') : { x: 1136, y: 600 };
      if (near(t.x, t.y, 140) || hit(ZR('cabinetInteriorRect'), P.x, P.y)) { drop(t.x, t.y); if (placed.size === 3) done(); } else fail();
    }
  };

  const fit = () => { const b = cv.getBoundingClientRect(), k = Math.min(4096, Math.max(960, Math.round(b.width * (devicePixelRatio || 1)))); if (cv.width !== k) { cv.width = k; cv.height = Math.round(k * H / W); } };
  function frame(now: number) {
    if (!alive) return; const dt = Math.min(50, now - last); last = now; fit();
    if (!doneAt) {
      if (key === '01-bow-spotlight' && holding) { scan += dt; if (scan >= 1800) done(); }
      if (key === '05-fuel-pressure' && holding) { fill = Math.min(1, fill + dt / 2200); if (fill >= 0.65) done(); }
      if (key === '09-brew-tea' && holding) { fill = Math.min(1, fill + dt / 2200); if (fill >= 0.85) done(); }
      if (key === '14-refuel-engine' && holding) {
        if (step === 0) { pour = Math.min(1, pour + dt / 2000); fill = pour; if (pour >= 1) done(); }
        else { fill = Math.min(1, fill + dt / 2000); if (fill >= 0.78) done(); }
      }
    }
    const k = cv.width / W; c.setTransform(k, 0, 0, k, 0, 0); c.imageSmoothingEnabled = true;
    const sh = shake && now - shake < 300 ? Math.sin((now - shake) / 18) * 14 : 0;
    c.clearRect(0, 0, W, H); c.fillStyle = 'rgba(0,0,0,' + PANELS.backdrop + ')'; c.fillRect(0, 0, W, H);
    c.save(); c.translate(sh, 0);
    if (pack) { drawBg(c, pack); drawCargoItems(pack, now); drawFgs(c, pack); }
    c.restore();
    drawProgress(c, BAR, Math.max(0, Math.min(1, doneAt ? 1 : progress())), key.startsWith('01') || key.startsWith('02') || key.startsWith('03'));
    if (doneAt) { const a = Math.min(1, (now - doneAt) / 250); c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.roundRect(PANEL.x, PANEL.y, PANEL.w, PANEL.h, 40); c.fill(); drawCheck(c, cx(PANEL), cy(PANEL), 2.4 * a); }
    requestAnimationFrame(frame);
  }

  function drawCargoItems(pk: LayerPack, now: number) {
    const skip = new Set<string>();
    const drawHomeOrPlaced = (id: string) => {
      if (drag?.id === id) return;
      const p = placed.get(id);
      if (p) drawItem(c, pk, id, { x: p.x, y: p.y });
      else drawItem(c, pk, id);
      skip.add(id);
    };
    if (key === '01-bow-spotlight') {
      if (holding || doneAt) { drawItem(c, pk, 'light-beam', { alpha: 0.85 }); drawItem(c, pk, 'indicator-lamp-on'); }
      drawItem(c, pk, 'spotlight-head', { rot: holding ? Math.sin(now / 280) * 0.35 : 0 });
      drawItem(c, pk, 'lever-handle', { rot: holding ? 0.55 : 0 });
      skip.add('light-beam'); skip.add('indicator-lamp-on'); skip.add('spotlight-head'); skip.add('lever-handle');
    }
    if (key === '02-steam-vent') {
      drawItem(c, pk, 'gauge-needle', { rot: (ang['valve-wheel'] ?? 0) * 0.35 });
      drawItem(c, pk, 'valve-wheel', { rot: ang['valve-wheel'] ?? 0 });
      if ((ang['valve-wheel'] ?? 0) > 1 || doneAt) { drawItem(c, pk, 'steam-puff-1', { alpha: 0.8 }); drawItem(c, pk, 'steam-puff-2', { alpha: 0.7 }); }
      skip.add('gauge-needle'); skip.add('valve-wheel'); skip.add('steam-puff-1'); skip.add('steam-puff-2');
    }
    if (key === '03-trash-chute') {
      drawHomeOrPlaced('chute-lever');
      drawItem(c, pk, 'chute-hatch', { rot: placed.has('chute-lever') || doneAt ? 0.9 : 0 });
      if (placed.has('chute-lever') || doneAt) { drawItem(c, pk, 'ocean-splash', { alpha: 0.85 }); }
      else { drawItem(c, pk, 'trash-crate'); drawItem(c, pk, 'trash-bag'); drawItem(c, pk, 'trash-can'); }
      skip.add('chute-hatch'); skip.add('ocean-splash'); skip.add('trash-crate'); skip.add('trash-bag'); skip.add('trash-can');
    }
    if (key === '04-steer-course') {
      drawItem(c, pk, 'compass-needle', { rot: ang['helm-wheel'] ?? 0 });
      drawItem(c, pk, 'course-marker');
      drawItem(c, pk, 'helm-wheel', { rot: ang['helm-wheel'] ?? 0 });
      skip.add('compass-needle'); skip.add('course-marker'); skip.add('helm-wheel');
    }
    if (key === '05-fuel-pressure') {
      drawFillColumn(c, pk, 'fuel-fill', fill, ZR('sightTubeRect'));
      drawItem(c, pk, 'gauge-needle', { rot: -0.8 + fill * 1.1 });
      drawItem(c, pk, 'regulator-lever', { rot: holding ? 0.4 : 0 });
      skip.add('fuel-fill'); skip.add('gauge-needle'); skip.add('regulator-lever');
    }
    if (key === '06-calibrate-monitors') {
      drawItem(c, pk, 'signal-wave', { alpha: 0.85 });
      drawItem(c, pk, 'tune-knob-1', { rot: ang['tune-knob-1'] ?? 0 });
      drawItem(c, pk, 'tune-knob-2', { rot: ang['tune-knob-2'] ?? 0 });
      if (doneAt) drawItem(c, pk, 'lamp-locked');
      skip.add('signal-wave'); skip.add('tune-knob-1'); skip.add('tune-knob-2'); skip.add('lamp-locked');
    }
    if (key === '07-tidy-cabins') {
      if (placed.has('blanket-crumpled') || doneAt) drawItem(c, pk, 'blanket-folded', placed.has('blanket-crumpled') ? { x: placed.get('blanket-crumpled')!.x, y: placed.get('blanket-crumpled')!.y } : {});
      else drawHomeOrPlaced('blanket-crumpled');
      drawHomeOrPlaced('pillow'); drawHomeOrPlaced('folded-uniform');
      skip.add('blanket-folded'); skip.add('blanket-crumpled'); skip.add('pillow'); skip.add('folded-uniform');
    }
    if (key === '08-fix-plumbing') {
      if (!placed.has('pipe-elbow') && !doneAt) drawItem(c, pk, 'water-leak', { alpha: 0.8 });
      drawHomeOrPlaced('pipe-elbow'); drawHomeOrPlaced('seal-ring');
      drawItem(c, pk, 'wrench', { rot: ang.wrench ?? 0 });
      skip.add('water-leak'); skip.add('pipe-elbow'); skip.add('seal-ring'); skip.add('wrench');
    }
    if (key === '09-brew-tea') {
      drawFillColumn(c, pk, 'tea-fill', fill, ZR('glassInterior'));
      if (holding) drawItem(c, pk, 'tea-stream', { alpha: 0.9 });
      if (fill > 0.5) drawItem(c, pk, 'steam-wisp', { alpha: 0.7 });
      drawItem(c, pk, 'tap-handle', { rot: holding ? 0.8 : 0 });
      skip.add('tea-fill'); skip.add('tea-stream'); skip.add('steam-wisp'); skip.add('tap-handle');
    }
    if (key === '10-wire-panel') {
      for (const id of ['plug-red', 'plug-blue', 'plug-yellow', 'plug-green']) drawHomeOrPlaced(id);
      const lamps = (man()?.zones?.lampCenters as { color: string; cx: number; cy: number }[]) ?? [];
      for (const lp of lamps) if (plugged.has('plug-' + lp.color) || doneAt) drawItem(c, pk, 'lamp-on', { x: lp.cx, y: lp.cy });
      skip.add('lamp-on'); skip.add('spark-burst');
    }
    if (key === '11-stamp-logbook') {
      drawItem(c, pk, 'brass-dividers');
      if (placed.has('wooden-stamp') || doneAt) drawItem(c, pk, 'anchor-seal', { x: zoneC('stampTargetZone').x, y: zoneC('stampTargetZone').y });
      drawHomeOrPlaced('wooden-stamp');
      skip.add('brass-dividers'); skip.add('anchor-seal'); skip.add('wooden-stamp');
    }
    if (key === '12-cook-stew') {
      for (const id of ['ingredient-carrot', 'ingredient-potato', 'ingredient-fish']) drawHomeOrPlaced(id);
      drawItem(c, pk, 'ladle');
      drawItem(c, pk, 'stove-knob', { rot: ang['stove-knob'] ?? 0 });
      if (cookIn.size === 3 || doneAt) drawItem(c, pk, 'pot-steam', { alpha: 0.8 });
      skip.add('ladle'); skip.add('stove-knob'); skip.add('pot-steam');
    }
    if (key === '13-sort-crates') {
      for (const id of ['crate-red', 'crate-blue', 'crate-yellow']) drawHomeOrPlaced(id);
      const bays = (man()?.zones?.bayDropZones as Record<string, Rect>) ?? {};
      for (const col of ['red', 'blue', 'yellow']) if (placed.has('crate-' + col) && bays[col]) drawItem(c, pk, 'bay-check', { x: cx(bays[col]), y: bays[col].y + 28 });
      skip.add('bay-check');
    }
    if (key === '14-refuel-engine') {
      drawFillColumn(c, pk, 'fuel-splash', fill, ZR('tankFillRect'));
      if (fill > 0.05) { const z = ZR('tankFillRect'); c.save(); c.fillStyle = 'rgba(196,132,42,0.72)'; c.fillRect(z.x, z.y + z.h * (1 - fill), z.w, z.h * fill); c.restore(); }
      drawItem(c, pk, 'pump-lever', { rot: holding ? 0.35 : 0 });
      drawHomeOrPlaced('fuel-can'); drawHomeOrPlaced('fuel-nozzle');
      skip.add('fuel-splash'); skip.add('pump-lever'); skip.add('fuel-can'); skip.add('fuel-nozzle');
    }
    if (key === '15-check-lifebuoy') {
      for (const id of ['lifebuoy-ring', 'rope-coil', 'flare-stick']) drawHomeOrPlaced(id);
      drawItem(c, pk, 'safety-buckle');
      if (placed.size === 3 || doneAt) drawItem(c, pk, 'status-led-green');
      skip.add('safety-buckle'); skip.add('status-led-green');
    }
    for (const it of pk.man.items ?? []) if (!skip.has(it.id) && drag?.id !== it.id) drawItem(c, pk, it.id);
    if (drag) drawItem(c, pk, drag.id, { x: P.x - drag.ox, y: P.y - drag.oy, alpha: 0.95 });
  }

  requestAnimationFrame(frame);
  return { close };
}
