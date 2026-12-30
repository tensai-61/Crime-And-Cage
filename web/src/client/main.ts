import { loadImg, imgOk, onImgStatus, retryFailedImages, failedImageCount } from './imgload.js';
import { sfx, playMusic, suspendMusic, startLoop, stopLoop, stopAllLoops } from './sound.js';
import { playIntro, introSeen } from './intro.js';
import { runPreloader, unlockAudio } from './boot.js';
import { t, setLang, getLang, type Lang } from '../shared/i18n/index.js';
import { SIDES, specialRoles } from '../shared/roles/index.js';
import { PLAYERS_FOR_ROOSTERS, sideRoleSum, sideRoleCap, chickLimitFor } from '../shared/constants.js';
import { visibilityPolygon, lineOfSight } from '../shared/vision.js';
import { canUseStation, canReportBody, ventInRange, isGhostAbility, SOUL_RANGE, clampLabelX, clampLabelY, separateLabels, meetingLabel } from '../shared/rules.js';
import { loadPets, petOf, drawPet } from './pets.js';
import { newPet, stepPet, type PetState } from '../shared/petfollow.js';
import { occludes } from '../shared/depth.js';
import { renderAdmin, adminPanelAllowed } from './admin.js';
import { drawSprite, spriteDef } from './art.js';
import { FIX_DIST, LIGHTS_VISION, doorRects, sabFix, sabKinds, sabCrit, doorRooms, type SabKind } from '../shared/sabotage.js';
import { playAnim, drawAnims, selfAlpha, addPrints, clearPrints, drawPrints, capturePhoto, sabLabel, sabBanner, clearAnims, drawVentClosed, hasActiveAnimAt, ventActor } from './v007.js';
import { addDashFx, clearDashFxs, drawDashFxs, drawKillAnim, KILL_ANIM_MS } from './killanim.js';
import { HUD_SLOTS, hudRect, hudJoyPad, getHudSlot, setHudSlot, resetHudLayout, saveHudLayout, type HudSlot } from './hudlayout.js';
import type { Rect, MapDef, Vent } from '../shared/maps/types.js';
import { CUSTODIAN_MAX_VENTS } from '../shared/v008.js';
import { MARS_FIX_PROP } from '../shared/maps/mars.js';
import { roleDef, ROLE_REGISTRY } from '../shared/roles/index.js';
import { revealLines, stepRate, newestFirst, rampInput } from '../shared/charlook.js';
import { startTraining } from './training.js';
import { Voice } from './voice.js';
import { COLORS, BASE_SPEED, GHOST_SPEED_MUL, BASE_VISION, DT, MAX_PLAYERS, MIN_PLAYERS, SETTING_SPECS, Settings, Role, MapId, maxImpostorsFor, effectiveImpostors, Phase } from '../shared/constants.js';
import { MAPS, moveWithCollision, moveGhost, CAF_TABLE, roomAt, gameMapOf, mapLabel } from '../shared/map.js';
import { isCopsMode, clampToPrisonInterior, canRescue, ARREST_DIST } from '../shared/cops.js';
import { KILL_DIST, REPORT_DIST, USE_DIST, EMERGENCY_DIST, VENT_DIST } from '../shared/constants.js';
import { stationById, Station, taskPoints, taskGame } from '../shared/tasks.js';
import { camerasOf, camConsoleOf, type CamFeed } from '../shared/cameras.js';
import TELEPORT_BTN from '../shared/data/teleport-buttons.json' with { type: 'json' };
import type { MeetingState } from '../shared/protocol.js';
import type { ClientMsg, ServerMsg, PlayerInfo } from '../shared/protocol.js';
import { Net } from './net.js';
import { openTaskScreen, type TaskUI } from './tasks.js';
import { openMarsTaskScreen, marsPanelKey } from './marsTasks.js';
import { openCargoTaskScreen, cargoPanelKey } from './cargoTasks.js';
import { loadArt } from './art.js';
import { loadChars, drawCorpse } from './chicken.js';
const artReady = Promise.all([loadArt(), loadChars(), loadPets()]).then(() => undefined); // v0.0.6: evcil hayvan sayfalari (Muammer)
import { W, H, drawChicken, drawMap, drawButton, text, rr, woodSign } from './draw.js';
import { drawPlate } from './cosmetics.js';
import { withoutPet, nameplateOf } from '../shared/cosmetics.js';
import { acct, authToken, setSaman, refreshAcct } from './account.js';
import { extOnMsg, extRevoke, extView, initExt } from './sa.js';
import { drawLevelBadge, plateTextColor } from './cosmetics.js';
import { ptsName } from './market.js';
import { cubeOf } from '../shared/economy.js';
const now = () => performance.now();
import { END_FX } from '../shared/constants.js';
import { hiDpi } from './menu.js';
import { initMenu, menuArt, onLobbies, closeMenuPanels, refreshMenuTexts, openCostume, setName, profile, setMenuCode } from './menu.js';
import { setLobbyFriendsVisible } from './friends.js';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const stage = $('stage'), cv = $<HTMLCanvasElement>('cv'), ctx = cv.getContext('2d')!;
const codeEl = $<HTMLInputElement>('code');

// ---- durum ----
type RoomMsg = Extract<ServerMsg, { t: 'room' }>;
const st = {
  screen: 'menu' as 'menu' | 'room', you: -1, room: null as RoomMsg | null, role: null as null | { role: Role; kind: string; teammates: number[]; impostorCount: number },
  alert: null as null | { victim: number; x: number; y: number; until: number },
  cam: { open: false, feeds: [] as CamFeed[], light: false, why: '', guard: false },
  /** v0.0.8 (1) Custodian vent agi (null = haritanin), Guard/Sherlock/Chameleon/Custodian durumu (sunucudan 'me') */
  vents: null as Vent[] | null, guardCams: 0, guardMax: 0, guardView: false, researchUntil: 0, disguiseAs: -1, disguiseUntil: 0, ventsLeft: 0, chameleonPanel: false, killBy: -1, killAnim: 0 as 0 | 1 | 2 | 3 | 4, shipVitals: false, // v0.0.6 (3) guvenlik kameralari
  sab: { kind: null, until: 0, fixed: [], doors: [], readyAt: 0 } as { kind: SabKind | null; until: number; fixed: string[]; doors: string[]; readyAt: number; extra?: string[] }, sabPanel: false, doorBlocks: [] as Rect[], killCause: '' as string, docPanel: false, abilityAt: 0,
  map: 'lobby' as MapId, phase: 'lobby' as Phase, loadedMap: null as MapId | null,
  pred: { x: 0, y: 0 }, err: { x: 0, y: 0 }, pending: [] as { seq: number; mx: number; my: number }[], seq: 0, lastMoving: false,
  facing: 1, walk: 0, moving: false,
  others: new Map<number, { buf: { t: number; x: number; y: number }[]; facing: number; walk: number; rx: number; ry: number; g: boolean; inv: boolean; fire?: boolean; lk?: number; fz?: boolean }>(),
  panel: null as null | 'custom' | 'settings' | 'map' | 'task' | 'chat', connLost: false,
  me: { alive: true, killAt: 0, emergencyLeft: 0, emergencyAt: 0, tasks: [] as { id: string; done: boolean; step?: number }[], vent: -1 },
  bodies: [] as { id: number; x: number; y: number; bone: boolean; dis?: number }[], bodiesAt: 0, burst: new Map<number, number>(), arrow: null as null | { x: number; y: number; until: number }, invisUntil: 0, multiAt: 0, bombs: [] as number[], carry: -1, blindUntil: 0, slowed: false, slowMul: 0.85, slowUntil: Infinity, poisoned: [] as number[], visionMul: 1, visionUntil: 0, witchPanel: false, matched: [] as number[], matchesLeft: 0, burnUntil: 0, powerLeft: 0, banner: null as null | { key: string; at: number }, progress: null as null | { n: number; goal: number }, ability2At: 0, battery: 0, batteryAt: 0, vitals: null as null | { id: number; alive: boolean }[], meeting: null as null | (MeetingState & { at: number }), pick: -2,
  chat: [] as { from: number; text: string; dead: boolean; /** v0.0.7 (1) paylasilan fotograf */ photo?: string }[], unread: 0, taskbar: 0, killedAt: 0,
  eject: null as null | { id: number; tie: boolean; wasImpostor?: boolean; remaining?: number; name?: string; color?: number; at: number },
  end: null as null | Extract<ServerMsg, { t: 'end' }>, endAt: 0, wallet: null as null | Extract<ServerMsg, { t: 'wallet' }>,
  soulUntil: 0, adminOpen: false, // v0.0.6: Souler 'Soul' penceresi; admin TEST paneli
  freezeUntil: 0, muteUntil: 0, deafUntil: 0, hackUntil: 0, reverseUntil: 0, xrayUntil: 0, halfDeadUntil: 0, gammaUntil: 0, ability3At: 0, lover: -1, possessUntil: 0, possessedUntil: 0, reflectTarget: -1,
  // v0.0.7 (1): kapali WC kabinleri, kapi grubu beklemeleri (horoz), gorsel gorevler, rol durumlari, cekilen fotograflar
  stalls: [] as string[], doorCd: {} as Record<string, number>, doorsAt: 0, vtasks: [] as string[],
  atarget: -1, roundKillUsed: false, photosLeft: 0, photoShared: [] as boolean[], photos: [] as string[], trackUntil: 0, tracking: -1, tpPick: false,
  jailed: false, copsUntil: 0,
};
/** v0.0.7 (1) oynanan harita (lobide Ciftlik verisi; oyunda st.map) */
const PM = () => MAPS[st.map === 'lobby' ? 'skeld' : st.map];
const isMars = () => st.map === 'mars';
const isCargo = () => st.map === 'cargo';
const isBeykoz = () => st.map === 'beykoz';
const usesMapArt = () => isMars() || isCargo() || isBeykoz();
const copsOn = () => isCopsMode(st.room?.settings);
const emergencyPt = () => (st.map === 'skeld' || st.map === 'lobby') ? CAF_TABLE : PM().obstacles[0];
const lobbyMapName = () => { const id = copsOn() ? 'beykoz' : gameMapOf(st.room?.settings.gameMap); return mapLabel(id, getLang()); };
{ const l = localStorage.getItem('cc.lang'); if (l === 'en' || l === 'tr') setLang(l as Lang); }
async function applyGeoLang() {
  const manual = localStorage.getItem('cc.lang');
  if (manual === 'en' || manual === 'tr') return;
  try {
    const r = await fetch('/api/geo-lang', { cache: 'no-store' });
    const j = await r.json() as { lang?: string };
    if (j.lang === 'en' || j.lang === 'tr') { setLang(j.lang); applyStaticText(); }
  } catch { /* ilk ziyaret: sunucu yoksa mevcut varsayilan kalir */ }
}
/** Statik HTML metinleri dil dosyasindan (data-i18n / data-i18n-ph) + menu dil secici (localStorage 'cc.lang'). */
function applyStaticText() {
  document.documentElement.lang = getLang();
  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n!, { min: MIN_PLAYERS, max: MAX_PLAYERS }); });
  document.querySelectorAll<HTMLInputElement>('[data-i18n-ph]').forEach(el => { el.placeholder = t(el.dataset.i18nPh!); });
  refreshMenuTexts();
}
(window as unknown as { __uu: typeof st }).__uu = st; // Playwright testleri icin

const net = new Net();
// v0.0.5 (4) sesli sohbet
const voice = new Voice(m => net.send(m as Parameters<typeof net.send>[0]), () => st.you, ok => { $('micAsk').hidden = true; if (!ok) toast(t('voice.denied')); renderVoiceBar(); });
(window as unknown as { __voice: Voice }).__voice = voice;
function applyVoiceVol() { voice.setVolume(profile.voice ?? 1, profile.mute); }
function renderVoiceBar() {
  const on = st.screen === 'room' && voice.aud.on; $('vbar').hidden = !on;
  const mic = $('vMic'), team = $('vTeam');
  mic.classList.toggle('on', voice.micOn); mic.setAttribute('aria-pressed', String(voice.micOn)); mic.title = t(voice.micOn ? 'voice.micOff' : 'voice.micOn'); mic.setAttribute('aria-label', mic.title);
  team.hidden = !voice.aud.team.length; team.classList.toggle('on', voice.teamOn); team.setAttribute('aria-pressed', String(voice.teamOn));
  const copsTeam = copsOn() ? (st.role?.kind === 'hirsiz' ? 'voice.hirsiz' : 'voice.polis') : 'voice.team';
  team.title = t(copsTeam); team.setAttribute('aria-label', team.title);
  team.style.backgroundImage = copsOn() ? `url(/art/v011/hirsiz-polis/icons/${st.role?.kind === 'hirsiz' ? 'voice-hirsiz-hatti' : 'voice-polis-hatti'}.png)` : '';
  team.style.backgroundSize = copsOn() ? 'cover' : ''; team.textContent = copsOn() ? '' : '🐓';
}
/** ilk kez mikrofon: kisa aciklama + izin dugmesi (tarayici istemi bundan sonra) */
function askMic(then: () => void) { if (voice.mic) { then(); return; } $('micAsk').hidden = false; $('micAllow').onclick = async () => { if (await voice.ensureMic()) then(); renderVoiceBar(); }; }
/** v0.0.4: rampali girdi hizi (hizlanma/yavaslama) */
let vel = { x: 0, y: 0 };
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
// v0.0.9 (1) sanal joystick: iPadOS kendini MacIntel olarak tanıtır ve bazı iOS/macOS tarayıcılarında (pointer: coarse)
// ya da 'ontouchstart' güvenilir değildir; dokunmatik ekran navigator.maxTouchPoints ile de anlaşılır.
const coarseMq = matchMedia('(pointer: coarse)'), anyCoarseMq = matchMedia('(any-pointer: coarse)');
let sawTouch = false;
addEventListener('touchstart', () => { if (!sawTouch) { sawTouch = true; dispatchEvent(new Event('cc-joystick')); } }, { passive: true, capture: true });
function autoTouch(): boolean {
  return coarseMq.matches || anyCoarseMq.matches || (navigator.maxTouchPoints ?? 0) > 0 || 'ontouchstart' in window || sawTouch;
}
/** Joystick görünür ve kullanılabilir mi (Ayarlar: auto | on | off). */
function joyEnabled(): boolean {
  const m = profile.joystick;
  if (m === 'on') return true;
  if (m === 'off') return false;
  return autoTouch();
}
/** 'on' modunda fare de joystick gibi kullanılır (masaüstünde denemek için); dokunma/kalem her zaman joystick. */
const joyPointer = (e: PointerEvent) => e.pointerType !== 'mouse' || profile.joystick === 'on';
// v0.0.9 (1) N3: 'Her Zaman Acik' masaustunde fare yalniz joystick alaninda (ipucu cemberi 250,830 cevresi) joystick olur;
// alan disindaki tiklamalar normal tikla-yuru. Dokunma/kalem eskisi gibi sol yarida joystick.
const joyStarts = (e: PointerEvent, p: { x: number; y: number }) => { const jp = hudJoyPad(); const inPad = Math.hypot(p.x - jp.x, p.y - jp.y) <= jp.padR; return e.pointerType !== 'mouse' ? (p.x < W * 0.55 || inPad) : inPad; };

// ---- olcekleme (16:9 sabit mantiksal cozunurluk) ----
let k = 1, lastFit = 0;
/** Mobil klavye acik mi (bir yazi alanina odak). Zeyd kurali 3: klavye yatay ekrani bozmasin. */
const kbOpen = () => isTouch && !!document.activeElement && /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName);
function updateRotate() {
  const type = (screen.orientation?.type ?? (innerWidth < innerHeight ? 'portrait' : 'landscape')) as string;
  document.body.classList.toggle('portrait', isTouch && type.startsWith('portrait') && !kbOpen());
}
/** Klavye gorunur alani daraltinca sahne kucultulmez; sohbet satiri gorunur alana kaydirilir. */
function kbShift() {
  const vv = window.visualViewport;
  if (!kbOpen() || !vv) { stage.style.marginTop = ''; return; }
  const el = document.activeElement as HTMLElement, r = el.getBoundingClientRect(), cur = parseFloat(stage.style.marginTop || '0');
  const over = r.bottom + 10 - (vv.height + vv.offsetTop);
  if (over > 0 || cur < 0) stage.style.marginTop = `${Math.min(0, cur - over)}px`;
}
function fit() {
  updateRotate();
  if (kbOpen() && lastFit) { kbShift(); return; } // klavye acikken olcek sabit
  stage.style.marginTop = '';
  const s = Math.min(innerWidth / W, innerHeight / H); lastFit = s;
  stage.style.transform = `scale(${s}) translate(-50%, -50%)`;
  // v0.0.2: 2560 siniri kaldirildi; gercek DPR (mobilde en fazla 3), GPU icin ust sinir 4096
  const dpr = Math.min(window.devicePixelRatio || 1, isTouch ? 3 : 4);
  const cw = Math.round(Math.min(W * s * dpr, 4096));
  if (cv.width !== cw) { cv.width = cw; cv.height = Math.round(cw * H / W); }
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  k = cv.width / W;
}
addEventListener('resize', fit); fit();
window.visualViewport?.addEventListener('resize', fit);
screen.orientation?.addEventListener?.('change', fit);
addEventListener('focusin', () => setTimeout(fit, 250));
addEventListener('focusout', () => setTimeout(fit, 250));

// ---- menu ----
const params = new URLSearchParams(location.search);
const inviteCode = (params.get('room') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 6);
if (inviteCode.length === 6) codeEl.value = inviteCode;
function menuErr(s: string) { $('menuErr').textContent = s; }
function goFull(force = false) {
  if (!isTouch && !force) return;
  const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
  const p = el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' }) : (el.webkitRequestFullscreen?.(), Promise.resolve());
  Promise.resolve(p).then(() => (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> })?.lock?.('landscape')).catch(() => {});
}
initMenu({
  send: m => { if (m.t === 'create' || m.t === 'join' || m.t === 'local') net.saveSession(null); net.send(m); },
  goFull: () => goFull(), applyStaticText,
  inLobby: () => st.screen === 'room' && (st.phase === 'lobby' || st.phase === 'countdown'),
  myColor: () => meInfo()?.color ?? profile.color,
  onNameChange: n => { if (st.screen === 'room' && st.phase === 'lobby') net.send({ t: 'profile', name: n }); },
  train: m => { startTraining(net, m); },
});
applyStaticText();
void applyGeoLang();
const introHooks = { before: () => suspendMusic(true), after: () => suspendMusic(false) };
void runPreloader(() => {
  unlockAudio();
  void artReady.then(menuArt);
  const enterMenu = () => {
    $('menu').hidden = false;
    playMusic('farm_ambience_loop');
    if (inviteCode.length === 6) { $('btnStart').click(); document.querySelector<HTMLElement>('[data-go="code"]')!.click(); }
  };
  // Preloader -> Play click -> first-launch intro (menu stays hidden) -> main menu.
  if (!introSeen() && inviteCode.length !== 6) {
    $('menu').hidden = true;
    void playIntro(introHooks).then(enterMenu);
  } else enterMenu();
});
$('btnLobbyCos').onclick = () => openCostume();
$('btnLobbyAcc').onclick = () => $('btnAccCreate').click();
$('lobbyName').onchange = () => { const el = $<HTMLInputElement>('lobbyName'); if (!setName(el.value)) el.value = meInfo()?.name ?? ''; };
if (inviteCode.length === 6) setMenuCode(inviteCode);

/** v0.0.6 (3): sabotaj alarmi (Yangin/Yiyecek) sabotaj SURDUKCE dongude calar; onarilinca, toplanti baslayinca, mac bitince,
 *  menuye/lobiye donunce hemen durur. Idempotent: her mesajda ve her karede cagrilir (takili kalmaz). */
function syncAlarm() {
  const k = st.sab.kind, on = st.screen === 'room' && st.phase === 'playing' && (k === 'reactor' || k === 'o2') && performance.now() < st.sab.until + 1500;
  if (on) startLoop('sabotage_alarm'); else stopLoop('sabotage_alarm');
}
function showScreen(s: 'menu' | 'room') {
  st.screen = s; if (s === 'menu') stopAllLoops(); $('menu').hidden = s !== 'menu'; closeMenuPanels();
  syncAdmin();
  setLobbyFriendsVisible(s === 'room' && (st.phase === 'lobby' || st.phase === 'countdown'));
  if (s === 'menu') voice.reset(); renderVoiceBar();
  if (s === 'menu') { if (st.room) setMenuCode(st.room.code); closePanel(); st.room = null; st.role = null; st.others.clear(); playMusic('farm_ambience_loop'); }
}

let toastT = 0;
function toast(s: string) { const t = $('toast'); t.textContent = s; t.hidden = false; clearTimeout(toastT); toastT = window.setTimeout(() => { t.hidden = true; }, 2600); }

