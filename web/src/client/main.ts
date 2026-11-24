import { COLORS, BASE_SPEED, BASE_VISION, DT, MAX_PLAYERS, MIN_PLAYERS, SETTING_SPECS, Settings, Role, MapId, maxImpostorsFor, effectiveImpostors, Phase } from '../shared/constants.js';
import { MAPS, moveWithCollision } from '../shared/map.js';
import type { ServerMsg, PlayerInfo } from '../shared/protocol.js';
import { Net } from './net.js';
import { W, H, drawBot, drawMap, drawButton, text, rr } from './draw.js';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const stage = $('stage'), cv = $<HTMLCanvasElement>('cv'), ctx = cv.getContext('2d')!;
const nameEl = $<HTMLInputElement>('name'), codeEl = $<HTMLInputElement>('code');

// ---- durum ----
type RoomMsg = Extract<ServerMsg, { t: 'room' }>;
const st = {
  screen: 'menu' as 'menu' | 'room', you: -1, room: null as RoomMsg | null, role: null as null | { role: Role; teammates: number[]; impostorCount: number },
  map: 'lobby' as MapId, phase: 'lobby' as Phase, loadedMap: null as MapId | null,
  pred: { x: 0, y: 0 }, err: { x: 0, y: 0 }, pending: [] as { seq: number; mx: number; my: number }[], seq: 0, lastMoving: false,
  facing: 1, walk: 0, moving: false,
  others: new Map<number, { buf: { t: number; x: number; y: number }[]; facing: number; walk: number; rx: number; ry: number }>(),
  panel: null as null | 'custom' | 'settings' | 'map', connLost: false,
};
(window as unknown as { __uu: typeof st }).__uu = st; // Playwright testleri icin

const net = new Net();
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

// ---- olcekleme (16:9 sabit mantiksal cozunurluk) ----
let k = 1;
function fit() {
  const s = Math.min(innerWidth / W, innerHeight / H);
  stage.style.transform = `scale(${s}) translate(-50%, -50%)`;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cw = Math.round(Math.min(W * s * dpr, 2560));
  if (cv.width !== cw) { cv.width = cw; cv.height = Math.round(cw * H / W); }
  k = cv.width / W;
}
addEventListener('resize', fit); fit();

// ---- menu ----
const params = new URLSearchParams(location.search);
const inviteCode = (params.get('room') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 6);
nameEl.value = localStorage.getItem('uu-name') || '';
if (inviteCode.length === 6) { codeEl.value = inviteCode; const inv = $('invite'); inv.hidden = false; inv.textContent = `Davet: ${inviteCode}`; }
function menuErr(s: string) { $('menuErr').textContent = s; }
function needName(): string | null {
  const n = nameEl.value.trim();
  if (!n) { menuErr('Once ismini yaz.'); nameEl.focus(); return null; }
  localStorage.setItem('uu-name', n); return n;
}
function goFull() {
  if (!isTouch) return;
  const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
  const p = el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' }) : (el.webkitRequestFullscreen?.(), Promise.resolve());
  Promise.resolve(p).then(() => (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> })?.lock?.('landscape')).catch(() => {});
}
$('btnCreate').onclick = () => { const n = needName(); if (!n) return; goFull(); menuErr(''); net.saveSession(null); net.send({ t: 'create', name: n }); };
$('btnJoin').onclick = () => {
  const n = needName(); if (!n) return;
  const c = codeEl.value.trim().toUpperCase();
  if (!/^[A-Z]{6}$/.test(c)) { menuErr('Oda kodu 6 harf olmali.'); codeEl.focus(); return; }
  goFull(); menuErr(''); net.saveSession(null); net.send({ t: 'join', name: n, code: c });
};
nameEl.onkeydown = e => { if (e.key === 'Enter') (codeEl.value.length === 6 ? $('btnJoin') : $('btnCreate')).click(); };
codeEl.onkeydown = e => { if (e.key === 'Enter') $('btnJoin').click(); };
codeEl.oninput = () => { codeEl.value = codeEl.value.toUpperCase().replace(/[^A-Z]/g, ''); };

function showScreen(s: 'menu' | 'room') {
  st.screen = s; $('menu').hidden = s !== 'menu';
  if (s === 'menu') { closePanel(); st.room = null; st.role = null; st.others.clear(); }
}

