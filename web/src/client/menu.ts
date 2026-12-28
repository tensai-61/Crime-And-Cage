// Ana menu (Muammer tasarimi): logo, ciftlik avlusu, Kostum / Ayarlar / Baslat, EN/TR.
// Baslat -> Kod gir / Lobi bul / Lobi olustur / Local. Kostum ve profil ayarlari localStorage'da (hesaplar sonra).
import { t, setLang, getLang, type Lang } from '../shared/i18n/index.js';
import { COLORS, DEFAULT_SETTINGS, SETTING_SPECS, MAX_PLAYERS, MIN_PLAYERS } from '../shared/constants.js';
import { TRAINING_BOTS } from '../server/local.js';
import { COS_ITEMS, COS_SLOTS, DEFAULT_COS, sanitizeCos, type Cos, type CosSlot } from '../shared/cosmetics.js';
import type { ClientMsg, LobbySummary } from '../shared/protocol.js';
import { drawChicken } from './chicken.js';
import { drawPet, petOf } from './pets.js';
import { NOTES, VERSION_LABEL } from '../shared/version.js';
import { spriteDef } from './art.js';
import { setVolumes, playMusic } from './sound.js';
import { acct, api, authToken, displayName, myCos, onAcct, logout, refreshAcct, GUEST_KEY } from './account.js';
import { itemKey, owns, sanitizeWallet } from '../shared/economy.js';
import { roleInfoGroups } from '../shared/roles/index.js';
import { initMarket, openMarket, renderMarketIfOpen, samanIconCss, itemLabel, slotLabel, drawItemThumb } from './market.js';
import { initFriends } from './friends.js';
import { applyPacks, downloadTemplate, importPackFile, renderPackSettings } from './texturepack.js';

export interface Profile { name: string; lang: Lang; sfx: number; music: number; color: number; /** v0.0.5 (3) */ mute: boolean; /** v0.0.5 (4) sesli sohbet sesi 0..1, mikrofon cihazi */ voice: number; micDev: string; /** Antrenman toplam oyuncu (sen + botlar) */ train: number; /** v0.0.9 (1) sanal joystick: auto | on | off */ joystick: 'auto' | 'on' | 'off' }
interface Deps {
  send(m: ClientMsg): void; goFull(): void; applyStaticText(): void;
  inLobby(): boolean; myColor(): number; onNameChange(n: string): void;
  train(m: ClientMsg): void;
}
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const load = <T>(k: string, d: T): T => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v ?? d; } catch { return d; } };

export const profile: Profile = { name: '', lang: getLang(), sfx: 0.8, music: 0.4, color: 0, mute: false, voice: 1, micDev: '', train: TRAINING_BOTS + 1, joystick: 'auto', ...load<Partial<Profile>>('cc.prof', {}) };
if (!profile.name) profile.name = (localStorage.getItem('uu-name') || '').slice(0, 12);
/** v0.0.5: kostum hesapta (sunucu); hesapsiz = varsayilan. */
export let cos: Cos = myCos();
onAcct(() => { cos = myCos(); });
void sanitizeCos; void load;
/** Antrenman toplam oyuncu: oyunun sinirlari (MIN_PLAYERS..MAX_PLAYERS). */
export const clampTrain = (n: unknown) => Math.max(MIN_PLAYERS, Math.min(MAX_PLAYERS, Math.round(Number(n)) || TRAINING_BOTS + 1));
const saveProfile = () => localStorage.setItem('cc.prof', JSON.stringify(profile));
profile.train = clampTrain(profile.train);
setVolumes(profile.sfx, profile.music, profile.mute);

/** Isim yoksa (ilk acilis) rastgele bir civciv adi. */
/** v0.0.5: hesap adi; hesapsiz 'Anonymous' (sunucu da ayni kurali uygular). */
export function ensureName(): string { return displayName(); }

let D: Deps;
let lobbies: LobbySummary[] = [];
const createSettings: Record<string, number | boolean> = {};
const CREATE_KEYS = ['gameMode', 'publicLobby', 'voiceChat', 'impostors', 'polisCount', 'matchMin', 'matchSec', 'killCooldown', 'playerSpeed', 'crewVision', 'impostorVision', 'killDistance', 'discussionTime', 'votingTime', 'emergencyMeetings', 'commonTasks', 'longTasks', 'shortTasks', 'confirmEjects', 'anonymousVotes'];

function openM(id: string | null) {
  for (const p of ['startPanel', 'cosPanel', 'profPanel', 'notesPanel', 'accPanel', 'marketPanel', 'rolePanel', 'creditsPanel', 'terfiPanel', 'friendsPanel', 'modPanel']) $(p).hidden = p !== id;
}
export function closeMenuPanels() { openM(null); }
function view(v: 'home' | 'code' | 'find' | 'create') {
  for (const x of ['home', 'code', 'find', 'create']) $(`sp-${x}`).hidden = x !== v;
  $('spTitle').textContent = t(v === 'home' ? 'start.title' : `start.${v}`);
  if (v === 'find') refreshLobbies();
  if (v === 'create') renderCreate();
  if (v === 'code') setTimeout(() => $('code').focus(), 50);
}
function err(s: string) { $('menuErr').textContent = s; }

