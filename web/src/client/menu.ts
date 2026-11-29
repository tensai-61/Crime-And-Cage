// Ana menu (Muammer tasarimi): logo, ciftlik avlusu, Kostum / Ayarlar / Baslat, EN/TR.
// Baslat -> Kod gir / Lobi bul / Lobi olustur / Local. Kostum ve profil ayarlari localStorage'da (hesaplar sonra).
import { t, setLang, getLang, type Lang } from '../shared/i18n/index.js';
import { COLORS, DEFAULT_SETTINGS, SETTING_SPECS, MAX_PLAYERS } from '../shared/constants.js';
import { COS_ITEMS, COS_SLOTS, DEFAULT_COS, sanitizeCos, type Cos, type CosSlot } from '../shared/cosmetics.js';
import type { ClientMsg, LobbySummary } from '../shared/protocol.js';
import { drawBot } from './draw.js';
import { spriteDef } from './art.js';
import { setVolumes, playMusic } from './sound.js';

export interface Profile { name: string; lang: Lang; sfx: number; music: number; color: number }
interface Deps {
  send(m: ClientMsg): void; goFull(): void; applyStaticText(): void;
  inLobby(): boolean; myColor(): number; onNameChange(n: string): void;
}
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const load = <T>(k: string, d: T): T => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v ?? d; } catch { return d; } };

export const profile: Profile = { name: '', lang: getLang(), sfx: 0.8, music: 0.4, color: 0, ...load<Partial<Profile>>('cc.prof', {}) };
if (!profile.name) profile.name = (localStorage.getItem('uu-name') || '').slice(0, 12);
export let cos: Cos = sanitizeCos(load('cc.cos', DEFAULT_COS));
const saveProfile = () => localStorage.setItem('cc.prof', JSON.stringify(profile));
const saveCos = () => localStorage.setItem('cc.cos', JSON.stringify(cos));
setVolumes(profile.sfx, profile.music);

/** Isim yoksa (ilk acilis) rastgele bir civciv adi. */
export function ensureName(): string {
  if (!profile.name.trim()) { profile.name = `${getLang() === 'en' ? 'Chick' : 'Civciv'}${100 + Math.floor(Math.random() * 900)}`; saveProfile(); }
  return profile.name.trim();
}

let D: Deps;
let lobbies: LobbySummary[] = [];
const createSettings: Record<string, number | boolean> = {};
const CREATE_KEYS = ['publicLobby', 'impostors', 'killCooldown', 'playerSpeed', 'crewVision', 'impostorVision', 'killDistance', 'discussionTime', 'votingTime', 'emergencyMeetings', 'commonTasks', 'longTasks', 'shortTasks', 'confirmEjects', 'anonymousVotes'];

function openM(id: string | null) {
  for (const p of ['startPanel', 'cosPanel', 'profPanel']) $(p).hidden = p !== id;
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

// ---- menu karakter onizlemesi ----
export function drawPreview(id = 'mPreview', color = profile.color) {
  const cv = $<HTMLCanvasElement>(id); if (!cv) return; const c = cv.getContext('2d')!;
  c.clearRect(0, 0, cv.width, cv.height);
  const s = cv.height / 260;
  c.fillStyle = '#0003'; c.beginPath(); c.ellipse(cv.width / 2, cv.height - 22 * s, 60 * s, 14 * s, 0, 0, Math.PI * 2); c.fill();
  drawBot(c, cv.width / 2, cv.height - 22 * s, COLORS[color % COLORS.length].hex, 1, 0, 1.25 * s, false, cos);
}
function renderMenuName() { $('mName').textContent = profile.name || '—'; drawPreview(); }

// ---- Kod gir ----
function joinCode(code: string) {
  const c = code.trim().toUpperCase();
  if (!/^[A-Z]{6}$/.test(c)) { err(t('start.codeBad')); return; }
  D.goFull(); err(''); D.send({ t: 'join', name: ensureName(), code: c, cos });
}

// ---- Lobi bul ----
export function onLobbies(list: LobbySummary[]) { lobbies = list; renderLobbies(); }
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
function renderCreate() {
  const box = $('createRows'); box.innerHTML = '';
  for (const key of CREATE_KEYS) {
    const spec = SETTING_SPECS[key]; if (!spec) continue;
    const v = createSettings[key] ?? (DEFAULT_SETTINGS as unknown as Record<string, number | boolean>)[key];
    const row = document.createElement('div'); row.className = 'row'; row.dataset.key = key;
    const lbl = document.createElement('span'); lbl.className = 'lbl'; lbl.textContent = t(spec.label);
    const val = document.createElement('span'); val.className = 'val';
    val.textContent = spec.kind === 'bool' ? t(v ? 'on' : 'off') : spec.kind === 'enum' ? t(spec.values[v as number]) : `${v}${spec.unit ? t('unit.' + spec.unit) : ''}`;
    if (key === 'impostors') { const n = document.createElement('span'); n.className = 'note'; n.textContent = t('create.roosterNote'); lbl.appendChild(n); }
    const mk = (txt: string, d: number) => {
      const b = document.createElement('button'); b.textContent = txt;
      b.onclick = () => {
        let nv: number | boolean;
        if (spec.kind === 'bool') nv = !v;
        else if (spec.kind === 'enum' || spec.kind === 'opts') nv = Math.max(0, Math.min(spec.values.length - 1, (v as number) + d));
        else nv = Math.round(Math.max(spec.min, Math.min(spec.max, (v as number) + d * spec.step)) * 100) / 100;
        createSettings[key] = nv; renderCreate();
      };
      return b;
    };
    row.append(lbl, mk('-', -1), val, mk('+', 1));
    box.appendChild(row);
  }
}
function create() { D.goFull(); err(''); D.send({ t: 'create', name: ensureName(), cos, lang: getLang(), settings: { ...createSettings } }); }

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
  D.send({ t: 'local', name: ensureName(), cos, lang: getLang() });
}