// ---- ag ----
initExt(m => net.send(m as ClientMsg));
net.wake(); // v0.0.6: Render soguk baslangic: menu acilir acilmaz sunucuyu uyandir
net.onStatus = s => {
  st.connLost = s === 'lost'; $('conn').hidden = s !== 'lost';
  $('waking').hidden = s !== 'connecting'; // v0.0.6: "Sunucu uyanıyor / Bağlanıyor..." gostergesi
  if (s === 'failed') { const msg = t('net.failed'); if (st.screen === 'menu') menuErr(msg); toast(msg); }
  if (s === 'gone') { extRevoke(); showScreen('menu'); menuErr('Oturum sona erdi, tekrar katıl.'); }
};
net.onMsg = (m: ServerMsg) => {
  if (extOnMsg(m)) return;
  if (m.t === 'voice') { voice.setAudience(m); renderVoiceBar(); return; }
  if (m.t === 'rtc') { void voice.onSignal(m.from, m.line, m.d as never); return; }
  switch (m.t) {
    case 'lobbies': onLobbies(m.list); break;
    case 'joined': st.you = m.you; showScreen('room'); history.replaceState(null, '', `/?room=${m.code}`); break;
    case 'error':
      if (st.screen === 'menu') menuErr(m.message); else toast(m.message);
      if (m.code === 'load_timeout' || m.code === 'kicked' || m.code === 'banned') { net.saveSession(null); showScreen('menu'); }
      break;
    case 'room': {
      st.room = m; st.phase = m.phase;
      if (m.phase === 'lobby') st.role = null;
      for (const id of [...st.others.keys()]) if (!m.players.some(p => p.id === id)) st.others.delete(id);
      if (st.panel === 'settings') renderSettings();
      if (st.panel === 'custom') renderSwatches();
      syncAdmin();
      { const me = m.players.find(p => p.id === st.you); if (me) profile.color = me.color; }
      playMusic(m.phase === 'lobby' ? 'farm_ambience_loop' : '');
      setLobbyFriendsVisible(m.phase === 'lobby' || m.phase === 'countdown');
      break;
    }
    case 'loadMap':
      st.map = m.map; vel = { x: 0, y: 0 }; st.pred = { ...m.spawn }; st.err = { x: 0, y: 0 }; st.pending = []; st.others.clear(); st.loadedMap = null;
      if (st.panel === 'map' || (st.panel === 'custom' && m.map !== 'lobby')) closePanel();
      // harita vektorle cizilir; bir kare cizildikten sonra "yuklendi" bildir
      artReady.then(() => requestAnimationFrame(() => requestAnimationFrame(() => { st.loadedMap = m.map; net.send({ t: 'loaded', map: m.map }); })));
      break;
    case 'role': sfx('role_reveal'); st.role = { role: m.role, kind: m.kind, teammates: m.teammates, impostorCount: m.impostorCount }; st.alert = null; st.docPanel = false; break;
    case 'phase': st.phase = m.phase; if (st.room) st.room.phase = m.phase; if (m.phase !== 'playing') { st.chameleonPanel = false; clearDashFxs(); } syncAlarm(); setLobbyFriendsVisible(m.phase === 'lobby' || m.phase === 'countdown'); break;
    case 'snap': onSnap(m); break;
    case 'me': st.soulUntil = performance.now() + (m.soulMs ?? 0); if (st.me && st.me.vent !== m.vent) { sfx(m.vent >= 0 ? 'vent_enter' : 'vent_exit'); ventFx(st.me.vent, m.vent); }
      st.atarget = m.atarget ?? -1; st.roundKillUsed = !!m.roundKillUsed; st.photosLeft = m.photosLeft ?? 0; st.photoShared = m.photoShared ?? []; st.trackUntil = performance.now() + (m.trackMs ?? 0); st.tracking = m.tracking ?? -1; st.jailed = !!m.jailed; st.copsUntil = performance.now() + (m.copsLeftMs ?? 0); st.me = { alive: m.alive, killAt: performance.now() + (m.arrestInMs ?? m.killInMs), emergencyLeft: m.emergencyLeft, emergencyAt: performance.now() + m.emergencyInMs, tasks: m.tasks, vent: m.vent }; st.abilityAt = performance.now() + m.abilityInMs; st.multiAt = performance.now() + (m.multiInMs ?? 0); st.invisUntil = performance.now() + (m.invisMs ?? 0); st.bombs = m.bombs ?? []; st.carry = m.carry ?? -1; st.blindUntil = performance.now() + (m.blindMs ?? 0); st.slowed = !!m.slowed; st.slowMul = m.slowMul ?? 0.85; st.slowUntil = m.slowMs ? performance.now() + m.slowMs : Infinity; st.poisoned = m.poisoned ?? []; { const was = performance.now() < st.visionUntil; st.visionMul = m.visionMul ?? 1; st.visionUntil = performance.now() + (m.visionMs ?? 0); if (!was && m.visionMs) toast(t('ab.visionUp')); } st.progress = m.goal ? { n: m.progress ?? 0, goal: m.goal } : null; st.ability2At = performance.now() + (m.ability2InMs ?? 0); st.battery = m.batteryMs ?? 0; st.batteryAt = performance.now(); st.vitals = m.vitals ?? null; st.matched = m.matched ?? []; st.matchesLeft = m.matchesLeft ?? 0; st.burnUntil = performance.now() + (m.burnMs ?? 0); st.powerLeft = m.powerLeft ?? 0; break;
    case 'tp': vel = { x: 0, y: 0 }; st.pred = { x: m.x, y: m.y }; st.err = { x: 0, y: 0 }; st.pending = []; break;
    case 'killed': sfx('kill'); sfx('death_feathers'); st.killedAt = performance.now(); st.killCause = m.cause; st.killBy = m.by; st.killAnim = (m.anim ?? Math.floor(Math.random() * 5)) as 0 | 1 | 2 | 3 | 4; st.docPanel = false; st.chameleonPanel = false; st.shipVitals = false; closePanel(); break;
    case 'dashFx': addDashFx(m); break;
    case 'sab': {
      const crit = !!m.kind && sabCrit(PM(), m.kind as SabKind) > 0;
      if (m.kind === 'lights' && st.sab.kind !== 'lights') sfx('lights_out');
      st.sab = { kind: m.kind as SabKind | null, until: performance.now() + m.leftMs, fixed: m.fixed, doors: m.doors, readyAt: performance.now() + m.readyInMs, extra: m.extra };
      st.stalls = m.stalls ?? []; st.doorCd = m.doorCdMs ?? {}; st.doorsAt = performance.now() + (m.doorsInMs ?? 0);
      { const now0 = performance.now(); for (const k of Object.keys(st.doorCd)) st.doorCd[k] += now0; }
      st.doorBlocks = [...m.doors.flatMap(r => doorRects(PM(), r)), ...(PM().stalls ?? []).filter(s => st.stalls.includes(s.id)).map(s => s.rect)];
      syncAlarm();
      break;
    }
    case 'notice': if (m.key === 'notice.photoTaken' && pendingPhoto) { st.photos.push(pendingPhoto); pendingPhoto = null; flashAt = performance.now(); sfx('ui_click'); } toast(t(m.key, m.key === 'notice.observe' ? { ...m.p, role: t(`role.${m.p.role}.name`) } : m.p)); break;
    case 'camview': st.cam.open = m.on; st.cam.feeds = m.feeds ?? []; st.cam.why = m.on ? '' : (m.why ?? ''); if (!m.on && m.why === 'comms') toast(t('cam.commsDown')); else if (!m.on && m.why === 'meeting') toast(t('cam.meeting')); break;
    case 'camlight': st.cam.light = m.on; break;
    case 'banner': st.banner = { key: m.key, at: performance.now() }; sfx('bell_meeting'); break; // v0.0.6 (3) Judge / Impatient
    case 'arrow': if (Number.isFinite(m.x) && Number.isFinite(m.y)) st.arrow = { x: m.x, y: m.y, until: performance.now() + (Number.isFinite(m.ms) && m.ms > 0 ? m.ms : 4000) }; break;
    case 'soulTaken': st.killedAt = performance.now(); st.killCause = 'soul'; closePanel(); break;

    case 'meeting': if (!st.meeting) { sfx(m.m.body === -1 ? 'bell_meeting' : 'report_body'); splashBone = st.bodies.find(b => b.id === m.m.body)?.bone ?? true; } st.meeting = { ...m.m, at: performance.now() }; if (st.panel && (st.panel !== 'chat' || m.m.stage === 'splash')) closePanel(); if (m.m.stage !== 'voting') st.pick = -2; break;
    case 'chatPhoto': st.chat.push({ from: m.from, text: '', dead: false, photo: m.data }); if (st.chat.length > 60) st.chat.shift(); if (st.panel === 'chat') renderChat(); else st.unread++; break; // v0.0.7 (1) Photographer
    case 'prints': addPrints(m.pts, m.mode); break; // v0.0.7 (1) Scout
    case 'vtask': st.vtasks = m.on; break; // v0.0.7 (1) Mars gorsel gorevleri
    case 'chat': st.chat.push(m); if (st.chat.length > 60) st.chat.shift(); if (st.panel === 'chat') renderChat(); else st.unread++; break;
    case 'taskbar': st.taskbar = m.pct; break;
    case 'eject': stopLoop('sabotage_alarm'); sfx('eject'); st.eject = { ...m, at: performance.now() }; st.meeting = null; st.alert = null; break;
    case 'end': st.cam.open = false; st.cam.light = false; stopAllLoops(); sfx(m.winners?.includes(st.you) ? `victory_${m.winner === 'hen' ? 'hens' : m.winner === 'rooster' ? 'roosters' : 'chicks'}` : 'defeat'); st.end = m; st.endAt = performance.now(); st.wallet = null; closePanel(); break;
    case 'wallet': st.wallet = m; setSaman(m.saman, m.level, m.xp, m.xpNext, m.unlocked); void refreshAcct(); break;
  }
  if (m.t === 'phase' && (m.phase === 'lobby' || m.phase === 'reveal')) { st.cam.open = false; st.cam.feeds = []; st.cam.light = false; st.end = null; st.eject = null; st.meeting = null; st.banner = null; st.burnUntil = 0; st.chat = []; st.taskbar = 0; st.bodies = []; st.burst.clear(); st.arrow = null; st.me.alive = true; st.alert = null; st.docPanel = false; st.sabPanel = false; st.sab = { kind: null, until: 0, fixed: [], doors: [], readyAt: 0 }; st.doorBlocks = []; st.stalls = []; st.vtasks = []; if (m.phase === 'lobby') st.photos = []; st.tpPick = false; clearPrints(); clearAnims(); }
  if (m.t === 'room' && m.phase === 'lobby') { st.end = null; st.me.alive = true; }
  // v0.0.8 (1)
  if (m.t === 'loadMap') st.vents = null;
  if (m.t === 'vents') st.vents = m.list;
  if (m.t === 'camview') st.cam.guard = !!m.guard;
  if (m.t === 'me') { const n = performance.now(); st.guardCams = m.camsPlaced ?? 0; st.guardMax = m.camsMax ?? 0; st.guardView = !!m.guardView; st.researchUntil = n + (m.researchMs ?? 0); st.disguiseAs = m.disguiseAs ?? -1; st.disguiseUntil = m.disguiseMs === undefined ? 0 : m.disguiseMs < 0 ? Infinity : n + m.disguiseMs; st.ventsLeft = m.ventsLeft ?? 0;
    st.freezeUntil = n + (m.freezeMs ?? 0); st.muteUntil = n + (m.muteMs ?? 0); st.deafUntil = n + (m.deafMs ?? 0); st.hackUntil = n + (m.hackMs ?? 0); st.reverseUntil = n + (m.reverseMs ?? 0); st.xrayUntil = n + (m.xrayMs ?? 0); st.halfDeadUntil = n + (m.halfDeadMs ?? 0); st.gammaUntil = n + (m.gammaMs ?? 0); st.ability3At = n + (m.ability3InMs ?? 0); st.lover = m.lover ?? -1; st.possessUntil = n + (m.possessMs ?? 0); st.possessedUntil = n + (m.possessedMs ?? 0); st.reflectTarget = m.reflectTarget ?? -1;
    if (performance.now() < st.deafUntil) voice.setVolume(0, true); else applyVoiceVol();
  }
};
net.getAuth = authToken;
const savedSession = net.session;
if (savedSession) net.connect(); // sayfa yenilendiyse odaya geri don

function onSnap(m: Extract<ServerMsg, { t: 'snap' }>) {
  const now = performance.now();
  st.bodies = m.bodies; st.bodiesAt = performance.now();
  const seen = new Set(m.players.map(p => p.id));
  for (const [id, o] of st.others) if (!seen.has(id)) o.buf = []; // gorus disina cikti: eski konumla atlamasin
  for (const p of m.players) {
    if (p.id === st.you) {
      if (p.ack > st.seq) st.seq = p.ack;
      st.pending = st.pending.filter(i => i.seq > p.ack);
      let pos = { x: p.x, y: p.y };
      const map = MAPS[st.map], sp = speed();
      for (const i of st.pending) pos = mover(map, pos.x, pos.y, i.mx * sp, i.my * sp);
      const ex = st.pred.x - pos.x, ey = st.pred.y - pos.y;
      if (Math.hypot(ex, ey) > 300) st.err = { x: 0, y: 0 }; else { st.err.x += ex; st.err.y += ey; }
      st.pred = pos;
      continue;
    }
    let o = st.others.get(p.id);
    if (!o) { o = { buf: [], facing: 1, walk: 0, rx: p.x, ry: p.y, g: false, inv: false }; st.others.set(p.id, o); }
    o.g = !!p.g; o.inv = !!p.inv; o.fire = !!p.fire; o.lk = p.lk; o.fz = !!p.fz;
    o.buf.push({ t: now, x: p.x, y: p.y });
    if (o.buf.length > 30) o.buf.shift();
  }
}
const mover = (map: typeof MAPS.skeld, x: number, y: number, dx: number, dy: number) => {
  const r = (st.me.alive || st.map === 'lobby') && !extView().noclip && performance.now() >= st.halfDeadUntil ? moveWithCollision(map, x, y, dx, dy, st.phase === 'playing' ? st.doorBlocks : []) : moveGhost(x, y, dx, dy);
  return copsOn() && st.jailed ? clampToPrisonInterior(r.x, r.y) : r;
};
const speed = () => BASE_SPEED * (st.room?.settings.playerSpeed ?? 1) * DT * (st.phase === 'playing' && st.role ? (st.me.alive ? roleDef(st.role.kind).speed * (st.role.kind === 'ghost' && performance.now() < st.invisUntil ? 2 : 1) * (st.role.kind === 'phantom' && performance.now() < st.invisUntil ? 1.5 : 1) * (st.slowed && performance.now() < st.slowUntil ? st.slowMul : 1) : GHOST_SPEED_MUL) : 1) * extView().speedMul;

// ---- girdi ----
const keys = new Set<string>();
addEventListener('keydown', e => {
  if ((e.target as HTMLElement).tagName === 'INPUT') return;
  keys.add(e.code);
  if (st.screen !== 'room') return;
  if (e.code === 'Tab' || e.code === 'KeyM') { e.preventDefault(); if (st.phase === 'playing') togglePanel('map'); }
  if (e.code === 'Escape') { if (st.cam.open) closeCams(); else if (st.panel) closePanel(); else openPanel('settings'); }
  if (e.code === 'Enter' && isHost() && st.phase === 'lobby') net.send({ t: 'start' });
  if (st.phase === 'playing' && !st.panel && !st.cam.open) { const a = actions(); if (e.code === 'KeyC') a.cam?.(); if (e.code === 'KeyE' || e.code === 'Space') a.use?.(); if (e.code === 'KeyQ') (a.kill ?? a.ability)?.(); if (e.code === 'KeyR') a.report?.(); if (e.code === 'KeyV') a.vent?.(); }
});
addEventListener('cc-joystick', () => { joy.id = -1; });
addEventListener('cc-micgranted', () => { void voice.ensureMic(); });
addEventListener('keydown', () => voice.unlock(), { capture: true });
addEventListener('keyup', e => { keys.delete(e.code); if ((e.code === 'KeyT' || e.code === 'KeyG') && voice.ptt) void voice.pushToTalk(null); });
// bas-konus: T genel, G horoz hatti (basili tut)
addEventListener('keydown', e => { if ((e.target as HTMLElement).tagName === 'INPUT' || e.repeat || st.screen !== 'room' || !voice.aud.on) return; if (e.code === 'KeyT') askMic(() => void voice.pushToTalk('open')); if (e.code === 'KeyG' && voice.aud.team.length) askMic(() => void voice.pushToTalk('team')); });
$('vMic').onclick = () => askMic(() => void voice.toggleMic().then(renderVoiceBar));
$('vTeam').onclick = () => askMic(() => void voice.toggleTeam().then(renderVoiceBar));
$('micDeny').onclick = () => { $('micAsk').hidden = true; };
applyVoiceVol(); voice.deviceId = profile.micDev ?? '';
addEventListener('cc-audio', applyVoiceVol); addEventListener('cc-micdev', () => void voice.setDevice(profile.micDev));
addEventListener('blur', () => keys.clear());

type Hit = { x: number; y: number; w: number; h: number; act: () => void };
let hits: Hit[] = [];
const joy = { id: -1, ox: 0, oy: 0, dx: 0, dy: 0 };
const mouse = { id: -1, x: 0, y: 0 };
function logical(e: PointerEvent) { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; }
const hudEdit = { open: false, fromMenu: false, sel: 'use' as HudSlot, dragId: -1, ox: 0, oy: 0 };
function openHudEdit() {
  closePanel();
  hudEdit.open = true;
  hudEdit.fromMenu = st.screen === 'menu';
  hudEdit.dragId = -1;
  if (hudEdit.fromMenu) $('menu').hidden = true;
}
function closeHudEdit() {
  saveHudLayout();
  hudEdit.open = false;
  hudEdit.dragId = -1;
  if (hudEdit.fromMenu) { $('menu').hidden = false; hudEdit.fromMenu = false; }
}
addEventListener('cc-hud-edit', openHudEdit);
cv.addEventListener('pointerdown', e => {
  const p = logical(e);
  if (hudEdit.open) {
    for (let i = hits.length - 1; i >= 0; i--) { const h = hits[i]; if (p.x >= h.x && p.x <= h.x + h.w && p.y >= h.y && p.y <= h.y + h.h) { h.act(); e.preventDefault(); return; } }
    for (let i = HUD_SLOTS.length - 1; i >= 0; i--) {
      const sl = HUD_SLOTS[i];
      if (sl === 'joystick') {
        const jp = hudJoyPad();
        if (Math.hypot(p.x - jp.x, p.y - jp.y) <= jp.r + 16) { hudEdit.sel = sl; hudEdit.dragId = e.pointerId; hudEdit.ox = jp.x - p.x; hudEdit.oy = jp.y - p.y; cv.setPointerCapture(e.pointerId); e.preventDefault(); return; }
      } else {
        const r = hudRect(sl);
        if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) { hudEdit.sel = sl; hudEdit.dragId = e.pointerId; hudEdit.ox = (r.x + r.w / 2) - p.x; hudEdit.oy = (r.y + r.h / 2) - p.y; cv.setPointerCapture(e.pointerId); e.preventDefault(); return; }
      }
    }
    return;
  }
  if (st.screen !== 'room') return;
  for (let i = hits.length - 1; i >= 0; i--) { const h = hits[i]; if (p.x >= h.x && p.x <= h.x + h.w && p.y >= h.y && p.y <= h.y + h.h) { h.act(); e.preventDefault(); return; } }
  if (st.panel) return;
  if (!joyEnabled() || !joyPointer(e) || !joyStarts(e, p)) { if (e.button === 0) { mouse.id = e.pointerId; mouse.x = p.x; mouse.y = p.y; } } // v0.0.9 (2): dokunma/kalem sol yarida, fare joystick alaninda
  else if (joy.id < 0) { joy.id = e.pointerId; joy.ox = p.x; joy.oy = p.y; joy.dx = joy.dy = 0; }
  cv.setPointerCapture(e.pointerId);
});
cv.addEventListener('pointermove', e => {
  const p = logical(e);
  if (hudEdit.open && e.pointerId === hudEdit.dragId) {
    setHudSlot(hudEdit.sel, { cx: p.x + hudEdit.ox, cy: p.y + hudEdit.oy });
    return;
  }
  if (e.pointerId === joy.id) { joy.dx = p.x - joy.ox; joy.dy = p.y - joy.oy; }
  if (e.pointerId === mouse.id) { mouse.x = p.x; mouse.y = p.y; }
});
const endPtr = (e: PointerEvent) => {
  if (hudEdit.open && e.pointerId === hudEdit.dragId) { hudEdit.dragId = -1; saveHudLayout(); }
  if (e.pointerId === joy.id) joy.id = -1; if (e.pointerId === mouse.id) mouse.id = -1;
};
cv.addEventListener('pointerup', endPtr); cv.addEventListener('pointercancel', endPtr);
document.addEventListener('pointerdown', () => { unlockAudio(); voice.unlock(); if (isTouch && !document.fullscreenElement) goFull(); }, { capture: true }); // v0.0.6: menude de ilk dokunusta tam ekran denenir
{ // v0.0.6: tam ekran dugmesi (Fullscreen API; iOS Safari desteklemezse gizli kalir)
  const fb = $('btnFull'), canFull = !!(document.documentElement.requestFullscreen || (document.documentElement as HTMLElement & { webkitRequestFullscreen?: unknown }).webkitRequestFullscreen);
  const upd = () => { fb.hidden = !canFull || !!document.fullscreenElement; };
  fb.onclick = e => { e.stopPropagation(); goFull(true); }; document.addEventListener('fullscreenchange', upd); upd();
}

const JOY_R = 120;
function inputVector(): { mx: number; my: number } {
  if ((st.panel && st.panel !== 'chat') || st.cam.open || st.me.vent >= 0 || !(st.phase === 'lobby' || st.phase === 'countdown' || st.phase === 'playing') || st.loadedMap !== st.map) return { mx: 0, my: 0 };
  if (performance.now() < st.freezeUntil || performance.now() < st.hackUntil || performance.now() < st.possessedUntil) return { mx: 0, my: 0 };
  let mx = 0, my = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1;
  if (joy.id >= 0) { const d = Math.hypot(joy.dx, joy.dy); if (d > 14) { const m = Math.min(1, d / JOY_R); mx = joy.dx / d * m; my = joy.dy / d * m; } }
  if (mouse.id >= 0) { const s = worldToScreen(st.pred.x, st.pred.y); const dx = mouse.x - s.x, dy = mouse.y - s.y - 40, d = Math.hypot(dx, dy); if (d > 30) { const m = Math.min(1, d / 160); mx = dx / d * m; my = dy / d * m; } }
  const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
  if (performance.now() < st.reverseUntil) { mx = -mx; my = -my; }
  return { mx: Math.round(mx * 100) / 100, my: Math.round(my * 100) / 100 };
}

// ---- paneller (DOM, ayni 1920x1080 sahnede) ----
const isHost = () => !!st.room?.players.find(p => p.id === st.you)?.host;
const meInfo = (): PlayerInfo | undefined => st.room?.players.find(p => p.id === st.you);
function openPanel(p: 'custom' | 'settings' | 'map' | 'task' | 'chat') {
  closePanel(); st.panel = p;
  if (p === 'custom') { $('custom').hidden = false; renderSwatches(); const ln = $<HTMLInputElement>('lobbyName'); ln.value = meInfo()?.name ?? ''; ln.disabled = false; /* v0.0.6: misafir de takma ad */ $('btnLobbyCos').hidden = !acct; $('lobbyCosHint').hidden = !!acct; } // v0.0.5 (3): hesapsiz -> 'Hesap ac' ipucu
  if (p === 'settings') { $('settings').hidden = false; renderSettings(); }
  if (p === 'task') $('task').hidden = false;
  if (p === 'chat') { $('chat').hidden = false; renderChat(); }
}
function closePanel() { if (st.panel === 'task') { taskUI?.close(); taskUI = null; } st.panel = null; for (const id of ['custom', 'settings', 'task', 'chat']) $(id).hidden = true; }
function closeCams() { if (!st.cam.open) return; st.cam.open = false; st.cam.feeds = []; net.send({ t: 'cam', on: false }); }
function togglePanel(p: 'custom' | 'settings' | 'map' | 'chat') { if (st.panel === p) closePanel(); else openPanel(p); }
document.querySelectorAll<HTMLButtonElement>('[data-close]').forEach(b => { b.onclick = closePanel; });

function renderSwatches() {
  const box = $('swatches'); box.innerHTML = '';
  const me = meInfo(); if (!me) return;
  const taken = new Set(st.room!.players.filter(p => p.id !== st.you).map(p => p.color));
  COLORS.forEach((c, i) => {
    const d = document.createElement('div');
    d.className = 'sw' + (i === me.color ? ' me' : '') + (taken.has(i) ? ' taken' : '');
    d.style.background = c.hex; d.title = t(`color.${c.id}`); d.dataset.color = String(i);
    d.onclick = () => { if (!taken.has(i)) net.send({ t: 'color', color: i }); };
    box.appendChild(d);
  });
  const pc = hiDpi($<HTMLCanvasElement>('preview'), 220, 260);
  drawChicken(pc, 110, 236, COLORS[me.color].hex, 1, 0, 1.25, false, me.cos);
}

function fmt(key: string, v: number | boolean) {
  const s = SETTING_SPECS[key];
  if (s.kind === 'bool') return v ? t('on') : t('off');
  if (s.kind === 'enum') return t(s.values[v as number]);
  if (s.kind === 'opts') { const n = s.values[v as number] ?? 0; return n === 0 ? t('unlimited') : `${n}${s.unit ? t('unit.' + s.unit) : ''}`; }
  if (s.unit === 'm') return `${v}${t('unit.m')}`;
  if (key === 'votingTime' && v === 0) return t('unlimited');
  return `${v}${s.unit ? t('unit.' + s.unit) : ''}`;
}
function specLabel(key: string) {
  const s = SETTING_SPECS[key];
  return s.role && key.startsWith('rp_') ? t(s.label, { role: t(`role.${s.role}.name`) }) : t(s.label);
}
function renderSettings() {
  const rows = $('setRows'); rows.innerHTML = '';
  { const r = document.createElement('div'); r.className = 'row'; r.innerHTML = '<span class="lbl"></span><button class="wbtn sm"></button>'; (r.children[0] as HTMLElement).textContent = t('hud.customize'); const b = r.children[1] as HTMLButtonElement; b.textContent = t('hud.btn'); b.onclick = () => openHudEdit(); rows.appendChild(r); }
  const host = isHost(), lobby = st.phase === 'lobby', set = st.room!.settings, n = st.room!.players.length;
  const add = (html: string | HTMLElement) => { if (typeof html === 'string') { const d = document.createElement('div'); d.innerHTML = html; rows.appendChild(d.firstElementChild!); } else rows.appendChild(html); };
  let lastRole = '';
  Object.keys(SETTING_SPECS).forEach(key => {
    const spec = SETTING_SPECS[key], v = (set as unknown as Record<string, number | boolean>)[key];
    if (spec.role && !lastRole) add(`<div class="row sect"><span class="lbl">${t('set.roles')}</span></div>`);
    if (spec.role) lastRole = spec.role;
    const row = document.createElement('div'); row.className = 'row' + (spec.role && !key.startsWith('rc_') ? ' sub' : ''); row.dataset.key = key;
    const lbl = document.createElement('span'); lbl.className = 'lbl'; lbl.textContent = specLabel(key);
    // yetmeyen secenek: + dugmesi kapali ve not
    let plusOk = true;
    if (key === 'impostors') {
      const next = (v as number) + 1;
      if (next <= 4 && n < PLAYERS_FOR_ROOSTERS[next]) { plusOk = false; const note = document.createElement('span'); note.className = 'note'; note.textContent = t('set.needPlayers', { n: PLAYERS_FOR_ROOSTERS[next] }); lbl.appendChild(note); }
    }
    if (spec.role && key.startsWith('rc_')) {
      const side = roleDef(spec.role).side;
      if (sideRoleSum(set, side) > sideRoleCap(set, side, side === 'hen' ? Math.max(n, MIN_PLAYERS) : undefined)) { const note = document.createElement('span'); note.className = 'note'; note.textContent = t('set.sideCap', { side: t(`side.${side}`), n: sideRoleCap(set, side) }); lbl.appendChild(note); }
    }
    const val = document.createElement('span'); val.className = 'val'; val.textContent = fmt(key, v);
    const mk = (txt: string, delta: number) => {
      const b = document.createElement('button'); b.textContent = txt; b.disabled = !host || !lobby || (delta > 0 && !plusOk);
      b.onclick = () => {
        let nv: number | boolean;
        if (spec.kind === 'bool') nv = !v;
        else if (spec.kind === 'enum' || spec.kind === 'opts') nv = Math.max(0, Math.min(spec.values.length - 1, (v as number) + delta));
        else nv = Math.round(Math.max(spec.min, Math.min(spec.max, (v as number) + delta * spec.step)) * 100) / 100;
        if (nv !== v) net.send({ t: 'setting', key, value: nv });
      };
      return b;
    };
    row.append(lbl, mk('-', -1), val, mk('+', 1));
    rows.appendChild(row);
  });
  const act = document.createElement('div'); act.className = 'row'; act.style.gap = '20px'; act.style.borderBottom = '0'; act.style.marginTop = '16px';
  const btn = (tx: string, cls: string, fn: () => void) => { const b = document.createElement('button'); b.textContent = tx; b.className = cls; b.style.width = 'auto'; b.style.padding = '0 28px'; b.onclick = fn; act.appendChild(b); };
  if (host && st.phase !== 'lobby') btn(t('ui.endGame'), '', () => { net.send({ t: 'toLobby' }); closePanel(); });
  btn(t('ui.leaveRoom'), '', () => { extRevoke(); net.leave(); showScreen('menu'); });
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
  get use() { return hudRect('use'); }, get report() { return hudRect('report'); }, get kill() { return hudRect('kill'); }, get vent() { return hudRect('vent'); },
  summary: R(0.010, 0.020, 0.26, 0.565), count: R(0.400, 0.885, 0.070, 0.070), start: R(0.478, 0.862, 0.115, 0.115), custom: R(0.885, 0.800, 0.100, 0.178),
  minimap: R(0.745, 0.015, 0.160, 0.170), adminBtn: R(0.010, 0.345, 0.070, 0.060), adminBtnLobby: R(0.280, 0.020, 0.070, 0.060),
  code: R(0.735, 0.018, 0.165, 0.13), mapPanel: R(0.15, 0.09, 0.70, 0.82), mapClose: R(0.155, 0.098, 0.030, 0.050),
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
  // v0.0.4: hizlanma/yavaslama rampasi (charlook.rampInput); tus birakilinca da kisa sure yavaslayarak girdi gider
  const target = inputVector();
  vel = rampInput(vel, { x: target.mx, y: target.my }, DT);
  if (Math.hypot(vel.x, vel.y) < 0.02 && !target.mx && !target.my) vel = { x: 0, y: 0 };
  const mx = Math.round(vel.x * 1000) / 1000, my = Math.round(vel.y * 1000) / 1000;
  const moving = mx !== 0 || my !== 0;
  st.moving = moving;
  if (!moving && !st.lastMoving) return;
  st.lastMoving = moving;
  const seq = ++st.seq;
  net.send({ t: 'input', seq, mx, my });
  st.pending.push({ seq, mx, my });
  if (st.pending.length > 120) st.pending.shift();
  const sp = speed();
  st.pred = mover(MAPS[st.map], st.pred.x, st.pred.y, mx * sp, my * sp);
  if (target.mx !== 0) st.facing = target.mx > 0 ? 1 : -1;
}

// v0.0.3 dogal hareket: yon degisimi aninda ters donmez; gorunen yon hedefe yumusakca (ease) gecer, gecis aninda hafif ezilme (chicken.ts)
const faceDisp = new Map<number, number>(), selfPrev = { x: 0, y: 0 };
function smoothFace(id: number, target: number, dt: number): number {
  const cur = faceDisp.get(id) ?? target, nx = cur + (target - cur) * Math.min(1, dt * 9); // v0.0.4: daha yumusak donus
  const v = Math.abs(nx - target) < 0.02 ? target : nx; faceDisp.set(id, v); return v;
}