/** DOM tuvali: bitmap = mantiksal boyut x sahne olcegi x devicePixelRatio (bulaniklik yok). Mantiksal birimle ciz. */
export function hiDpi(cv: HTMLCanvasElement, lw: number, lh: number): CanvasRenderingContext2D {
  const stage = document.getElementById('stage')!, sc = stage.getBoundingClientRect().width / 1920 || 1;
  const k = Math.min(3, Math.max(1, sc * (window.devicePixelRatio || 1)));
  const bw = Math.round(lw * k), bh = Math.round(lh * k);
  if (cv.width !== bw || cv.height !== bh) { cv.width = bw; cv.height = bh; cv.style.width = `${lw}px`; cv.style.height = `${lh}px`; }
  const c = cv.getContext('2d')!; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, bw, bh); c.setTransform(k, 0, 0, k, 0, 0);
  c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; return c;
}
// ---- menu karakter dizisi (main-menu-lobby.jpg): 5 tavuk, ortadaki oyuncunun kendisi ----
const LINEUP_X = [300, 622, 947, 1268, 1586];
const hexOf = (id: string) => COLORS.find(c => c.id === id)!.hex;
const NPC: { hex: string; kind: 'hen' | 'rooster'; cos?: Cos }[] = [
  { hex: hexOf('red'), kind: 'rooster' }, { hex: hexOf('blue'), kind: 'hen' }, { hex: '', kind: 'hen' },
  { hex: hexOf('green'), kind: 'hen' }, { hex: hexOf('yellow'), kind: 'hen', cos: { ...DEFAULT_COS, hat: Math.max(0, COS_ITEMS.hat.indexOf('tophat')) } },
];
export function drawPreview(id = 'mPreview', color = profile.color) {
  if (id === 'mPreview') { drawLineup(color); return; }
  const cv = $<HTMLCanvasElement>(id); if (!cv) return;
  const lw = Number(cv.dataset.lw ||= cv.getAttribute('width')!), lh = Number(cv.dataset.lh ||= cv.getAttribute('height')!), c = hiDpi(cv, lw, lh);
  const s = lh / 260;
  const hex = COLORS[color % COLORS.length].hex;
  // v0.0.5: kostum onizlemesi uc turde (tavuk, horoz, civciv): Muammer her tur icin ayri oturtma yapti; oyunda rolune gore gorunursun
  if (id === 'cosPreview' && lw >= 400) {
    c.save(); c.beginPath(); c.rect(0, 0, lw, lh); c.clip();
    const petId = petOf(cos);
    if (petId) drawPet(c, petId, lw * 0.16, lh - 36 * s, 1, { moving: false, anim: performance.now() / 1000 }, 0.52 * s);
    drawChicken(c, lw * 0.38, lh - 28 * s, hex, 1, 0, 0.78 * s, false, cos, 'hen', 'menu', { noPet: true });
    drawChicken(c, lw * 0.60, lh - 22 * s, hex, 1, 0, 0.88 * s, false, cos, 'rooster', 'menu', { noPet: true });
    drawChicken(c, lw * 0.82, lh - 28 * s, hex, 1, 0, 0.66 * s, false, cos, 'chick', 'menu', { noPet: true });
    c.restore();
    return;
  }
  drawChicken(c, lw / 2, lh - 22 * s, hex, 1, 0, 1.25 * s, false, cos);
}
/** Sus karakterlerinin rengi oyuncunun rengiyle cakismasin (FARMER kirmizi, oyuncu da kirmiziysa FARMER baska renge gecer). */
export function lineupColors(color: number): string[] {
  const mine: string = COLORS[color % COLORS.length].hex, used = new Set<string>([mine]);
  const spare: string[] = ['orange', 'pink', 'purple', 'lightBlue', 'coral', 'maroon', 'turquoise'].map(hexOf);
  return NPC.map((n, i) => {
    if (i === 2) return mine;
    let h = n.hex; if (used.has(h)) h = spare.find(x => !used.has(x) && !NPC.some(m => m.hex === x))!;
    used.add(h); return h;
  });
}
function drawLineup(color: number) {
  const cv = $<HTMLCanvasElement>('mLineup'); if (!cv) return; const c = hiDpi(cv, 1920, 560);
  const cols = lineupColors(color);
  NPC.forEach((n, i) => {
    const mine = i === 2, hex = cols[i];
    drawChicken(c, LINEUP_X[i], 455, hex, 1, 0, 2.2, false, mine ? cos : n.cos, mine ? 'hen' : n.kind, 'menu');
  });
}
function renderMenuName() { $('mName').textContent = ensureName(); $('mName').classList.toggle('admin', !!acct?.admin); drawPreview(); } // v0.0.5 (3): ADMIN rozeti menude de (CSS ::after)

// ---- KOD rozeti (sag ust): davet kodu + oyuncu sayisi; dokununca Kod gir ----
let badgeCode = '';
export function setMenuCode(code: string) { badgeCode = code; renderBadge(); }
function renderBadge() {
  $('mCodeTxt').textContent = `${t('menu.codeLbl')}: ${badgeCode || '——'}`;
  const l = lobbies.find(x => x.code === badgeCode);
  $('mCount').textContent = `${l ? l.players : '—'}/${l ? l.max : MAX_PLAYERS}`;
}

// ---- Surum notlari ----
function renderNotes() {
  const box = $('notesBody'); box.innerHTML = '';
  const en = getLang() === 'en';
  for (const n of NOTES) {
    const h = document.createElement('div'); h.className = 'nver'; h.textContent = `v${n.version}${n.part ? ` (${n.part})` : ''} · ${n.date}`;
    const ul = document.createElement('ul');
    for (const line of en ? n.en : n.tr) { const li = document.createElement('li'); li.textContent = line; ul.appendChild(li); }
    box.append(h, ul);
  }
}
export function openNotes() { renderNotes(); openM('notesPanel'); }

// ---- Kod gir ----
function joinCode(code: string) {
  const c = code.trim().toUpperCase();
  if (!/^[A-Z]{6}$/.test(c)) { err(t('start.codeBad')); return; }
  D.goFull(); err(''); D.send({ t: 'join', auth: authToken(), name: ensureName(), code: c, cos });
}
export function joinLobbyCode(code: string) { joinCode(code); }