// ---- Kostum ----
let cosSlot: CosSlot = 'hat';
function renderCos() {
  const tabs = $('cosTabs'); tabs.innerHTML = '';
  for (const s of COS_SLOTS) {
    const b = document.createElement('button'); b.className = 'tab' + (s === cosSlot ? ' on' : ''); b.textContent = t(`cos.${s}`); b.dataset.slot = s;
    b.onclick = () => { cosSlot = s; renderCos(); }; tabs.appendChild(b);
  }
  const items = $('cosItems'); items.innerHTML = '';
  COS_ITEMS[cosSlot].forEach((id, i) => {
    const b = document.createElement('button'); b.className = 'item' + (cos[cosSlot] === i ? ' on' : ''); b.dataset.item = String(i);
    const art = spriteDef(`cos.${cosSlot}.${id}`); b.textContent = t(`cos.${cosSlot}.${id}`); if (art) b.title = id;
    b.onclick = () => { cos = { ...cos, [cosSlot]: i }; saveCos(); renderCos(); renderMenuName(); if (D.inLobby()) D.send({ t: 'profile', cos }); };
    items.appendChild(b);
  });
  drawPreview('cosPreview', D.inLobby() ? D.myColor() : profile.color);
}
export function openCostume() { renderCos(); openM('cosPanel'); }

// ---- Profil ayarlari ----
function renderProf() {
  ($('pName') as HTMLInputElement).value = profile.name;
  ($('pLang') as HTMLSelectElement).value = getLang();
  ($('pSfx') as HTMLInputElement).value = String(Math.round(profile.sfx * 100));
  ($('pMusic') as HTMLInputElement).value = String(Math.round(profile.music * 100));
}
export function setName(n: string) {
  const v = n.replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 12); if (!v) return false;
  profile.name = v; saveProfile(); localStorage.setItem('uu-name', v); renderMenuName(); D.onNameChange(v); return true;
}
function setLangAll(l: Lang) { setLang(l); localStorage.setItem('cc.lang', l); profile.lang = l; saveProfile(); D.applyStaticText(); updateLangToggle(); }
function updateLangToggle() { $('langToggle').classList.toggle('en', getLang() === 'en'); }

export function initMenu(deps: Deps) {
  D = deps;
  renderMenuName(); updateLangToggle();
  $('btnStart').onclick = () => { err(''); view('home'); openM('startPanel'); };
  $('btnCustomize').onclick = openCostume;
  $('btnSettings').onclick = () => { renderProf(); openM('profPanel'); };
  $('langToggle').onclick = () => setLangAll(getLang() === 'en' ? 'tr' : 'en');
  for (const b of document.querySelectorAll<HTMLElement>('[data-go]')) b.onclick = () => {
    const g = b.dataset.go!; if (g === 'local') { closeMenuPanels(); void goLocal(); } else view(g as 'code' | 'find' | 'create');
  };
  for (const b of document.querySelectorAll<HTMLElement>('[data-back]')) b.onclick = () => view('home');
  for (const b of document.querySelectorAll<HTMLElement>('[data-mclose]')) b.onclick = () => closeMenuPanels();
  $('btnJoin').onclick = () => joinCode(($('code') as HTMLInputElement).value);
  const code = $('code') as HTMLInputElement;
  code.oninput = () => { code.value = code.value.toUpperCase().replace(/[^A-Z]/g, ''); };
  code.onkeydown = e => { if (e.key === 'Enter') $('btnJoin').click(); };
  for (const id of ['fLang', 'fRoost', 'fPlayers', 'fSpace']) $(id).onchange = renderLobbies;
  $('btnRefresh').onclick = refreshLobbies;
  $('btnCreate').onclick = create;
  $('pName').onchange = () => { if (!setName(($('pName') as HTMLInputElement).value)) renderProf(); };
  $('pLang').onchange = () => setLangAll(($('pLang') as HTMLSelectElement).value as Lang);
  const vol = () => { profile.sfx = +($('pSfx') as HTMLInputElement).value / 100; profile.music = +($('pMusic') as HTMLInputElement).value / 100; saveProfile(); setVolumes(profile.sfx, profile.music); };
  $('pSfx').oninput = vol; $('pMusic').oninput = vol;
  ($('fPlayers') as HTMLSelectElement).title = `≤${MAX_PLAYERS}`;
  playMusic('farm_ambience_loop');
  // ?local=1 (exe LAN kesfi ile baska hosta gecince) -> otomatik Local
  if (new URLSearchParams(location.search).get('local') === '1') { history.replaceState(null, '', '/'); void goLocal(); }
}
/** Manifest yuklenince: menu arka plani ve logo (ui.menu.bg / ui.menu.logo), onizleme. */
export function menuArt() {
  const file = (k: string) => (spriteDef(k) as { file?: string } | undefined)?.file;
  const logo = file('ui.menu.logo'), bg = file('ui.menu.bg');
  if (logo) ($('mLogo') as HTMLImageElement).src = `/art/${logo}`;
  if (bg) $('menu').style.backgroundImage = `url(/art/${bg})`;
  renderMenuName();
}
export function refreshMenuTexts() { renderMenuName(); if (!$('sp-create').hidden) renderCreate(); if (!$('sp-find').hidden) renderLobbies(); if (!$('cosPanel').hidden) renderCos(); }
