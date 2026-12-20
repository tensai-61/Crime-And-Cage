// v0.0.5 Market: SADECE oyun ici Saman. Gercek para / IAP / odeme baglantisi YOK.
// Katalog veri tabanli (shared/data/catalog.json): teklifler = paket (Saman) + kup (Saman ile acilir, esyalari kupun puaniyla).
// Tum satin almalar sunucuda dogrulanir (/api/shop/buy); istemci sadece gosterir.
import { t, getLang } from '../shared/i18n/index.js';
import { COLORS } from '../shared/constants.js';
import { DEFAULT_COS, COS_SLOTS, NAMEPLATE_SLOTS } from '../shared/cosmetics.js';
import { drawPlate } from './cosmetics.js';
import { CATALOG, CUBE_POINTS, cubeOf, sellable, parseKey, owns, sanitizeWallet, offerActive, offerDaysLeft, type CatalogItem, type CubeOffer, type Offer } from '../shared/economy.js';
import { drawChicken } from './chicken.js';
import { acct, api } from './account.js';

/** Saman ikonu: katalogdaki cizim (market/icons/saman.png); yoksa cizilmis yer tutucu. */
export const SAMAN_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><g stroke-linecap="round"><g stroke="#c98a1b" stroke-width="4"><path d="M32 58 L20 8"/><path d="M32 58 L32 5"/><path d="M32 58 L44 8"/></g></g><rect x="20" y="34" width="24" height="7" rx="3" fill="#a0522d"/></svg>`;
const ART = '/art/market/';
const art = (p?: string | null) => p ? (p.startsWith('/') ? p : ART + p) : '';
export const samanIconCss = () => CATALOG.currency.icon ? `url("${art(CATALOG.currency.icon)}")` : `url("data:image/svg+xml;utf8,${encodeURIComponent(SAMAN_SVG)}")`;
/** Market gorselleri (bos, yazisiz): CSS degiskenleri olarak; yazilar kodda (TR/EN). */
export function marketCssVars(root: HTMLElement) {
  const ui = (CATALOG.ui ?? {}) as { background?: string; panel?: string; buttons?: Record<string, string>; tabs?: Record<string, string> };
  const v = (k: string, p?: string) => { if (p) root.style.setProperty(k, `url("${art(p)}")`); };
  v('--mk-bg', ui.background); v('--mk-panel', ui.panel); v('--mk-btn', ui.buttons?.normal); v('--mk-btn-hover', ui.buttons?.hover); v('--mk-btn-down', ui.buttons?.pressed);
  v('--mk-tab', ui.tabs?.idle); v('--mk-tab-on', ui.tabs?.selected);
  for (const [r, d] of Object.entries(CATALOG.rarities ?? {})) v(`--mk-card-${r}`, d.card);
}
/** Esya / slot adlari veriden: katalog nameTr/nameEn, yoksa dil dosyasi, yoksa kimlik. */
export function itemLabel(key: string): string {
  const it = CATALOG.items.find(i => i.id === key) as (CatalogItem & Record<string, unknown>) | undefined, en = getLang() === 'en';
  const nm = en ? (it?.nameEn ?? (t(`cos.${key}`) !== `cos.${key}` ? t(`cos.${key}`) : it?.nameTr)) : (it?.nameTr ?? t(`cos.${key}`));
  return nm && nm !== `cos.${key}` ? String(nm) : key.slice(key.indexOf('.') + 1);
}
export function slotLabel(slot: string): string { const k = `cos.${slot}`, v = t(k); return v !== k ? v : slot.charAt(0).toUpperCase() + slot.slice(1); }
const named = (o: { nameTr?: string; nameEn?: string; id: string }) => (getLang() === 'en' ? o.nameEn ?? o.nameTr : o.nameTr ?? o.nameEn) ?? o.id;

interface MDeps { needLogin(): void; errMsg(e?: string): string; open(): void }
let M: MDeps; let tab = 'offers'; let note = '';
const $ = (id: string) => document.getElementById(id)!;
export function initMarket(d: MDeps) { M = d; marketCssVars(document.documentElement); }
export function openMarket() { note = ''; render(); M.open(); }
export function renderMarketIfOpen() { if (!$('marketPanel').hidden) render(); }

function thumb(key: string, px = 140): HTMLCanvasElement {
  const cv = document.createElement('canvas'), k = 2; cv.width = px * k; cv.height = px * k; cv.style.width = cv.style.height = `${px}px`;
  const p = parseKey(key); if (!p) return cv;
  const c = cv.getContext('2d')!; c.scale(k, k); c.scale(px / 140, px / 140);
  drawItemThumb(c, p.slot, p.i, COLORS[0].hex); return cv;
}
/** 140x140 kucuk resim: isimlik slotlari isimlik gorseli, digerleri tavuk ustunde esya. */
export function drawItemThumb(c: CanvasRenderingContext2D, slot: string, i: number, hex: string) {
  if (NAMEPLATE_SLOTS.includes(slot)) { if (i) drawPlate(c, 70, 70, 120, 42, { ...DEFAULT_COS, [slot]: i }); else { c.strokeStyle = '#8a5a2b'; c.lineWidth = 3; c.strokeRect(12, 50, 116, 40); } return; }
  const head = slot === 'hat' || slot === 'glasses';
  drawChicken(c, 70, head ? (slot === 'hat' ? 200 : 192) : 136, hex, 1, 0, head ? (slot === 'hat' ? 0.9 : 1.05) : 0.78, false, { ...DEFAULT_COS, [slot]: i }, 'hen', 'menu');
}
const img = (src: string, cls: string) => { const i = document.createElement('img'); i.src = src; i.className = cls; i.alt = ''; return i; };
const price = (n: number, pts?: string) => { const s = document.createElement('span'); s.className = pts ? 'pts' : 'saman'; s.textContent = pts ? `${n} ${pts}` : String(n); return s; };
export const ptsName = (c: CubeOffer) => named(c.pointsCurrency);
const ptsIcon = (c: CubeOffer, el: HTMLElement) => { if (c.pointsCurrency.icon) { el.style.setProperty('--pts-icon', `url("${art(c.pointsCurrency.icon.replace(/\.png$/, '-32.png'))}")`); el.classList.add('ico'); } return el; };
let cubeSel = '';

async function buy(kind: 'item' | 'offer' | 'active' | 'cubeItem', id: string, item?: string) {
  if (!acct) { M.needLogin(); return; }
  const r = await api('shop/buy', { kind, id, item });
  note = r.ok ? (kind === 'active' ? t('mk.activeSet') : (r.got ?? []).length ? `${t('mk.bought')} ${(r.got ?? []).map(itemLabel).join(', ')}` : t('mk.bought')) : M.errMsg(r.err);
  if (r.ok && kind === 'offer' && cubeOf(id)) { tab = 'cubes'; cubeSel = id; }
  render();
}
function card(title: string, visual: HTMLElement, cost: HTMLElement, rarity: string | undefined, btnText: string, disabled: boolean, onBuy: () => void, cls = ''): HTMLElement {
  const d = document.createElement('div'); d.className = `mkcard r-${rarity ?? 'common'} ${cls}${disabled ? ' owned' : ''}`;
  const nm = document.createElement('div'); nm.className = 'mkname'; nm.textContent = title;
  const b = document.createElement('button'); b.className = 'mkbtn'; b.textContent = btnText; b.disabled = disabled; b.onclick = onBuy;
  d.append(visual, nm, cost, b); return d;
}
const cover = (o: Offer) => {
  if (!o.cover) return thumb(o.type === 'bundle' ? o.items[0] : o.items[0]?.id ?? '');
  const v = img(art(o.cover.endsWith('-256.png') ? o.cover : o.cover.replace(/\.png$/, '-256.png')), 'mkcover'); v.onerror = () => { v.onerror = null; v.src = art(o.cover!); }; return v;
};
const listLine = (c: HTMLElement, text: string) => { const l = document.createElement('div'); l.className = 'mklist'; l.textContent = text; c.insertBefore(l, c.querySelector('.saman,.pts')); };
function render() {
  const w = sanitizeWallet(acct ? { saman: acct.saman, owned: acct.owned, offers: acct.offers, points: acct.points, active: acct.active } : null);
  $('mkSaman').textContent = acct ? String(w.saman) : '—';
  const act = w.active ? cubeOf(w.active) : undefined, chip = $('mkPoints');
  chip.hidden = !act; if (act) chip.textContent = `${named(act)}: ${w.points[act.id] ?? 0} ${ptsName(act)}`;
  const myCubes = CATALOG.offers.filter((o): o is CubeOffer => o.type === 'cube' && w.offers.includes(o.id));
  const lvlItems = CATALOG.items.filter(i => i.unlockLevel), shopItems = CATALOG.items.filter(sellable);
  const tabsList = ['offers', ...(myCubes.length ? ['cubes'] : []), ...(shopItems.length ? ['shop'] : []), ...(lvlItems.length ? ['levels'] : [])];
  if (!tabsList.includes(tab)) tab = 'offers';
  const tabs = $('mkTabs'); tabs.innerHTML = '';
  for (const x of tabsList) {
    const b = document.createElement('button'); b.className = 'mktab' + (x === tab ? ' on' : ''); b.dataset.tab = x;
    b.textContent = t(`mk.tab.${x}`); b.onclick = () => { tab = x; note = ''; render(); }; tabs.append(b);
  }
  const body = $('mkBody'); body.innerHTML = '';
  if (tab === 'offers') for (const o of CATALOG.offers) {
    if (!offerActive(o)) continue; // v0.0.6: suresi dolan sinirli teklif (Tux Cosmicube 125 gun) markette gorunmez
    const have = w.offers.includes(o.id);
    if (o.type === 'bundle') {
      const c = card(named(o), cover(o), price(o.priceSaman), o.rarity, have ? t('mk.owned') : t('mk.buy'), have, () => void buy('offer', o.id), 'wide');
      listLine(c, `${t('mk.bundle')} · ${o.items.map(itemLabel).join(' · ')}`); body.append(c);
    } else {
      const isAct = w.active === o.id;
      const c = card(named(o), cover(o), price(o.priceSaman), o.rarity, !have ? t('mk.unlock') : isAct ? t('mk.active') : t('mk.makeActive'), false, () => void (isAct ? undefined : have ? buy('active', o.id) : buy('offer', o.id)), 'wide cube' + (isAct ? ' activecube' : ''));
      { const dl = offerDaysLeft(o); if (dl !== null) listLine(c, t('mk.daysLeft', { n: dl })); }
      listLine(c, `${t('mk.cube')} · ${t('mk.cubeInfo', { n: o.items.length, pts: ptsName(o), m: o.pointsPerMatch ?? o.earnPerMatch ?? CUBE_POINTS.perMatch, b: o.pointsWinBonus ?? CUBE_POINTS.winBonus })}`); body.append(c);
    }
  } else if (tab === 'cubes') {
    if (!myCubes.some(c => c.id === cubeSel)) cubeSel = w.active || myCubes[0].id;
    const cube = myCubes.find(c => c.id === cubeSel)!, pts = w.points[cube.id] ?? 0;
    const bar = document.createElement('div'); bar.className = 'mkcubes';
    for (const c of myCubes) { const b = document.createElement('button'); b.className = 'mktab' + (c.id === cubeSel ? ' on' : ''); b.textContent = named(c) + (w.active === c.id ? ' ★' : ''); b.onclick = () => { cubeSel = c.id; note = ''; render(); }; bar.append(b); }
    const head = document.createElement('div'); head.className = 'mkcubehead';
    const bal = document.createElement('span'); bal.className = 'pts big'; bal.textContent = `${pts} ${ptsName(cube)}`; ptsIcon(cube, bal);
    const ab = document.createElement('button'); ab.className = 'mkbtn'; ab.textContent = w.active === cube.id ? t('mk.active') : t('mk.makeActive'); ab.disabled = w.active === cube.id; ab.onclick = () => void buy('active', cube.id);
    head.append(bal, ab); body.append(bar, head);
    for (const it of cube.items) {
      const have = owns(w, it.id), r = CATALOG.items.find(i => i.id === it.id)?.rarity;
      body.append(card(itemLabel(it.id), thumb(it.id), ptsIcon(cube, price(it.pointsPrice, ptsName(cube))), r, have ? t('mk.owned') : t('mk.buy'), have || pts < it.pointsPrice, () => void buy('cubeItem', cube.id, it.id)));
    }
  } else if (tab === 'shop') for (const it of shopItems) {
    const have = owns(w, it.id);
    body.append(card(itemLabel(it.id), thumb(it.id), price(it.priceSaman!), it.rarity, have ? t('mk.owned') : t('mk.buy'), have, () => void buy('item', it.id)));
  } else for (const it of lvlItems) {
    const have = owns(w, it.id), lv = document.createElement('span'); lv.className = 'pts'; lv.textContent = t('mk.levelLock', { n: it.unlockLevel! });
    body.append(card(itemLabel(it.id), thumb(it.id), lv, it.rarity, have ? t('mk.owned') : t('mk.levelLock', { n: it.unlockLevel! }), true, () => {}, have ? '' : 'lvl'));
  }
  let n = document.getElementById('mkNote'); if (!n) { n = document.createElement('div'); n.id = 'mkNote'; n.className = 'amsg'; body.after(n); }
  n.textContent = note || (acct ? '' : t('acc.needLogin'));
}