function render(now: number, dt: number) {
  const c = ctx;
  c.setTransform(k, 0, 0, k, 0, 0); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  c.fillStyle = '#05070d'; c.fillRect(0, 0, W, H);
  stars(c, st.screen === 'menu' ? frameT * 30 : cam.x * 0.1, st.screen === 'menu' ? 0 : cam.y * 0.1);
  hits = [];
  syncAlarm();
  if (hudEdit.open && (st.screen !== 'room' || !st.room)) { drawHudEditor(c); return; }
  if (st.screen !== 'room' || !st.room) return;
  const room = st.room, phase = st.phase;
  if (phase === 'loading' || phase === 'reveal') { if (phase === 'reveal' && st.role) drawReveal(c); else drawLoading(c); return; }
  if (phase === 'meeting' && st.meeting) {
    // sohbet acikken tablet sola kucultulur (sohbet kartlari ortmez; ozellikle mobilde)
    if (st.panel === 'chat') {
      const k = 0.7, tx = 20 - 211 * k, ty = (H - H * k) / 2, h0 = hits.length;
      c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
      c.save(); c.translate(tx, ty); c.scale(k, k); drawMeeting(c, now); c.restore();
      for (let i = h0; i < hits.length; i++) { const h = hits[i]; hits[i] = { ...h, x: h.x * k + tx, y: h.y * k + ty, w: h.w * k, h: h.h * k }; }
    } else drawMeeting(c, now);
    drawBanner(c, now);
    return;
  }
  if (phase === 'eject' && st.eject) { drawEject(c, now); drawBanner(c, now); return; }
  // v0.0.5 oyun sonu: sunucu zamanli gecis (fx): ~0.5 sn dunya gorunur -> ~1 sn yavasca kararir -> sonuc ekrani ~0.8 sn'de belirir
  let endBlack = 0;
  if (phase === 'ended' && st.end) {
    const fx = st.end.fx ?? END_FX, el = now - st.endAt;
    if (el >= fx.holdMs + fx.fadeMs || !st.room || st.map === 'lobby') { drawEnd(c, fx.inMs ? Math.min(1, (el - fx.holdMs - fx.fadeMs) / fx.inMs) : 1); return; }
    endBlack = el <= fx.holdMs ? 0 : Math.min(1, (el - fx.holdMs) / Math.max(1, fx.fadeMs));
  }

  const map = MAPS[st.map];
  st.err.x *= 0.82; st.err.y *= 0.82;
  const self = { x: st.pred.x + st.err.x, y: st.pred.y + st.err.y };
  // v0.0.3: adim hizi gercek hiza bagli (dt basina kat edilen yol)
  { const sx = (st.pred?.x ?? 0), sy = (st.pred?.y ?? 0), v = Math.hypot(sx - selfPrev.x, sy - selfPrev.y) / Math.max(dt, 1e-3); selfPrev.x = sx; selfPrev.y = sy;
    if (st.moving || v > 20) st.walk += dt * stepRate(v); else st.walk = 0; }
  const mv = extView();
  if (st.map === 'lobby') { cam.x = 0; cam.y = 0; cam.z = 1.0; } else { cam.x = self.x; cam.y = self.y - 40; cam.z = 1.1 * mv.zoomMul; }
  const view = { x0: cam.x - W / 2 / cam.z, y0: cam.y - H / 2 / cam.z, x1: cam.x + W / 2 / cam.z, y1: cam.y + H / 2 / cam.z };
  const imp = st.role?.role === 'rooster';
  const lightsOut = st.sab.kind === 'lights' || (st.sab.extra?.includes('lights') ?? false);
  const visR = mv.visionMul * (performance.now() < st.blindUntil ? 0.2 : 1) * (performance.now() < st.visionUntil ? st.visionMul : 1) * BASE_VISION * (imp ? room.settings.impostorVision : room.settings.crewVision * (lightsOut ? LIGHTS_VISION : 1)) * (performance.now() < st.xrayUntil ? 1.4 : 1);
  const fog = phase === 'playing' && st.me.alive && mv.fog && performance.now() >= st.xrayUntil;

  c.save(); c.translate(W / 2, H / 2); c.scale(cam.z, cam.z); c.translate(-cam.x, -cam.y);
  drawMap(c, map, view);
  // v0.0.7 (1) Mars cizim sirasi: karolar -> zemin esyalari -> y-sirali esya/kapi/karakter -> tavan kameralari
  if (isMars()) for (const q of map.props) if (q.layer === 'floor' && q.x + q.w / 2 > view.x0 && q.x - q.w / 2 < view.x1 && q.y + q.h / 2 > view.y0 && q.y - q.h / 2 < view.y1) drawSprite(c, propSprite(q), q.x, q.y, { w: q.w, h: q.h });
  if (st.map !== 'lobby') drawWorldExtras(c, self);
  if (st.map === 'skeld' || st.map === 'cargo') drawAnims(c, 'vent'); // Ciftlik / Kargo vent kapagi (karakterin altinda)
  drawDashFxs(c, now); // v0.0.9 (2) Ninja atil (dash) efekti
  const renderT = now - 110;
  const list: { id: number; x: number; y: number; f: number; w: number; info: PlayerInfo; g: boolean; inv?: boolean; fire?: boolean; dis?: boolean; adm?: boolean }[] = [];
  for (const info0 of [...room.players, ...aliasInfos(room)]) { // v0.0.8 (1) Chameleon: kilikli oyuncu (takma id dahil) hedefin gorunumuyle
    const lk0 = info0.id === st.you ? (st.me.alive && performance.now() < st.disguiseUntil ? st.disguiseAs : undefined) : st.others.get(info0.id)?.lk;
    const info = lk0 !== undefined && lk0 >= 0 ? lookOf(room, info0, lk0) : info0;
    const dis = lk0 !== undefined && lk0 >= 0; // kilikli Chameleon: ADMIN rozeti gosterilmez (kimlik sizmasin)
    const adm = info0.admin === true; // rozet gercek oyuncunun sunucu isaretinden (kilik hedefinden degil)
    if (info.id === st.you) { if (st.me.vent < 0 || selfAlpha(st.me.vent >= 0) > 0) list.push({ id: info.id, x: self.x, y: self.y, f: smoothFace(info.id, st.facing, dt), w: st.walk, info, dis, adm, g: !st.me.alive && st.map !== 'lobby', inv: st.me.alive && performance.now() < st.invisUntil, fire: st.me.alive && performance.now() < st.burnUntil }); continue; }
    const o = st.others.get(info.id); if (!o || !o.buf.length) continue;
    const pos = interp(o.buf, renderT);
    const dx = pos.x - o.rx, dy = pos.y - o.ry;
    if (Math.abs(dx) > 0.5) o.facing = dx > 0 ? 1 : -1;
    { const v = Math.hypot(dx, dy) / Math.max(dt, 1e-3); o.walk = v > 20 ? o.walk + dt * stepRate(v) : 0; }
    o.rx = pos.x; o.ry = pos.y;
    if (fog && Math.hypot(pos.x - self.x, pos.y - self.y) > visR + 40) continue;
    // v0.0.6: sis acikken duvarin arkasindakiler (ve isimlikleri) cizilmez: ayak ya da bas gorunmuyorsa atla
    if (fog && !lineOfSight(map, { x: self.x, y: self.y - 30 }, { x: pos.x, y: pos.y - 30 }, st.doorBlocks) && !lineOfSight(map, { x: self.x, y: self.y - 30 }, { x: pos.x, y: pos.y - 110 }, st.doorBlocks)) continue;
    list.push({ id: info.id, x: pos.x, y: pos.y, f: smoothFace(info.id, o.facing, dt), w: o.walk, info, dis, adm, g: o.g, inv: o.inv, fire: !o.g && o.fire });
  }
  list.sort((a, b) => a.y - b.y);
  // v0.0.5 map-v4: esyalar (sortY) ve karakterler (ayak y) TEK y-sirali listede: esyanin kuzeyindeki tavuk arkasinda kalir.
  { const props = (st.map === 'lobby' ? [] : worldProps(map)).filter(q => q.x + q.w / 2 > view.x0 && q.x - q.w / 2 < view.x1 && q.y + q.h / 2 > view.y0 && q.y - q.h / 2 < view.y1).sort((a, b) => (a.sortY ?? a.y) - (b.sortY ?? b.y));
    let k = 0; const propsUpTo = (y: number) => { for (; k < props.length && (props[k].sortY ?? props[k].y) <= y; k++) { const q = props[k]; drawSprite(c, propSprite(q), q.x, q.y, { w: q.w, h: q.h, tint: q.tint }); } };
    // v0.0.6: evcil hayvan sahibini bagimsiz takip eder (petfollow) ve ayni y-sirasina girer (3/4 derinlik)
    const draws: { y: number; fn: () => void }[] = [];
    for (const p of list) {
      const a = (p.info.connected ? 1 : 0.45) * (p.inv ? 0.35 : 1) * (p.id === st.you ? selfAlpha(st.me.vent >= 0) : 1); // gorunmez (Ghost/Ninja): sadece horozlar ve kendisi yari saydam gorur
      draws.push({ y: p.y, fn: () => {
        c.globalAlpha = a;
        const vent = p.id === st.you ? ventActor() : null;
        if (vent) {
          c.save();
          if (vent.clip) { c.beginPath(); c.ellipse(p.x, p.y + 6, 52, 28, 0, 0, Math.PI * 2); c.clip(); }
          c.translate(p.x, p.y + vent.dy); c.scale(vent.scale, vent.scale);
          drawChicken(c, 0, 0, COLORS[p.info.color].hex, p.f, p.w, 1, p.g, p.g ? undefined : withoutPet(p.info.cos));
          c.restore();
        } else drawChicken(c, p.x, p.y, COLORS[p.info.color].hex, p.f, p.w, 1, p.g, p.g ? undefined : withoutPet(p.info.cos));
        if (p.fire) drawFlames(c, p.x, p.y, p.id);
        const frozen = p.id === st.you ? performance.now() < st.freezeUntil : !!st.others.get(p.id)?.fz;
        if (frozen) { c.globalAlpha = 0.45; c.fillStyle = '#9ad8ff'; c.beginPath(); c.ellipse(p.x, p.y + 8, 46, 22, 0, 0, Math.PI * 2); c.fill(); }
        c.globalAlpha = 1;
      } }); // v0.0.6 (3) Arsonist: yanan oyuncu
      const pet = p.g ? null : petOf(p.info.cos);
      if (!pet) { pets.delete(p.id); continue; }
      const prev = petPrev.get(p.id) ?? { x: p.x, y: p.y }, vx = (p.x - prev.x) / Math.max(dt, 1e-3), vy = (p.y - prev.y) / Math.max(dt, 1e-3); petPrev.set(p.id, { x: p.x, y: p.y });
      const ps = stepPet(pets.get(p.id) ?? newPet(p.x, p.y, p.f >= 0 ? 1 : -1), p, vx, vy, p.f >= 0 ? 1 : -1, dt); pets.set(p.id, ps);
      draws.push({ y: ps.y, fn: () => { c.globalAlpha = a; drawPet(c, pet, ps.x, ps.y, ps.facing, ps); c.globalAlpha = 1; } });
    }
    draws.sort((a, b) => a.y - b.y);
    for (const d of draws) { propsUpTo(d.y); d.fn(); }
    propsUpTo(Infinity);
    if (isMars()) { // tavan katmani (kameralar) + isinlanma animasyonu (karakterlerin ustunde)
      for (const q of map.props) if (q.layer === 'overhead' && q.x + q.w / 2 > view.x0 && q.x - q.w / 2 < view.x1 && q.y + q.h / 2 > view.y0 && q.y - q.h / 2 < view.y1) drawSprite(c, propSprite(q), q.x, q.y, { w: q.w, h: q.h });
      drawCamLights(c);
      drawAnims(c, 'tp');
    }
    // x-ray: esyanin arkasinda kalan kendi tavugun yari saydam siluet olarak gorunur
    const mine = list.find(p => p.id === st.you);
    if (mine && !mine.g && props.some(q => occludes(q, mine))) { c.globalAlpha = 0.32; drawChicken(c, mine.x, mine.y, COLORS[mine.info.color].hex, mine.f, mine.w, 1, false, withoutPet(mine.info.cos)); c.globalAlpha = 1; }
  }
  // isimler en ustte (esyalarin arkasindaki tavugun adi da okunur)
  // v0.0.6: isimlikler ekran kenarinda kirpilmaz (clamp) ve ust uste binmez (separateLabels)
  c.font = '700 24px "Baloo 2", system-ui, sans-serif';
  const vw = view.x1 - view.x0, vh = view.y1 - view.y0;
  const labels = separateLabels(list.map(p => ({ id: p.id, x: p.x, y: p.y - (p.g ? 148 : 128) - (!p.g && p.info.cos?.hat ? 28 : 0), w: c.measureText(p.info.name).width + 88, h: 58 })), 6);
  const labelAt = new Map(labels.map(l => [l.id, { x: view.x0 + clampLabelX(l.x - view.x0, l.w / 2, vw), y: view.y0 + clampLabelY(l.y - view.y0, 30, vh, 60) }]));
  for (const p0 of list) {
    const L = labelAt.get(p0.id)!, p = { ...p0, x: L.x };
    c.globalAlpha = (p.info.connected ? 1 : 0.45) * (p.inv ? 0.35 : 1);
    const mate = imp && st.role!.teammates.includes(p.id);
    const lover = st.role?.kind === 'zaljubljen' && (p.id === st.lover || p.id === st.you);
    const ny = L.y;
    const team = copsOn() ? st.room?.players.find(q => q.id === p.id)?.team : undefined;
    c.font = '700 24px "Baloo 2", system-ui, sans-serif';
    if (!p.g && st.map === 'lobby' && !nameplateOf(p.info.cos)) woodSign(c, p.x, ny - 2, c.measureText(p.info.name).width + 36, 38); // lobide ahsap isim tabelasi
    else if (!p.g && p.info.cos) drawPlate(c, p.x, ny - 2, c.measureText(p.info.name).width + 28, 34, p.info.cos);
    const tw = c.measureText(p.info.name).width;
    text(c, p.info.name, p.x, ny, 24, lover ? '#f5d400' : team === 'hirsiz' ? '#ff4d4d' : team === 'polis' ? '#7aa2ff' : mate || (imp && p.id === st.you) ? '#ff4d4d' : p.g ? '#cfe9ff' : plateTextColor(p.info.cos));
    if (team) text(c, t(team === 'polis' ? 'side.polis' : 'side.hirsiz') + (st.room?.players.find(q => q.id === p.id)?.jailed ? ' 🔒' : ''), p.x, ny + 38, 14, team === 'polis' ? '#7aa2ff' : '#ff8a8a', 'center', 800);
    if (p.info.lvl && !p.g) { const half = (nameplateOf(p.info.cos) ? tw + 28 : st.map === 'lobby' ? tw + 36 : tw) / 2; drawLevelBadge(c, p.x + half + 8 + 14, ny - 2, p.info.lvl, 28); }
    if (!p.g) text(c, t(`color.${COLORS[p.info.color].id}`), p.x, ny + 22, 15, COLORS[p.info.color].hex, 'center', 800);
    if (voice.speaking.has(p.id)) drawMic(c, p.x - tw / 2 - (nameplateOf(p.info.cos) || st.map === 'lobby' ? 38 : 22), ny - 2, 14, true);
    if (p.adm && !p.g && !p.dis) drawAdminBadge(c, p.x, ny - 34);
    if (!p.info.connected) text(c, '(bağlantı yok)', p.x, ny + 58, 24, '#ccc');
    c.globalAlpha = 1;
  }
  c.restore();

  if (fog) {
    // duvarlar gorusu keser: gorus poligonu disi karanlik
    const poly = visibilityPolygon(map, self.x, self.y - 30, visR * 1.05, 180, st.doorBlocks); // v0.0.7 (2) Bug 1: kapali kapilar gorusu keser
    c.save(); c.beginPath(); c.rect(0, 0, W, H);
    poly.forEach((q, i) => { const sp = worldToScreen(q.x, q.y); if (i) c.lineTo(sp.x, sp.y); else c.moveTo(sp.x, sp.y); });
    c.closePath(); c.fillStyle = 'rgba(4,6,12,0.86)'; c.fill('evenodd'); c.restore();
    const s = worldToScreen(self.x, self.y - 50), r = visR * cam.z;
    const g = c.createRadialGradient(s.x, s.y, 0, s.x, s.y, r);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.82, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(4,6,12,0.86)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  }

  if ((st.role?.kind === 'scout' || st.role?.kind === 'sherlock') && st.map !== 'lobby') { c.save(); c.translate(W / 2, H / 2); c.scale(cam.z, cam.z); c.translate(-cam.x, -cam.y); drawPrints(c); c.restore(); } // v0.0.7 (1) Scout izleri sisin ustunde
  if (st.map === 'lobby') drawLobbyHud(c, room); else drawGameHud(c, room, imp);
  if (st.panel === 'map') drawMapOverlay(c, self);
  if (st.cam.open) { if (st.phase !== 'playing') st.cam.open = false; else { hits.length = 0; drawCamOverlay(c, room); } }
  if (st.phase === 'playing' && st.killedAt && now - st.killedAt < KILL_ANIM_MS) {
    const meP = room.players.find(p => p.id === st.you);
    const killerP = room.players.find(p => p.id === st.killBy) ?? meP;
    drawKillAnim(c, {
      W, H, variant: st.killAnim, elapsedMs: now - st.killedAt,
      title: t(['shot', 'misfire', 'bomb', 'soul', 'poison', 'fire'].includes(st.killCause) ? `killed.${st.killCause}` : 'killed.kill'),
      subtitle: t('killed.ghost'),
      killer: { color: COLORS[killerP?.color ?? 0].hex, cos: killerP?.cos, name: killerP?.name },
      victim: { color: COLORS[meP?.color ?? 1].hex, cos: meP?.cos, name: meP?.name },
    });
  }
  const jp = hudJoyPad();
  if (joy.id >= 0) {
    const jr = jp.r;
    c.globalAlpha = 0.5; c.fillStyle = '#fff3'; c.beginPath(); c.arc(joy.ox, joy.oy, jr, 0, Math.PI * 2); c.fill();
    const d = Math.hypot(joy.dx, joy.dy), m = d > jr ? jr / d : 1;
    c.fillStyle = '#fffa'; c.beginPath(); c.arc(joy.ox + joy.dx * m, joy.oy + joy.dy * m, 52 * jp.scale, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
  } else if (joyEnabled() && !st.panel && !hudEdit.open && st.phase !== 'meeting') { c.globalAlpha = profile.joystick === 'on' ? 0.32 : 0.18; c.strokeStyle = '#fff'; c.lineWidth = 6; c.beginPath(); c.arc(jp.x, jp.y, jp.r, 0, Math.PI * 2); c.stroke(); c.globalAlpha = 1; }
  if (hudEdit.open) { hits = []; drawHudEditor(c); }
  if (endBlack > 0) { c.fillStyle = `rgba(0,0,0,${endBlack * endBlack * (3 - 2 * endBlack)})`; c.fillRect(0, 0, W, H); }
  drawPhenomenonArrow(c);
}

/** v0.0.9 (1) Phenomenon oku: eskiden drawGameHud icinde ciziliyordu ve olen oyuncunun 2,2 sn'lik kirmizi olum ekrani
 *  (ustune cizilen katman) oku kapatiyordu; ok suresi 3-5 sn oldugu icin cogu oyuncu oku hic goremiyordu. Artik tum
 *  katmanlarin USTUNDE, nabiz gibi buyuyup kuculen, parlak ve kalin cizgili olarak cizilir. */
function drawPhenomenonArrow(c: CanvasRenderingContext2D) {
  if (!st.arrow || performance.now() >= st.arrow.until || st.phase !== 'playing') return;
  const me = st.pred, ang = Math.atan2(st.arrow.y - me.y, st.arrow.x - me.x), pulse = 1 + 0.12 * Math.sin(performance.now() / 120);
  const cx = W / 2 + Math.cos(ang) * H * 0.30, cy = H / 2 + Math.sin(ang) * H * 0.30;
  c.save(); c.translate(cx, cy); c.rotate(ang); c.scale(pulse * 1.25, pulse * 1.25);
  c.shadowColor = '#d9b8ff'; c.shadowBlur = 28;
  c.fillStyle = '#c9a2ff'; c.strokeStyle = '#ffffff'; c.lineWidth = 6; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(56, 0); c.lineTo(-30, -36); c.lineTo(-14, 0); c.lineTo(-30, 36); c.closePath(); c.fill(); c.stroke();
  c.restore();
}

/** v0.0.6 (3) tum ekranlarda buyuk duyuru: 'Judge Has Spoken' / 'Impatient Skipped The Voting' (3,5 sn) */
function drawBanner(c: CanvasRenderingContext2D, now: number) {
  const b = st.banner; if (!b) return;
  const el = (now - b.at) / 1000; if (el < 0 || el > 3.5) return;
  const a = el < 0.25 ? el / 0.25 : el > 3 ? (3.5 - el) / 0.5 : 1, sc = el < 0.3 ? 1.8 - 0.8 * (el / 0.3) : 1 + 0.02 * Math.sin(el * 9);
  c.save(); c.globalAlpha = Math.max(0, Math.min(1, a));
  c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(0, H * 0.38, W, H * 0.24);
  c.translate(W / 2, H / 2); c.scale(sc, sc);
  const label = t(b.key); let fs = 120;
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  do { c.font = `900 ${fs}px "Baloo 2", system-ui, sans-serif`; fs -= 4; } while (fs > 30 && c.measureText(label).width > W * 0.9);
  c.strokeStyle = '#000'; c.lineWidth = 18; c.strokeText(label, 0, 0);
  c.fillStyle = b.key === 'banner.judge' ? '#ffd23a' : '#ff6b6b'; c.fillText(label, 0, 0);
  c.restore();
}
/** v0.0.6 (3) Arsonist: yanan oyuncunun uzerinde titreyen alevler */
function drawFlames(c: CanvasRenderingContext2D, x: number, y: number, seed: number) {
  const tt = performance.now() / 1000;
  for (let i = 0; i < 5; i++) {
    const ph = tt * 6 + i * 1.7 + seed, fx = x + (i - 2) * 22 + Math.sin(ph) * 6, fy = y - 50 - Math.abs(Math.sin(ph * 0.7)) * 30 - (i % 2) * 30, s = 34 + 10 * Math.sin(ph * 1.3);
    const g = c.createRadialGradient(fx, fy, 2, fx, fy, s);
    g.addColorStop(0, 'rgba(255,240,150,0.95)'); g.addColorStop(0.5, 'rgba(255,120,0,0.8)'); g.addColorStop(1, 'rgba(200,20,0,0)');
    c.fillStyle = g; c.beginPath(); c.ellipse(fx, fy, s * 0.6, s, 0, 0, 7); c.fill();
  }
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
  const roleList = [...ROLE_REGISTRY.values()].filter(r => !r.base && (s[`rc_${r.id}`] ?? 0) > 0).map(r => `${t(`role.${r.id}.name`)} ${s[`rp_${r.id}`]}%`);
  const eff = effectiveImpostors(s.impostors, n);
  const lines = [
    `${t('set.gameMode')}: ${t(copsOn() ? 'mode.cops' : 'mode.classic')}`, `${t('set.map')}: ${lobbyMapName()}`, copsOn() ? `${t('set.polisCount')}: ${s.polisCount} · ${t('set.matchMin')}: ${s.matchMin} · ${t('set.matchSec')}: ${s.matchSec}` : `${t('set.impostors')}: ${s.impostors}${eff < s.impostors ? ` (${eff})` : ''} · ${t('side.chick')} ≤ ${chickLimitFor(eff, n)}`,
    ...['confirmEjects', 'emergencyMeetings', 'emergencyCooldown', 'discussionTime', 'votingTime', 'playerSpeed', 'crewVision', 'impostorVision',
      'killCooldown', 'killDistance', 'visualTasks', 'anonymousVotes', 'taskBarUpdates'].map(k => `${t(SETTING_SPECS[k].label)}: ${fmt(k, (s as unknown as Record<string, number | boolean>)[k])}`),
    `${t('set.commonTasks')} ${s.commonTasks} · ${t('set.longTasks')} ${s.longTasks} · ${t('set.shortTasks')} ${s.shortTasks}`,
    `${t('set.roles')}: ${roleList.join(', ') || '—'}`,
  ];
  lines.forEach((l, i) => text(c, l, S.x + 18, S.y + 24 + i * 31, 22, '#e8eef7', 'left', 600));
  if (host) { hits.push({ ...S, act: () => openPanel('settings') }); }
  adminButton(c, UI.adminBtnLobby); // v0.0.6 (1)
  { // v0.0.7 (1) harita secici (Ciftlik / Mars): host degistirir, herkes gorur
    const MB = R(0.010, 0.595, 0.26, 0.075), cur = s.gameMap ?? 0;
    c.fillStyle = cur === 1 ? '#5a2410dd' : cur === 2 ? '#1a3a4add' : '#24401add'; rr(c, MB.x, MB.y, MB.w, MB.h, 16); c.fill(); c.strokeStyle = host ? '#ffd34d' : '#ffffff55'; c.lineWidth = 4; c.stroke();
    text(c, `🗺 ${t('set.map')}: ${lobbyMapName()}${host ? '  ⇄' : ''}`, MB.x + MB.w / 2, MB.y + MB.h / 2, 26, '#fff', 'center', 800);
    if (host && room.phase === 'lobby' && !copsOn()) hits.push({ ...MB, act: () => net.send({ t: 'setting', key: 'gameMap', value: (cur + 1) % 3 }) });
  }
  // baslat
  if (host) button(c, UI.start, 'start', room.phase === 'countdown' ? 'Başlıyor' : 'Başlat', n >= MIN_PLAYERS && room.phase === 'lobby',
    () => { if (n < MIN_PLAYERS) toast(`Başlamak için en az ${MIN_PLAYERS} oyuncu gerekli.`); else net.send({ t: 'start' }); }, '#7dff9a');
  else text(c, 'Oda sahibinin başlatması bekleniyor', W / 2, UI.start.y + UI.start.h / 2, 30, '#fff');
  if (host && n < MIN_PLAYERS) text(c, `En az ${MIN_PLAYERS} oyuncu`, UI.start.x + UI.start.w / 2, UI.start.y - 20, 24, '#ffb3b3');
  button(c, UI.custom, 'custom', t('lobby.customize'), room.phase === 'lobby' || room.phase === 'countdown', () => togglePanel('custom'));
  button(c, R(0.280, 0.090, 0.090, 0.055), 'report', t('mod.report'), true, () => openReport());
  if (host || room.players.find(p => p.id === st.you)?.admin) button(c, R(0.280, 0.155, 0.090, 0.055), 'use', t('mod.kick'), true, () => {
    const others = room.players.filter(p => p.id !== st.you); if (!others.length) return;
    const name = prompt(t('mod.kickWho'), others[0].name); const tgt = others.find(p => p.name === name); if (!tgt) return;
    const reason = prompt(t('mod.reason'), '') || '';
    net.send({ t: 'kick', target: tgt.id, reason });
  });
  button(c, UI.gear, 'gear', '', true, () => togglePanel('settings'));
  button(c, R(0.912, 0.015, 0.035, 0.062), 'chat', st.unread ? String(st.unread) : '', true, () => togglePanel('chat'));
  // oda kodu + oyuncu sayisi (sag ust, ahsap rozet; main-menu-lobby.jpg). Dokun = linki paylas
  const K = UI.code;
  woodSign(c, K.x + K.w / 2, K.y + K.h / 2, K.w, K.h);
  text(c, `${t('menu.codeLbl')}: ${room.code}`, K.x + K.w / 2, K.y + K.h * 0.30, 34, '#fff3d6', 'center', 900);
  text(c, `${n}/${MAX_PLAYERS}`, K.x + K.w / 2, K.y + K.h * 0.66, 52, n >= MIN_PLAYERS ? '#fff3d6' : '#ffb3a0', 'center', 900);
  text(c, t('lobby.share'), K.x + K.w / 2, K.y + K.h + 22, 22, '#fff3d6', 'center', 700);
  hits.push({ ...K, act: shareLink });
  if (room.phase === 'countdown') text(c, `${room.countdown}`, W / 2, H * 0.42, 180, '#ffd34d', 'center', 900);
}

function shareLink() {
  const url = `${location.origin}/?room=${st.room!.code}`;
  const nav = navigator as Navigator & { share?: (d: { url: string; title: string }) => Promise<void> };
  if (isTouch && nav.share) { nav.share({ title: 'Crime and Cage', url }).catch(() => {}); return; }
  navigator.clipboard?.writeText(url).then(() => toast('Link kopyalandı: ' + url), () => toast(url));
}

const near = (a: { x: number; y: number }, b: { x: number; y: number }, d: number) => Math.hypot(a.x - b.x, a.y - b.y) <= d;
// v0.0.6: evcil hayvan takip durumu (oyuncu id -> pet)
const pets = new Map<number, PetState>(), petPrev = new Map<number, { x: number; y: number }>();

/** v0.0.6 mini harita: oda hatlari, kendi isaretin, bitmemis gorevlerin; dokununca buyuk harita acilir. */
function mapBounds() {
  const m = PM(); if (usesMapArt()) return m.bounds; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const r of [...m.rooms, ...m.corridors]) { x0 = Math.min(x0, r.x0); y0 = Math.min(y0, r.y0); x1 = Math.max(x1, r.x1); y1 = Math.max(y1, r.y1); }
  return { x0, y0, x1, y1 };
}
function drawMinimap(c: CanvasRenderingContext2D, P: { x: number; y: number; w: number; h: number }) {
  const m = PM(), b = mapBounds(), sc = Math.min((P.w - 16) / (b.x1 - b.x0), (P.h - 16) / (b.y1 - b.y0));
  const ox = P.x + (P.w - (b.x1 - b.x0) * sc) / 2, oy = P.y + (P.h - (b.y1 - b.y0) * sc) / 2;
  const X = (x: number) => ox + (x - b.x0) * sc, Y = (y: number) => oy + (y - b.y0) * sc;
  c.save(); c.fillStyle = '#0b0f1acc'; rr(c, P.x, P.y, P.w, P.h, 14); c.fill(); c.strokeStyle = '#e8eef755'; c.lineWidth = 3; c.stroke();
  c.fillStyle = '#9ec3e633'; for (const r of m.corridors) c.fillRect(X(r.x0), Y(r.y0), (r.x1 - r.x0) * sc, (r.y1 - r.y0) * sc);
  c.strokeStyle = '#9ec3e6'; c.lineWidth = 2; for (const r of m.rooms) { c.fillStyle = '#9ec3e644'; c.fillRect(X(r.x0), Y(r.y0), (r.x1 - r.x0) * sc, (r.y1 - r.y0) * sc); c.strokeRect(X(r.x0), Y(r.y0), (r.x1 - r.x0) * sc, (r.y1 - r.y0) * sc); }
  if (!tasksHidden()) for (const tk of st.me.tasks) if (!tk.done) { const s0 = stationById(tk.id); if (!s0) continue; c.fillStyle = '#ffd34d'; for (const q of taskPoints(s0, tk.step ?? 0)) { c.beginPath(); c.arc(X(q.x), Y(q.y), 5, 0, Math.PI * 2); c.fill(); } }
  const me = meInfo(); c.fillStyle = me ? COLORS[me.color].hex : '#f33'; c.strokeStyle = '#fff'; c.lineWidth = 3;
  c.beginPath(); c.arc(X(st.pred.x), Y(st.pred.y), 8, 0, Math.PI * 2); c.fill(); c.stroke(); c.restore();
  hits.push({ ...P, act: () => togglePanel('map') });
}
/** v0.0.6 (1): admin TEST paneli (DOM) ac/kapa + guncelle */
function syncAdmin() {
  const el = $('adminPanel'), ok = st.screen === 'room' && adminPanelAllowed(st.room, st.you);
  if (!ok) st.adminOpen = false;
  el.hidden = !st.adminOpen;
  if (st.adminOpen && st.room) renderAdmin(el, st.room, st.you, m => net.send(m));
}
function adminButton(c: CanvasRenderingContext2D, b: { x: number; y: number; w: number; h: number }) {
  if (!adminPanelAllowed(st.room, st.you)) return;
  c.fillStyle = st.adminOpen ? '#ffcf3a' : '#0b0f1acc'; rr(c, b.x, b.y, b.w, b.h, 12); c.fill(); c.strokeStyle = '#ffcf3a'; c.lineWidth = 4; c.stroke();
  text(c, 'TEST', b.x + b.w / 2, b.y + b.h / 2, 26, st.adminOpen ? '#2d1a0a' : '#ffcf3a', 'center', 900);
  hits.push({ ...b, act: () => { st.adminOpen = !st.adminOpen; syncAdmin(); } });
}
/** Su anki duruma gore kullanilabilir eylemler (dugmeler + klavye ayni yerden). */
function actions() {
  const out: { use?: () => void; useLabel?: string; report?: () => void; kill?: () => void; vent?: () => void; killLeft: number; ability?: () => void; abilityLeft: number; soul?: () => void; soulLeft: number; cam?: () => void; stall?: () => void; stallClosed?: boolean } = { killLeft: 0, abilityLeft: 0, soulLeft: 0 };
  if (st.phase !== 'playing') return out;
  const me = st.pred, alive = st.me.alive, imp = st.role?.role === 'rooster';
  const task = st.me.tasks.map(t => ({ t, s: stationById(t.id)! })).find(x => !x.t.done && !!x.s && taskPoints(x.s, x.t.step ?? 0).some(q => canUseStation(PM(), me, q, alive, USE_DIST))); // v0.0.6: duvar arkasindan gorev yok (hayalet: sadece menzil)
  const fixPt = alive && st.sab.kind ? sabFix(PM(), st.sab.kind).find(f => !st.sab.fixed.includes(f.id) && near(me, f, FIX_DIST)) : undefined;
  if (fixPt && st.me.vent < 0) { out.use = () => net.send({ t: 'fix', id: fixPt.id }); out.useLabel = 'Onar'; }
  else if (task && (!imp) && !tasksHidden()) { out.use = () => openTask(task.s, task.t.step ?? 0); out.useLabel = 'Kullan'; }
  else if (alive && near(me, emergencyPt(), EMERGENCY_DIST) && st.me.vent < 0) {
    out.useLabel = 'Acil';
    out.use = () => {
      if (st.me.emergencyLeft <= 0) toast('Acil toplantı hakkın bitti.');
      else if (performance.now() < st.me.emergencyAt) toast(`Acil toplantı ${Math.ceil((st.me.emergencyAt - performance.now()) / 1000)} sn sonra hazır.`);
      else net.send({ t: 'emergency' });
    };
  }
  else if (alive && st.me.vent < 0 && PM().adminConsole && near(me, PM().adminConsole!, USE_DIST)) {
    out.useLabel = t('ab.radar'); out.use = () => togglePanel('map');
  }
  else if (alive && st.me.vent < 0 && PM().vitalsConsole && near(me, PM().vitalsConsole!, USE_DIST)) {
    out.useLabel = t('ab.shipVitals'); out.use = () => { st.shipVitals = !st.shipVitals; };
  }
  if (alive && st.me.vent < 0 && st.bodies.some(b => canReportBody(PM(), me, b, REPORT_DIST))) out.report = st.role?.kind === 'sherlock' ? (performance.now() < st.researchUntil ? undefined : () => net.send({ t: 'ability', action: 'research' })) : () => net.send({ t: 'report' }); // v0.0.8 (1) Sherlock: Research
  // v0.0.7 (1) Mars WC kabini: canli herkes 'Kullan' ile ac/kapa
  if (alive && st.me.vent < 0) { const sl = (PM().stalls ?? []).find(s => near(me, s, s.r)); if (sl) { out.stall = () => net.send({ t: 'stall', id: sl.id }); out.stallClosed = st.stalls.includes(sl.id); if (!out.use) { out.use = out.stall; out.useLabel = out.stallClosed ? t('stall.open') : t('stall.close'); } } }
  // v0.0.6 (3) guvenlik kameralari: Kamera Odasi monitorunun yaninda (duvar arkasi degil); iletisim sabotajinda kapali
  if (st.me.vent < 0 && st.sab.kind !== 'comms' && canUseStation(PM(), me, camConsoleOf(PM()), alive, USE_DIST)) out.cam = () => net.send({ t: 'cam', on: true });
  const kind = st.role?.kind ?? 'hen';
  if (alive && roleDef(kind).ability) {
    out.abilityLeft = Math.max(0, st.abilityAt - performance.now());
    const ready = out.abilityLeft <= 0 && !(st.sab.kind === 'comms' && !imp);
    const nearestFoe = () => {
      const kd = KILL_DIST[st.room!.settings.killDistance]; let best: number | null = null, bd = Infinity;
      for (const [id, o] of st.others) { if (o.g || !o.buf.length || st.role!.teammates.includes(id)) continue; const d = Math.hypot(o.rx - me.x, o.ry - me.y); if (d <= kd && d < bd) { bd = d; best = id; } }
      return best;
    };
    const nearest = () => {
      const kd = KILL_DIST[st.room!.settings.killDistance]; let best: number | null = null, bd = Infinity;
      for (const [id, o] of st.others) { if (o.g || !o.buf.length) continue; const d = Math.hypot(o.rx - me.x, o.ry - me.y); if (d <= kd && d < bd) { bd = d; best = id; } }
      return best;
    };
    if (ready && kind === 'police' && st.me.vent < 0) { const id = nearest(); if (id !== null) out.ability = () => net.send({ t: 'ability', target: id }); }
    else if (ready && kind === 'saboteador' && st.sab.kind) out.ability = () => net.send({ t: 'ability' });
    else if (ready && (kind === 'ghost' || kind === 'ninja') && performance.now() >= st.invisUntil) out.ability = () => net.send({ t: 'ability' });
    else if (ready && kind === 'bomber' && st.me.vent < 0) { const id = nearestFoe(); if (id !== null && !st.bombs.includes(id)) out.ability = () => net.send({ t: 'ability', target: id }); }
    else if (ready && (kind === 'icemaker' || kind === 'derSchalldampfer') && st.me.vent < 0) { const id = nearestFoe(); if (id !== null) out.ability = () => net.send({ t: 'ability', target: id }); }
    else if (ready && kind === 'antiSheriff' && st.me.vent < 0) out.ability = () => net.send({ t: 'ability' });
    else if (ready && (kind === 'psychopath' || kind === 'symbiote') && st.me.vent < 0) { const id = nearest(); if (id !== null) out.ability = () => { net.send({ t: 'ability', target: id }); if (kind === 'symbiote') toast(t('ab.achoo')); }; }
    else if (ready && kind === 'doctor' && (st.vitals || st.battery > 0)) out.ability = () => net.send({ t: 'ability' });
    else if (ready && kind === 'faker' && st.me.vent < 0) out.ability = () => net.send({ t: 'ability' });
    else if (ready && kind === 'cannibal' && st.me.vent < 0 && st.bodies.some(b => canReportBody(PM(), me, b, REPORT_DIST))) out.ability = () => net.send({ t: 'ability' }); // v0.0.6 (2) Eat
    else if (ready && kind === 'witch') out.ability = () => { st.witchPanel = !st.witchPanel; };
    else if (ready && kind === 'ventTech' && (st.me.vent >= 0 || VENTS().some(v => near(me, v, VENT_DIST)))) out.ability = () => { net.send({ t: 'ability' }); sfx('vent_exit'); };
    // v0.0.7 (1) yeni roller
    else if (ready && kind === 'photographer' && st.me.vent < 0 && st.photosLeft > 0) out.ability = takePhoto;
    else if (ready && kind === 'assassin' && st.me.vent < 0) { const id = nearest(); if (id !== null) out.ability = () => net.send({ t: 'ability', target: id }); }
    else if (ready && kind === 'scout' && st.me.vent < 0 && performance.now() >= st.trackUntil) { let best: number | null = null, bd = Infinity; for (const [id, o] of st.others) { if (o.g || !o.buf.length) continue; const d = Math.hypot(o.rx - me.x, o.ry - me.y); if (d <= KILL_DIST[2] && d < bd) { bd = d; best = id; } } if (best !== null) { const id = best; out.ability = () => { net.send({ t: 'ability', target: id }); toast(t('notice.trackOn')); }; } }

    // v0.0.8 (1) son 4 rol
    else if (ready && kind === 'securityGuard' && st.me.vent < 0) out.ability = () => net.send({ t: 'ability', action: 'place' });
    else if (ready && kind === 'custodian' && st.me.vent < 0 && st.ventsLeft > 0) out.ability = () => net.send({ t: 'ability', action: 'vent' });
    else if (kind === 'chameleon' && st.me.vent < 0) {
      if (performance.now() < st.disguiseUntil) out.ability = () => { st.chameleonPanel = false; net.send({ t: 'ability', action: 'revert' }); };
      else if (ready) out.ability = () => { st.chameleonPanel = !st.chameleonPanel; };
    }
    else if (ready && (kind === 'patrickJane' || kind === 'hacker') && st.me.vent < 0) { const id = nearest(); if (id !== null) out.ability = () => net.send({ t: 'ability', target: id, ...(kind === 'hacker' ? { action: 'hack' } : {}) }); }
    else if (ready && (kind === 'sheriff' || kind === 'halfDead' || kind === 'chronos' || kind === 'antiSheriff') && st.me.vent < 0) out.ability = () => net.send({ t: 'ability' });
    else if (kind === 'phantom' && st.me.vent < 0) {
      if (performance.now() < st.invisUntil) out.ability = () => net.send({ t: 'ability', action: 'reveal' });
      else if (ready) out.ability = () => net.send({ t: 'ability', action: 'hide' });
    }
  }
  if (!alive && kind === 'brainrotter' && st.phase === 'playing' && performance.now() >= st.possessUntil) {
    out.abilityLeft = Math.max(0, st.abilityAt - performance.now());
    const id = (() => { let best: number | null = null, bd = Infinity; for (const [oid, o] of st.others) { if (o.g || !o.buf.length) continue; const d = Math.hypot(o.rx - me.x, o.ry - me.y); if (d < bd) { bd = d; best = oid; } } return best; })();
    if (id !== null) out.ability = () => net.send({ t: 'ability', target: id });
    else out.ability = () => net.send({ t: 'ability' });
  }
  if (!alive && kind === 'angel' && st.phase === 'playing') { // Angel: olunce yakindaki yasayana kalkan
    out.abilityLeft = Math.max(0, st.abilityAt - performance.now());
    let best: number | null = null, bd = Infinity;
    for (const [id, o] of st.others) { if (o.g || !o.buf.length) continue; const d = Math.hypot(o.rx - me.x, o.ry - me.y); if (d <= KILL_DIST[2] && d < bd) { bd = d; best = id; } }
    if (best !== null && out.abilityLeft <= 0 && st.sab.kind !== 'comms') { const id = best; out.ability = () => net.send({ t: 'ability', target: id }); }
  }
  if (!alive && kind === 'souler' && st.phase === 'playing') { // v0.0.6: Souler olunce 'Soul' ile yasayan birine gecer (otomatik degil)
    out.soulLeft = Math.max(0, st.soulUntil - performance.now());
    let best: number | null = null, bd = Infinity;
    for (const [id, o] of st.others) { if (o.g || !o.buf.length) continue; const d = Math.hypot(o.rx - me.x, o.ry - me.y); if (d <= SOUL_RANGE && d < bd) { bd = d; best = id; } }
    if (best !== null && out.soulLeft > 0) { const id = best; out.soul = () => net.send({ t: 'soul', target: id }); }
  }
  if (imp && alive) {
    out.killLeft = Math.max(0, st.me.killAt - performance.now());
    const kd = KILL_DIST[st.room!.settings.killDistance];
    let best: number | null = null, bd = Infinity;
    for (const [id, o] of st.others) {
      if (o.g || !o.buf.length || st.role!.teammates.includes(id)) continue;
      const d = Math.hypot(o.rx - me.x, o.ry - me.y);
      if (d <= kd && d < bd) { bd = d; best = id; }
    }
    if (best !== null && out.killLeft <= 0 && st.me.vent < 0 && roleDef(kind).normalKill) { const id = best; out.kill = () => net.send({ t: 'kill', target: id }); }
    if (st.me.vent >= 0) out.vent = () => net.send({ t: 'vent', action: 'exit' });
    else if (ventInRange(VENTS(), me, VENT_DIST)) out.vent = () => net.send({ t: 'vent', action: 'enter' });
  }
  // v0.0.6 (3) Joker (civciv): herkesi oldurebilir (horoz dahil), bekleme normal x3 (sunucu)
  if (!imp && alive && kind === 'joker') {
    out.killLeft = Math.max(0, st.me.killAt - performance.now());
    const kd = KILL_DIST[st.room!.settings.killDistance]; let best: number | null = null, bd = Infinity;
    for (const [id, o] of st.others) { if (o.g || !o.buf.length) continue; const d = Math.hypot(o.rx - me.x, o.ry - me.y); if (d <= kd && d < bd) { bd = d; best = id; } }
    if (best !== null && out.killLeft <= 0 && st.me.vent < 0) { const id = best; out.kill = () => net.send({ t: 'kill', target: id }); }
  }
  // vent rolleri (Engineer, Ventilation Technician, Joker)
  if (!imp && alive && roleDef(kind).vent) {
    if (st.me.vent >= 0) out.vent = () => net.send({ t: 'vent', action: 'exit' });
    else if (ventInRange(VENTS(), me, VENT_DIST)) out.vent = () => net.send({ t: 'vent', action: 'enter' });
  }
  return out;
}