// ---- Lobi bul ----
export function onLobbies(list: LobbySummary[]) { lobbies = list; renderLobbies(); renderBadge(); }
function refreshLobbies() { $('lobbyList').innerHTML = `<div class="empty">${t('find.loading')}</div>`; D.send({ t: 'list' }); }
function renderLobbies() {
  const fl = ($('fLang') as HTMLSelectElement).value, fr = +($('fRoost') as HTMLSelectElement).value, fp = ($('fPlayers') as HTMLSelectElement).value, sp = ($('fSpace') as HTMLInputElement).checked;
  const rows = lobbies.filter(l => (fl === 'all' || l.lang === fl) && (!fr || l.roosters === fr) && (!sp || l.players < l.max)
    && (fp === 'all' || (fp === 's' ? l.players <= 5 : fp === 'm' ? l.players >= 6 && l.players <= 10 : l.players >= 11)));
  const box = $('lobbyList'); box.innerHTML = '';
  if (!rows.length) { box.innerHTML = `<div class="empty">${t('find.empty')}</div>`; return; }
  for (const l of rows) {
    const b = document.createElement('button'); b.className = 'lrow'; b.dataset.code = l.code;
    b.innerHTML = `<b></b><span>${l.players}/${l.max}</span><span>🐓 ${l.roosters}</span><span>${l.lang.toUpperCase()}</span><span></span>`;
    (b.children[0] as HTMLElement).textContent = l.host; (b.children[4] as HTMLElement).textContent = l.map;
    b.onclick = () => joinCode(l.code);
    box.appendChild(b);
  }
}

// ---- Lobi olustur (once ayarlar) ----
// v0.0.6: +/- satiri yerinde gunceller (tum listeyi yeniden kurmak kaydirmayi/titremeyi yapiyordu)
function renderCreate() {
  const box = $('createRows'); box.innerHTML = '';
  $('btnCreateTest').hidden = !acct?.admin; // v0.0.6 (1): sadece admin hesabina; sunucu ayrica dogrular
  for (const key of CREATE_KEYS) {
    const spec = SETTING_SPECS[key]; if (!spec) continue;
    let v = createSettings[key] ?? (DEFAULT_SETTINGS as unknown as Record<string, number | boolean>)[key];
    const show = () => spec.kind === 'bool' ? t(v ? 'on' : 'off') : spec.kind === 'enum' ? t(spec.values[v as number]) : `${v}${spec.unit ? t('unit.' + spec.unit) : ''}`;
    const row = document.createElement('div'); row.className = 'row'; row.dataset.key = key;
    const lbl = document.createElement('span'); lbl.className = 'lbl'; lbl.textContent = t(spec.label);
    const val = document.createElement('span'); val.className = 'val';
    val.textContent = show();
    if (key === 'impostors') { const n = document.createElement('span'); n.className = 'note'; n.textContent = t('create.roosterNote'); lbl.appendChild(n); }
    const mk = (txt: string, d: number) => {
      const b = document.createElement('button'); b.textContent = txt;
      b.onclick = () => {
        let nv: number | boolean;
        if (spec.kind === 'bool') nv = !v;
        else if (spec.kind === 'enum' || spec.kind === 'opts') nv = Math.max(0, Math.min(spec.values.length - 1, (v as number) + d));
        else nv = Math.round(Math.max(spec.min, Math.min(spec.max, (v as number) + d * spec.step)) * 100) / 100;
        createSettings[key] = nv; v = nv; val.textContent = show();
      };
      return b;
    };
    row.append(lbl, mk('-', -1), val, mk('+', 1));
    box.appendChild(row);
  }
}
function create(test = false) { D.goFull(); err(''); D.send({ t: 'create', auth: authToken(), name: ensureName(), cos, lang: getLang(), settings: { ...createSettings }, ...(test ? { test: true } : {}) }); }

// ---- Local ----
type Desk = { discover(): Promise<{ url: string; local: number }[]> };
export async function goLocal() {
  err(''); D.goFull();
  const desk = (window as unknown as { ccDesktop?: Desk }).ccDesktop;
  if (desk) {
    // exe: ayni agdaki diger exe hostlarini UDP yayiniyla bul; Local lobisi olan varsa oraya gec
    $('menuErr').textContent = t('local.searching');
    try {
      const hosts = (await desk.discover()).filter(h => h.local > 0);
      if (hosts.length) { location.href = `${hosts[0].url}/?local=1`; return; }
    } catch { /* yoksa kendi sunucumuz */ }
    err('');
  }
  D.send({ t: 'local', auth: authToken(), name: ensureName(), cos, lang: getLang() });
}

