// v0.0.5 Market: SADECE oyun ici Saman. Gercek para / IAP / odeme baglantisi YOK.
// Katalog veri tabanli (shared/data/catalog.json): fiyat, paket, cosmicube adimlari, ikon yollari (null = yer tutucu).
// Tum satin almalar sunucuda dogrulanir (/api/shop/buy); istemci sadece gosterir.
import { t } from '../shared/i18n/index.js';
import { COLORS } from '../shared/constants.js';
import { DEFAULT_COS } from '../shared/cosmetics.js';
import { CATALOG, parseKey, owns, sanitizeWallet } from '../shared/economy.js';
import { drawChicken } from './chicken.js';
import { acct, api } from './account.js';

/** Yer tutucu Saman ikonu (cizilmis saman demeti); Muammer'in cizimi gelince catalog.currency.icon yolu kullanilir. */
export const SAMAN_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><g stroke-linecap="round"><g stroke="#c98a1b" stroke-width="4">
<path d="M32 58 L20 8"/><path d="M32 58 L26 6"/><path d="M32 58 L32 5"/><path d="M32 58 L38 6"/><path d="M32 58 L44 8"/></g>
<g stroke="#f2c94c" stroke-width="3"><path d="M32 58 L23 10"/><path d="M32 58 L29 7"/><path d="M32 58 L35 7"/><path d="M32 58 L41 10"/></g></g>
<rect x="20" y="34" width="24" height="7" rx="3" fill="#a0522d"/><rect x="20" y="34" width="24" height="3" rx="1.5" fill="#cd7f45"/></svg>`;
export const samanIconCss = () => CATALOG.currency.icon ? `url("${CATALOG.currency.icon}")` : `url("data:image/svg+xml;utf8,${encodeURIComponent(SAMAN_SVG)}")`;

interface MDeps { needLogin(): void; errMsg(e?: string): string; open(): void }
let M: MDeps; let tab: 'bundles' | 'cube' | 'items' = 'bundles'; let note = '';
const $ = (id: string) => document.getElementById(id)!;
export function initMarket(d: MDeps) { M = d; }
export function openMarket() { note = ''; render(); M.open(); }
export function renderMarketIfOpen() { if (!$('marketPanel').hidden) render(); }

function thumb(key: string, px = 140): HTMLCanvasElement {
  const cv = document.createElement('canvas'), k = 2; cv.width = px * k; cv.height = px * k;
  const p = parseKey(key); if (!p) return cv;
  const c = cv.getContext('2d')!; c.scale(k, k);
  const head = p.slot === 'hat' || p.slot === 'glasses', s = px / 140;
  c.save(); c.scale(s, s);
  drawChicken(c, 70, head ? (p.slot === 'hat' ? 200 : 192) : 136, COLORS[0].hex, 1, 0, head ? (p.slot === 'hat' ? 0.9 : 1.05) : 0.78, false, { ...DEFAULT_COS, [p.slot]: p.i }, 'hen', 'menu');
  c.restore(); return cv;
}
const itemName = (key: string) => { const p = parseKey(key); return p ? t(`cos.${p.slot}.${key.split('.')[1]}`) : key; };
const price = (n: number) => { const s = document.createElement('span'); s.className = 'saman'; s.textContent = String(n); return s; };

async function buy(kind: 'item' | 'bundle' | 'cube', id: string) {
  if (!acct) { M.needLogin(); return; }
  const r = await api('shop/buy', { kind, id });
  note = r.ok ? `${t('mk.bought')} ${(r.got ?? []).map(itemName).join(', ')}` : M.errMsg(r.err);
  render();
}
function card(title: string, keys: string[], cost: number, have: boolean, onBuy: () => void, cls = ''): HTMLElement {
  const d = document.createElement('div'); d.className = `mkcard ${cls}${have ? ' owned' : ''}`;
  if (keys.length > 1) { const th = document.createElement('div'); th.className = 'thumbs'; for (const k of keys) th.append(thumb(k, 96)); d.append(th); } else d.append(thumb(keys[0]));
  const nm = document.createElement('div'); nm.textContent = title; d.append(nm, price(cost));
  const b = document.createElement('button'); b.className = 'wbtn sm'; b.textContent = have ? t('mk.owned') : t('mk.buy'); b.disabled = have; b.onclick = onBuy; d.append(b);
  return d;
}
function render() {
  $('mkSaman').textContent = acct ? String(acct.saman) : '—';
  const tabs = $('mkTabs'); tabs.innerHTML = '';
  for (const x of ['bundles', 'cube', 'items'] as const) {
    const b = document.createElement('button'); b.className = 'tab' + (x === tab ? ' on' : ''); b.textContent = t(`mk.${x}`); b.dataset.tab = x;
    b.onclick = () => { tab = x; note = ''; render(); }; tabs.append(b);
  }
  const body = $('mkBody'); body.innerHTML = '';
  const w = sanitizeWallet(acct ? { saman: acct.saman, owned: acct.owned, cubes: acct.cubes } : null);
  if (tab === 'bundles') for (const b of CATALOG.bundles) body.append(card(t(`mk.bundle.${b.id}`), b.items, b.price, b.items.every(k => owns(w, k)), () => void buy('bundle', b.id), 'wide'));
  if (tab === 'items') for (const it of CATALOG.items) body.append(card(itemName(it.id), [it.id], it.price, owns(w, it.id), () => void buy('item', it.id)));
  if (tab === 'cube') for (const cu of CATALOG.cubes) {
    const box = document.createElement('div'); box.className = 'mkcube';
    const h = document.createElement('h3'); h.textContent = t(`mk.cube.${cu.id}`); h.style.width = '100%'; box.append(h);
    const at = w.cubes[cu.id] ?? 0;
    cu.steps.forEach((s, i) => {
      const c = card(itemName(s.item), [s.item], s.price, i < at, () => void buy('cube', cu.id), i === at ? 'next' : '');
      if (i > at) (c.querySelector('button') as HTMLButtonElement).disabled = true;
      if (i === at) (c.querySelector('button') as HTMLButtonElement).textContent = `${t('mk.buy')} (${t('mk.next')})`;
      box.append(c);
    });
    if (at >= cu.steps.length) { const done = document.createElement('div'); done.textContent = t('mk.cubeDone'); box.append(done); }
    body.append(box);
  }
  let n = document.getElementById('mkNote'); if (!n) { n = document.createElement('div'); n.id = 'mkNote'; n.className = 'amsg'; body.after(n); }
  n.textContent = note || (acct ? '' : t('acc.needLogin'));
}