function drawWorldExtras(c: CanvasRenderingContext2D, self: { x: number; y: number }) {
  const t = performance.now() / 1000;
  // v0.0.6 (3) kamera isigi: biri kameralara bakarken butun kameralarin kirmizi isigi yanip soner
  if (!isMars() && st.cam.light && st.sab.kind !== 'comms') for (const cm of camerasOf(PM())) { const a = 0.55 + 0.45 * Math.sin(t * 6); c.fillStyle = `rgba(255,40,40,${a * 0.25})`; c.beginPath(); c.arc(cm.lx, cm.ly, 34, 0, Math.PI * 2); c.fill(); c.fillStyle = `rgba(255,40,40,${a})`; c.beginPath(); c.arc(cm.lx, cm.ly, 12, 0, Math.PI * 2); c.fill(); }
  drawMapVents(c);
  // kendi gorev istasyonlarim parlar
  for (const tk of st.me.tasks) if (!tk.done) {
    const s = stationById(tk.id); if (!s) continue;
    c.strokeStyle = `rgba(255,211,77,${0.5 + 0.4 * Math.sin(t * 4)})`; c.lineWidth = 8;
    for (const q of taskPoints(s, tk.step ?? 0)) { c.beginPath(); c.arc(q.x, q.y, 60, 0, Math.PI * 2); c.stroke(); }
  }
  // kapali kapilar + onarma noktalari
  if (!isMars()) for (const d of st.doorBlocks) { c.fillStyle = '#8a3b2a'; c.fillRect(d.x0, d.y0, d.x1 - d.x0, d.y1 - d.y0); c.strokeStyle = '#ffb36b'; c.lineWidth = 8; c.strokeRect(d.x0, d.y0, d.x1 - d.x0, d.y1 - d.y0); }
  if (st.sab.kind) for (const f of sabFix(PM(), st.sab.kind)) if (!st.sab.fixed.includes(f.id)) {
    c.strokeStyle = `rgba(255,77,77,${0.5 + 0.5 * Math.sin(t * 6)})`; c.lineWidth = 12; c.beginPath(); c.arc(f.x, f.y, 70, 0, Math.PI * 2); c.stroke();
    if (!isMars()) drawSprite(c, 'prop.console', f.x, f.y, { w: 110, tint: '#ff6b6b' }); // Mars: gercek esya (o2 salteri, fiskiye, radar) haritada
  }
  // cesetler (corpses.jpg): oyuncu rengine boyanmis govde; Tavuk/Civciv kemikli, Horoz kemiksiz; etrafta renkli tuyler
  for (const b of st.bodies) {
    const info = st.room!.players.find(p => p.id === b.id); if (!info) continue;
    const hex = COLORS[info.color].hex, kind = b.bone ? 'hen' : 'rooster';
    if (!st.burst.has(b.id)) st.burst.set(b.id, t);
    const age = t - st.burst.get(b.id)!;
    // v0.0.6 (2) Poison Kill: ceset son 2 sn'de yesilimsi eriyerek kaybolur
    const dis = b.dis !== undefined ? b.dis - (performance.now() - st.bodiesAt) : Infinity, fade = Math.max(0, Math.min(1, dis / 2000));
    c.save(); c.globalAlpha = fade;
    drawFeathers(c, b.x, b.y, hex, b.id, age, true);
    drawCorpse(c, b.x, b.y + 30, hex, 1, kind === 'hen');
    drawFeathers(c, b.x, b.y, hex, b.id, age, false);
    if (b.dis !== undefined) { c.globalAlpha = 0.35 + 0.25 * Math.sin(t * 5); c.fillStyle = '#7dff6b'; c.beginPath(); c.ellipse(b.x, b.y + 30, 90, 38, 0, 0, Math.PI * 2); c.fill(); }
    c.restore();
  }
  drawMadeVents(c); // v0.0.8 (1) Custodian ventleri
  // ventteyken bagli ventlere oklar
  if (st.me.vent >= 0 && !isMars()) { // Mars: kapsul secici HUD listesi (drawTeleportPicker)
    const V = VENTS(), v = V[st.me.vent];
    if (v) for (const l of v.links) {
      const to = V[l], a = Math.atan2(to.y - v.y, to.x - v.x), x = v.x + Math.cos(a) * 220, y = v.y + Math.sin(a) * 220;
      c.fillStyle = st.role?.role === 'rooster' ? '#ff4d4dcc' : '#3d7dffcc'; c.beginPath(); c.arc(x, y, 60, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#fff'; c.lineWidth = 10; c.beginPath(); c.moveTo(x - Math.cos(a) * 25 - Math.sin(a) * 20, y - Math.sin(a) * 25 + Math.cos(a) * 20);
      c.lineTo(x + Math.cos(a) * 25, y + Math.sin(a) * 25); c.lineTo(x - Math.cos(a) * 25 + Math.sin(a) * 20, y - Math.sin(a) * 25 - Math.cos(a) * 20); c.stroke();
      const sc = worldToScreen(x, y), r = 60 * cam.z;
      hits.push({ x: sc.x - r, y: sc.y - r, w: r * 2, h: r * 2, act: () => net.send({ t: 'vent', action: 'move', to: l }) });
    }
  }
  void self;
}

// ---------- v0.0.7 (1) 4. Buyuk Guncelleme: Mars cizimi, isinlanma, yeni rol HUD'u ----------
let pendingPhoto: string | null = null, flashAt = 0;
/** esya sprite'i: durumlu esyalar (o2 salteri, radar, gorsel gorevler) oyun durumuna gore */
function propSprite(q: { s: string; id?: string; states?: Record<string, string> }): string {
  if (!q.states || !q.id) return q.s;
  const S = q.states;
  if (S.pulled && st.sab.kind === 'o2') { const fid = Object.entries(MARS_FIX_PROP).find(([, pid]) => pid === q.id)?.[0]; return fid && st.sab.fixed.includes(fid) ? S.pulled : S.idle ?? q.s; }
  if (S.broken) return st.sab.kind === 'comms' ? S.broken : S.ok ?? q.s;
  if (S.active) { const on = st.vtasks.some(id => stationById(id)?.prop === q.id); return on ? S.active : S.idle ?? q.s; }
  return S.idle ?? S.ok ?? S.closed ?? q.s;
}
type PropLike = MapDef['props'][number];
/** y-sirali dunya esyalari: Ciftlik props; Mars ysort esyalari + kapilar (acik/kapali) + WC kabinleri */
function worldProps(map: MapDef): PropLike[] {
  if (map.id !== 'mars') return map.props;
  const out: PropLike[] = map.props.filter(q => q.layer !== 'floor' && q.layer !== 'overhead');
  for (const d of map.doorSprites ?? []) out.push({ s: st.sab.doors.includes(d.group) ? d.closed : d.open, x: d.draw.x, y: d.draw.y, w: d.draw.w, h: d.draw.h, sortY: d.sortY, layer: 'ysort', id: d.id });
  for (const s of map.stalls ?? []) out.push({ s: st.stalls.includes(s.id) ? s.closed : s.open, x: s.draw.x, y: s.draw.y, w: s.draw.w, h: s.draw.h, sortY: s.sortY, layer: 'ysort', id: s.id });
  return out;
}
/** Mars tavan kameralari: biri izlerken kirmizi isik */
function drawCamLights(c: CanvasRenderingContext2D) {
  if (!st.cam.light || st.sab.kind === 'comms') return;
  const a = 0.55 + 0.45 * Math.sin(performance.now() / 1000 * 6);
  for (const cm of camerasOf(PM())) { c.fillStyle = `rgba(255,40,40,${a * 0.25})`; c.beginPath(); c.arc(cm.lx, cm.ly, 30, 0, Math.PI * 2); c.fill(); c.fillStyle = `rgba(255,40,40,${a})`; c.beginPath(); c.arc(cm.lx, cm.ly, 10, 0, Math.PI * 2); c.fill(); }
}
/** isinlanma kapsulunun cizim merkezi (animasyon anchor'u oraya oturur) */
function podDraw(i: number): { x: number; y: number } | null {
  const v = VENTS()[i]; if (!v) return null;
  if (i >= PM().vents.length) return { x: v.x, y: v.y }; // v0.0.9 (2) Custodian kapsulu kendi noktasinda oynar
  let best: { x: number; y: number } | null = null, bd = 400;
  for (const q of PM().props) if (q.s.endsWith('teleport_pod')) { const d = Math.hypot(q.x - v.x, q.y - v.y); if (d < bd) { bd = d; best = q; } }
  return best ? { x: best.x, y: best.y } : { x: v.x, y: v.y };
}
/** kendi vent/isinlanma degisimi -> animasyon (Ciftlik: vent kapagi 8 kare @16 fps; Mars: kalkis ileri, varis geri) */
function ventFx(prev: number, next: number) {
  if (st.map === 'lobby') return;
  const V = VENTS();
  if (!isMars()) { if (prev < 0 && V[next]) playAnim('vent', 'enter', V[next].x, V[next].y, true); else if (next < 0 && V[prev]) playAnim('vent', 'exit', V[prev].x, V[prev].y, true); return; }
  if (prev < 0) { const p = podDraw(next); if (p) playAnim('tp', 'enter', p.x, p.y, true); }
  else if (next >= 0) { const p = podDraw(prev); if (p) playAnim('tp', 'enter', p.x, p.y, false); }
  else { const p = podDraw(prev); if (p) playAnim('tp', 'exit', p.x, p.y, true); }
}
/** Photographer 'Take Photo': oyun alaninin ortasindan (HUD'suz) kucuk goruntu */
function takePhoto() {
  const d = capturePhoto(cv, { x: 0.2, y: 0.14, w: 0.56, h: 0.55 });
  if (!d) { toast(t('photo.fail')); return; }
  pendingPhoto = d; net.send({ t: 'photo', data: d });
}
function teleportButton(c: CanvasRenderingContext2D, side: 'hen' | 'rooster' | 'chick', a: ReturnType<typeof actions>) {
  // v0.0.7 (2) Muammer: ikon 'icon.teleport.<taraf>' (btn-teleport-<taraf>.png) + drawButton sablonu (Use/Report ile ayni); renk teleport-buttons.json'dan
  const B = UI.vent, accent = TELEPORT_BTN.buttons[side].accent;
  button(c, B, `teleport.${side}`, st.me.vent >= 0 ? t('tp.exit') : t('tp.btn'), !!a.vent, a.vent ?? null, accent);
}
/** Mars: kapsuldeyken hedef kapsul listesi (12 kapsulun hepsi birbirine bagli); secince isinlan + cik */
function drawTeleportPicker(c: CanvasRenderingContext2D) {
  const V = VENTS(), cur = V[st.me.vent]; if (!cur) return;
  const P = R(0.30, 0.17, 0.40, 0.56);
  c.fillStyle = '#0a1426ee'; rr(c, P.x, P.y, P.w, P.h, 22); c.fill(); c.strokeStyle = '#7de3ff'; c.lineWidth = 4; c.stroke();
  hits.push({ ...P, act: () => {} });
  text(c, t('tp.pick'), P.x + P.w / 2, P.y + 40, 30, '#bff3ff', 'center', 900);
  cur.links.forEach((l, i) => {
    const v = V[l], col = i % 2, row = Math.floor(i / 2), B = { x: P.x + 24 + col * (P.w - 48) / 2, y: P.y + 74 + row * (P.h - 96) / 6, w: (P.w - 48) / 2 - 12, h: (P.h - 96) / 6 - 10 };
    const rm = PM().rooms.find(r => r.name === v.room), name = (getLang() === 'en' ? rm?.labelEn : undefined) ?? v.room ?? '';
    c.fillStyle = '#16324f'; rr(c, B.x, B.y, B.w, B.h, 12); c.fill();
    text(c, `⬢ ${name || t('tp.corridor')} #${l + 1}`, B.x + B.w / 2, B.y + B.h / 2, 22, '#e6fbff', 'center', 800);
    hits.push({ ...B, act: () => { net.send({ t: 'vent', action: 'move', to: l }); net.send({ t: 'vent', action: 'exit' }); } });
  });
}
/** yeni rollerin bilgi paneli: Assassin hedefi, Scout takibi, Photographer flasi */
function drawRoleHud(c: CanvasRenderingContext2D) {
  const kind = st.role?.kind; if (!kind || !st.me.alive) return;
  if (kind === 'assassin') {
    const P = R(0.010, 0.405, 0.200, 0.085), tg = st.room?.players.find(p => p.id === st.atarget);
    c.fillStyle = '#2a0b0bcc'; rr(c, P.x, P.y, P.w, P.h, 12); c.fill();
    text(c, `🎯 ${t('ab.target')}: ${tg?.name ?? '—'}`, P.x + 14, P.y + 26, 22, tg ? COLORS[tg.color].hex : '#fff', 'left', 900);
    text(c, st.roundKillUsed ? t('ab.roundUsed') : t('ab.roundReady'), P.x + 14, P.y + 62, 18, st.roundKillUsed ? '#ff8f8f' : '#bfe8bf', 'left', 700);
  } else if (kind === 'scout' && performance.now() < st.trackUntil) {
    const P = R(0.010, 0.350, 0.200, 0.050), tg = st.room?.players.find(p => p.id === st.tracking);
    c.fillStyle = '#0b1a2acc'; rr(c, P.x, P.y, P.w, P.h, 12); c.fill();
    text(c, `📡 ${tg?.name ?? '?'} · ${Math.ceil((st.trackUntil - performance.now()) / 1000)} sn`, P.x + 14, P.y + P.h / 2, 22, '#9fd8ff', 'left', 800);
  }
  roleHudV008(c, kind);
  const fl = performance.now() - flashAt; if (fl < 260) { c.fillStyle = `rgba(255,255,255,${0.8 * (1 - fl / 260)})`; c.fillRect(0, 0, W, H); }
}

function drawCopsHud(c: CanvasRenderingContext2D, room: RoomMsg) {
  const left = Math.max(0, st.copsUntil - performance.now());
  const mm = Math.floor(left / 60000), ss = Math.floor((left % 60000) / 1000);
  const T = UI.taskBar;
  c.fillStyle = '#0b0f1acc'; rr(c, T.x, T.y, T.w, T.h, 10); c.fill();
  text(c, `${t('cops.time')}: ${mm}:${String(ss).padStart(2, '0')}`, T.x + 18, T.y + T.h / 2, 24, '#fff', 'left', 800);
  const L = UI.taskList;
  c.fillStyle = '#0b0f1a88'; rr(c, L.x, L.y, L.w, L.h, 12); c.fill();
  const mine = st.role?.kind === 'hirsiz' ? 'hirsiz' : 'polis';
  text(c, t(mine === 'polis' ? 'side.polis' : 'side.hirsiz'), L.x + 16, L.y + 28, 25, mine === 'polis' ? '#7aa2ff' : '#ff6b6b', 'left', 800);
  if (spriteDef(mine === 'polis' ? 'roleicon.polis' : 'roleicon.hirsiz')) drawSprite(c, mine === 'polis' ? 'roleicon.polis' : 'roleicon.hirsiz', L.x + L.w - 36, L.y + 36, { w: 56, h: 56 });
  const jailedN = room.players.filter(p => p.team === 'hirsiz' && p.jailed).length;
  const freeN = room.players.filter(p => p.team === 'hirsiz' && !p.jailed).length;
  text(c, `${t('cops.free')}: ${freeN}  ${t('cops.jailed')}: ${jailedN}`, L.x + 16, L.y + 64, 20, '#e8eef7', 'left', 700);
  if (st.jailed) text(c, t('cops.youJailed'), L.x + 16, L.y + 94, 20, '#ffb3b3', 'left', 800);
  button(c, UI.gear, 'gear', '', true, () => togglePanel('settings'));
  button(c, UI.mapBtn, 'map', '', true, () => togglePanel('map'));
  drawMinimap(c, UI.minimap);
  button(c, R(0.912, 0.015, 0.035, 0.062), 'chat', st.unread ? String(st.unread) : '', true, () => togglePanel('chat'));
  const me = st.pred, kd = ARREST_DIST;
  if (mine === 'polis' && !st.jailed) {
    let best: number | null = null, bd = Infinity;
    for (const [id, o] of st.others) { const info = room.players.find(p => p.id === id); if (!info || info.team !== 'hirsiz' || info.jailed || o.g) continue; const d = Math.hypot(o.rx - me.x, o.ry - me.y); if (d <= kd && d < bd) { bd = d; best = id; } }
    const ready = performance.now() >= st.me.killAt, id = best;
    button(c, UI.kill, 'tutukla', t('cops.arrest'), !!id && ready, id && ready ? () => net.send({ t: 'arrest', target: id }) : null, '#7aa2ff');
  }
  if (mine === 'hirsiz' && !st.jailed) {
    const jailedCount = room.players.filter(p => p.team === 'hirsiz' && p.jailed).length;
    const ok = canRescue({ id: st.you, kind: 'hirsiz', jailed: false, x: me.x, y: me.y, alive: true }, jailedCount) && performance.now() >= st.me.killAt;
    button(c, UI.use, 'kurtar', t('cops.rescue'), ok, ok ? () => net.send({ t: 'rescue' }) : null, '#ff6b6b');
  }
  button(c, UI.report, 'report', t('mod.report'), true, () => openReport());
}

function openReport() {
  const others = st.room?.players.filter(p => p.id !== st.you) ?? [];
  if (!others.length) return;
  const name = prompt(t('mod.reportWho'), others[0].name); if (!name) return;
  const tgt = others.find(p => p.name === name) ?? others[0];
  const cat = prompt(t('mod.reportCat'), 'other') || 'other';
  const reason = prompt(t('mod.reportReason'), '') || '';
  if (reason.trim()) net.send({ t: 'reportPlayer', target: tgt.id, cat, reason });
}

function drawGameHud(c: CanvasRenderingContext2D, room: RoomMsg, imp: boolean) {
  if (copsOn()) { drawCopsHud(c, room); return; }
  const T = UI.taskBar;
  c.fillStyle = '#0b0f1acc'; rr(c, T.x, T.y, T.w, T.h, 10); c.fill();
  c.fillStyle = '#2b3446'; rr(c, T.x + 6, T.y + 6, T.w - 12, T.h - 12, 7); c.fill();
  if (st.taskbar > 0) { c.fillStyle = '#3bd16f'; rr(c, T.x + 6, T.y + 6, (T.w - 12) * st.taskbar, T.h - 12, 7); c.fill(); }
  text(c, room.settings.taskBarUpdates === 2 ? 'TOPLAM GÖREV (gizli)' : 'TOPLAM GÖREV', T.x + 18, T.y + T.h / 2, 24, '#fff', 'left', 800);
  const L = UI.taskList;
  c.fillStyle = '#0b0f1a88'; rr(c, L.x, L.y, L.w, L.h, 12); c.fill();
  text(c, imp ? 'Sabote et, öldür.' : (st.me.alive ? 'Görevler' : 'Görevler (hayalet)'), L.x + 16, L.y + 28, 25, imp ? '#ff6b6b' : '#fff', 'left', 800);
  if (tasksHidden()) text(c, '📡 İletişim kesildi: görevler görünmüyor', L.x + 16, L.y + 64, 20, '#ff8f8f', 'left', 700);
  else st.me.tasks.forEach((tk, i) => {
    const s = stationById(tk.id)!, rm = roomAt(PM(), s.x, s.y), steps = s.steps ? ` (${Math.min((tk.step ?? 0) + 1, s.steps.length)}/${s.steps.length})` : '';
    text(c, `${(getLang() === 'en' ? rm?.labelEn : undefined) ?? rm?.label ?? s.room ?? ''}: ${t(s.name)}${steps}${imp ? ' (sahte)' : ''}`, L.x + 16, L.y + 64 + i * 30, 20, tk.done ? '#3bd16f' : '#e8eef7', 'left', 600);
  });
  button(c, UI.gear, 'gear', '', true, () => togglePanel('settings'));
  button(c, UI.mapBtn, 'map', '', true, () => togglePanel('map'));
  drawMinimap(c, UI.minimap); // v0.0.6: sag ustte, ayar dislisinin solunda
  adminButton(c, UI.adminBtn);
  const chatOk = !st.me.alive || copsOn();
  if (chatOk) button(c, R(0.912, 0.015, 0.035, 0.062), 'chat', st.unread ? String(st.unread) : '', true, () => togglePanel('chat'));
  const a = actions();
  if (st.me.alive && st.role?.kind === 'sherlock') button(c, UI.report, 'role.sherlock', performance.now() < st.researchUntil ? String(Math.ceil((st.researchUntil - performance.now()) / 1000)) : t('ab.research'), !!a.report, a.report ?? null, '#7dd3ff'); // v0.0.8 (1)
  else if (st.me.alive) button(c, UI.report, 'report', 'Bildir', !!a.report, a.report ?? null);
  if (a.cam) button(c, hudRect('ability3'), 'use', t('cam.btn'), true, a.cam, '#7dd3ff');
  if (imp && st.me.alive) {
    if (a.use) button(c, UI.use, 'use', a.useLabel ?? 'Kullan', true, a.use);
    else button(c, UI.use, 'sabotage', 'Sabotaj', true, () => { st.sabPanel = !st.sabPanel; st.docPanel = false; }, '#ff6b6b');
    if (roleDef(st.role!.kind).normalKill) button(c, UI.kill, 'kill', a.killLeft > 0 ? String(Math.ceil(a.killLeft / 1000)) : 'Öldür', !!a.kill, a.kill ?? null, '#ff6b6b');
    else if (st.role!.kind !== 'poisoner' && st.role!.kind !== 'arsonist') abilityButton(c, a); // Poisoner/Arsonist: kendi dugmeleri (roosterExtras); Arsonist'in normal kill'i YOK
    roosterExtras(c, a);
    if (isMars()) teleportButton(c, 'rooster', a); else button(c, UI.vent, 'vent', st.me.vent >= 0 ? 'Çık' : 'Vent', !!a.vent, a.vent ?? null, '#ff6b6b');
  } else {
    button(c, UI.use, 'use', a.useLabel ?? 'Kullan', !!a.use, a.use ?? null);
    if (st.me.alive && !isGhostAbility(st.role?.kind ?? '')) abilityButton(c, a); // v0.0.6: Angel/Souler dugmesi sadece olunce
    if (st.me.alive && st.role?.kind === 'securityGuard') guardViewButton(c); // v0.0.8 (1)
    if (st.me.alive && st.role?.role === 'chick') chickExtras(c);
    if (st.me.alive && st.role?.kind === 'phantom') phantomRevealButton(c);
    if (st.me.alive && (st.role?.kind === 'patrickJane' || st.role?.kind === 'sheriff' || st.role?.kind === 'halfDead' || st.role?.kind === 'phantom')) henRoleButtons(c, a);
    if (st.me.alive && st.role?.kind === 'joker') button(c, UI.kill, 'kill', a.killLeft > 0 ? String(Math.ceil(a.killLeft / 1000)) : 'Öldür', !!a.kill, a.kill ?? null, '#ffd23a'); // v0.0.6 (3) Joker
    // v0.0.6 (2) Hata 2: Ventilation Technician / Engineer vent dugmesi MAVI (tavuk rengi); horozunki kirmizi kalir
    if (st.me.alive && st.role && roleDef(st.role.kind).vent && isMars()) teleportButton(c, st.role.role === 'chick' ? 'chick' : 'hen', a);
    else if (st.me.alive && st.role && roleDef(st.role.kind).vent) button(c, UI.vent, st.me.vent >= 0 ? (st.role.kind === 'engineer' ? 'toggle.engineer-exit-vent' : 'toggle.venttech-exit-vent') : 'vent.hen', st.me.vent >= 0 ? 'Çık' : 'Vent', !!a.vent, a.vent ?? null, '#7dd3ff');
  }
  if (!st.me.alive && st.role?.kind === 'angel') abilityButton(c, a);
  if (!st.me.alive && st.role?.kind === 'souler' && a.soulLeft > 0) button(c, UI.kill, 'soul', t('soul.btn', { s: Math.ceil(a.soulLeft / 1000) }), !!a.soul, a.soul ?? null, '#b388ff'); // v0.0.6 (2) N2: kendi ikonu (bicak degil)
  if (!st.me.alive && st.role?.kind === 'brainrotter') abilityButton(c, a);
  if (st.vitals) drawVitals(c);
  if (st.shipVitals) drawShipVitals(c);
  if (imp && !st.me.alive) button(c, UI.use, 'sabotage', 'Sabotaj', true, () => { st.sabPanel = !st.sabPanel; }, '#ff6b6b');
  if (st.sab.kind) drawSabBanner(c);
  if (st.me.alive && performance.now() < st.hackUntil) { c.fillStyle = 'rgba(20,180,40,0.45)'; c.fillRect(0, 0, W, H); text(c, t('ab.hacked'), W / 2, H * 0.12, 36, '#d8ffd0', 'center', 900); }
  if (st.me.alive && performance.now() < st.freezeUntil) { c.fillStyle = 'rgba(120,200,255,0.22)'; c.fillRect(0, 0, W, H); }
  if (st.me.alive && performance.now() < st.burnUntil) { // v0.0.6 (3) Arsonist: yaniyorsun -> 7,5 sn icinde toplanti / rapor
    const left = (st.burnUntil - performance.now()) / 1000;
    c.fillStyle = `rgba(255,80,0,${0.12 + 0.10 * Math.sin(performance.now() / 90)})`; c.fillRect(0, 0, W, H);
    const B = R(0.25, 0.255, 0.50, 0.065); c.fillStyle = '#8a2a00ee'; rr(c, B.x, B.y, B.w, B.h, 16); c.fill();
    text(c, t('ab.burning', { s: left.toFixed(1) }), W / 2, B.y + B.h / 2, 30, '#fff', 'center', 900);
  }
  if (st.sabPanel && imp) drawSabPanel(c);
  if (st.chameleonPanel && st.me.alive && st.role?.kind === 'chameleon') drawChameleonPanel(c, room);
  if (isMars() && st.me.vent >= 0 && st.me.alive) drawTeleportPicker(c);
  drawRoleHud(c);
}

/** Sabotaj bandi: kritikse kirmizi yanip soner + geri sayim; onarma noktalarina oklar. */
function drawSabBanner(c: CanvasRenderingContext2D) {
  const k = st.sab.kind!, crit = sabCrit(PM(), k) > 0, left = Math.max(0, (st.sab.until - performance.now()) / 1000);
  if (crit) { c.fillStyle = `rgba(255,0,0,${0.10 + 0.10 * Math.sin(performance.now() / 150)})`; c.fillRect(0, 0, W, H); }
  const B = R(0.27, 0.185, 0.46, 0.06);
  c.fillStyle = crit ? '#8a0a14dd' : '#3a2a0add'; rr(c, B.x, B.y, B.w, B.h, 16); c.fill();
  const n = sabFix(PM(), k).length, done = st.sab.fixed.length;
  text(c, sabBanner(st.map, k) + (crit ? ` (${done}/${n})  ${left.toFixed(0)} sn` : ''), W / 2, B.y + B.h / 2, 28, '#fff', 'center', 800);
  if (!st.me.alive) return;
  const me = st.pred;
  for (const f of sabFix(PM(), k)) if (!st.sab.fixed.includes(f.id) && !near(me, f, FIX_DIST * 2)) {
    const ang = Math.atan2(f.y - me.y, f.x - me.x), cx = W / 2 + Math.cos(ang) * H * 0.38, cy = H / 2 + Math.sin(ang) * H * 0.38;
    c.save(); c.translate(cx, cy); c.rotate(ang); c.fillStyle = '#ffb34d'; c.beginPath(); c.moveTo(40, 0); c.lineTo(-22, -26); c.lineTo(-10, 0); c.lineTo(-22, 26); c.closePath(); c.fill(); c.restore();
  }
}
/** Horoz sabotaj menusu (sistemler + kapilar). */
function drawSabPanel(c: CanvasRenderingContext2D) {
  const P = R(0.25, 0.25, 0.50, 0.50);
  c.fillStyle = '#1a0b12ee'; rr(c, P.x, P.y, P.w, P.h, 22); c.fill(); c.strokeStyle = '#ff6b6b'; c.lineWidth = 4; c.stroke();
  hits.push({ ...P, act: () => {} });
  const cd = Math.max(0, st.sab.readyAt - performance.now());
  text(c, cd > 0 || st.sab.kind ? `Sabotaj ${st.sab.kind ? 'sürüyor' : Math.ceil(cd / 1000) + ' sn sonra hazır'}` : 'Sabote et', P.x + P.w / 2, P.y + 44, 32, '#ffb3b3', 'center', 800);
  // v0.0.7 (1) kapi kurallari: kapali sabotaj kapisi varken sabotaj yok; sabotaj surerken kapi yok; birden fazla grup ayni anda kapanabilir
  const doorsClosed = st.sab.doors.length > 0;
  if (doorsClosed && !st.sab.kind) text(c, t('sab.doorsBlock'), P.x + P.w / 2, P.y + 72, 20, '#ffb3b3', 'center', 700);
  sabKinds(PM()).forEach((k, i) => {
    const B = { x: P.x + 24 + i * (P.w - 48) / 4, y: P.y + 86, w: (P.w - 48) / 4 - 14, h: H * 0.09 };
    const ok = !st.sab.kind && cd <= 0 && !doorsClosed;
    c.fillStyle = ok ? '#5a1620' : '#2b1820'; rr(c, B.x, B.y, B.w, B.h, 14); c.fill();
    text(c, sabLabel(st.map, k), B.x + B.w / 2, B.y + B.h / 2, 28, ok ? '#fff' : '#8a7a80', 'center', 800);
    if (ok) hits.push({ ...B, act: () => { net.send({ t: 'sabotage', kind: k }); st.sabPanel = false; } });
  });
  text(c, st.sab.kind ? t('sab.doorsDuringSab') : 'Kapılar (10 sn)', P.x + 24, P.y + 80 + H * 0.09 + 40, 26, '#ffb3b3', 'left', 800);
  doorRooms(PM()).forEach((r, i) => {
    const rm = PM().rooms.find(x => x.name === r), label = (getLang() === 'en' ? rm?.labelEn : undefined) ?? rm?.label ?? r, cdLeft = Math.max(0, (st.doorCd[r] ?? 0) - performance.now(), st.doorsAt - performance.now());
    const closed = st.sab.doors.includes(r) || !!st.sab.kind || cdLeft > 0;
    const B = { x: P.x + 24 + (i % 4) * (P.w - 48) / 4, y: P.y + 80 + H * 0.09 + 64 + Math.floor(i / 4) * H * 0.075, w: (P.w - 48) / 4 - 14, h: H * 0.06 };
    c.fillStyle = closed ? '#2b1820' : '#4a2a20'; rr(c, B.x, B.y, B.w, B.h, 12); c.fill();
    text(c, (st.sab.doors.includes(r) ? '🔒 ' : cdLeft > 0 && !st.sab.kind ? `⏳${Math.ceil(cdLeft / 1000)} ` : '🚪 ') + label, B.x + B.w / 2, B.y + B.h / 2, 22, closed ? '#8a7a80' : '#fff', 'center', 700);
    if (!closed) hits.push({ ...B, act: () => net.send({ t: 'sabotage', kind: 'door', room: r }) });
  });
  const X = { x: P.x + P.w - 60, y: P.y + 12, w: 48, h: 48 };
  text(c, '✕', X.x + 24, X.y + 24, 36, '#fff', 'center', 900); hits.push({ ...X, act: () => { st.sabPanel = false; } });
}

/** Horoz rol ek dugmeleri: Ghost/Ninja gorunmezlik, Ninja atilma + coklu kill, Gravedigger Yok Et/Tasi, Bomber Explosion + bombali listesi */
function roosterExtras(c: CanvasRenderingContext2D, a: ReturnType<typeof actions>) {
  const kind = st.role!.kind, X1 = hudRect('ability'), X2 = hudRect('ability2'), X3 = hudRect('ability3');
  if (kind === 'chameleon' || kind === 'custodian') { roosterButtonV008(c, a, X1); return; } // v0.0.8 (1)
  if (kind === 'ghost') {
    const inv = Math.max(0, st.invisUntil - performance.now());
    button(c, X1, `role.${kind}`, inv > 0 ? `${Math.ceil(inv / 1000)}` : a.abilityLeft > 0 ? String(Math.ceil(a.abilityLeft / 1000)) : t('ab.invis'), !!a.ability, a.ability ?? null, '#ff6b6b');
  } else if (kind === 'ninja') { // v0.0.7 (2) Ninja: X1 Gorunmez, X2 Ileri atilma (cd 3 sn), X3 Coklu kill (kendi beklemesi, 2x kill; normal kill'in geri sayimi Oldur dugmesinde)
    const inv = Math.max(0, st.invisUntil - performance.now()), vented = st.me.vent >= 0;
    button(c, X1, 'role.ninja', inv > 0 ? `${Math.ceil(inv / 1000)}` : a.abilityLeft > 0 ? String(Math.ceil(a.abilityLeft / 1000)) : t('ab.invis'), !!a.ability, a.ability ?? null, '#ff6b6b');
    const dl = Math.max(0, st.ability2At - performance.now()), dok = dl <= 0 && !vented;
    button(c, X2, 'role.ninja.2', dl > 0 ? String(Math.ceil(dl / 1000)) : t('ab.dash'), dok, dok ? () => net.send({ t: 'ability', action: 'dash' }) : null, '#ff6b6b');
    const me = st.pred, kd = KILL_DIST[st.room!.settings.killDistance], kl = Math.max(0, st.multiAt - performance.now());
    const nearFoe = [...st.others].some(([id, o]) => !o.g && o.buf.length && !st.role!.teammates.includes(id) && Math.hypot(o.rx - me.x, o.ry - me.y) <= kd);
    const mok = kl <= 0 && nearFoe && !vented;
    button(c, X3, 'role.ninja.3', kl > 0 ? String(Math.ceil(kl / 1000)) : t('ab.multiKill'), mok, mok ? () => net.send({ t: 'ability', action: 'multi' }) : null, '#ff6b6b');
  } else if (kind === 'gravedigger') {
    const me = st.pred, nearBody = st.me.vent < 0 && st.bodies.some(b => near(me, b, REPORT_DIST)), ready = performance.now() >= st.me.killAt;
    const carrying = st.carry >= 0;
    button(c, X1, 'role.gravedigger', t('ab.destroy'), ready && nearBody && !carrying, () => net.send({ t: 'ability', action: 'destroy' }), '#ff6b6b');
    button(c, X2, 'role.gravedigger', carrying ? t('ab.drop') : t('ab.carry'), carrying || (ready && nearBody), () => net.send({ t: 'ability', action: carrying ? 'drop' : 'carry' }), '#ff6b6b');
  } else if (kind === 'poisoner') { // v0.0.6 (2): UI.kill = Poison Kill (aninda, ceset erir), X1 = Timed Kill (gecikmeli, ceset kalir)
    const me = st.pred, kd = KILL_DIST[st.room!.settings.killDistance], left = Math.max(0, st.me.killAt - performance.now());
    let best: number | null = null, bd = Infinity;
    for (const [id, o] of st.others) { if (o.g || !o.buf.length || st.role!.teammates.includes(id) || st.poisoned.includes(id)) continue; const d = Math.hypot(o.rx - me.x, o.ry - me.y); if (d <= kd && d < bd) { bd = d; best = id; } }
    const ok = left <= 0 && best !== null && st.me.vent < 0, id = best, cdl = left > 0 ? String(Math.ceil(left / 1000)) : '';
    button(c, UI.kill, 'role.poisoner', cdl || t('ab.poisonKill'), ok, ok ? () => net.send({ t: 'ability', target: id!, action: 'poison' }) : null, '#ff6b6b');
    button(c, X1, 'role.poisoner.2', cdl || t('ab.timedKill'), ok, ok ? () => net.send({ t: 'ability', target: id!, action: 'timed' }) : null, '#ff6b6b');
    if (st.poisoned.length) { // yalniz Poisoner gorur
      const P = R(0.010, 0.350, 0.180, 0.040 + st.poisoned.length * 0.035);
      c.fillStyle = '#0f1a0bcc'; rr(c, P.x, P.y, P.w, P.h, 12); c.fill();
      text(c, t('ab.poisoned'), P.x + 14, P.y + 22, 20, '#9dff8a', 'left', 800);
      st.poisoned.forEach((pid, i) => { const pl = st.room!.players.find(p => p.id === pid); text(c, '☠ ' + (pl?.name ?? '?'), P.x + 14, P.y + 52 + i * 0.035 * H, 20, pl ? COLORS[pl.color].hex : '#fff', 'left', 800); });
    }
  } else if (kind === 'arsonist') { // v0.0.6 (3): X1 = Place (gizli kibrit, 15 sn), X2 = Fire (kibritlileri yak, 30 sn)
    const me = st.pred, kd = KILL_DIST[st.room!.settings.killDistance];
    let best: number | null = null, bd = Infinity;
    for (const [id, o] of st.others) { if (o.g || !o.buf.length || st.role!.teammates.includes(id) || st.matched.includes(id)) continue; const d = Math.hypot(o.rx - me.x, o.ry - me.y); if (d <= kd && d < bd) { bd = d; best = id; } }
    const pl = Math.max(0, st.abilityAt - performance.now()), fl = Math.max(0, st.ability2At - performance.now());
    const okP = pl <= 0 && best !== null && st.me.vent < 0 && st.matchesLeft > 0, id = best, okF = fl <= 0 && st.matched.length > 0;
    button(c, X1, 'role.arsonist', pl > 0 ? String(Math.ceil(pl / 1000)) : `${t('ab.place')} (${st.matchesLeft})`, okP, okP ? () => net.send({ t: 'ability', target: id!, action: 'place' }) : null, '#ff6b6b');
    button(c, X2, 'role.arsonist.2', fl > 0 ? String(Math.ceil(fl / 1000)) : `${t('ab.fire')} (${st.matched.length})`, okF, okF ? () => net.send({ t: 'ability', action: 'fire' }) : null, '#ff9a3a');
    if (st.matched.length) { // yalniz Arsonist gorur
      const P = R(0.010, 0.350, 0.180, 0.040 + st.matched.length * 0.035);
      c.fillStyle = '#2a1205cc'; rr(c, P.x, P.y, P.w, P.h, 12); c.fill();
      text(c, t('ab.matched'), P.x + 14, P.y + 22, 20, '#ffb36b', 'left', 800);
      st.matched.forEach((pid, i) => { const q = st.room!.players.find(p => p.id === pid); text(c, '🔥 ' + (q?.name ?? '?'), P.x + 14, P.y + 52 + i * 0.035 * H, 20, q ? COLORS[q.color].hex : '#fff', 'left', 800); });
    }
  } else if (kind === 'witch') {
    button(c, X1, 'role.witch', a.abilityLeft > 0 ? String(Math.ceil(a.abilityLeft / 1000)) : t('ab.witch'), !!a.ability, a.ability ?? null, '#ff6b6b');
    if (st.witchPanel && a.abilityLeft <= 0) drawWitchPanel(c);
  } else if (kind === 'icemaker' || kind === 'derSchalldampfer' || kind === 'antiSheriff') {
    const lab = kind === 'icemaker' ? t('ab.freeze') : kind === 'derSchalldampfer' ? t('ab.silence') : t('ab.gamaRay');
    button(c, X1, `role.${kind}`, a.abilityLeft > 0 ? String(Math.ceil(a.abilityLeft / 1000)) : lab, !!a.ability, a.ability ?? null, '#ff6b6b');
  } else if (kind === 'bomber') {
    button(c, X1, 'role.bomber', `${t('ab.explode')} (${st.bombs.length})`, st.bombs.length > 0, () => net.send({ t: 'ability', action: 'explode' }), '#ff6b6b');
    if (st.bombs.length) { // bombali oyuncular paneli
      const P = R(0.010, 0.350, 0.180, 0.040 + st.bombs.length * 0.035);
      c.fillStyle = '#1a0b12cc'; rr(c, P.x, P.y, P.w, P.h, 12); c.fill();
      text(c, t('ab.bombed'), P.x + 14, P.y + 22, 20, '#ffb3b3', 'left', 800);
      st.bombs.forEach((id, i) => { const pl = st.room!.players.find(p => p.id === id); text(c, pl?.name ?? '?', P.x + 14, P.y + 52 + i * 0.035 * H, 20, pl ? COLORS[pl.color].hex : '#fff', 'left', 800); });
    }
  }
}
/** v0.0.6 (2) Witch paneli (Scientist benzeri, uzaktan): yasayan herkes; tavuk/civciv: Korluk / Yavaslik, horoz arkadasi: Gorus+.
 *  Kendine ve baska Witch'e gorus verilemez (sunucu dogrular). */
function drawWitchPanel(c: CanvasRenderingContext2D) {
  const list = st.room!.players.filter(p => p.id !== st.you && !p.dead && (!st.others.get(p.id)?.g)), rows = Math.ceil(list.length / 2), P = R(0.22, 0.12, 0.56, 0.10 + rows * 0.065);
  c.fillStyle = '#1a0b12ee'; rr(c, P.x, P.y, P.w, P.h, 18); c.fill(); c.strokeStyle = '#ff6b6b'; c.lineWidth = 4; c.stroke();
  hits.push({ ...P, act: () => {} });
  text(c, t('ab.witchPanel'), P.x + P.w / 2, P.y + 34, 30, '#ffb3b3', 'center', 800);
  const X = { x: P.x + P.w - 56, y: P.y + 10, w: 46, h: 46 }; text(c, '✕', X.x + 23, X.y + 23, 34, '#fff', 'center', 900); hits.push({ ...X, act: () => { st.witchPanel = false; } });
  const send = (target: number, action: string) => () => { net.send({ t: 'ability', target, action }); st.witchPanel = false; };
  list.forEach((pl, i) => {
    const x = P.x + 24 + (i % 2) * P.w / 2, y = P.y + 0.085 * H + Math.floor(i / 2) * 0.065 * H, mate = st.role!.teammates.includes(pl.id);
    c.fillStyle = COLORS[pl.color].hex; c.beginPath(); c.arc(x + 14, y, 14, 0, 7); c.fill();
    text(c, pl.name, x + 38, y, 22, mate ? '#ff6b6b' : '#fff', 'left', 700);
    const bw = 0.055 * W, bh = 0.045 * H, bx = x + P.w / 2 - 24 - (mate ? 1 : 2) * (bw + 8);
    const btns: [string, string][] = mate ? [['vision', t('ab.vision')]] : [['blind', t('ab.blind')], ['slow', t('ab.slow')]];
    btns.forEach(([act, lb], k) => { const B = { x: bx + k * (bw + 8), y: y - bh / 2, w: bw, h: bh }; c.fillStyle = '#5a1620'; rr(c, B.x, B.y, B.w, B.h, 10); c.fill(); text(c, lb, B.x + B.w / 2, B.y + B.h / 2, 18, '#fff', 'center', 800); hits.push({ ...B, act: send(pl.id, act) }); });
  });
}
/** Doctor canli/olu paneli + pil */
function drawVitals(c: CanvasRenderingContext2D) {
  const list = st.vitals!, rows = Math.ceil(list.length / 2), P = R(0.25, 0.14, 0.50, 0.08 + rows * 0.06);
  c.fillStyle = '#0b2030ee'; rr(c, P.x, P.y, P.w, P.h, 18); c.fill(); c.strokeStyle = '#7dd3ff'; c.lineWidth = 4; c.stroke();
  const left = Math.max(0, st.battery - (performance.now() - st.batteryAt));
  text(c, t('ab.vitals', { s: (left / 1000).toFixed(0) }), P.x + P.w / 2, P.y + 34, 28, '#bfe9ff', 'center', 800);
  list.forEach((v, i) => {
    const pl = st.room!.players.find(p => p.id === v.id); if (!pl) return;
    const x = P.x + 30 + (i % 2) * P.w / 2, y = P.y + 0.08 * H + Math.floor(i / 2) * 0.06 * H;
    c.fillStyle = COLORS[pl.color].hex; c.beginPath(); c.arc(x + 14, y, 14, 0, 7); c.fill();
    text(c, pl.name, x + 40, y, 24, '#fff', 'left', 700);
    text(c, v.alive ? t('ab.alive') : t('ab.dead'), x + P.w / 2 - 60, y, 22, v.alive ? '#7dffa0' : '#ff6b6b', 'right', 900);
  });
}
function drawShipVitals(c: CanvasRenderingContext2D) {
  const list = st.room?.players ?? [];
  const rows = Math.ceil(list.length / 2), P = R(0.25, 0.14, 0.50, 0.08 + rows * 0.06);
  c.fillStyle = '#0b2030ee'; rr(c, P.x, P.y, P.w, P.h, 18); c.fill(); c.strokeStyle = '#7dd3ff'; c.lineWidth = 4; c.stroke();
  text(c, t('ab.shipVitals'), P.x + P.w / 2, P.y + 34, 28, '#bfe9ff', 'center', 800);
  list.forEach((pl, i) => {
    const x = P.x + 30 + (i % 2) * P.w / 2, y = P.y + 0.08 * H + Math.floor(i / 2) * 0.06 * H;
    c.fillStyle = COLORS[pl.color].hex; c.beginPath(); c.arc(x + 14, y, 14, 0, 7); c.fill();
    text(c, pl.name, x + 40, y, 24, '#fff', 'left', 700);
    text(c, pl.dead ? t('ab.dead') : t('ab.alive'), x + P.w / 2 - 60, y, 22, pl.dead ? '#ff6b6b' : '#7dffa0', 'right', 900);
  });
  hits.push({ ...P, act: () => { st.shipVitals = false; } });
}
/** Civciv: Psychopath yavaslatma dugmesi; Symbiote/Faker ilerleme */
function phantomRevealButton(c: CanvasRenderingContext2D) {
  if (performance.now() >= st.invisUntil) return;
  button(c, hudRect('ability2'), 'role.phantom.2', t('ab.reveal'), true, () => net.send({ t: 'ability', action: 'reveal' }), '#7dd3ff');
}
function henRoleButtons(c: CanvasRenderingContext2D, a: ReturnType<typeof actions>) {
  const kind = st.role!.kind;
  const lab = kind === 'patrickJane' ? t('ab.observe') : kind === 'sheriff' ? t('ab.xRay') : kind === 'halfDead' ? t('ab.die') : t('ab.hide');
  const left = kind === 'phantom' && performance.now() < st.invisUntil ? Math.ceil((st.invisUntil - performance.now()) / 1000) : a.abilityLeft > 0 ? Math.ceil(a.abilityLeft / 1000) : 0;
  button(c, UI.kill, `role.${kind}`, left > 0 ? String(left) : lab, !!a.ability, a.ability ?? null, '#7dd3ff');
}
function chickExtras(c: CanvasRenderingContext2D) {
  const kind = st.role!.kind;
  if (kind === 'hacker') {
    const me = st.pred, kd = KILL_DIST[st.room!.settings.killDistance];
    let best: number | null = null, bd = Infinity;
    for (const [id, o] of st.others) { if (o.g || !o.buf.length) continue; const d = Math.hypot(o.rx - me.x, o.ry - me.y); if (d <= kd && d < bd) { bd = d; best = id; } }
    const id = best, vented = st.me.vent >= 0;
    const h = Math.max(0, st.abilityAt - performance.now()), d2 = Math.max(0, st.ability2At - performance.now()), d3 = Math.max(0, st.ability3At - performance.now());
    const ok = (left: number) => left <= 0 && id !== null && !vented && st.sab.kind !== 'comms';
    const prog = st.progress ? ` ${st.progress.n}/${st.progress.goal}` : '';
    button(c, UI.kill, 'role.hacker', h > 0 ? String(Math.ceil(h / 1000)) : t('ab.hack') + prog, ok(h), ok(h) ? () => net.send({ t: 'ability', target: id!, action: 'hack' }) : null, '#ffd23a');
    button(c, hudRect('ability2'), 'role.hacker.2', d2 > 0 ? String(Math.ceil(d2 / 1000)) : t('ab.deaf') + prog, ok(d2), ok(d2) ? () => net.send({ t: 'ability', target: id!, action: 'deaf' }) : null, '#ffd23a');
    button(c, hudRect('ability3'), 'role.hacker.3', d3 > 0 ? String(Math.ceil(d3 / 1000)) : t('ab.reverse') + prog, ok(d3), ok(d3) ? () => net.send({ t: 'ability', target: id!, action: 'reverse' }) : null, '#ffd23a');
  } else if (kind === 'chronos') {
    const left = Math.max(0, st.abilityAt - performance.now());
    const prog = st.progress ? ` ${st.progress.n}/${st.progress.goal}` : '';
    button(c, UI.kill, 'role.chronos', left > 0 ? String(Math.ceil(left / 1000)) : t('ab.rewind') + prog, left <= 0 && st.me.vent < 0, left <= 0 ? () => net.send({ t: 'ability' }) : null, '#ffd23a');
  }
  if (kind === 'psychopath') {
    const left = Math.max(0, st.ability2At - performance.now()), me = st.pred, kd = KILL_DIST[st.room!.settings.killDistance];
    let best: number | null = null, bd = Infinity;
    for (const [id, o] of st.others) { if (o.g || !o.buf.length) continue; const d = Math.hypot(o.rx - me.x, o.ry - me.y); if (d <= kd && d < bd) { bd = d; best = id; } }
    const ok = left <= 0 && best !== null && st.me.vent < 0 && st.sab.kind !== 'comms';
    const id = best;
    button(c, hudRect('ability'), 'role.psychopath', left > 0 ? String(Math.ceil(left / 1000)) : t('ab.slow'), ok, ok ? () => net.send({ t: 'ability', target: id!, action: 'slow' }) : null, '#ffd23a');
  }
  if (st.progress) {
    const P = R(0.010, 0.350, 0.200, 0.050);
    c.fillStyle = '#2a2108cc'; rr(c, P.x, P.y, P.w, P.h, 12); c.fill();
    text(c, t(`ab.progress.${kind}`, { n: st.progress.n, goal: st.progress.goal }), P.x + 14, P.y + P.h / 2, 22, '#ffd23a', 'left', 800);
  }
}
/** v0.0.6 (3) kamera ekranlari: 5 kameranin canli goruntusu (sunucu yetkili: gorus hatti olan oyuncu/ceset) */
function drawCamOverlay(c: CanvasRenderingContext2D, room: RoomMsg) {
  const map = PM(), cw = 560, ch = 330, gap = 24, k = 0.42, top = 128, tt = performance.now() / 1000;
  c.fillStyle = '#03060cf2'; c.fillRect(0, 0, W, H);
  text(c, t('cam.title'), W / 2, 62, 46, '#e6f1ff', 'center', 900);
  c.fillStyle = `rgba(255,40,40,${0.6 + 0.4 * Math.sin(tt * 6)})`; c.beginPath(); c.arc(W / 2 - c.measureText(t('cam.title')).width / 2 - 30, 62, 11, 0, Math.PI * 2); c.fill(); // v0.0.7 (1) N4 (Halis): nokta baslik genisligine gore, 'G'ye binmez
  const feeds = st.cam.feeds, cams: { id: string; x: number; y: number; name?: string }[] = st.cam.guard ? feeds.map((f, i) => ({ id: f.id, x: f.x, y: f.y, name: t('cam.guardN', { n: i + 1 }) })) : camerasOf(map), n = cams.length, top3 = n <= 3 ? n : n === 4 ? 2 : 3; // v0.0.8 (1) Security Guard: kendi kameralari (2-6) // v0.0.7 (1) Mars: 4 kamera (2x2)
  cams.forEach((cm, i) => {
    const row = i < top3 ? 0 : 1, cols = row === 0 ? top3 : n - top3, idx = row === 0 ? i : i - top3;
    const x = (W - (cols * cw + (cols - 1) * gap)) / 2 + idx * (cw + gap), y = top + row * (ch + gap + 34);
    const f = feeds.find(q => q.id === cm.id);
    c.save(); rr(c, x, y, cw, ch, 10); c.clip(); c.fillStyle = '#05080d'; c.fillRect(x, y, cw, ch);
    if (f) {
      c.save(); c.translate(x + cw / 2, y + ch / 2); c.scale(k, k); c.translate(-f.x, -f.y);
      const v = { x0: f.x - cw / 2 / k, y0: f.y - ch / 2 / k, x1: f.x + cw / 2 / k, y1: f.y + ch / 2 / k };
      drawMap(c, map, v, false);
      const items: { y: number; fn: () => void }[] = [];
      for (const q of worldProps(map)) if (q.layer !== 'overhead' && q.x + q.w / 2 > v.x0 && q.x - q.w / 2 < v.x1 && q.y + q.h / 2 > v.y0 && q.y - q.h / 2 < v.y1) items.push({ y: q.layer === 'floor' ? -1e9 : q.sortY ?? q.y, fn: () => drawSprite(c, propSprite(q), q.x, q.y, { w: q.w, h: q.h, tint: q.tint }) });
      for (const b of f.bodies) { const info = room.players.find(p => p.id === b.id); if (info) items.push({ y: b.y - 1, fn: () => drawCorpse(c, b.x, b.y + 30, COLORS[info.color].hex, 1, b.bone) }); }
      for (const p of f.players) { const info = room.players.find(q => q.id === (p.lk ?? p.id)); if (info) items.push({ y: p.y, fn: () => { drawChicken(c, p.x, p.y, COLORS[info.color].hex, 1, 0, 1, false, withoutPet(info.cos)); if (p.fire) drawFlames(c, p.x, p.y, p.id); } }); } // v0.0.8 (1) kilik (lk); isimlik asagida tek yerde (Bug 3)
      items.sort((a, b) => a.y - b.y); for (const it of items) it.fn();
      // v0.0.7 (2) Bug 3: kamera goruntusunde normal gorunumdeki isimlik + ad + renk adi (rol bilgisi yok; ventteki/gorunmez oyuncular sunucuda zaten gonderilmez)
      c.font = '700 34px "Baloo 2", system-ui, sans-serif';
      for (const p of f.players) {
        const info = room.players.find(q => q.id === (p.lk ?? p.id)); if (!info) continue; // kilikli Chameleon: gorunen kisinin isimligi
        const ny = p.y - 150 - (info.cos?.hat ? 44 : 0), tw = c.measureText(info.name).width;
        if (info.cos) drawPlate(c, p.x, ny - 2, tw + 36, 46, info.cos);
        text(c, info.name, p.x, ny, 34, plateTextColor(info.cos));
        text(c, t(`color.${COLORS[info.color].id}`), p.x, ny + 30, 20, COLORS[info.color].hex, 'center', 800);
        if (info.lvl) { const half = (nameplateOf(info.cos) ? tw + 36 : tw) / 2; drawLevelBadge(c, p.x + half + 10 + 22, ny - 2, info.lvl, 44); }
        { const real = room.players.find(q => q.id === p.id); if (real?.admin && p.lk === undefined) drawAdminBadge(c, p.x, ny - 46); }
      }
      c.restore();
      c.fillStyle = 'rgba(10,40,30,0.22)'; c.fillRect(x, y, cw, ch);
      c.fillStyle = 'rgba(0,0,0,0.12)'; for (let ly = y; ly < y + ch; ly += 4) c.fillRect(x, ly, cw, 1);
    } else text(c, t('cam.nosignal'), x + cw / 2, y + ch / 2, 34, '#6b7b8c', 'center', 800);
    c.restore();
    c.strokeStyle = '#3b4a5c'; c.lineWidth = 4; rr(c, x, y, cw, ch, 10); c.stroke();
    c.fillStyle = `rgba(255,40,40,${0.6 + 0.4 * Math.sin(tt * 6 + i)})`; c.beginPath(); c.arc(x + 26, y + 26, 8, 0, Math.PI * 2); c.fill();
    text(c, `CAM ${i + 1}`, x + 46, y + 27, 22, '#ffffffdd', 'left', 800);
    text(c, st.cam.guard || isMars() || isCargo() ? (cm.name ?? cm.id) : t(`cam.${cm.id}`), x + cw / 2, y + ch + 22, 24, '#c9d6e6', 'center', 700);
  });
  const cb = R(0.43, 0.925, 0.14, 0.06);
  button(c, cb, 'gear', t('cam.close'), true, closeCams, '#ff6b6b');
}
function abilityButton(c: CanvasRenderingContext2D, a: ReturnType<typeof actions>) {
  const ab = st.role && roleDef(st.role.kind).ability; if (!ab || st.role!.kind === 'sherlock') return; // v0.0.8 (1) Sherlock: Research Bildir dugmesinde
  const kind = st.role!.kind, trk = Math.max(0, st.trackUntil - performance.now());
  if (kind === 'hacker' || kind === 'chronos' || kind === 'patrickJane' || kind === 'sheriff' || kind === 'halfDead' || kind === 'phantom') return; // kendi dugmeleri
  // v0.0.7 (1) yeni rol dugme yazilari
  const v012: Record<string, string> = { icemaker: 'ab.freeze', derSchalldampfer: 'ab.silence', antiSheriff: 'ab.gamaRay', brainrotter: 'ab.refute' };
  const label = v012[kind] ? t(v012[kind]) : kind === 'securityGuard' ? `${t('ab.camPlace')} (${st.guardCams}/${st.guardMax})` : kind === 'photographer' ? `${t('ab.photo')} (${st.photosLeft})` : kind === 'scout' && trk > 0 ? `${t('ab.tracking')} ${Math.ceil(trk / 1000)}` : kind === 'assassin' ? t('ab.assassinate') : kind === 'scout' ? t('ab.scout') : t(`role.${kind}.name`);
  button(c, UI.kill, ab.icon, a.abilityLeft > 0 && trk <= 0 ? String(Math.ceil(a.abilityLeft / 1000)) : label, !!a.ability, a.ability ?? null, st.role!.role === 'rooster' ? '#ff6b6b' : '#7dd3ff');
}

// ---- toplanti (tablet) ----
/** Tuy patlamasi: olumde tuyler disari firlar (0.9 sn), sonra cesedin etrafinda yerde kalir. */
function drawFeathers(c: CanvasRenderingContext2D, x: number, y: number, hex: string, seed: number, age: number, ground: boolean) {
  const n = 9, k = Math.min(1, age / 0.9), ease = 1 - (1 - k) * (1 - k);
  for (let i = 0; i < n; i++) {
    const r1 = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453, rnd = r1 - Math.floor(r1);
    const a = (i / n) * Math.PI * 2 + rnd * 0.6, dist = (70 + rnd * 60) * ease;
    const lift = Math.sin(k * Math.PI) * (60 + rnd * 40); // havada yay cizer
    const fx = x + Math.cos(a) * dist * 1.3, fy = y + 20 + Math.sin(a) * dist * 0.7 - lift;
    const behind = Math.sin(a) < 0;
    if (behind !== ground) continue; // arkadakiler govdeden once, ondekiler sonra
    drawSprite(c, 'fx.feather', fx, fy, { w: 40 + rnd * 14, h: (40 + rnd * 14) * 0.69, tint: hex, rot: a + age * (1 - k) * 8 + rnd, flip: rnd > 0.5 });
  }
}

const uiImgs = new Map<string, HTMLImageElement>();
function uiImg(src: string): HTMLImageElement | null {
  let im = uiImgs.get(src); if (!im) { im = loadImg(uiImgs, src); }
  return imgOk(im) ? im : null;
}
function woodPanel(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r = 18) {
  c.fillStyle = '#5a3417'; rr(c, x, y, w, h, r); c.fill();
  c.fillStyle = '#8a5428'; rr(c, x + 8, y + 8, w - 16, h - 16, r - 4); c.fill();
  c.strokeStyle = '#6e3f1c'; c.lineWidth = 3;
  for (let yy = y + 30; yy < y + h - 20; yy += 46) { c.beginPath(); c.moveTo(x + 14, yy); c.lineTo(x + w - 14, yy); c.stroke(); }
  c.fillStyle = '#3b2210'; for (const [px, py] of [[x + 22, y + 22], [x + w - 22, y + 22], [x + 22, y + h - 22], [x + w - 22, y + h - 22]]) { c.beginPath(); c.arc(px, py, 6, 0, 7); c.fill(); }
}
/** Renkli yazi: acik renkler (beyaz/krem) parsomen uzerinde okunsun diye koyu kontur. */
function colText(c: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, hex: string) {
  c.save(); c.font = `800 ${size}px "Baloo 2", system-ui, sans-serif`; c.textAlign = 'left'; c.textBaseline = 'middle';
  c.lineJoin = 'round'; c.strokeStyle = '#4a2c12'; c.lineWidth = 5; c.strokeText(s, x, y); c.fillStyle = hex; c.fillText(s, x, y); c.restore();
}
function bell(c: CanvasRenderingContext2D, x: number, y: number, s: number) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.fillStyle = '#f2b51c'; c.strokeStyle = '#8a5a00'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(-16, 12); c.quadraticCurveTo(-14, -16, 0, -18); c.quadraticCurveTo(14, -16, 16, 12); c.lineTo(20, 16); c.lineTo(-20, 16); c.closePath(); c.fill(); c.stroke();
  c.beginPath(); c.arc(0, 20, 5, 0, 7); c.fill(); c.stroke(); c.beginPath(); c.arc(0, -20, 4, 0, 7); c.fill(); c.stroke();
  c.restore();
}