// ---- Kostum ----
let cosSlot: CosSlot = 'hat';
function renderCos() {
  const tabs = $('cosTabs'); tabs.innerHTML = '';
  for (const s of COS_SLOTS) {
    const b = document.createElement('button'); b.className = 'tab' + (s === cosSlot ? ' on' : ''); b.textContent = slotLabel(s); b.dataset.slot = s;
    b.onclick = () => { cosSlot = s; renderCos(); }; tabs.appendChild(b);
  }
  const items = $('cosItems'); items.innerHTML = '';
  COS_ITEMS[cosSlot].forEach((id, i) => {
    const mine = !!acct && owns(sanitizeWallet({ owned: acct.owned }), itemKey(cosSlot, i));
    const b = document.createElement('button'); b.className = 'item' + (cos[cosSlot] === i ? ' on' : '') + (mine || i === 0 ? '' : ' locked'); b.dataset.item = String(i);
    // v0.0.3: her kostum icin gorsel kucuk resim (atlas'tan tavuk uzerinde) + altinda adi
    const cv = document.createElement('canvas'); cv.className = 'cthumb'; cv.width = 140; cv.height = 140; cv.dataset.slot = cosSlot; cv.dataset.i = String(i);
    const lab = document.createElement('span'); lab.className = 'clab'; lab.textContent = i === 0 ? t('cos.none') : itemLabel(`${cosSlot}.${id}`);
    b.append(cv, lab); b.title = lab.textContent;
    b.onclick = async () => {
      if (!acct) { cosMsg(t('acc.needLogin')); return; }
      if (!mine && i !== 0) { cosMsg(t('cos.locked')); return; }
      const want = { ...cos, [cosSlot]: i }, r = await api('profile', { cos: want });
      if (!r.ok) { cosMsg(t(`acc.err.${r.err === 'offline' ? 'offline' : 'other'}`)); return; }
      renderCos(); renderMenuName(); if (D.inLobby()) D.send({ t: 'profile', cos });
    };
    items.appendChild(b);
  });
  drawPreview('cosPreview', D.inLobby() ? D.myColor() : profile.color);
  drawThumbs();
  cosMsg(acct ? '' : t('acc.anon'));
}
function cosMsg(s: string) { let el = document.getElementById('cosMsg'); if (!el) { el = document.createElement('div'); el.id = 'cosMsg'; el.className = 'amsg'; $('cosItems').after(el); } el.textContent = s; }
/** Kostum kucuk resimleri: renkli tavuk + yalnizca o slotun esyasi. Gorseller gec yuklenirse birkac kez yeniden cizer. */
function drawThumbs(tries = 0) {
  const hex = COLORS[(D.inLobby() ? D.myColor() : profile.color) % COLORS.length].hex;
  for (const cv of Array.from(document.querySelectorAll<HTMLCanvasElement>('#cosItems canvas.cthumb'))) {
    const slot = cv.dataset.slot as CosSlot, i = Number(cv.dataset.i), c = hiDpi(cv, 140, 140);
    c.clearRect(0, 0, 140, 140);
    drawItemThumb(c, slot, i, hex);
  }
  if (tries < 6) setTimeout(() => { if (!$('cosPanel').hidden) drawThumbs(tries + 1); }, 250 + tries * 250);
}
export function openCostume() { renderCos(); openM('cosPanel'); }

// ---- Rol Bilgisi (v0.0.5, Zeyd): oyunda olan her rol icin kisa aciklama (i18n role.*.name/desc) ----
function renderRoles() {
  const host = $('roleList'); host.innerHTML = '';
  for (const [side, list] of roleInfoGroups()) {
    const h = document.createElement('div'); h.className = 'rsec'; h.textContent = t(`side.${side}.plural`); host.appendChild(h);
    for (const id of list) {
      const row = document.createElement('div'); row.className = 'rrow';
      const b = document.createElement('b'); b.textContent = t(`role.${id}.name`);
      const d = document.createElement('span'); d.textContent = t(`role.${id}.desc`);
      row.append(b, d); host.appendChild(row);
    }
  }
}
export function openRoleInfo() { renderRoles(); openM('rolePanel'); }

// ---- Profil ayarlari ----
function renderProf() {
  const nm = $('pName') as HTMLInputElement; nm.value = displayName(); nm.disabled = false; // v0.0.6: misafir de takma ad secebilir
  $('accState').textContent = acct ? t('acc.signedIn', { email: acct.email }) : ''; $('accState').classList.toggle('admin', !!acct?.admin); // v0.0.5: Ayarlar'da bilgilendirme yazisi yok (Zeyd)
  $('btnAccCreate').hidden = !!acct; $('btnAccLogin').hidden = !!acct; $('btnAccLogout').hidden = !acct;
  ($('pLang') as HTMLSelectElement).value = getLang();
  ($('pSfx') as HTMLInputElement).value = String(Math.round(profile.sfx * 100));
  ($('pMusic') as HTMLInputElement).value = String(Math.round(profile.music * 100));
  if (profile.joystick !== 'on' && profile.joystick !== 'off') profile.joystick = 'auto';
  ($('pJoy') as HTMLSelectElement).value = profile.joystick;
  void refreshMicStatus();
  ($('pMute') as HTMLInputElement).checked = profile.mute; ($('pVoice') as HTMLInputElement).value = String(Math.round(profile.voice * 100)); $('pTrainVal').textContent = String(profile.train);
  const packHost2 = document.getElementById('packList'); if (packHost2) renderPackSettings(packHost2);
}
/** v0.0.5: takma ad hesapta. v0.0.6: misafir de degistirebilir (yerelde saklanir; 'Anonymous'/'TEST' ayrilmis). */
export function setName(n: string) {
  const v = n.replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 12); if (!v) return false;
  if (!acct) {
    if (/^(anonymous|test)$/i.test(v)) return false;
    try { localStorage.setItem(GUEST_KEY, v); } catch { /* gizli mod */ }
    renderMenuName(); D.onNameChange(v); if (!$('profPanel').hidden) renderProf(); return true;
  }
  void api('profile', { name: v }).then(r => { if (r.ok) { renderMenuName(); D.onNameChange(v); } if (!$('profPanel').hidden) renderProf(); });
  return true;
}