let toastT = 0;
function toast(s: string) { const t = $('toast'); t.textContent = s; t.hidden = false; clearTimeout(toastT); toastT = window.setTimeout(() => { t.hidden = true; }, 2600); }

// ---- ag ----
net.onStatus = s => {
  st.connLost = s === 'lost'; $('conn').hidden = s !== 'lost';
  if (s === 'gone') { showScreen('menu'); menuErr('Oturum sona erdi, tekrar katil.'); }
};
net.onMsg = (m: ServerMsg) => {
  switch (m.t) {
    case 'joined': st.you = m.you; showScreen('room'); history.replaceState(null, '', `/?room=${m.code}`); break;
    case 'error':
      if (st.screen === 'menu') menuErr(m.message); else toast(m.message);
      if (m.code === 'load_timeout') { net.saveSession(null); showScreen('menu'); }
      break;
    case 'room': {
      st.room = m; st.phase = m.phase;
      if (m.phase === 'lobby') st.role = null;
      for (const id of [...st.others.keys()]) if (!m.players.some(p => p.id === id)) st.others.delete(id);
      if (st.panel === 'settings') renderSettings();
      if (st.panel === 'custom') renderSwatches();
      break;
    }
    case 'loadMap':
      st.map = m.map; st.pred = { ...m.spawn }; st.err = { x: 0, y: 0 }; st.pending = []; st.others.clear(); st.loadedMap = null;
      if (st.panel === 'map' || (st.panel === 'custom' && m.map !== 'lobby')) closePanel();
      // harita vektorle cizilir; bir kare cizildikten sonra "yuklendi" bildir
      requestAnimationFrame(() => requestAnimationFrame(() => { st.loadedMap = m.map; net.send({ t: 'loaded', map: m.map }); }));
      break;
    case 'role': st.role = { role: m.role, teammates: m.teammates, impostorCount: m.impostorCount }; break;
    case 'phase': st.phase = m.phase; if (st.room) st.room.phase = m.phase; break;
    case 'snap': onSnap(m); break;
  }
};
const savedSession = net.session;
if (savedSession) net.connect(); // sayfa yenilendiyse odaya geri don

function onSnap(m: Extract<ServerMsg, { t: 'snap' }>) {
  const now = performance.now();
  for (const p of m.players) {
    if (p.id === st.you) {
      if (p.ack > st.seq) st.seq = p.ack;
      st.pending = st.pending.filter(i => i.seq > p.ack);
      let pos = { x: p.x, y: p.y };
      const map = MAPS[st.map], sp = speed();
      for (const i of st.pending) pos = moveWithCollision(map, pos.x, pos.y, i.mx * sp, i.my * sp);
      const ex = st.pred.x - pos.x, ey = st.pred.y - pos.y;
      if (Math.hypot(ex, ey) > 300) st.err = { x: 0, y: 0 }; else { st.err.x += ex; st.err.y += ey; }
      st.pred = pos;
      continue;
    }
    let o = st.others.get(p.id);
    if (!o) { o = { buf: [], facing: 1, walk: 0, rx: p.x, ry: p.y }; st.others.set(p.id, o); }
    o.buf.push({ t: now, x: p.x, y: p.y });
    if (o.buf.length > 30) o.buf.shift();
  }
}
const speed = () => BASE_SPEED * (st.room?.settings.playerSpeed ?? 1) * DT;