// ---- v0.0.4: toplanti oncesi tam ekran duyuru (sunucu 'splash' asamasi; herkes ayni anda gorur) ----
let splashBone = true;
function hazard(c: CanvasRenderingContext2D, y: number, h: number, a: string, b: string, off: number) {
  c.save(); c.beginPath(); c.rect(0, y, W, h); c.clip(); c.fillStyle = b; c.fillRect(0, y, W, h); c.fillStyle = a;
  for (let x = -h * 2 + (off % (h * 2)); x < W + h; x += h * 2) { c.beginPath(); c.moveTo(x, y + h); c.lineTo(x + h, y); c.lineTo(x + h * 2, y); c.lineTo(x + h, y + h); c.closePath(); c.fill(); }
  c.restore();
}
function drawSplash(c: CanvasRenderingContext2D, now: number) {
  const m = st.meeting!, room = st.room!, tt = Math.max(0, (now - m.at) / 1000), report = m.body >= 0;
  const caller = room.players.find(p => p.id === m.caller), victim = report ? room.players.find(p => p.id === m.body) : undefined;
  const main = report ? '#ff2a2a' : '#ffb000', pulse = 0.5 + 0.5 * Math.sin(tt * 16);
  c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
  const g = c.createRadialGradient(W / 2, H * 0.45, 30, W / 2, H * 0.45, 1150);
  g.addColorStop(0, report ? `rgba(200,10,10,${0.55 + 0.35 * pulse})` : `rgba(255,140,0,${0.5 + 0.35 * pulse})`); g.addColorStop(1, '#000');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  // donen isinlar
  c.save(); c.translate(W / 2, H * 0.42); c.rotate(tt * (report ? 0.5 : -0.8)); c.fillStyle = report ? 'rgba(255,60,60,0.10)' : 'rgba(255,220,80,0.12)';
  for (let i = 0; i < 16; i++) { c.rotate(Math.PI / 8); c.beginPath(); c.moveTo(0, 0); c.lineTo(1400, -110); c.lineTo(1400, 110); c.closePath(); if (i % 2 === 0) c.fill(); }
  c.restore();
  hazard(c, 40, 56, main, '#111', tt * 260); hazard(c, H - 96, 56, main, '#111', -tt * 260);
  // buyuk yazi: carparak gelir, sallanir
  const intro = Math.min(1, tt / 0.32), ease = 1 - Math.pow(1 - intro, 3);
  const sc = intro < 1 ? 3.2 - 2.2 * ease : 1 + 0.025 * Math.sin(tt * 9);
  const shake = tt < 0.75 ? (0.75 - tt) * 34 : 0;
  c.save(); c.translate(W / 2 + (Math.random() - 0.5) * shake, H * 0.30 + (Math.random() - 0.5) * shake); c.scale(sc, sc); c.rotate(report ? -0.035 : 0.035);
  c.font = `900 ${report ? 168 : 158}px "Baloo 2", system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  const label = t(report ? 'splash.body' : (st.map === 'cargo' ? 'splash.council' : 'splash.emergency'));
  c.strokeStyle = '#000'; c.lineWidth = 26; c.strokeText(label, 0, 0);
  const tg = c.createLinearGradient(0, -80, 0, 80); tg.addColorStop(0, '#fff6d8'); tg.addColorStop(0.55, report ? '#ff4d3a' : '#ffd23a'); tg.addColorStop(1, report ? '#9a0f0f' : '#d77a00');
  c.fillStyle = tg; c.fillText(label, 0, 0); c.restore();
  // kimler: bildiren + ceset rengi / cagiran + zil
  const show = Math.min(1, Math.max(0, (tt - 0.35) / 0.35)), yb = H * 0.80 + (1 - show) * 260;
  c.save(); c.globalAlpha = show;
  if (report) {
    if (caller) { drawChicken(c, W * 0.30, yb, COLORS[caller.color].hex, 1, 0, 1.7, false, caller.cos, 'hen', 'meeting'); text(c, t('splash.by', { name: caller.name }), W * 0.30, yb + 58, 40, '#fff', 'center', 900); }
    text(c, '➜', W / 2, yb - 90, 110, main, 'center', 900);
    if (victim) { drawCorpse(c, W * 0.70, yb - 10, COLORS[victim.color].hex, 1.7, splashBone); text(c, t('splash.bodyOf', { color: t(`color.${COLORS[victim.color].id}`) }), W * 0.70, yb + 58, 40, COLORS[victim.color].hex, 'center', 900); }
  } else if (caller) {
    c.save(); c.translate(W / 2, yb - 300); c.rotate(Math.sin(tt * 30) * 0.35); text(c, '🔔', 0, 0, 130, '#fff', 'center', 900); c.restore();
    drawChicken(c, W / 2, yb, COLORS[caller.color].hex, 1, 0, 1.7, false, caller.cos, 'hen', 'meeting');
    text(c, t('splash.calledBy', { name: caller.name }), W / 2, yb + 58, 40, '#fff', 'center', 900);
  }
  c.restore();
  if (tt < 0.22) { c.fillStyle = `rgba(255,255,255,${1 - tt / 0.22})`; c.fillRect(0, 0, W, H); } // flas
}
function drawMeeting(c: CanvasRenderingContext2D, now: number) {
  const m = st.meeting!, room = st.room!;
  if (m.stage === 'splash') { drawSplash(c, now); return; }
  // v0.0.3: Muammer'in oylama arka plani (ahir + ahsap pano + baslik tahtasi); yuklenmediyse cizimle yedek
  const P = R(0.165, 0.065, 0.670, 0.790), T = R(0.195, 0.012, 0.610, 0.085);
  const vbg = uiImg(innerWidth * devicePixelRatio > 2000 ? '/art/ui/voting-bg-2560.jpg' : '/art/ui/voting-bg-1920.jpg');
  if (vbg) c.drawImage(vbg, 0, 0, W, H);
  else {
    c.fillStyle = '#3d2412'; c.fillRect(0, 0, W, H);
    c.strokeStyle = '#2c190b'; c.lineWidth = 6; for (let x = 0; x < W; x += 120) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
    woodPanel(c, P.x, P.y, P.w, P.h, 22); woodPanel(c, T.x, T.y, T.w, T.h, 14);
  }
  c.save(); c.font = `900 ${Math.round(T.h * 0.62)}px "Baloo 2", system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.lineJoin = 'round'; c.strokeStyle = '#3b2210'; c.lineWidth = 10; c.strokeText(t('meet.title'), W / 2, T.y + T.h / 2 + 2);
  c.fillStyle = '#ffcf3a'; c.fillText(t('meet.title'), W / 2, T.y + T.h / 2 + 2); c.restore();
  const caller = room.players.find(p => p.id === m.caller);
  if (m.notice) { c.fillStyle = '#7a0f0fdd'; rr(c, P.x + 60, P.y + 16, P.w - 120, 38, 10); c.fill(); text(c, t(m.notice.key, m.notice.p), W / 2, P.y + 35, 24, '#fff', 'center', 800); }
  else text(c, (m.body >= 0 ? t('meet.body') : t('meet.emergency')) + ' · ' + t('meet.calledBy', { name: caller?.name ?? '?' }), W / 2, P.y + 34, 24, '#ffe9c2', 'center', 800);
  const meAlive = !room.players.find(p => p.id === st.you)?.dead && st.me.alive;
  const canVote = m.stage === 'voting' && meAlive && !m.voted.includes(st.you);
  // v0.0.6 (3) toplanti yetenekleri: Judge (oylamada oyuncu sec -> ⚖ ile aninda at), Impatient (tartisma/oylamada ATLA)
  const myKind = st.role?.kind ?? '';
  const canJudge = m.stage === 'voting' && meAlive && myKind === 'judge' && st.powerLeft > 0;
  const canReflect = m.stage === 'voting' && meAlive && myKind === 'mirrorer';
  const canSkipNow = (m.stage === 'voting' || m.stage === 'discussion') && meAlive && myKind === 'impatient' && st.powerLeft > 0;
  const n = room.players.length, rows = Math.max(5, Math.ceil(n / 2));
  const gx = P.x + 34, gy = P.y + 60, gw = (P.w - 68 - 24) / 2, gh = (P.h - 60 - 26) / rows;
  room.players.forEach((p, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const B = { x: gx + col * (gw + 24), y: gy + row * gh, w: gw, h: gh - 10 };
    const hex = COLORS[p.color].hex, k = Math.min(1, B.h / 128);
    c.fillStyle = '#00000040'; rr(c, B.x + 3, B.y + 5, B.w, B.h, 14); c.fill();
    c.fillStyle = p.dead ? '#9a8f7c' : st.pick === p.id ? '#fff3b0' : '#fbefd6'; rr(c, B.x, B.y, B.w, B.h, 14); c.fill();
    c.strokeStyle = st.pick === p.id ? '#e0a400' : '#c9a873'; c.lineWidth = 4; rr(c, B.x, B.y, B.w, B.h, 14); c.stroke();
    if (p.dead) c.globalAlpha = 0.55;
    drawChicken(c, B.x + 70 * k + 14, B.y + B.h - 8, hex, 1, 0, 0.95 * k, false, withoutPet(p.cos));
    const tx = B.x + 150 * k + 20;
    // v0.0.6: ad hep koyu; renk etiketi ayni oyuncunun rengi; horoz takim isareti AYRI etiket (kirmizi ad "kirmizi" renkle karisiyordu)
    const lab = meetingLabel(p, COLORS, { you: st.you, role: st.role?.role, teammates: st.role?.teammates });
    const loverMeet = st.role?.kind === 'zaljubljen' && (p.id === st.lover || p.id === st.you);
    text(c, lab.name, tx, B.y + B.h * 0.36, Math.round(34 * k), loverMeet ? '#c9a000' : lab.nameColor, 'left', 800);
    if (lab.team) { c.font = '800 ' + Math.round(34 * k) + 'px "Baloo 2", system-ui, sans-serif'; const tw0 = c.measureText(lab.name).width; text(c, t('meet.team'), tx + tw0 + (p.lvl ? 64 : 14) * k, B.y + B.h * 0.36, Math.round(22 * k), '#d01818', 'left', 900); }
    if (p.lvl) { c.font = `800 ${Math.round(34 * k)}px "Baloo 2", system-ui, sans-serif`; drawLevelBadge(c, tx + c.measureText(p.name).width + 26 * k, B.y + B.h * 0.36, p.lvl, 34 * k); }
    if (p.admin) { c.save(); const bs = 0.62 * k; c.translate(B.x + B.w - 118 * k, B.y + 20 * k + 4); c.scale(bs, bs); drawAdminBadge(c, 0, 0); c.restore(); } // toplanti kartinda ADMIN rozeti (sag ust, zilin solu)
    colText(c, t(`color.${COLORS[p.color].id}`), tx, B.y + B.h * 0.70, Math.round(30 * k), hex);
    c.globalAlpha = 1;
    if (p.dead) { // kirmizi X
      const cx = B.x + B.w * 0.5, cy = B.y + B.h / 2, d = B.h * 0.55;
      c.lineCap = 'round'; c.strokeStyle = '#7a0f0f'; c.lineWidth = 22 * k; c.beginPath(); c.moveTo(cx - d, cy - d * 0.8); c.lineTo(cx + d, cy + d * 0.8); c.moveTo(cx + d, cy - d * 0.8); c.lineTo(cx - d, cy + d * 0.8); c.stroke();
      c.strokeStyle = '#e02a2a'; c.lineWidth = 14 * k; c.stroke(); c.lineCap = 'butt';
    }
    // zil SADECE toplantiyi cagiranin kartinda
    if (p.id === m.caller) bell(c, B.x + B.w - 34, B.y + 32 * k + 4, 0.95 * k);
    if (m.voted.includes(p.id) && m.stage !== 'results') { c.fillStyle = '#2e7d4f'; rr(c, B.x + B.w - 150 * k - 70, B.y + B.h - 34 * k - 6, 130 * k, 28 * k, 8); c.fill(); text(c, t('meet.voted'), B.x + B.w - 85 * k - 70, B.y + B.h - 20 * k - 6, Math.round(18 * k), '#fff', 'center', 900); }
    if (m.stage === 'results' && m.tally) drawVoteChips(c, m.tally.find(tt => tt.target === p.id), tx + 170 * k, B.y + B.h * 0.70);
    if ((canVote || (canJudge && p.id !== st.you) || (canReflect && p.id !== st.you)) && !p.dead) {
      if (st.pick === p.id) {
        const bw = Math.min(72, B.h - 20), ok = { x: B.x + B.w - bw * 2 - 30, y: B.y + (B.h - bw) / 2, w: bw, h: bw }, no = { x: B.x + B.w - bw - 16, y: B.y + (B.h - bw) / 2, w: bw, h: bw };
        if (canVote) { c.fillStyle = '#2e7d4f'; rr(c, ok.x, ok.y, ok.w, ok.h, 12); c.fill(); text(c, '✓', ok.x + bw / 2, ok.y + bw / 2, bw * 0.6); }
        c.fillStyle = '#b33'; rr(c, no.x, no.y, no.w, no.h, 12); c.fill(); text(c, '✗', no.x + bw / 2, no.y + bw / 2, bw * 0.6);
        hits.push({ ...B, act: () => {} });
        if (canVote) hits.push({ ...ok, act: () => { net.send({ t: 'vote', target: p.id }); sfx('vote_cast'); st.pick = -2; } });
        if (canJudge && p.id !== st.you) { // Judge: Hukum -> bu oyuncu tarafi ne olursa olsun aninda atilir
          const jb = { x: ok.x - bw - 14, y: ok.y, w: bw, h: bw };
          c.fillStyle = '#1A00B0'; rr(c, jb.x, jb.y, jb.w, jb.h, 12); c.fill(); text(c, '⚖', jb.x + bw / 2, jb.y + bw / 2, bw * 0.55);
          hits.push({ ...jb, act: () => { net.send({ t: 'power', target: p.id }); st.pick = -2; } });
        }
        if (canReflect && p.id !== st.you) {
          const rb = { x: ok.x - bw - 14, y: ok.y, w: bw, h: bw };
          c.fillStyle = '#1A00B0'; rr(c, rb.x, rb.y, rb.w, rb.h, 12); c.fill(); text(c, '↺', rb.x + bw / 2, rb.y + bw / 2, bw * 0.55);
          hits.push({ ...rb, act: () => { net.send({ t: 'power', target: p.id }); st.pick = -2; } });
        }
        hits.push({ ...no, act: () => { st.pick = -2; } });
      } else hits.push({ ...B, act: () => { st.pick = p.id; } });
    }
    // v0.0.5 (4) ses: konusma isareti + kisi bazli susturma (yalniz bizde)
    if (voice.speaking.has(p.id)) drawMic(c, tx - 26 * k, B.y + B.h * 0.36, 20 * k, true);
    if (voice.aud.on && p.id !== st.you) { const s2 = Math.round(46 * k), mb = { x: B.x + B.w - s2 - 70 * k, y: B.y + 8, w: s2, h: s2 }, off = voice.blocked.has(p.id);
      c.fillStyle = off ? '#b33' : '#5b3a1c'; rr(c, mb.x, mb.y, mb.w, mb.h, 10); c.fill(); text(c, off ? '🔇' : '🔊', mb.x + s2 / 2, mb.y + s2 / 2 + 1, Math.round(s2 * 0.55));
      hits.push({ ...mb, act: () => voice.toggleBlock(p.id) }); }
  });
  // Oy verme (gec) butonu
  const S = R(0.39, 0.86, 0.22, 0.11), plank = uiImg('/art/ui/btn-plank-wide-b-3.7x1.png'); // v0.0.3: buttons-blank tahta
  if (plank) { c.save(); if (!canVote) c.globalAlpha = 0.55; c.drawImage(plank, S.x, S.y, S.w, S.h); c.restore(); }
  else { c.fillStyle = '#5a0e0e'; rr(c, S.x, S.y + 6, S.w, S.h, 16); c.fill(); c.fillStyle = canVote ? '#d22a22' : '#8a6b5a'; rr(c, S.x, S.y, S.w, S.h, 16); c.fill(); }
  c.save(); c.font = `900 ${Math.round(S.h * 0.42)}px "Baloo 2", system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  c.strokeStyle = '#5a0e0e'; c.lineWidth = 8; c.strokeText(t('meet.skip'), S.x + S.w / 2, S.y + S.h / 2 + 2); c.fillStyle = '#ffd23a'; c.fillText(t('meet.skip'), S.x + S.w / 2, S.y + S.h / 2 + 2); c.restore();
  if (canVote) hits.push({ ...S, act: () => { net.send({ t: 'vote', target: -1 }); sfx('vote_cast'); } });
  { const IB = R(0.15, 0.86, 0.22, 0.11);
    if (canSkipNow) { // Impatient: oylamayi aninda atla
      c.fillStyle = '#5a0e0e'; rr(c, IB.x, IB.y + 6, IB.w, IB.h, 16); c.fill(); c.fillStyle = '#8B0000'; rr(c, IB.x, IB.y, IB.w, IB.h, 16); c.fill();
      text(c, t('meet.impatient', { n: st.powerLeft }), IB.x + IB.w / 2, IB.y + IB.h / 2, Math.round(IB.h * 0.34), '#fff', 'center', 900);
      hits.push({ ...IB, act: () => net.send({ t: 'power' }) });
    } else if (canReflect) {
      c.fillStyle = '#1A00B0cc'; rr(c, IB.x, IB.y, IB.w, IB.h, 16); c.fill();
      text(c, t('meet.reflect'), IB.x + IB.w / 2, IB.y + IB.h / 2, Math.round(IB.h * 0.28), '#ffd23a', 'center', 900);
    } else if (canJudge) { // Judge ipucu
      c.fillStyle = '#1A00B0cc'; rr(c, IB.x, IB.y, IB.w, IB.h, 16); c.fill();
      text(c, t('meet.judge', { n: st.powerLeft }), IB.x + IB.w / 2, IB.y + IB.h * 0.34, Math.round(IB.h * 0.30), '#ffd23a', 'center', 900);
      text(c, t('meet.judgeHint'), IB.x + IB.w / 2, IB.y + IB.h * 0.72, Math.round(IB.h * 0.16), '#fff', 'center', 700);
    } }
  if (m.stage === 'results' && m.tally) { text(c, t('meet.skipped'), S.x - 20, S.y + S.h / 2, 24, '#ffe9c2', 'right', 800); drawVoteChips(c, m.tally.find(tt => tt.target === -1), S.x + S.w + 20, S.y + S.h / 2); }
  const left = m.leftMs ? Math.max(0, Math.ceil((m.leftMs - (now - m.at)) / 1000)) : 0;
  const stageTxt = m.stage === 'discussion' ? t('meet.discuss', { n: left }) : m.stage === 'voting' ? (m.leftMs ? t('meet.ends', { n: left }) : t('meet.endsAll')) : t('meet.results');
  text(c, stageTxt, W / 2, H * 0.968, 30, '#ffe9c2', 'center', 800);
  // sohbet kutusu (son mesajlar); tiklayinca sohbet paneli
  const C = R(0.845, 0.600, 0.145, 0.300);
  c.fillStyle = '#5a3417'; rr(c, C.x, C.y, C.w, C.h, 14); c.fill();
  c.fillStyle = '#fbefd6'; rr(c, C.x + 8, C.y + 8, C.w - 16, C.h - 16, 10); c.fill();
  const last = newestFirst(st.chat, 6); // v0.0.4: en yeni mesaj en ustte
  c.save(); c.beginPath(); c.rect(C.x + 12, C.y + 10, C.w - 24, C.h - 20); c.clip();
  last.forEach((msg, i) => {
    const who = room.players.find(p => p.id === msg.from);
    const y = C.y + 32 + i * ((C.h - 50) / 6);
    colText(c, (who?.name ?? '?') + ':', C.x + 18, y, 18, who ? COLORS[who.color].hex : '#999');
    c.font = '600 18px "Baloo 2", system-ui, sans-serif'; const nw = c.measureText((who?.name ?? '?') + ': ').width + 6;
    text(c, msg.text.slice(0, 40), C.x + 18 + nw, y, 18, '#2d1a0a', 'left', 600);
  });
  c.restore();
  hits.push({ ...C, act: () => togglePanel('chat') });
  button(c, R(0.930, 0.505, 0.050, 0.085), 'chat', st.unread ? String(st.unread) : '', true, () => togglePanel('chat'));
}
function drawVoteChips(c: CanvasRenderingContext2D, t: { voters: number[]; count: number } | undefined, x: number, y: number) {
  if (!t) return;
  for (let i = 0; i < t.count; i++) {
    const v = t.voters[i], info = v !== undefined ? st.room!.players.find(p => p.id === v) : undefined;
    c.fillStyle = info ? COLORS[info.color].hex : '#555'; c.strokeStyle = '#000'; c.lineWidth = 3;
    c.beginPath(); c.arc(x + i * 34, y, 14, 0, Math.PI * 2); c.fill(); c.stroke();
  }
}

function drawEject(c: CanvasRenderingContext2D, now: number) {
  const e = st.eject!, room = st.room!, tt = (now - e.at) / 1000;
  c.fillStyle = '#000'; c.fillRect(0, 0, W, H); stars(c, tt * 300, 0);
  const found = room.players.find(q => q.id === e.id);
  const p = found && e.name !== undefined ? { ...found, name: e.name, color: e.color ?? found.color } : found;
  let msg: string;
  if (!p) msg = t(e.tie ? 'eject.tie' : 'eject.skip');
  else {
    c.save(); c.translate(-200 + tt * 420, H * 0.46); c.rotate(tt * 2); drawChicken(c, 0, 70, COLORS[p.color].hex, 1, 0, 1.4, false, withoutPet(p.cos)); c.restore(); // evcil hayvan yok (v0.0.4)
    msg = e.wasImpostor === undefined ? t('eject.plain', { name: p.name }) : t(e.wasImpostor ? 'eject.was' : 'eject.wasNot', { name: p.name });
  }
  const shown = msg.slice(0, Math.max(0, Math.floor(tt * 22)));
  text(c, shown, W / 2, H * 0.62, 56, '#fff', 'center', 800);
  if (e.remaining !== undefined && tt > 2.2) text(c, t('eject.remaining', { n: e.remaining }), W / 2, H * 0.70, 36, '#cfd8e6');
}

function drawEnd(c: CanvasRenderingContext2D, alpha = 1) {
  const e = st.end!, room = st.room!;
  const win = e.winners.includes(st.you), col = SIDES[e.winner].color;
  c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
  const a = Math.max(0, Math.min(1, alpha)); if (a <= 0) return;
  c.save(); c.globalAlpha = a * a * (3 - 2 * a);
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, win ? '#0b3a5a' : '#3a0b0b'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  text(c, t(win ? 'end.win' : 'end.lose'), W / 2, H * 0.17, 150, win ? '#6ff7ff' : '#ff3b3b', 'center', 900);
  text(c, `${t('end.sideWon', { side: t(e.reason.startsWith('win.cops') ? (e.winner === 'hen' ? 'side.polis' : 'side.hirsiz') : `side.${e.winner}`) })} — ${t(e.reason)}`, W / 2, H * 0.29, 40, '#fff');
  c.fillStyle = col; c.fillRect(W / 2 - 160, H * 0.33, 320, 8);
  const team = room.players.filter(p => e.winners.includes(p.id));
  const gap = Math.min(180, 1600 / Math.max(1, team.length));
  team.forEach((p, i) => { const x = W / 2 + (i - (team.length - 1) / 2) * gap; drawChicken(c, x, H * 0.66, COLORS[p.color].hex, 1, 0, team.length > 10 ? 1 : 1.5, p.dead, p.dead ? undefined : p.cos, e.winner === 'rooster' ? 'rooster' : e.winner === 'chick' ? 'chick' : 'hen', 'end'); text(c, p.name, x, H * 0.72, 28); });
  // v0.0.5 Saman odulu (sunucu hesaplar ve hesaba yazar)
  // v0.0.5 Saman + XP (sunucu hesaplar ve hesaba yazar): +Saman (seviye atlanirsa x2), XP cubugu, seviye atlama
  const rw = e.reward, wl = st.wallet;
  if (rw?.training) text(c, t('end.rewardTraining'), W / 2, H * 0.82, 34, '#ffd34d', 'center', 900);
  else if (wl && wl.gained > 0) {
    text(c, `${t('end.reward', { n: wl.gained })}${wl.doubled ? '  ' + t('end.doubled') : ''}   ·   ${t('end.xp', { n: wl.xpGained })}`, W / 2, H * 0.775, 34, '#ffd34d', 'center', 900);
    const bx = W / 2 - 300, by = H * 0.81, bw = 600, bh = 22, f = Math.min(1, Math.max(0, (now() - st.endAt - 2300) / 900)), frac = wl.xpNext ? Math.min(1, Math.max(0, wl.xp / wl.xpNext)) : 0;
    c.fillStyle = '#ffffff22'; rr(c, bx, by, bw, bh, 11); c.fill();
    c.fillStyle = '#7dff9a'; rr(c, bx, by, Math.max(bh, bw * frac * f), bh, 11); c.fill();
    drawLevelBadge(c, bx - 40, by + bh / 2, wl.level, 52);
    text(c, `${wl.xp} / ${wl.xpNext} XP`, bx + bw + 20, by + bh / 2, 24, '#cfd8e6', 'left', 700);
    const cb = wl.cube && cubeOf(wl.cube.id), cubeTxt = cb ? t('end.cube', { n: wl.cube!.gained, pts: ptsName(cb) }) : '';
    const lvTxt = wl.level > wl.fromLevel ? t('end.levelUp', { n: wl.level }) + (wl.unlocked.length ? '  ·  ' + t('end.unlocked', { n: wl.unlocked.length }) : '') : '';
    if (lvTxt || cubeTxt) text(c, [lvTxt, cubeTxt].filter(Boolean).join('   ·   '), W / 2, H * 0.865, 30, lvTxt ? '#7dff9a' : '#9fc4ff', 'center', 900);
  } else if (rw && rw.total > 0) text(c, t('end.reward', { n: rw.total }), W / 2, H * 0.82, 34, '#ffd34d', 'center', 900);
  else if (rw?.reason === 'lan') text(c, t('end.rewardLan'), W / 2, H * 0.82, 34, '#ffd34d', 'center', 900);
  else if (rw?.reason === 'guest' || !acct) text(c, t('end.rewardNone'), W / 2, H * 0.82, 34, '#ffd34d', 'center', 900);
  text(c, t('end.toLobby'), W / 2, H * 0.9, 28, '#cfd8e6');
  c.restore();
}

// ---- gorev ekranlari (v0.0.2: Muammer'in 14 final ekrani, client/tasks.ts) ----
let taskUI: TaskUI | null = null;
function openTask(s: Station, step = 0) {
  openPanel('task'); taskUI?.close();
  net.send({ t: 'taskStart', id: s.id }); const t0 = performance.now();
  const g = taskGame(s, step); // v0.0.7 (1) Mars: istasyon -> mevcut panel (cok adimlida adimin paneli)
  const mk = marsPanelKey(s.id, step); // v0.0.7 (2): Mars final gorev panelleri (cozum yine g.game kuraliyla dogrulanir)
  const ck = cargoPanelKey(s.id, step); // v0.1.0 (1): Kargo Gemisi katmanli gorev panelleri
  const open = mk ? (h: HTMLElement, o: Parameters<typeof openTaskScreen>[2]) => openMarsTaskScreen(h, mk, o)
    : ck ? (h: HTMLElement, o: Parameters<typeof openTaskScreen>[2]) => openCargoTaskScreen(h, ck, o, step)
    : (h: HTMLElement, o: Parameters<typeof openTaskScreen>[2]) => openTaskScreen(h, g.game, o);
  taskUI = open($('task'), {
    sfx: n => sfx(n),
    onClose: () => { taskUI = null; if (st.panel === 'task') closePanel(); },
    onDone: a => { const wait = Math.max(0, g.minMs + 150 - (performance.now() - t0));
      setTimeout(() => { net.send({ t: 'taskDone', id: s.id, a }); taskUI?.close(); taskUI = null; if (st.panel === 'task') closePanel(); toast(t('task.done')); }, wait); },
  });
}

// ---- sohbet ----
function renderChat() {
  st.unread = 0;
  const log = $('chatLog'); log.innerHTML = '';
  // v0.0.4 (Zeyd): en yeni mesaj en ustte; yeni gelen ustte belirir
  for (const m of newestFirst(st.chat)) {
    const p = st.room?.players.find(q => q.id === m.from);
    const row = document.createElement('div'); row.className = 'cmsg' + (m.dead ? ' dead' : '');
    const n = document.createElement('b'); n.textContent = (p?.name ?? '?') + ': '; n.style.color = p ? COLORS[p.color].hex : '#fff';
    if (p?.admin) { const b = document.createElement('span'); b.className = 'admchat'; b.textContent = 'ADMIN'; n.append(b, document.createTextNode(' ')); }
    if (m.photo) { const im = document.createElement('img'); im.src = m.photo; im.className = 'cphoto'; im.alt = t('photo.alt'); im.style.cssText = 'display:block;max-width:320px;width:100%;border-radius:8px;margin-top:4px;border:3px solid #fff3d6'; row.append(n, document.createTextNode('📷 ' + t('photo.shared')), im); }
    else row.append(n, document.createTextNode(m.text));
    log.appendChild(row);
  }
  // v0.0.7 (1) Photographer: toplantida cektigin fotograflari sohbete paylas
  if (st.role?.kind === 'photographer' && st.phase === 'meeting' && st.me.alive && st.photos.length) {
    const bar = document.createElement('div'); bar.className = 'cmsg photobar'; bar.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;align-items:center';
    bar.append(document.createTextNode('📷 ' + t('photo.shareHint')));
    st.photos.forEach((d, i) => {
      const b = document.createElement('button'); b.disabled = !!st.photoShared[i]; b.style.cssText = 'padding:2px;border-radius:8px;width:auto;height:auto';
      const im = document.createElement('img'); im.src = d; im.style.cssText = 'width:96px;height:54px;object-fit:cover;display:block;border-radius:6px'; b.append(im);
      b.title = st.photoShared[i] ? t('photo.sharedAlready') : t('photo.share');
      b.onclick = () => { net.send({ t: 'photoShare', idx: i }); b.disabled = true; };
      bar.append(b);
    });
    log.prepend(bar);
  }
  log.firstElementChild?.classList.add('new');
  log.scrollTop = 0;
}
const chatIn = $<HTMLInputElement>('chatIn');
const sendChat = () => { const v = chatIn.value.trim(); if (v) net.send({ t: 'chat', text: v }); chatIn.value = ''; };
chatIn.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') sendChat(); };
$('chatSend').onclick = sendChat;

const FARM_MAP_COLOR: Record<string, string> = {
  Tarla: '#d2b15a', 'Köprü (yatay)': '#c4a06a', 'Köprü (dikey)': '#c4a06a', Gişe: '#c9843a', Depo: '#b7773a',
  'Kümes 2': '#c9894a', 'Kamera Odası': '#8aa0b8', Giriş: '#c9a06a', Kiler: '#b88958', 'Kupa Odası': '#c9a05a',
  'Sağlık Odası': '#d9e4ea', 'Yemek Salonu': '#d7b07a', Banyolar: '#9ec4d4', Havuz: '#3aa7d8', 'Traktör Hangarı': '#8d6a45',
  Kümesler: '#c9894a', Market: '#d08a4a', Çardak: '#7faf55', Çiftlik: '#6fbf4a', Patika: '#c2a36a', 'Büyük Çimenlik': '#6fbf4a',
};
function drawMapOverlay(c: CanvasRenderingContext2D, self: { x: number; y: number }) {
  const P = UI.mapPanel, m = PM();
  c.fillStyle = '#000a'; c.fillRect(0, 0, W, H);
  c.fillStyle = '#1b3a5ce8'; rr(c, P.x, P.y, P.w, P.h, 24); c.fill();
  const MB = m.bounds, bx0 = MB.x0, by0 = MB.y0, bw = MB.x1 - MB.x0, bh = MB.y1 - MB.y0;
  const sc = Math.min((P.w - 80) / bw, (P.h - 90) / bh);
  const ox = P.x + (P.w - bw * sc) / 2, oy = P.y + (P.h - bh * sc) / 2 + 8;
  const Xw = (x: number) => ox + (x - bx0) * sc, Yw = (y: number) => oy + (y - by0) * sc;
  c.save();
  c.beginPath(); c.rect(P.x + 18, P.y + 18, P.w - 36, P.h - 36); c.clip();
  if (usesMapArt()) {
    c.save(); c.translate(ox, oy); c.scale(sc, sc); c.translate(-bx0, -by0);
    c.globalAlpha = 0.95; drawSprite(c, isBeykoz() ? 'map.beykoz' : isCargo() ? 'map.cargo' : 'map.mars', isCargo() || isBeykoz() ? MB.x0 : MB.x0 + bw / 2, isCargo() || isBeykoz() ? MB.y0 : MB.y0 + bh / 2, { w: bw, h: bh }); c.globalAlpha = 1;
    c.restore();
  } else {
    c.fillStyle = '#5aa344'; c.fillRect(Xw(bx0), Yw(by0), bw * sc, bh * sc);
    const rooms = m.rooms.filter(r => r.name !== 'Büyük Çimenlik');
    for (const r of rooms) {
      c.fillStyle = FARM_MAP_COLOR[r.name] ?? '#c9a06a';
      c.fillRect(Xw(r.x0), Yw(r.y0), (r.x1 - r.x0) * sc, (r.y1 - r.y0) * sc);
      c.strokeStyle = '#3a2410'; c.lineWidth = 3; c.strokeRect(Xw(r.x0), Yw(r.y0), (r.x1 - r.x0) * sc, (r.y1 - r.y0) * sc);
      c.strokeStyle = '#f3e0b8aa'; c.lineWidth = 1.5; c.strokeRect(Xw(r.x0) + 3, Yw(r.y0) + 3, (r.x1 - r.x0) * sc - 6, (r.y1 - r.y0) * sc - 6);
    }
  }
  c.restore();
  const seen = new Set<string>();
  const labels: { t: string; x: number; y: number }[] = [];
  for (const r of m.rooms) {
    if (!usesMapArt() && (r.name === 'Büyük Çimenlik' || r.name === 'Tarla' && seen.has('Tarla'))) continue;
    const label = (getLang() === 'en' ? r.labelEn : undefined) ?? r.label;
    if (seen.has(label)) continue; seen.add(label); seen.add(r.name);
    const oxL = r.name === 'Banyolar' ? 18 : r.name === 'Yemek Salonu' ? -10 : 0;
    labels.push({ t: label, x: Xw((r.x0 + r.x1) / 2) + oxL, y: Yw((r.y0 + r.y1) / 2) });
  }
  c.font = '800 16px "Baloo 2", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const lb of labels) {
    const tw = c.measureText(lb.t).width;
    c.fillStyle = '#fff8e8dd'; c.beginPath(); c.roundRect(lb.x - tw / 2 - 6, lb.y - 11, tw + 12, 22, 8); c.fill();
    c.fillStyle = '#2a180a'; c.fillText(lb.t, lb.x, lb.y);
  }
  const me = meInfo();
  const px = Xw(self.x), py = Yw(self.y);
  c.fillStyle = me ? COLORS[me.color].hex : '#f33'; c.strokeStyle = '#fff'; c.lineWidth = 4;
  c.beginPath(); c.arc(px, py, 11, 0, Math.PI * 2); c.fill(); c.stroke();
  const X = UI.mapClose;
  c.fillStyle = '#b33'; rr(c, X.x, X.y, X.w, X.h, 10); c.fill(); text(c, 'X', X.x + X.w / 2, X.y + X.h / 2, 34);
  hits.push({ x: 0, y: 0, w: W, h: H, act: () => {} });
  hits.push({ ...X, act: closePanel });
}

function drawLoading(c: CanvasRenderingContext2D) {
  c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
  const r = st.room!;
  text(c, 'Gemiye biniliyor...', W / 2, H * 0.42, 64, '#fff', 'center', 800);
  text(c, `Hazır: ${r.loaded.length}/${r.players.length}  (herkes yüklenince başlar)`, W / 2, H * 0.54, 34, '#cfd8e6');
}

function drawReveal(c: CanvasRenderingContext2D) {
  c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
  const role = st.role!, room = st.room!, imp = role.role === 'rooster';
  if (copsOn()) {
    const polis = role.kind === 'polis';
    const g2 = c.createRadialGradient(W / 2, H * 0.62, 50, W / 2, H * 0.62, 700);
    g2.addColorStop(0, polis ? '#0b1a5a' : '#5a0b0b'); g2.addColorStop(1, '#000'); c.fillStyle = g2; c.fillRect(0, 0, W, H);
    text(c, t(polis ? 'side.polis' : 'side.hirsiz'), W / 2, H * 0.16, 140, polis ? '#7aa2ff' : '#ff6b6b', 'center', 900);
    if (spriteDef(polis ? 'roleicon.polis' : 'roleicon.hirsiz')) drawSprite(c, polis ? 'roleicon.polis' : 'roleicon.hirsiz', W * 0.13, H * 0.18, { w: 190, h: 190 });
    text(c, t('reveal.mates', { names: role.teammates.map(id => room.players.find(p => p.id === id)?.name ?? '?').join(', ') || '—' }), W / 2, H * 0.32, 40, '#fff', 'center', 600);
    return;
  }
  const g = c.createRadialGradient(W / 2, H * 0.62, 50, W / 2, H * 0.62, 700);
  g.addColorStop(0, imp ? '#5a0b0b' : '#0b3a5a'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  const rd = roleDef(role.kind);
  const sideCol = role.role === 'chick' ? '#ffd34d' : imp ? '#ff3b3b' : '#8f86ff';
  // v0.0.3: once taraf (Tavuk/Horoz/Civciv), altinda oyuncunun kendi ozel rolu (sadece ona gelir: 'role' mesaji kisiye ozel)
  const rv = revealLines(role.role, rd.id, rd.base);
  text(c, t(rv.side), W / 2, H * 0.14, 150, sideCol, 'center', 900);
  if (rv.role) text(c, t('reveal.role', { role: t(rv.role) }), W / 2, H * 0.235, 64, '#fff3d6', 'center', 800);
  if (!rd.base && spriteDef(`roleicon.${rd.id}`)) drawSprite(c, `roleicon.${rd.id}`, W * 0.13, H * 0.17, { w: 190, h: 190 }); // Muammer rol ikonu (manifest)
  const ids = imp ? [st.you, ...role.teammates] : room.players.map(p => p.id);
  text(c, imp ? (role.teammates.length ? t('reveal.mates', { names: role.teammates.map(id => room.players.find(p => p.id === id)?.name ?? '?').join(', ') }) : t('reveal.alone'))
    : t('reveal.count', { n: role.impostorCount }), W / 2, H * 0.31, 44, '#fff', 'center', 600);
  // yerel oyuncu ortada one cikar
  const others = ids.filter(id => id !== st.you), order: number[] = [];
  others.forEach((id, i) => { if (i % 2) order.push(id); else order.unshift(id); });
  order.splice(Math.ceil(order.length / 2), 0, st.you);
  const gap = Math.min(170, 1500 / Math.max(1, order.length));
  order.forEach((id, i) => {
    const p = room.players.find(q => q.id === id); if (!p) return;
    const x = W / 2 + (i - (order.length - 1) / 2) * gap, mine = id === st.you;
    drawChicken(c, x, H * (mine ? 0.70 : 0.66), COLORS[p.color].hex, 1, 0, mine ? 1.9 : 1.4, false, p.cos, imp ? 'rooster' : mine && role.role === 'chick' ? 'chick' : 'hen', 'reveal');
    text(c, p.name, x, H * (mine ? 0.735 : 0.70), mine ? 34 : 26, imp ? '#ff6b6b' : '#fff');
  });
}

const starField = Array.from({ length: 140 }, (_, i) => ({ x: (i * 7919) % W, y: (i * 104729) % H, r: 1 + (i % 3) }));
function stars(c: CanvasRenderingContext2D, ox: number, oy: number) {
  c.fillStyle = '#ffffff88';
  for (const s of starField) { const x = ((s.x - ox * s.r * 0.3) % W + W) % W, y = ((s.y - oy * s.r * 0.3) % H + H) % H; c.fillRect(x, y, s.r, s.r); }
}

/** Iletisim sabotaji: Tavuk gorev listesi ve gorev kullanimi gizli. */
function tasksHidden() { return st.sab.kind === 'comms' && st.role?.role !== 'rooster' && st.phase === 'playing'; }
(window as unknown as { __uuDbg: unknown }).__uuDbg = { net, tasksHidden, openTask: (id: string) => openTask(stationById(id)!), openPanel: (p: string) => openPanel(p as Parameters<typeof openPanel>[0]) }; // test kancasi
requestAnimationFrame(loop);

/** v0.0.5 (4): konusma isareti (mikrofon) */
function drawMic(c: CanvasRenderingContext2D, x: number, y: number, r: number, on: boolean) {
  c.save(); c.fillStyle = on ? '#2fbf55' : '#555'; c.strokeStyle = '#0b3a17'; c.lineWidth = Math.max(2, r / 6); c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = '#fff'; c.beginPath(); c.roundRect(x - r * 0.22, y - r * 0.62, r * 0.44, r * 0.8, r * 0.22); c.fill();
  c.strokeStyle = '#fff'; c.lineWidth = Math.max(2, r / 8); c.beginPath(); c.arc(x, y - r * 0.12, r * 0.42, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke(); c.beginPath(); c.moveTo(x, y + r * 0.3); c.lineTo(x, y + r * 0.6); c.stroke(); c.restore();
}
/** Kirmizi "ADMIN" rozeti (isimligin ustunde; isimlik/rozet stiliyle: koyu kenar, kalin yazi). */
function drawAdminBadge(c: CanvasRenderingContext2D, x: number, y: number) {
  c.save(); c.font = '900 22px "Baloo 2", system-ui, sans-serif';
  const w = c.measureText('ADMIN').width + 26, h = 30;
  c.fillStyle = '#2a0b0b'; rr(c, x - w / 2, y - h / 2 + 3, w, h, 10); c.fill();
  const g = c.createLinearGradient(0, y - h / 2, 0, y + h / 2); g.addColorStop(0, '#ff4a3d'); g.addColorStop(1, '#c4161c');
  c.fillStyle = g; c.strokeStyle = '#5a0d0d'; c.lineWidth = 3; rr(c, x - w / 2, y - h / 2, w, h, 10); c.fill(); c.stroke();
  c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ADMIN', x, y + 1); c.restore();
}

// ---------- v0.0.8 (1) son 4 rol: Security Guard, Sherlock Holmes, Chameleon, Custodian ----------
function VENTS(): Vent[] { return st.vents ?? MAPS[st.map].vents; }
/** Chameleon takma id'leri (oda listesinde olmayan, lk tasiyan oyuncular) */
function aliasInfos(room: RoomMsg): PlayerInfo[] {
  const out: PlayerInfo[] = [];
  for (const [id, o] of st.others) if (o.lk !== undefined && o.buf.length && !room.players.some(p => p.id === id) && room.players.length) out.push({ ...room.players[0], id, host: false, connected: true });
  return out;
}
function lookOf(room: RoomMsg, info: PlayerInfo, lk: number): PlayerInfo {
  const L = room.players.find(p => p.id === lk); if (!L) return info;
  return { ...L, id: info.id, host: false, connected: true, dead: false };
}
function guardViewButton(c: CanvasRenderingContext2D) {
  const X2 = hudRect('ability2'), ok = st.guardCams > 0 && st.sab.kind !== 'comms';
  button(c, X2, 'role.securityGuard.2', st.cam.open && st.cam.guard ? t('ab.camHide') : t('ab.camView'), ok, ok ? () => net.send({ t: 'ability', action: st.cam.open && st.cam.guard ? 'unview' : 'view' }) : null, '#7dd3ff');
}
function roosterButtonV008(c: CanvasRenderingContext2D, a: ReturnType<typeof actions>, X1: { x: number; y: number; w: number; h: number }) {
  const kind = st.role!.kind, left = a.abilityLeft > 0 ? String(Math.ceil(a.abilityLeft / 1000)) : '';
  if (kind === 'chameleon') {
    const dis = performance.now() < st.disguiseUntil, dl = st.disguiseUntil - performance.now();
    const disLbl = dis ? (Number.isFinite(dl) ? `${t('ab.revert')} (${Math.ceil(dl / 1000)})` : t('ab.revert')) : (left || t('ab.disguise'));
    button(c, X1, dis ? 'toggle.chameleon-reveal' : 'role.chameleon', disLbl, !!a.ability, a.ability ?? null, '#ff6b6b');
  } else button(c, X1, 'role.custodian', left || (t('ab.openVent') + ' (' + st.ventsLeft + ')'), !!a.ability, a.ability ?? null, '#ff6b6b');
}
function roleHudV008(c: CanvasRenderingContext2D, kind: string) {
  const now = performance.now();
  if (kind === 'sherlock' && now < st.researchUntil) {
    const P = R(0.010, 0.350, 0.200, 0.050); c.fillStyle = '#0b1a2acc'; rr(c, P.x, P.y, P.w, P.h, 12); c.fill();
    text(c, t('ab.researching', { s: Math.ceil((st.researchUntil - now) / 1000) }), P.x + 14, P.y + P.h / 2, 22, '#9fd8ff', 'left', 800);
  } else if (kind === 'chameleon' && now < st.disguiseUntil) {
    const P = R(0.010, 0.350, 0.200, 0.050), tg = st.room?.players.find(p => p.id === st.disguiseAs);
    c.fillStyle = '#2a0b0bcc'; rr(c, P.x, P.y, P.w, P.h, 12); c.fill();
    text(c, t('ab.disguised', { name: tg?.name ?? '?' }) + (Number.isFinite(st.disguiseUntil) ? ' · ' + Math.ceil((st.disguiseUntil - now) / 1000) : ''), P.x + 14, P.y + P.h / 2, 22, tg ? COLORS[tg.color].hex : '#fff', 'left', 800);
  } else if (kind === 'custodian') {
    const P = R(0.010, 0.350, 0.200, 0.050); c.fillStyle = '#2a0b0bcc'; rr(c, P.x, P.y, P.w, P.h, 12); c.fill();
    text(c, t('ab.ventsLeft', { n: st.ventsLeft }) + ' / ' + CUSTODIAN_MAX_VENTS, P.x + 14, P.y + P.h / 2, 22, '#ffb3b3', 'left', 800);
  }
}
/** v0.0.9 (2) Custodian'in actigi ventler: Ciftlik'te gercek vent izgarasi (farm-vent-sheet 0. kare; acilirken cizilmez), Mars'ta 1:1 kapsul (274x186). */
function drawMadeVents(c: CanvasRenderingContext2D) {
  if (!st.vents) return;
  for (const v of st.vents.slice(PM().vents.length)) {
    if (isMars()) { drawSprite(c, 'map.mars.v1.teleport_pod', v.x, v.y, { w: 274, h: 186 }); continue; }
    if (hasActiveAnimAt('vent', v.x, v.y)) continue;
    if (!drawVentClosed(c, v.x, v.y)) drawSprite(c, 'prop.vent', v.x, v.y, { w: 100 });
  }
}
/** Kapali vent / kapsul her zaman haritada durur; giris-cikis yalnizca mevcut kapagi acar/kapatir. */
function drawMapVents(c: CanvasRenderingContext2D) {
  if (st.map === 'lobby') return;
  for (const v of VENTS()) {
    if (isMars()) { drawSprite(c, 'map.mars.v1.teleport_pod', v.x, v.y, { w: 274, h: 186 }); continue; }
    if (hasActiveAnimAt('vent', v.x, v.y)) continue;
    drawVentClosed(c, v.x, v.y);
  }
}

/** v0.0.9 (2) Chameleon oyuncu secici paneli: canli oyuncular (kendisi haric), renk + isim; tiklayinca o kiliga girer. */
function drawChameleonPanel(c: CanvasRenderingContext2D, room: RoomMsg) {
  const alive = room.players.filter(p => !p.dead && p.id !== st.you);
  const P = R(0.24, 0.16, 0.52, 0.64);
  c.fillStyle = '#180b12ee'; rr(c, P.x, P.y, P.w, P.h, 22); c.fill(); c.strokeStyle = '#ff6b6b'; c.lineWidth = 4; c.stroke();
  hits.push({ ...P, act: () => {} });
  text(c, t('ab.disguisePick'), P.x + P.w / 2, P.y + 42, 32, '#ffd3d3', 'center', 900);
  const X = { x: P.x + P.w - 58, y: P.y + 12, w: 46, h: 46 };
  text(c, '✕', X.x + 23, X.y + 23, 34, '#fff', 'center', 900);
  hits.push({ ...X, act: () => { st.chameleonPanel = false; } });
  if (!alive.length) { text(c, t('ab.noTargets'), P.x + P.w / 2, P.y + P.h / 2, 28, '#ccc', 'center', 700); return; }
  const cols = alive.length > 6 ? 2 : 1, pad = 24, gap = 14;
  const cw = (P.w - pad * 2 - gap * (cols - 1)) / cols;
  const rows = Math.ceil(alive.length / cols);
  const ch = Math.min(76, (P.h - 96 - gap * Math.max(0, rows - 1)) / Math.max(1, rows));
  alive.forEach((pl, i) => {
    const col = i % cols, row = Math.floor(i / cols);
    const B = { x: P.x + pad + col * (cw + gap), y: P.y + 82 + row * (ch + gap), w: cw, h: ch };
    c.fillStyle = '#2d1620'; rr(c, B.x, B.y, B.w, B.h, 14); c.fill();
    c.strokeStyle = COLORS[pl.color].hex; c.lineWidth = 3; c.stroke();
    c.fillStyle = COLORS[pl.color].hex; c.beginPath(); c.arc(B.x + 34, B.y + B.h / 2, 18, 0, Math.PI * 2); c.fill();
    text(c, pl.name, B.x + 66, B.y + B.h / 2 - 9, 24, '#fff', 'left', 800);
    text(c, t(`color.${COLORS[pl.color].id}`), B.x + 66, B.y + B.h / 2 + 15, 17, COLORS[pl.color].hex, 'left', 700);
    hits.push({ ...B, act: () => { st.chameleonPanel = false; net.send({ t: 'ability', target: pl.id }); } });
  });
}

/** v0.0.9 (2) HUD buton & joystick duzenleme ekrani ("Ayarla"). */
function drawHudEditor(c: CanvasRenderingContext2D) {
  c.fillStyle = 'rgba(6, 10, 18, 0.72)'; c.fillRect(0, 0, W, H);
  const bar = { x: 180, y: 24, w: W - 360, h: 112 };
  c.fillStyle = '#121b2cf2'; rr(c, bar.x, bar.y, bar.w, bar.h, 20); c.fill(); c.strokeStyle = '#ffd34d'; c.lineWidth = 3; c.stroke();
  text(c, t('hud.title'), bar.x + 28, bar.y + 34, 26, '#ffd34d', 'left', 900);
  const sel = hudEdit.sel, cur = getHudSlot(sel);
  text(c, `${t(`hud.slot.${sel}`)}  (${Math.round(cur.scale * 100)}%)`, bar.x + 28, bar.y + 78, 24, '#e8eef7', 'left', 700);
  const mkBtn = (x: number, y: number, w: number, h: number, lbl: string, bg: string, act: () => void) => {
    c.fillStyle = bg; rr(c, x, y, w, h, 12); c.fill();
    text(c, lbl, x + w / 2, y + h / 2, 24, '#fff', 'center', 800);
    hits.push({ x, y, w, h, act });
  };
  mkBtn(bar.x + 480, bar.y + 46, 62, 50, '−', '#2c3d59', () => { setHudSlot(sel, { scale: cur.scale - 0.1 }); saveHudLayout(); });
  mkBtn(bar.x + 554, bar.y + 46, 62, 50, '+', '#2c3d59', () => { setHudSlot(sel, { scale: cur.scale + 0.1 }); saveHudLayout(); });
  mkBtn(bar.x + bar.w - 490, bar.y + 32, 240, 56, t('hud.reset'), '#7a2b2b', () => { resetHudLayout(); });
  mkBtn(bar.x + bar.w - 236, bar.y + 32, 212, 56, t('hud.done'), '#26734d', () => { closeHudEdit(); });

  const jp = hudJoyPad();
  c.save();
  c.fillStyle = sel === 'joystick' ? 'rgba(255,211,77,0.22)' : 'rgba(255,255,255,0.12)';
  c.strokeStyle = sel === 'joystick' ? '#ffd34d' : '#ffffffaa';
  c.lineWidth = sel === 'joystick' ? 6 : 4;
  c.setLineDash([12, 8]);
  c.beginPath(); c.arc(jp.x, jp.y, jp.r, 0, Math.PI * 2); c.fill(); c.stroke();
  c.setLineDash([]);
  text(c, t('hud.slot.joystick'), jp.x, jp.y, 24, '#fff', 'center', 800);
  c.restore();

  const iconOf: Record<Exclude<HudSlot, 'joystick'>, string> = { use: 'use', report: 'report', kill: 'kill', vent: 'vent', ability: 'role.chameleon', ability2: 'role.ghost', ability3: 'role.bomber' };
  for (const sl of HUD_SLOTS) {
    if (sl === 'joystick') continue;
    const r = hudRect(sl);
    drawButton(c, r, iconOf[sl], t(`hud.slot.${sl}`), true, sl === sel ? '#ffd34d' : '#7dd3ff');
    c.save();
    c.strokeStyle = sl === sel ? '#ffd34d' : '#ffffff99';
    c.lineWidth = sl === sel ? 6 : 3;
    c.setLineDash([10, 6]);
    rr(c, r.x - 4, r.y - 4, r.w + 8, r.h + 8, 18); c.stroke();
    c.restore();
  }
}

// v0.0.9 (1) dokular kalici olarak yuklenemezse kucuk bir uyari + "Tekrar dene" dugmesi
{
  const box = $('texRetry');
  const upd = () => { const n = failedImageCount(); box.hidden = n === 0; if (n) { $('texRetryTxt').textContent = t('tex.failed', { n }); $('texRetryBtn').textContent = t('tex.retry'); } };
  onImgStatus(upd);
  $('texRetryBtn').onclick = () => { retryFailedImages(); upd(); };
  document.getElementById('langToggle')?.addEventListener('click', () => setTimeout(upd));
}