// ---- Hesap (v0.0.5): giris / kayit + dogrulama kodu / sifremi unuttum ----
type AccMode = 'login' | 'register' | 'verify' | 'forgot' | 'reset';
let accMode: AccMode = 'login';
const val = (id: string) => ($(id) as HTMLInputElement).value;
function accView(m: AccMode, msg = '') {
  accMode = m;
  const show = (id: string, on: boolean) => { $(id).hidden = !on; };
  show('fEmail', true); ($('aEmail') as HTMLInputElement).readOnly = m === 'verify' || m === 'reset';
  show('fCode', m === 'verify' || m === 'reset'); show('fPass', m === 'login' || m === 'register' || m === 'reset'); show('fPass2', m === 'register' || m === 'reset');
  show('aResend', m === 'verify' || m === 'reset'); show('aForgot', m === 'login');
  ($('aPass') as HTMLInputElement).autocomplete = m === 'login' ? 'current-password' : 'new-password';
  $('aPassLbl').textContent = t(m === 'reset' ? 'acc.newPass' : 'acc.pass');
  $('accTitle').textContent = t(m === 'register' ? 'acc.create' : m === 'verify' ? 'acc.verify' : m === 'forgot' || m === 'reset' ? 'acc.forgot' : 'acc.login');
  $('aGo').textContent = t(m === 'register' || m === 'forgot' ? 'acc.send' : m === 'verify' ? 'acc.verify' : m === 'reset' ? 'acc.resetGo' : 'acc.login');
  $('aMsg').textContent = msg; openM('accPanel');
}
const errMsg = (e?: string) => t(`acc.err.${e && ['invalid_credentials', 'invalid_code', 'not_verified', 'rate', 'cooldown', 'weak_password', 'bad_email', 'offline', 'funds', 'owned', 'level', 'points', 'locked', 'expired', 'banned'].includes(e) ? e : 'other'}`);
async function accSubmit() {
  const email = val('aEmail').trim(), pw = val('aPass'), pw2 = val('aPass2'), code = val('aCode').trim();
  if ((accMode === 'register' || accMode === 'reset') && pw !== pw2) { $('aMsg').textContent = t('acc.err.mismatch'); return; }
  $('aGo').setAttribute('disabled', '');
  try {
    if (accMode === 'register') { const r = await api('auth/register', { email, password: pw }); if (r.ok) accView('verify', t('acc.codeSent')); else $('aMsg').textContent = errMsg(r.err); }
    else if (accMode === 'verify') { const r = await api('auth/verify', { email, code }); if (r.ok) { closeMenuPanels(); renderMenuName(); } else $('aMsg').textContent = errMsg(r.err); }
    else if (accMode === 'login') { const r = await api('auth/login', { email, password: pw }); if (r.ok) { closeMenuPanels(); renderMenuName(); } else if (r.err === 'not_verified') accView('verify', errMsg(r.err)); else $('aMsg').textContent = errMsg(r.err); }
    else if (accMode === 'forgot') { const r = await api('auth/forgot', { email }); if (r.ok) accView('reset', t('acc.codeSent')); else $('aMsg').textContent = errMsg(r.err); }
    else { const r = await api('auth/reset', { email, code, password: pw }); if (r.ok) { closeMenuPanels(); renderMenuName(); } else $('aMsg').textContent = errMsg(r.err); }
  } finally { $('aGo').removeAttribute('disabled'); ($('aPass') as HTMLInputElement).value = ''; ($('aPass2') as HTMLInputElement).value = ''; }
}
function setLangAll(l: Lang) { setLang(l); localStorage.setItem('cc.lang', l); localStorage.setItem('cc.langManual', '1'); profile.lang = l; saveProfile(); D.applyStaticText(); updateLangToggle(); for (const f of langHooks) f(); }
const langHooks: (() => void)[] = []; const onLangChange = (f: () => void) => langHooks.push(f);
function updateLangToggle() { $('langToggle').classList.toggle('en', getLang() === 'en'); }

