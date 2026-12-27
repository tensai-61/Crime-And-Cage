// Farm task screens: true-layered composition (bg -> items -> fg) from public/art/tasks/layered/farm/<id>.
import { taskDef, CASH_COINS, CASH_LEFT, CAM_ZONE } from '../shared/taskdefs.js';
import PANELS from '../shared/data/task-panels.json' with { type: 'json' };
import {
  loadLayered, drawBg, drawFgs, drawItem, drawFillColumn, drawProgress, drawCheck, hit, itemOf, itemRect, zoneRect,
  type LayerPack, type Rect, type Ctx,
} from './layered.js';

const W = 1920, H = 1080, PANEL: Rect = { x: PANELS.panel[0], y: PANELS.panel[1], w: PANELS.panel[2], h: PANELS.panel[3] };
export const FONT = "'Baloo 2', system-ui, sans-serif";
export interface TaskUI { close(): void }

const CLOSE: Rect = { x: 1542, y: 78, w: 96, h: 96 };
const BAR: Rect = { x: 622, y: 82, w: 676, h: 62 };
const inR = hit;
const cx = (q: Rect) => q.x + q.w / 2, cy = (q: Rect) => q.y + q.h / 2;

export function taskImage(_file: string) { return new Image(); }

export function openTaskScreen(host: HTMLElement, id: string, o: { onDone(a: unknown): void; onClose(): void; sfx?(n: string): void }): TaskUI {
  host.innerHTML = ''; const cv = document.createElement('canvas'); cv.className = 'tcanvas'; host.appendChild(cv);
  const c = cv.getContext('2d')!;
  let alive = true, doneAt = 0, shake = 0, last = performance.now();
  let pack: LayerPack | null = null;
  void loadLayered('farm', id).then(p => { pack = p; });
  const P = { x: 0, y: 0, down: false };
  const placed: string[] = [];
  const pairs: [string, string][] = [];
  let drag: { id: string; ox: number; oy: number } | null = null;
  const vals: Record<string, number> = { fill: 0.5, angle: -48, shine: 0, pour: 0, scan: 0, cam: 0.32, camDir: 1, 'bolt-2': 0, 'bolt-4': 0 };
  let rot: { id: string; a: number } | null = null, flipped: string[] = [], holding = false, rubLast: { x: number; y: number } | null = null;
  const fail = () => { shake = performance.now(); };
  const finish = (a: unknown) => { if (doneAt) return; doneAt = performance.now(); o.sfx?.('task_complete'); setTimeout(() => { if (alive) o.onDone(a); }, 450); };
  const click = () => o.sfx?.('ui_click');

  const man = () => pack?.man;
  const IR = (iid: string): Rect => itemRect(itemOf(man() ?? { canvas: { w: W, h: H } }, iid));
  const ZR = (k: string): Rect => zoneRect(man()?.zones?.[k]) ?? { x: 0, y: 0, w: 0, h: 0 };

  const cashIds = ['coin-gold', 'coin-silver', 'coin-copper', 'bill-green', 'bill-blue', 'bill-red'];
  const eggIds = ['egg-1', 'egg-2', 'egg-3'];
  const eggAns: Record<string, string> = { 'egg-1': 'egg-nest1-1', 'egg-2': 'egg-nest1-2', 'egg-3': 'egg-nest2-1' };
  const cashMap: Record<string, string> = { 'coin-gold': 'coin-5a', 'coin-silver': 'coin-5b', 'coin-copper': 'coin-1a', 'bill-green': 'coin-1b', 'bill-blue': 'coin-1c' };
  // cash: gold+silver = 5+5, copper+two bills as 1s would overpay; pay with gold + copper + two 1-value pieces.
  // Keep server coins: gold->5a, silver->5b, copper->1a, and clone extra 1-coins from copper positions after first copper is used? 
  // Simpler: treat bills as the remaining 1-coins visually mapped: green=1b, blue=1c, red unused unless needed.
  void CASH_LEFT;

  const fuseSlots = () => ((man()?.slots as { id: string; x: number; y: number; w: number; h: number }[]) ?? []);
  const fuseKey = (i: number) => (['A1', 'A2', 'A3', 'A4', 'B1', 'B2', 'B3', 'B4'][i] ?? `S${i}`);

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
      case 'scarecrow': return 0.5 + (vals.angle + 48) / 96;
      case 'trophy-polish': return 0.6 + vals.shine * 0.4;
      case 'hay-bales': return (2 + pairs.length) / 3;
      case 'market-shelves': return (2 + pairs.length) / 4;
    }
    return 0;
  };
  const paid = () => placed.reduce((s, k) => s + (CASH_COINS[cashMap[k] ?? k] ?? 0), 0);
  const used = (k: string) => placed.includes(k) || pairs.some(p => p[0] === k);

  const toLogical = (e: PointerEvent) => { const b = cv.getBoundingClientRect(); P.x = (e.clientX - b.left) / b.width * W; P.y = (e.clientY - b.top) / b.height * H; };
  function close() { alive = false; host.innerHTML = ''; }

  cv.onpointerdown = e => {
    toLogical(e); P.down = true; cv.setPointerCapture(e.pointerId);
    if (inR(CLOSE, P.x, P.y)) { close(); o.onClose(); return; }
    if (!inR(PANEL, P.x, P.y)) { P.down = false; cv.releasePointerCapture?.(e.pointerId); document.getElementById('cv')?.dispatchEvent(new PointerEvent('pointerdown', e)); return; }
    if (doneAt || !pack) return;
    const start = (iid: string) => { const q = IR(iid); drag = { id: iid, ox: P.x - cx(q), oy: P.y - cy(q) }; rubLast = { x: P.x, y: P.y }; };
    if (id === 'kitchen-stove') { const k = ['havuc', 'patates'].find(x => !used(x) && inR(IR(x), P.x, P.y)); if (k) start(k); }
    if (id === 'egg-basket') { const k = eggIds.find(x => !used(x) && inR(IR(x), P.x, P.y)); if (k) start(k); }
    if (id === 'cash-register') { const k = cashIds.find(x => !used(x) && inR(IR(x), P.x, P.y)); if (k) start(k); }
    if (id === 'hay-bales' && !used('bale-buyuk') && inR(IR('bale-buyuk'), P.x, P.y)) start('bale-buyuk');
    if (id === 'market-shelves') { const k = ['product-veg', 'product-fruit'].find(x => !used(x) && inR(IR(x), P.x, P.y)); if (k) start(k); }
    if (id === 'wiring-panel') { const k = ['kirmizi', 'yesil'].find(x => !used(x) && inR(IR('wire-' + x), P.x, P.y)); if (k) start(k); }
    if (id === 'feed-machine' && inR(IR('sack'), P.x, P.y)) start('sack');
    if (id === 'trophy-polish' && inR(IR('cloth'), P.x, P.y)) start('cloth');
    if (id === 'fuse-box') {
      const slots = fuseSlots();
      const i = slots.findIndex(s => inR(s, P.x, P.y));
      if (i >= 0) {
        const k = fuseKey(i);
        if ((k === 'A1' || k === 'B3') && !flipped.includes(k)) { flipped.push(k); click(); if (flipped.length === 2) finish(flipped.slice()); }
        else if (k !== 'A2') fail();
      }
    }
    if (id === 'camera-monitors' && inR(IR('btn-stop'), P.x, P.y)) { if (vals.cam >= CAM_ZONE[0] && vals.cam <= CAM_ZONE[1]) finish({ v: vals.cam }); else fail(); }
    if (id === 'water-pump' && (inR(IR('lever'), P.x, P.y) || inR(IR('btn-hold'), P.x, P.y))) holding = true;
    if (id === 'scarecrow' && (inR(IR('btn-kaldir'), P.x, P.y) || inR(IR('scarecrow'), P.x, P.y))) holding = true;
    if (id === 'tractor-repair') {
      const socks = (man()?.zones?.boltSockets as { id: string; x: number; y: number; w: number; h: number }[]) ?? [];
      const tr = socks.find(s => s.id === 'bolt-tr'), br = socks.find(s => s.id === 'bolt-br');
      if (tr && inR(tr, P.x, P.y) && vals['bolt-2'] < 360) rot = { id: 'bolt-2', a: Math.atan2(P.y - cy(tr), P.x - cx(tr)) };
      if (br && inR(br, P.x, P.y) && vals['bolt-4'] < 360) rot = { id: 'bolt-4', a: Math.atan2(P.y - cy(br), P.x - cx(br)) };
    }
  };
  cv.onpointermove = e => {
    toLogical(e);
    if (rot) {
      const socks = (man()?.zones?.boltSockets as { id: string; x: number; y: number; w: number; h: number }[]) ?? [];
      const sock = socks.find(s => s.id === (rot!.id === 'bolt-2' ? 'bolt-tr' : 'bolt-br'))!;
      const a = Math.atan2(P.y - cy(sock), P.x - cx(sock));
      let d = a - rot.a; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; rot.a = a;
      if (d > 0) vals[rot.id] = Math.min(360, vals[rot.id] + d * 180 / Math.PI);
      if (vals['bolt-2'] >= 360 && vals['bolt-4'] >= 360) finish({ 'bolt-2': 360, 'bolt-4': 360 });
    }
    if (drag && id === 'trophy-polish' && rubLast && inR(ZR('polishZone'), P.x, P.y)) {
      vals.shine = Math.min(1, vals.shine + Math.hypot(P.x - rubLast.x, P.y - rubLast.y) / 7000);
      if (vals.shine >= 1) { drag = null; finish({ shine: 1 }); }
    }
    rubLast = { x: P.x, y: P.y };
  };
  cv.onpointerup = cv.onpointercancel = e => {
    toLogical(e); P.down = false; holding = false; rot = null;
    if (!drag) return; const d = drag; drag = null;
    if (id === 'kitchen-stove') {
      if (!inR(ZR('potDropZone'), P.x, P.y) && !inR({ x: 1180, y: 500, w: 400, h: 220 }, P.x, P.y)) return;
      const want = ['havuc', 'patates'][placed.length]; if (d.id !== want) return fail();
      placed.push(d.id); click(); if (placed.length === 2) finish(placed.slice());
    } else if (id === 'egg-basket') {
      if (!inR(ZR('basketDropZone'), P.x, P.y)) return;
      placed.push(d.id); click(); if (placed.length === 3) finish(placed.map(x => eggAns[x]));
    } else if (id === 'cash-register') {
      const zones = man()?.zones ?? {};
      const hitZone = Object.values(zones).some(z => { const r = zoneRect(z); return r && inR(r, P.x, P.y); });
      if (!hitZone && P.x < 700) return;
      placed.push(d.id); click();
      const ans = placed.map(k => cashMap[k]).filter(Boolean);
      const s = ans.reduce((n, k) => n + (CASH_COINS[k] ?? 0), 0);
      if (s > CASH_LEFT) { placed.length = 0; fail(); } else if (s === CASH_LEFT) finish(ans);
    } else if (id === 'hay-bales') {
      if (!inR(ZR('slotBuyuk'), P.x, P.y)) return fail();
      pairs.push(['bale-buyuk', 'slot-buyuk']); click(); finish(pairs.slice());
    } else if (id === 'market-shelves') {
      const veg = inR(ZR('shelfVegTop'), P.x, P.y) || inR(ZR('shelfVegBottom'), P.x, P.y);
      const fruit = inR(ZR('shelfFruitTop'), P.x, P.y) || inR(ZR('shelfFruitBottom'), P.x, P.y);
      if (d.id === 'product-veg' && !veg) return fail();
      if (d.id === 'product-fruit' && !fruit) return fail();
      pairs.push([d.id, d.id === 'product-veg' ? 'shelf-sebze' : 'shelf-meyve']); click();
      if (pairs.length === 2) finish(pairs.slice());
    } else if (id === 'wiring-panel') {
      const rights = (man()?.rightTerminals as { color: string; cx: number; cy: number; radius: number }[]) ?? [];
      const t = rights.find(r => Math.hypot(P.x - r.cx, P.y - r.cy) <= r.radius + 18);
      if (!t) return;
      if (t.color !== d.id) return fail();
      pairs.push([d.id, t.color]); click(); if (pairs.length === 2) finish(pairs.slice());
    }
  };

  const fit = () => { const b = cv.getBoundingClientRect(), k = Math.min(4096, Math.max(960, Math.round(b.width * (devicePixelRatio || 1)))); if (cv.width !== k) { cv.width = k; cv.height = Math.round(k * H / W); } };
  const WIRE: Record<string, string> = { kirmizi: '#e53935', sari: '#fdd835', yesil: '#43a047', mavi: '#1e88e5' };

  function frame(now: number) {
    if (!alive) return; const dt = Math.min(50, now - last); last = now; fit();
    if (!doneAt) {
      if (id === 'medical-scanner') { vals.scan += dt; if (vals.scan >= 10000) finish('scan'); }
      if (id === 'camera-monitors') { vals.cam += vals.camDir * dt / 1100; if (vals.cam > 1) { vals.cam = 1; vals.camDir = -1; } if (vals.cam < 0) { vals.cam = 0; vals.camDir = 1; } }
      if (id === 'water-pump' && holding) { vals.fill = Math.min(0.75, vals.fill + dt / 12000); if (vals.fill >= 0.75) finish({ fill: 0.75 }); }
      if (id === 'scarecrow' && holding) { vals.angle = Math.min(0, vals.angle + dt / 50); if (vals.angle >= 0) finish({ angle: 0 }); }
      if (id === 'feed-machine' && drag && inR(ZR('hopperDropZone'), P.x, P.y)) { vals.pour = Math.min(1, vals.pour + dt / 2200); if (vals.pour >= 1) { drag = null; finish({ pour: 1 }); } }
    }
    const k = cv.width / W; c.setTransform(k, 0, 0, k, 0, 0); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    const sh = shake && now - shake < 300 ? Math.sin((now - shake) / 18) * 14 : 0;
    c.clearRect(0, 0, W, H); c.fillStyle = `rgba(0,0,0,${PANELS.backdrop})`; c.fillRect(0, 0, W, H);
    c.save(); c.translate(sh, 0);
    if (pack) {
      drawBg(c, pack);
      drawFarmItems(c, pack, now);
      drawFgs(c, pack);
    }
    c.restore();
    drawProgress(c, BAR, Math.max(0, Math.min(1, doneAt ? 1 : progress())));
    if (doneAt) { const a = Math.min(1, (now - doneAt) / 250); c.fillStyle = `rgba(0,0,0,${0.35 * a})`; c.beginPath(); c.roundRect(PANEL.x, PANEL.y, PANEL.w, PANEL.h, 40); c.fill(); drawCheck(c, cx(PANEL), cy(PANEL), 2.4 * a); }
    requestAnimationFrame(frame);
  }

  function drawFarmItems(c: Ctx, pk: LayerPack, now: number) {
    const skip = new Set<string>();
    if (id === 'kitchen-stove') {
      drawItem(c, pk, 'sogan', { x: 1378, y: 560 });
      for (const k of ['havuc', 'patates']) {
        if (drag?.id === k) continue;
        if (placed.includes(k)) drawItem(c, pk, k, { x: 1378 + (k === 'havuc' ? -40 : 40), y: 575, sx: 0.7, sy: 0.7 });
        else drawItem(c, pk, k);
      }
      if (placed.length) drawItem(c, pk, 'buhar', { alpha: 0.55 + 0.25 * Math.sin(now / 180) });
      skip.add('sogan'); skip.add('havuc'); skip.add('patates'); skip.add('buhar');
    }
    if (id === 'medical-scanner') {
      const b = pk.man.scanSweepBounds as Rect;
      const yy = b.y + (Math.sin(now / 400) * 0.5 + 0.5) * b.h;
      drawItem(c, pk, 'scan-beam', { y: yy });
      drawItem(c, pk, 'progress-ring-bg');
      const fill = Math.min(1, vals.scan / 10000);
      c.save(); c.beginPath(); c.moveTo((pk.man.ringCenter as { cx: number; cy: number }).cx, (pk.man.ringCenter as { cy: number }).cy);
      c.arc((pk.man.ringCenter as { cx: number }).cx, (pk.man.ringCenter as { cy: number }).cy, (pk.man.ringRadius as number) + 20, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * fill); c.closePath(); c.clip();
      drawItem(c, pk, 'progress-ring-fill'); c.restore();
      skip.add('scan-beam'); skip.add('progress-ring-bg'); skip.add('progress-ring-fill');
    }
    if (id === 'camera-monitors') {
      const rail = pk.man.railBounds as { x: number; w: number; trackY: number };
      const x = rail.x + vals.cam * rail.w;
      if (doneAt) drawItem(c, pk, 'signal-locked');
      drawItem(c, pk, 'cursor', { x, y: rail.trackY });
      drawItem(c, pk, 'btn-stop');
      skip.add('cursor'); skip.add('btn-stop'); skip.add('signal-locked');
    }
    if (id === 'fuse-box') {
      fuseSlots().forEach((s, i) => {
        const k = fuseKey(i);
        const on = k === 'A2' || flipped.includes(k);
        drawItem(c, pk, on ? 'fuse-on' : 'fuse-off', { x: s.x + s.w / 2, y: s.y + s.h / 2 });
      });
      skip.add('fuse-on'); skip.add('fuse-off');
    }
    if (id === 'water-pump') {
      const mask = zoneRect(pk.man.zones?.tankInnerMask);
      // Water column is clipped to the tank, then the glass fg is drawn on top so it cannot overflow.
      drawFillColumn(c, pk, 'water-fill', vals.fill / 0.75, mask);
      if (holding) drawItem(c, pk, 'water-splash', { alpha: 0.85 });
      drawItem(c, pk, holding ? 'lever-down' : 'lever-up');
      drawItem(c, pk, holding ? 'btn-hold-pressed' : 'btn-hold');
      skip.add('water-fill'); skip.add('water-splash'); skip.add('lever'); skip.add('lever-up'); skip.add('lever-down'); skip.add('btn-hold'); skip.add('btn-hold-pressed');
    }
    if (id === 'tractor-repair') {
      const socks = (pk.man.zones?.boltSockets as { id: string; cx: number; cy: number }[]) ?? [];
      for (const s of socks) {
        const loose = s.id === 'bolt-tr' || s.id === 'bolt-br';
        const key = s.id === 'bolt-tr' ? 'bolt-2' : 'bolt-4';
        const tight = !loose || vals[key] >= 360;
        drawItem(c, pk, tight ? 'bolt-tight' : 'bolt', { x: s.cx, y: s.cy, rot: loose ? vals[key] * Math.PI / 180 : 0 });
      }
      drawItem(c, pk, 'wrench');
      skip.add('bolt'); skip.add('bolt-tight'); skip.add('wrench');
    }
    if (id === 'egg-basket') {
      for (const k of eggIds) {
        if (drag?.id === k) continue;
        if (placed.includes(k)) { const z = ZR('basketDropZone'); drawItem(c, pk, k, { x: cx(z) + (placed.indexOf(k) - 1) * 46, y: cy(z) + 10, sx: 0.85, sy: 0.85 }); }
        else drawItem(c, pk, k);
      }
      skip.add('egg-1'); skip.add('egg-2'); skip.add('egg-3');
    }
    if (id === 'feed-machine') {
      drawFillColumn(c, pk, 'hopper-fill', vals.pour, zoneRect(pk.man.zones?.hopperDropZone));
      if (vals.pour > 0 || (drag?.id === 'sack' && inR(ZR('hopperDropZone'), P.x, P.y))) drawItem(c, pk, 'grain-pour', { alpha: 0.9 });
      if (drag?.id !== 'sack') drawItem(c, pk, 'sack');
      skip.add('hopper-fill'); skip.add('grain-pour'); skip.add('sack');
    }
    if (id === 'wiring-panel') {
      const lefts = (pk.man.leftTerminals as { color: string; cx: number; cy: number }[]) ?? [];
      const rights = (pk.man.rightTerminals as { color: string; cx: number; cy: number }[]) ?? [];
      for (const col of ['kirmizi', 'sari', 'yesil', 'mavi']) {
        if (drag?.id === col) continue;
        const pair = pairs.find(p => p[0] === col);
        if (pair) {
          const L = lefts.find(t => t.color === col)!, R = rights.find(t => t.color === col)!;
          c.save(); c.strokeStyle = WIRE[col]; c.lineWidth = 16; c.lineCap = 'round'; c.beginPath(); c.moveTo(L.cx, L.cy); c.lineTo(R.cx, R.cy); c.stroke(); c.restore();
        } else if (col === 'sari' || col === 'mavi') {
          const L = lefts.find(t => t.color === col)!, R = rights.find(t => t.color === col)!;
          c.save(); c.strokeStyle = WIRE[col]; c.lineWidth = 16; c.lineCap = 'round'; c.beginPath(); c.moveTo(L.cx, L.cy); c.lineTo(R.cx, R.cy); c.stroke(); c.restore();
        } else drawItem(c, pk, 'wire-' + col);
      }
      skip.add('wire-kirmizi'); skip.add('wire-sari'); skip.add('wire-yesil'); skip.add('wire-mavi');
    }
    if (id === 'cash-register') {
      for (const k of cashIds) {
        if (drag?.id === k) continue;
        if (placed.includes(k)) {
          const z = zoneRect(pk.man.zones?.['coinSlotGold']) ?? { x: 900, y: 680, w: 200, h: 80 };
          drawItem(c, pk, k, { x: cx(z) + placed.indexOf(k) * 28, y: cy(z), sx: 0.7, sy: 0.7 });
        } else drawItem(c, pk, k);
      }
      cashIds.forEach(k => skip.add(k));
    }
    if (id === 'scarecrow') {
      const it = itemOf(pk.man, 'scarecrow')!;
      const pivot = (it.pivotWorld as { x: number; y: number }) ?? { x: 960, y: 748 };
      drawItem(c, pk, 'scarecrow', { x: pivot.x, y: pivot.y, rot: vals.angle * Math.PI / 180 });
      drawItem(c, pk, 'btn-kaldir', { sy: holding ? 0.94 : 1 });
      skip.add('scarecrow'); skip.add('btn-kaldir');
    }
    if (id === 'trophy-polish') {
      drawItem(c, pk, vals.shine >= 1 ? 'trophy-clean' : 'trophy-dirty');
      if (vals.shine > 0.15) drawItem(c, pk, 'sparkles', { alpha: vals.shine });
      if (drag?.id !== 'cloth') drawItem(c, pk, 'cloth');
      skip.add('trophy-clean'); skip.add('trophy-dirty'); skip.add('sparkles'); skip.add('cloth');
    }
    if (id === 'hay-bales') {
      for (const k of ['bale-buyuk', 'bale-orta', 'bale-kucuk']) {
        if (drag?.id === k) continue;
        if (pairs.some(p => p[0] === k)) { const z = ZR('slotBuyuk'); drawItem(c, pk, k, { x: cx(z), y: cy(z) }); }
        else drawItem(c, pk, k);
      }
      skip.add('bale-buyuk'); skip.add('bale-orta'); skip.add('bale-kucuk');
    }
    if (id === 'market-shelves') {
      for (const k of ['product-veg', 'product-fruit']) {
        if (drag?.id === k) continue;
        if (pairs.some(p => p[0] === k)) {
          const z = k === 'product-veg' ? ZR('shelfVegTop') : ZR('shelfFruitTop');
          drawItem(c, pk, k, { x: cx(z), y: cy(z), sx: 0.8, sy: 0.8 });
        } else drawItem(c, pk, k);
      }
      drawItem(c, pk, 'product-veg-2'); drawItem(c, pk, 'product-fruit-2');
      skip.add('product-veg'); skip.add('product-fruit'); skip.add('product-veg-2'); skip.add('product-fruit-2');
    }
    for (const it of pk.man.items ?? []) if (!skip.has(it.id) && drag?.id !== it.id) drawItem(c, pk, it.id);
    if (drag) {
      if (id === 'wiring-panel') {
        const L = ((pk.man.leftTerminals as { color: string; cx: number; cy: number }[]) ?? []).find(t => t.color === drag!.id);
        if (L) { c.save(); c.strokeStyle = WIRE[drag.id]; c.lineWidth = 16; c.lineCap = 'round'; c.beginPath(); c.moveTo(L.cx, L.cy); c.lineTo(P.x, P.y); c.stroke(); c.restore(); }
      } else drawItem(c, pk, drag.id, { x: P.x - drag.ox, y: P.y - drag.oy, alpha: 0.95 });
    }
  }

  requestAnimationFrame(frame);
  return { close };
}

void taskDef;