// ---- girdi ----
const keys = new Set<string>();
addEventListener('keydown', e => {
  if ((e.target as HTMLElement).tagName === 'INPUT') return;
  keys.add(e.code);
  if (st.screen !== 'room') return;
  if (e.code === 'Tab' || e.code === 'KeyM') { e.preventDefault(); if (st.phase === 'playing') togglePanel('map'); }
  if (e.code === 'Escape') { if (st.panel) closePanel(); else openPanel('settings'); }
  if (e.code === 'Enter' && isHost() && st.phase === 'lobby') net.send({ t: 'start' });
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

type Hit = { x: number; y: number; w: number; h: number; act: () => void };
let hits: Hit[] = [];
const joy = { id: -1, ox: 0, oy: 0, dx: 0, dy: 0 };
const mouse = { id: -1, x: 0, y: 0 };
function logical(e: PointerEvent) { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; }
cv.addEventListener('pointerdown', e => {
  if (st.screen !== 'room') return;
  const p = logical(e);
  for (let i = hits.length - 1; i >= 0; i--) { const h = hits[i]; if (p.x >= h.x && p.x <= h.x + h.w && p.y >= h.y && p.y <= h.y + h.h) { h.act(); e.preventDefault(); return; } }
  if (st.panel) return;
  if (e.pointerType === 'mouse') { if (e.button === 0) { mouse.id = e.pointerId; mouse.x = p.x; mouse.y = p.y; } }
  else if (joy.id < 0 && p.x < W * 0.55) { joy.id = e.pointerId; joy.ox = p.x; joy.oy = p.y; joy.dx = joy.dy = 0; }
  cv.setPointerCapture(e.pointerId);
});
cv.addEventListener('pointermove', e => {
  const p = logical(e);
  if (e.pointerId === joy.id) { joy.dx = p.x - joy.ox; joy.dy = p.y - joy.oy; }
  if (e.pointerId === mouse.id) { mouse.x = p.x; mouse.y = p.y; }
});
const endPtr = (e: PointerEvent) => { if (e.pointerId === joy.id) joy.id = -1; if (e.pointerId === mouse.id) mouse.id = -1; };
cv.addEventListener('pointerup', endPtr); cv.addEventListener('pointercancel', endPtr);
document.addEventListener('pointerdown', () => { if (st.screen === 'room' && isTouch && !document.fullscreenElement) goFull(); }, { capture: true });

const JOY_R = 120;
function inputVector(): { mx: number; my: number } {
  if (st.panel || !(st.phase === 'lobby' || st.phase === 'countdown' || st.phase === 'playing') || st.loadedMap !== st.map) return { mx: 0, my: 0 };
  let mx = 0, my = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1;
  if (joy.id >= 0) { const d = Math.hypot(joy.dx, joy.dy); if (d > 14) { const m = Math.min(1, d / JOY_R); mx = joy.dx / d * m; my = joy.dy / d * m; } }
  if (mouse.id >= 0) { const s = worldToScreen(st.pred.x, st.pred.y); const dx = mouse.x - s.x, dy = mouse.y - s.y - 40, d = Math.hypot(dx, dy); if (d > 30) { const m = Math.min(1, d / 160); mx = dx / d * m; my = dy / d * m; } }
  const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
  return { mx: Math.round(mx * 100) / 100, my: Math.round(my * 100) / 100 };
}

// ---- paneller (DOM, ayni 1920x1080 sahnede) ----
const isHost = () => !!st.room?.players.find(p => p.id === st.you)?.host;
const meInfo = (): PlayerInfo | undefined => st.room?.players.find(p => p.id === st.you);
function openPanel(p: 'custom' | 'settings' | 'map') {
  closePanel(); st.panel = p;
  if (p === 'custom') { $('custom').hidden = false; renderSwatches(); }
  if (p === 'settings') { $('settings').hidden = false; renderSettings(); }
}
function closePanel() { st.panel = null; $('custom').hidden = true; $('settings').hidden = true; }
function togglePanel(p: 'custom' | 'settings' | 'map') { if (st.panel === p) closePanel(); else openPanel(p); }
document.querySelectorAll<HTMLButtonElement>('[data-close]').forEach(b => { b.onclick = closePanel; });

function renderSwatches() {
  const box = $('swatches'); box.innerHTML = '';
  const me = meInfo(); if (!me) return;
  const taken = new Set(st.room!.players.filter(p => p.id !== st.you).map(p => p.color));
  COLORS.forEach((c, i) => {
    const d = document.createElement('div');
    d.className = 'sw' + (i === me.color ? ' me' : '') + (taken.has(i) ? ' taken' : '');
    d.style.background = c.hex; d.title = c.name; d.dataset.color = String(i);
    d.onclick = () => { if (!taken.has(i)) net.send({ t: 'color', color: i }); };
    box.appendChild(d);
  });
  const pc = $<HTMLCanvasElement>('preview').getContext('2d')!;
  pc.clearRect(0, 0, 220, 260); drawBot(pc, 110, 220, COLORS[me.color].hex, 1, 0, 1.6);
}

function fmt(key: keyof typeof SETTING_SPECS, v: number | boolean) {
  const s = SETTING_SPECS[key];
  if (s.kind === 'bool') return v ? 'Acik' : 'Kapali';
  if (s.kind === 'enum') return s.values[v as number];
  if (key === 'votingTime' && v === 0) return 'Sinirsiz';
  return `${v}${s.unit ?? ''}`;
}
function renderSettings() {
  const rows = $('setRows'); rows.innerHTML = '';
  const host = isHost(), lobby = st.phase === 'lobby', set = st.room!.settings;
  const add = (html: string | HTMLElement) => { if (typeof html === 'string') { const d = document.createElement('div'); d.innerHTML = html; rows.appendChild(d.firstElementChild!); } else rows.appendChild(html); };
  add(`<div class="row"><span class="lbl">Harita</span><span class="val">Gemi</span></div>`);
  (Object.keys(SETTING_SPECS) as (keyof typeof SETTING_SPECS)[]).forEach(key => {
    const spec = SETTING_SPECS[key], v = set[key] as number | boolean;
    const row = document.createElement('div'); row.className = 'row'; row.dataset.key = key;
    const lbl = document.createElement('span'); lbl.className = 'lbl'; lbl.textContent = spec.label;
    if (key === 'impostors') {
      const n = st.room!.players.length;
      const note = document.createElement('span'); note.className = 'note';
      note.textContent = maxImpostorsFor(n) < 2 ? '(2 icin en az 7 oyuncu)' : ''; lbl.appendChild(note);
    }
    const val = document.createElement('span'); val.className = 'val'; val.textContent = fmt(key, v);
    const mk = (txt: string, delta: number) => {
      const b = document.createElement('button'); b.textContent = txt; b.disabled = !host || !lobby;
      b.onclick = () => {
        let nv: number | boolean;
        if (spec.kind === 'bool') nv = !v;
        else if (spec.kind === 'enum') nv = Math.max(0, Math.min(spec.values.length - 1, (v as number) + delta));
        else nv = Math.round(Math.max(spec.min, Math.min(spec.max, (v as number) + delta * spec.step)) * 100) / 100;
        if (nv !== v) net.send({ t: 'setting', key, value: nv });
      };
      return b;
    };
    row.append(lbl, mk('-', -1), val, mk('+', 1));
    rows.appendChild(row);
  });
  const act = document.createElement('div'); act.className = 'row'; act.style.gap = '20px'; act.style.borderBottom = '0'; act.style.marginTop = '16px';
  const btn = (t: string, cls: string, fn: () => void) => { const b = document.createElement('button'); b.textContent = t; b.className = cls; b.style.width = 'auto'; b.style.padding = '0 28px'; b.onclick = fn; act.appendChild(b); };
  if (host && st.phase !== 'lobby') btn('Oyunu bitir (lobiye don)', '', () => { net.send({ t: 'toLobby' }); closePanel(); });
  btn('Odadan cik', '', () => { net.leave(); showScreen('menu'); });
  (act.lastElementChild as HTMLElement).style.background = '#b33';
  rows.appendChild(act);
}

// ---- dunya <-> ekran ----
const cam = { x: 0, y: 0, z: 0.8 };
function worldToScreen(x: number, y: number) { return { x: (x - cam.x) * cam.z + W / 2, y: (y - cam.y) * cam.z + H / 2 }; }
const R = (fx: number, fy: number, fw: number, fh: number) => ({ x: fx * W, y: fy * H, w: fw * W, h: fh * H });
// Docs/ui-plan.md oranlari
const UI = {
  taskBar: R(0.010, 0.015, 0.320, 0.045), taskList: R(0.010, 0.075, 0.220, 0.260), gear: R(0.955, 0.015, 0.035, 0.062), mapBtn: R(0.955, 0.090, 0.035, 0.062),
  use: R(0.885, 0.800, 0.100, 0.178), report: R(0.885, 0.610, 0.100, 0.178), kill: R(0.775, 0.800, 0.100, 0.178), vent: R(0.775, 0.610, 0.100, 0.178),
  summary: R(0.010, 0.020, 0.26, 0.52), count: R(0.400, 0.885, 0.070, 0.070), start: R(0.478, 0.862, 0.115, 0.115), custom: R(0.885, 0.800, 0.100, 0.178),
  code: R(0.36, 0.025, 0.28, 0.045), mapPanel: R(0.15, 0.09, 0.70, 0.82), mapClose: R(0.155, 0.098, 0.030, 0.050),
};

// ---- ana dongu ----
let acc = 0, last = performance.now(), frameT = 0;
function loop(now: number) {
  const dt = Math.min(0.25, (now - last) / 1000); last = now; frameT += dt;
  if (st.screen === 'room' && st.room) {
    acc += dt;
    while (acc >= DT) { acc -= DT; simStep(); }
  }
  render(now, dt);
  requestAnimationFrame(loop);
}
function simStep() {
  const { mx, my } = inputVector();
  const moving = mx !== 0 || my !== 0;
  st.moving = moving;
  if (!moving && !st.lastMoving) return;
  st.lastMoving = moving;
  const seq = ++st.seq;
  net.send({ t: 'input', seq, mx, my });
  st.pending.push({ seq, mx, my });
  if (st.pending.length > 120) st.pending.shift();
  const sp = speed();
  st.pred = moveWithCollision(MAPS[st.map], st.pred.x, st.pred.y, mx * sp, my * sp);
  if (mx !== 0) st.facing = mx > 0 ? 1 : -1;
}

function render(now: number, dt: number) {
  const c = ctx;
  c.setTransform(k, 0, 0, k, 0, 0);
  c.fillStyle = '#05070d'; c.fillRect(0, 0, W, H);
  stars(c, st.screen === 'menu' ? frameT * 30 : cam.x * 0.1, st.screen === 'menu' ? 0 : cam.y * 0.1);
  hits = [];
  if (st.screen !== 'room' || !st.room) return;
  const room = st.room, phase = st.phase;
  if (phase === 'loading' || phase === 'reveal') { if (phase === 'reveal' && st.role) drawReveal(c); else drawLoading(c); return; }

  const map = MAPS[st.map];
  st.err.x *= 0.82; st.err.y *= 0.82;
  const self = { x: st.pred.x + st.err.x, y: st.pred.y + st.err.y };
  if (st.moving) st.walk += dt * 12; else st.walk = 0;
  if (st.map === 'lobby') { cam.x = 0; cam.y = 0; cam.z = 1.0; } else { cam.x = self.x; cam.y = self.y - 40; cam.z = 1.1; }
  const view = { x0: cam.x - W / 2 / cam.z, y0: cam.y - H / 2 / cam.z, x1: cam.x + W / 2 / cam.z, y1: cam.y + H / 2 / cam.z };
  const imp = st.role?.role === 'impostor';
  const visR = BASE_VISION * (imp ? room.settings.impostorVision : room.settings.crewVision);
  const fog = phase === 'playing';

  c.save(); c.translate(W / 2, H / 2); c.scale(cam.z, cam.z); c.translate(-cam.x, -cam.y);
  drawMap(c, map, view);
  const renderT = now - 110;
  const list: { id: number; x: number; y: number; f: number; w: number; info: PlayerInfo }[] = [];
  for (const info of room.players) {
    if (info.id === st.you) { list.push({ id: info.id, x: self.x, y: self.y, f: st.facing, w: st.walk, info }); continue; }
    const o = st.others.get(info.id); if (!o || !o.buf.length) continue;
    const pos = interp(o.buf, renderT);
    const dx = pos.x - o.rx, dy = pos.y - o.ry;
    if (Math.abs(dx) > 0.5) o.facing = dx > 0 ? 1 : -1;
    o.walk = Math.hypot(dx, dy) > 0.5 ? o.walk + dt * 12 : 0;
    o.rx = pos.x; o.ry = pos.y;
    if (fog && Math.hypot(pos.x - self.x, pos.y - self.y) > visR + 40) continue;
    list.push({ id: info.id, x: pos.x, y: pos.y, f: o.facing, w: o.walk, info });
  }
  list.sort((a, b) => a.y - b.y);
  for (const p of list) {
    c.globalAlpha = p.info.connected ? 1 : 0.45;
    drawBot(c, p.x, p.y, COLORS[p.info.color].hex, p.f, p.w);
    const mate = imp && st.role!.teammates.includes(p.id);
    text(c, p.info.name, p.x, p.y - 150, 34, mate || (imp && p.id === st.you) ? '#ff4d4d' : '#fff');
    if (!p.info.connected) text(c, '(baglanti yok)', p.x, p.y - 112, 24, '#ccc');
    c.globalAlpha = 1;
  }
  c.restore();

  if (fog) {
    const s = worldToScreen(self.x, self.y - 50), r = visR * cam.z;
    const g = c.createRadialGradient(s.x, s.y, 0, s.x, s.y, r);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.82, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(4,6,12,0.86)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  }

  if (st.map === 'lobby') drawLobbyHud(c, room); else drawGameHud(c, room, imp);
  if (st.panel === 'map') drawMapOverlay(c, self);
  if (joy.id >= 0) {
    c.globalAlpha = 0.5; c.fillStyle = '#fff3'; c.beginPath(); c.arc(joy.ox, joy.oy, JOY_R, 0, Math.PI * 2); c.fill();
    const d = Math.hypot(joy.dx, joy.dy), m = d > JOY_R ? JOY_R / d : 1;
    c.fillStyle = '#fffa'; c.beginPath(); c.arc(joy.ox + joy.dx * m, joy.oy + joy.dy * m, 52, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
  } else if (isTouch && !st.panel) { c.globalAlpha = 0.18; c.strokeStyle = '#fff'; c.lineWidth = 6; c.beginPath(); c.arc(250, 830, JOY_R, 0, Math.PI * 2); c.stroke(); c.globalAlpha = 1; }
}

function interp(buf: { t: number; x: number; y: number }[], t: number) {
  if (t <= buf[0].t) return buf[0];
  for (let i = buf.length - 1; i > 0; i--) {
    const a = buf[i - 1], b = buf[i];
    if (t >= a.t && t <= b.t) { const f = (t - a.t) / Math.max(1, b.t - a.t); return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }; }
  }
  return buf[buf.length - 1];
}

function button(c: CanvasRenderingContext2D, b: { x: number; y: number; w: number; h: number }, icon: string, label: string, enabled: boolean, act: (() => void) | null, accent?: string) {
  drawButton(c, b, icon, label, enabled, accent);
  if (act) hits.push({ ...b, act });
}

function drawLobbyHud(c: CanvasRenderingContext2D, room: RoomMsg) {
  const s = room.settings, n = room.players.length, host = isHost();
  // ayar ozeti (sol ust)
  const S = UI.summary;
  c.fillStyle = '#0b0f1a99'; rr(c, S.x, S.y, S.w, S.h, 18); c.fill();
  const lines = [
    `Harita: Gemi`, `Impostor: ${s.impostors}${effectiveImpostors(s.impostors, n) < s.impostors ? ` (su an ${effectiveImpostors(s.impostors, n)})` : ''}`,
    `Atilani onayla: ${s.confirmEjects ? 'Acik' : 'Kapali'}`, `Acil toplanti: ${s.emergencyMeetings}`, `Toplanti bekleme: ${s.emergencyCooldown}sn`,
    `Tartisma: ${s.discussionTime}sn`, `Oylama: ${s.votingTime ? s.votingTime + 'sn' : 'Sinirsiz'}`, `Hiz: ${s.playerSpeed}x`,
    `Crewmate gorusu: ${s.crewVision}x`, `Impostor gorusu: ${s.impostorVision}x`, `Oldurme bekleme: ${s.killCooldown}sn`,
    `Oldurme mesafesi: ${['Kisa', 'Normal', 'Uzun'][s.killDistance]}`, `Gorsel gorevler: ${s.visualTasks ? 'Acik' : 'Kapali'}`,
    `Gorev: ${s.commonTasks} ortak, ${s.longTasks} uzun, ${s.shortTasks} kisa`,
  ];
  lines.forEach((l, i) => text(c, l, S.x + 18, S.y + 26 + i * 35, 24, '#e8eef7', 'left', 600));
  if (host) { text(c, 'Degistirmek icin dokun', S.x + 18, S.y + S.h - 16, 22, '#ffd34d', 'left', 700); hits.push({ ...S, act: () => openPanel('settings') }); }
  // x/10
  const C = UI.count;
  c.fillStyle = '#0b0f1acc'; rr(c, C.x, C.y, C.w, C.h, 14); c.fill();
  text(c, `${n}/${MAX_PLAYERS}`, C.x + C.w / 2, C.y + C.h / 2, 40, n >= MIN_PLAYERS ? '#fff' : '#ff8f8f', 'center', 800);
  // baslat
  if (host) button(c, UI.start, 'start', room.phase === 'countdown' ? 'Basliyor' : 'Baslat', n >= MIN_PLAYERS && room.phase === 'lobby',
    () => { if (n < MIN_PLAYERS) toast(`Baslamak icin en az ${MIN_PLAYERS} oyuncu gerekli.`); else net.send({ t: 'start' }); }, '#7dff9a');
  else text(c, 'Oda sahibinin baslatmasi bekleniyor', W / 2, UI.count.y - 40, 26, '#cfd8e6');
  if (host && n < MIN_PLAYERS) text(c, `En az ${MIN_PLAYERS} oyuncu`, UI.start.x + UI.start.w / 2, UI.start.y - 20, 24, '#ffb3b3');
  button(c, UI.custom, 'custom', 'Renk', room.phase === 'lobby' || room.phase === 'countdown', () => togglePanel('custom'));
  button(c, UI.gear, 'gear', '', true, () => togglePanel('settings'));
  // oda kodu + link paylas
  const K = UI.code;
  c.fillStyle = '#0b0f1acc'; rr(c, K.x, K.y - 6, K.w, K.h + 12, 12); c.fill();
  text(c, `KOD: ${room.code}   (linki paylas)`, K.x + K.w / 2, K.y + K.h / 2, 30, '#ffd34d', 'center', 800);
  hits.push({ ...K, act: shareLink });
  if (room.phase === 'countdown') text(c, `${room.countdown}`, W / 2, H * 0.42, 180, '#ffd34d', 'center', 900);
}

function shareLink() {
  const url = `${location.origin}/?room=${st.room!.code}`;
  const nav = navigator as Navigator & { share?: (d: { url: string; title: string }) => Promise<void> };
  if (isTouch && nav.share) { nav.share({ title: 'Ultra Us', url }).catch(() => {}); return; }
  navigator.clipboard?.writeText(url).then(() => toast('Link kopyalandi: ' + url), () => toast(url));
}

function drawGameHud(c: CanvasRenderingContext2D, _room: RoomMsg, imp: boolean) {
  const T = UI.taskBar;
  c.fillStyle = '#0b0f1acc'; rr(c, T.x, T.y, T.w, T.h, 10); c.fill();
  c.fillStyle = '#2b3446'; rr(c, T.x + 6, T.y + 6, T.w - 12, T.h - 12, 7); c.fill();
  text(c, 'TOPLAM GOREV', T.x + 18, T.y + T.h / 2, 24, '#fff', 'left', 800);
  const L = UI.taskList;
  c.fillStyle = '#0b0f1a88'; rr(c, L.x, L.y, L.w, L.h, 12); c.fill();
  text(c, imp ? 'Sabote et ve yakalanma.' : 'Gorevler', L.x + 16, L.y + 30, 26, imp ? '#ff6b6b' : '#fff', 'left', 800);
  text(c, imp ? 'Sahte gorevler (Faz 2)' : 'Gorevler Faz 2\'de gelecek', L.x + 16, L.y + 70, 22, '#cfd8e6', 'left', 500);
  button(c, UI.gear, 'gear', '', true, () => togglePanel('settings'));
  button(c, UI.mapBtn, 'map', '', true, () => togglePanel('map'));
  button(c, UI.report, 'report', 'Bildir', false, () => toast('Bildirme Faz 2\'de.'));
  if (imp) {
    button(c, UI.use, 'sabotage', 'Sabotaj', false, () => toast('Sabotaj Faz 2\'de.'), '#ff6b6b');
    button(c, UI.kill, 'kill', 'Oldur', false, () => toast('Oldurme Faz 2\'de.'), '#ff6b6b');
    button(c, UI.vent, 'vent', 'Vent', false, () => toast('Vent Faz 2\'de.'), '#ff6b6b');
  } else button(c, UI.use, 'use', 'Kullan', false, () => toast('Gorevler Faz 2\'de.'));
}

function drawMapOverlay(c: CanvasRenderingContext2D, self: { x: number; y: number }) {
  const P = UI.mapPanel, m = MAPS.skeld;
  c.fillStyle = '#000a'; c.fillRect(0, 0, W, H);
  c.fillStyle = '#1b3a5ce8'; rr(c, P.x, P.y, P.w, P.h, 24); c.fill();
  const bx0 = -5300, by0 = -3250, bw = 10450, bh = 6400;
  const sc = Math.min(P.w * 0.9 / bw, P.h * 0.9 / bh);
  const ox = P.x + (P.w - bw * sc) / 2, oy = P.y + (P.h - bh * sc) / 2;
  c.save(); c.translate(ox, oy); c.scale(sc, sc); c.translate(-bx0, -by0);
  c.fillStyle = '#9ec3e6';
  for (const r of [...m.rooms, ...m.corridors]) c.fillRect(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0);
  c.restore();
  for (const r of m.rooms) text(c, r.label, ox + ((r.x0 + r.x1) / 2 - bx0) * sc, oy + ((r.y0 + r.y1) / 2 - by0) * sc, 22, '#0b2340', 'center', 800);
  const me = meInfo();
  const px = ox + (self.x - bx0) * sc, py = oy + (self.y - by0) * sc;
  c.fillStyle = me ? COLORS[me.color].hex : '#f33'; c.strokeStyle = '#fff'; c.lineWidth = 5;
  c.beginPath(); c.arc(px, py, 14, 0, Math.PI * 2); c.fill(); c.stroke();
  const X = UI.mapClose;
  c.fillStyle = '#b33'; rr(c, X.x, X.y, X.w, X.h, 10); c.fill(); text(c, 'X', X.x + X.w / 2, X.y + X.h / 2, 34);
  hits.push({ x: 0, y: 0, w: W, h: H, act: () => {} }); // haritanin altina tiklanmasin
  hits.push({ ...X, act: closePanel });
}

function drawLoading(c: CanvasRenderingContext2D) {
  c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
  const r = st.room!;
  text(c, 'Gemiye biniliyor...', W / 2, H * 0.42, 64, '#fff', 'center', 800);
  text(c, `Hazir: ${r.loaded.length}/${r.players.length}  (herkes yuklenince baslar)`, W / 2, H * 0.54, 34, '#cfd8e6');
}

function drawReveal(c: CanvasRenderingContext2D) {
  c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
  const role = st.role!, room = st.room!, imp = role.role === 'impostor';
  const g = c.createRadialGradient(W / 2, H * 0.62, 50, W / 2, H * 0.62, 700);
  g.addColorStop(0, imp ? '#5a0b0b' : '#0b3a5a'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  text(c, imp ? 'Impostor' : 'Crewmate', W / 2, H * 0.18, 150, imp ? '#ff3b3b' : '#6ff7ff', 'center', 900);
  const ids = imp ? [st.you, ...role.teammates] : room.players.map(p => p.id);
  text(c, imp ? (role.teammates.length ? 'Takim arkadasin: ' + role.teammates.map(id => room.players.find(p => p.id === id)?.name ?? '?').join(', ') : 'Tek Impostor sensin')
    : `Aramizda ${role.impostorCount} Impostor var`, W / 2, H * 0.30, 44, '#fff', 'center', 600);
  // yerel oyuncu ortada one cikar
  const others = ids.filter(id => id !== st.you), order: number[] = [];
  others.forEach((id, i) => { if (i % 2) order.push(id); else order.unshift(id); });
  order.splice(Math.ceil(order.length / 2), 0, st.you);
  const gap = Math.min(170, 1500 / Math.max(1, order.length));
  order.forEach((id, i) => {
    const p = room.players.find(q => q.id === id); if (!p) return;
    const x = W / 2 + (i - (order.length - 1) / 2) * gap, mine = id === st.you;
    drawBot(c, x, H * (mine ? 0.70 : 0.66), COLORS[p.color].hex, 1, 0, mine ? 1.9 : 1.4);
    text(c, p.name, x, H * 0.76, mine ? 34 : 26, imp ? '#ff6b6b' : '#fff');
  });
}

const starField = Array.from({ length: 140 }, (_, i) => ({ x: (i * 7919) % W, y: (i * 104729) % H, r: 1 + (i % 3) }));
function stars(c: CanvasRenderingContext2D, ox: number, oy: number) {
  c.fillStyle = '#ffffff88';
  for (const s of starField) { const x = ((s.x - ox * s.r * 0.3) % W + W) % W, y = ((s.y - oy * s.r * 0.3) % H + H) % H; c.fillRect(x, y, s.r, s.r); }
}

requestAnimationFrame(loop);
if (!savedSession && !isTouch) nameEl.focus();