export function initMenu(deps: Deps) {
  D = deps;
  renderMenuName(); updateLangToggle(); renderBadge();
  $('mVer').textContent = VERSION_LABEL + (NOTES[0].part ? ` (${NOTES[0].part})` : ''); // v0.0.6 (1)
  $('btnNotes').onclick = openNotes;
  $('mCode').onclick = () => { err(''); view('code'); openM('startPanel'); if (badgeCode) ($('code') as HTMLInputElement).value = badgeCode; };
  $('btnStart').onclick = () => { err(''); view('home'); openM('startPanel'); };
  $('btnCustomize').onclick = openCostume;
  $('btnSettings').onclick = () => { renderProf(); openM('profPanel'); };
  $('btnRoleInfo').onclick = openRoleInfo;
  $('btnAccCreate').onclick = () => accView('register');
  $('btnAccLogin').onclick = () => accView('login');
  $('btnAccLogout').onclick = () => { void logout().then(() => { renderProf(); renderMenuName(); }); };
  $('aGo').onclick = () => { void accSubmit(); };
  $('aForgot').onclick = e => { e.preventDefault(); accView('forgot'); };
  $('aResend').onclick = async () => { const r = await api('auth/resend', { email: val('aEmail').trim(), kind: accMode === 'reset' ? 'reset' : 'verify' }); $('aMsg').textContent = r.ok ? t('acc.codeSent') : errMsg(r.err); };
  ($('aCode') as HTMLInputElement).oninput = () => { const el = $('aCode') as HTMLInputElement; el.value = el.value.replace(/\D/g, '').slice(0, 6); };
  initMarket({ needLogin: () => accView('login', t('acc.needLogin')), errMsg, open: () => openM('marketPanel') });
  $('btnMarket').onclick = () => openMarket();
  applyPacks();
  initFriends({ join: c => { if (D.inLobby()) { D.send({ t: 'leave' }); setTimeout(() => joinCode(c), 120); } else joinCode(c); }, needLogin: () => accView('login', t('acc.needLogin')), open: () => openM('friendsPanel') });
  const packHost = document.getElementById('packList');
  if (packHost) renderPackSettings(packHost);
  const packFile = document.getElementById('packFile') as HTMLInputElement | null;
  if (packFile) packFile.onchange = async () => { const f = packFile.files?.[0]; packFile.value = ''; if (!f) return; const r = await importPackFile(f); $('packMsg').textContent = r.ok ? t('pack.imported') : t('pack.bad'); if (packHost) renderPackSettings(packHost); };
  const packTpl = document.getElementById('packTpl'); if (packTpl) packTpl.onclick = () => downloadTemplate();
  document.documentElement.style.setProperty('--saman-icon', samanIconCss());
  onAcct(() => { renderMenuName(); $('mSaman').textContent = ''; renderMarketIfOpen(); if (!$('cosPanel').hidden) renderCos(); });
  void refreshAcct();
  $('langToggle').onclick = () => setLangAll(getLang() === 'en' ? 'tr' : 'en');
  for (const b of document.querySelectorAll<HTMLElement>('[data-go]')) b.onclick = () => {
    const g = b.dataset.go!; if (g === 'local') { closeMenuPanels(); void goLocal(); } else if (g === 'train') { closeMenuPanels(); D.goFull(); err(''); D.train({ t: 'create', name: ensureName(), cos, lang: getLang(), bots: profile.train - 1 } as ClientMsg); } else view(g as 'code' | 'find' | 'create');
  };
  for (const b of document.querySelectorAll<HTMLElement>('[data-back]')) b.onclick = () => view('home');
  for (const b of document.querySelectorAll<HTMLElement>('[data-mclose]')) b.onclick = () => closeMenuPanels();
  $('btnJoin').onclick = () => joinCode(($('code') as HTMLInputElement).value);
  const code = $('code') as HTMLInputElement;
  code.oninput = () => { code.value = code.value.toUpperCase().replace(/[^A-Z]/g, ''); };
  code.onkeydown = e => { if (e.key === 'Enter') $('btnJoin').click(); };
  for (const id of ['fLang', 'fRoost', 'fPlayers', 'fSpace']) $(id).onchange = renderLobbies;
  $('btnRefresh').onclick = refreshLobbies;
  $('btnCreate').onclick = () => create();
$('btnCreateTest').onclick = () => create(true);
$('btnCredits').onclick = () => { openM('creditsPanel'); const el = $('credInner'); el.classList.remove('roll'); void el.offsetWidth; el.classList.add('roll'); };
  $('pName').onchange = () => { if (!setName(($('pName') as HTMLInputElement).value)) renderProf(); };
  $('pLang').onchange = () => setLangAll(($('pLang') as HTMLSelectElement).value as Lang);
  const vol = () => { profile.sfx = +($('pSfx') as HTMLInputElement).value / 100; profile.music = +($('pMusic') as HTMLInputElement).value / 100; profile.voice = +($('pVoice') as HTMLInputElement).value / 100; saveProfile(); setVolumes(profile.sfx, profile.music, profile.mute); dispatchEvent(new Event('cc-audio')); };
  $('pSfx').oninput = vol; $('pMusic').oninput = vol; $('pVoice').oninput = vol;
  // v0.0.5 (4) mikrofon secici (adlar izin verildikten sonra gorunur)
  const dev = $('pMicDev') as HTMLSelectElement;
  const fillDev = async () => { try { const l = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput'); dev.length = 1; l.forEach((d, i) => { const o = document.createElement('option'); o.value = d.deviceId; o.textContent = d.label || `${t('prof.micDev')} ${i + 1}`; dev.appendChild(o); }); dev.value = profile.micDev; if (dev.value !== profile.micDev) dev.value = ''; } catch { /* yok */ } };
  dev.onfocus = () => void fillDev(); void fillDev(); setMicDeviceFiller(fillDev);
  dev.onchange = () => { profile.micDev = dev.value; saveProfile(); dispatchEvent(new Event('cc-micdev')); };
  $('pJoy').onchange = () => { const v = ($('pJoy') as HTMLSelectElement).value; profile.joystick = v === 'on' || v === 'off' ? v : 'auto'; saveProfile(); dispatchEvent(new Event('cc-joystick')); };
  $('btnHudEdit').onclick = () => { closeMenuPanels(); dispatchEvent(new Event('cc-hud-edit')); };
  $('micTest').onclick = () => void testMic();
  $('pMute').onchange = () => { profile.mute = ($('pMute') as HTMLInputElement).checked; vol(); };
  const trainBy = (d: number) => { profile.train = clampTrain(profile.train + d); saveProfile(); renderProf(); };
  $('pTrainDn').onclick = () => trainBy(-1); $('pTrainUp').onclick = () => trainBy(1);
  // v0.0.5 (3): sifre goster/gizle (goz dugmesi; erisilebilir etiket)
  for (const inp of Array.from(document.querySelectorAll<HTMLInputElement>('input[type=password]'))) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'eye'; b.textContent = '👁';
    const sync = () => { const on = inp.type === 'text'; b.setAttribute('aria-label', t(on ? 'acc.hidePass' : 'acc.showPass')); b.title = b.getAttribute('aria-label')!; b.setAttribute('aria-pressed', String(on)); b.classList.toggle('on', on); };
    b.onclick = e => { e.preventDefault(); inp.type = inp.type === 'password' ? 'text' : 'password'; sync(); inp.focus(); };
    inp.after(b); sync(); onLangChange(sync);
  }
  ($('fPlayers') as HTMLSelectElement).title = `≤${MAX_PLAYERS}`;
  playMusic('farm_ambience_loop');
  // ?local=1 (exe LAN kesfi ile baska hosta gecince) -> otomatik Local
  if (new URLSearchParams(location.search).get('local') === '1') { history.replaceState(null, '', '/'); void goLocal(); }
}
/** Manifest yuklenince: menu arka plani ve logo (ui.menu.bg / ui.menu.logo), onizleme. */
export function menuArt() {
  const file = (k: string) => (spriteDef(k) as { file?: string } | undefined)?.file;
  void file; // v0.0.2: arka plan CSS image-set (1920/2560), logo seffaf HD katman
  ($('mLogo') as HTMLImageElement).src = '/art/ui/logo@2x.png';
  renderMenuName();
}
export function refreshMenuTexts() { renderMenuName(); renderBadge(); if (!$('notesPanel').hidden) renderNotes(); if (!$('sp-create').hidden) renderCreate(); if (!$('sp-find').hidden) renderLobbies(); if (!$('cosPanel').hidden) renderCos(); }

// ---------- v0.0.9 (1) Mikrofon ve Sesli Sohbet (Ayarlar) ----------
export type MicPerm = 'granted' | 'prompt' | 'denied' | 'unavailable';
let micPerm: MicPerm = 'prompt';
const micOK = () => !!navigator.mediaDevices?.getUserMedia && typeof RTCPeerConnection !== 'undefined';
export async function micPermission(): Promise<MicPerm> {
  if (!micOK() || !window.isSecureContext) return 'unavailable';
  try { const st = await navigator.permissions?.query({ name: 'microphone' as PermissionName }); if (st) return st.state as MicPerm; } catch { /* Safari: Permissions API mikrofonu desteklemez */ }
  return micPerm === 'granted' ? 'granted' : 'prompt';
}
function micHelpText(p: MicPerm) {
  if (p === 'denied') return t('mic.helpDenied');
  if (p === 'unavailable') return t('mic.helpUnavailable');
  if (p === 'granted') return t('mic.helpGranted');
  return t('mic.helpPrompt');
}
export async function refreshMicStatus() {
  micPerm = await micPermission();
  const el = $('micStat'); if (!el) return;
  el.textContent = t('mic.' + micPerm); el.dataset.s = micPerm;
  $('micHelp').textContent = micHelpText(micPerm);
}
let micStop: (() => void) | null = null;
/** "Mikrofon Izni Ver / Test Et": kullanici hareketiyle getUserMedia; canli seviye cubugu ~6 sn. */
async function testMic() {
  micStop?.();
  const bar = $('micLevel'), help = $('micHelp');
  if (!micOK()) { micPerm = 'unavailable'; await refreshMicStatus(); return; }
  let stream: MediaStream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: false }); }
  catch (e) {
    const n = (e as Error).name;
    micPerm = n === 'NotFoundError' ? 'unavailable' : 'denied';
    $('micStat').textContent = t('mic.' + micPerm); $('micStat').dataset.s = micPerm;
    help.textContent = n === 'NotFoundError' ? t('mic.helpNotFound') : n === 'NotReadableError' ? t('mic.helpBusy') : t('mic.helpDenied');
    bar.style.width = '0%';
    return;
  }
  micPerm = 'granted';
  $('micStat').textContent = t('mic.granted'); $('micStat').dataset.s = 'granted';
  help.textContent = t('mic.helpTesting');
  dispatchEvent(new Event('cc-micgranted'));
  void fillMicDevices();
  let ctx: AudioContext | null = null, raf = 0;
  try {
    ctx = new AudioContext(); if (ctx.state === 'suspended') await ctx.resume().catch(() => {});
    const an = ctx.createAnalyser(); an.fftSize = 512; ctx.createMediaStreamSource(stream).connect(an);
    const buf = new Uint8Array(512);
    const loop = () => { an.getByteTimeDomainData(buf); let s = 0; for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; s += v * v; } const lvl = Math.min(1, Math.sqrt(s / buf.length) * 4); bar.style.width = `${Math.round(lvl * 100)}%`; raf = requestAnimationFrame(loop); };
    loop();
  } catch { /* seviye olculemezse yine de izin verildi */ }
  const timer = setTimeout(() => stop(), 8000);
  const stop = () => { clearTimeout(timer); cancelAnimationFrame(raf); for (const tr of stream.getTracks()) tr.stop(); void ctx?.close().catch(() => {}); bar.style.width = '0%'; if (help.textContent === t('mic.helpTesting')) help.textContent = t('mic.helpGranted'); micStop = null; };
  micStop = stop;
}
let fillMicDevices = async () => {};
export const setMicDeviceFiller = (f: () => Promise<void>) => { fillMicDevices = f; };

// ---------- v0.0.9 (1) Super-admin Terfi paneli ----------
interface TerfiRow { id: string; username: string; isAdmin: boolean; isSuperAdmin: boolean }
let terfiRows: TerfiRow[] = [];
const escHtml = (s: string) => s.replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]!));
async function terfiApi(path: string, body?: Record<string, unknown>) {
  const tok = authToken();
  const r = await fetch(`/api/${path}`, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', ...(tok ? { authorization: `Bearer ${tok}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, ...(await r.json().catch(() => ({ ok: false }))) } as { status: number; ok: boolean; err?: string; accounts?: TerfiRow[]; account?: TerfiRow };
}
function renderTerfi() {
  const q = ($('terfiSearch') as HTMLInputElement).value.trim().toLocaleLowerCase();
  const rows = terfiRows.filter(r => !q || r.username.toLocaleLowerCase().includes(q));
  const el = $('terfiList');
  el.innerHTML = rows.length ? rows.map(r => `<div class="trow" data-id="${escHtml(r.id)}"><span class="tname">${escHtml(r.username)}</span>${r.isSuperAdmin ? `<span class="tbadge sa">${escHtml(t('terfi.superBadge'))}</span>` : r.isAdmin ? `<span class="tbadge ad">${escHtml(t('terfi.adminBadge'))}</span>` : ''}<span class="tsp"></span>${r.isSuperAdmin ? '' : r.isAdmin ? `<button class="wbtn sm tdem" data-i18n="terfi.demote">${escHtml(t('terfi.demote'))}</button>` : `<button class="gbtn sm tpro" data-i18n="terfi.promote">${escHtml(t('terfi.promote'))}</button>`}</div>`).join('') : `<p class="michelp">${escHtml(t('terfi.empty'))}</p>`;
  for (const b of Array.from(el.querySelectorAll<HTMLButtonElement>('button'))) b.onclick = async () => {
    const id = (b.closest('.trow') as HTMLElement).dataset.id!, promote = b.classList.contains('tpro');
    b.disabled = true;
    const r = await terfiApi(promote ? 'admin/promote' : 'admin/demote', { id });
    $('terfiMsg').textContent = r.ok ? t(promote ? 'terfi.promoted' : 'terfi.demoted') : t('terfi.error');
    await loadTerfi();
  };
}
async function loadTerfi() {
  const r = await terfiApi('admin/accounts');
  if (!r.ok || !r.accounts) { terfiRows = []; $('terfiList').innerHTML = ''; $('terfiMsg').textContent = t('terfi.error'); if (r.status === 403) $('terfiRow').hidden = true; return; }
  terfiRows = r.accounts; renderTerfi();
}
$('btnTerfi').onclick = () => { if (acct?.isSuperAdmin !== true) return; $('terfiMsg').textContent = ''; ($('terfiSearch') as HTMLInputElement).value = ''; ($('terfiSearch') as HTMLInputElement).placeholder = t('terfi.search'); openM('terfiPanel'); void loadTerfi(); };
$('terfiSearch').oninput = () => renderTerfi();
onAcct(() => { const row = document.getElementById('terfiRow'); if (row) row.hidden = acct?.isSuperAdmin !== true; if (acct?.isSuperAdmin !== true) $('terfiPanel').hidden = true; const mr = document.getElementById('modRow'); if (mr) mr.hidden = !(acct?.admin === true || acct?.isAdmin === true); if (!(acct?.admin === true || acct?.isAdmin === true)) { const mp = document.getElementById('modPanel'); if (mp) mp.hidden = true; } });

async function modApi(path: string, body?: Record<string, unknown>) {
  const tok = authToken();
  const r = await fetch(`/api/${path}`, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', ...(tok ? { authorization: `Bearer ${tok}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, ...(await r.json().catch(() => ({ ok: false }))) } as { status: number; ok: boolean; bans?: { id: string; kind: string; target: string; reason: string; until: number | null }[]; mutes?: { id: string; target: string; reason: string; until: number | null }[]; reports?: { id: string; from: string; target: string; cat: string; reason: string }[] };
}
async function loadMod() {
  const r = await modApi('moderation');
  if (!r.ok) { $('modMsg').textContent = t('mod.error'); return; }
  const bans = (r.bans ?? []).map(b => `<div class="trow"><span class="tname">${escHtml(b.kind)} ${escHtml(b.target)} · ${escHtml(b.reason)}</span><button class="wbtn sm" data-unban="${escHtml(b.id)}">${escHtml(t('mod.unban'))}</button></div>`).join('');
  const mutes = (r.mutes ?? []).map(m => `<div class="trow"><span class="tname">${escHtml(t('mod.mute'))} ${escHtml(m.target)}</span><button class="wbtn sm" data-unmute="${escHtml(m.id)}">${escHtml(t('mod.unmute'))}</button></div>`).join('');
  const reps = (r.reports ?? []).map(x => `<div class="trow"><span class="tname">${escHtml(x.from)} → ${escHtml(x.target)} [${escHtml(x.cat)}] ${escHtml(x.reason)}</span></div>`).join('');
  $('modBans').innerHTML = `<p class="michelp">${escHtml(t('mod.bans'))}</p>${bans || '—'}${mutes}`;
  $('modReports').innerHTML = `<p class="michelp">${escHtml(t('mod.reports'))}</p>${reps || '—'}`;
  for (const b of Array.from($('modBans').querySelectorAll<HTMLButtonElement>('button[data-unban]'))) b.onclick = async () => { await modApi('moderation/unban', { id: b.dataset.unban }); await loadMod(); };
  for (const b of Array.from($('modBans').querySelectorAll<HTMLButtonElement>('button[data-unmute]'))) b.onclick = async () => { await modApi('moderation/unmute', { id: b.dataset.unmute }); await loadMod(); };
}
function modDuration(): string | number { const d = ($('modDur') as HTMLSelectElement).value; if (d === 'custom') return Number(($('modCustom') as HTMLInputElement).value) || 0; return d; }
$('btnMod').onclick = () => { if (!(acct?.admin === true || acct?.isAdmin === true)) return; $('modMsg').textContent = ''; openM('modPanel'); void loadMod(); };
$('modBan').onclick = async () => { const r = await modApi('moderation/ban', { kind: ($('modKind') as HTMLSelectElement).value, target: ($('modTarget') as HTMLInputElement).value, duration: modDuration(), reason: ($('modReason') as HTMLInputElement).value }); $('modMsg').textContent = r.ok ? t('mod.saved') : t('mod.error'); await loadMod(); };
$('modMute').onclick = async () => { const r = await modApi('moderation/mute', { target: ($('modTarget') as HTMLInputElement).value, duration: modDuration(), reason: ($('modReason') as HTMLInputElement).value }); $('modMsg').textContent = r.ok ? t('mod.saved') : t('mod.error'); await loadMod(); };
