// v0.1.0 (2) Arkadaslar paneli: liste, istekler, lobi daveti / katil.
import { t } from '../shared/i18n/index.js';
import { acct, api, authToken } from './account.js';

interface FriendRow { id: string; name: string; online: boolean; inLobby: boolean; roomCode: string; phase: string }
interface FriendList { ok: boolean; err?: string; friends?: FriendRow[]; incoming?: { id: string; name: string }[]; outgoing?: { id: string; name: string }[]; invites?: { id: string; name: string; roomCode: string }[]; code?: string }

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
let tab: 'list' | 'req' | 'add' = 'list';
let joinFn: (code: string) => void = () => {};
let needLogin: () => void = () => {};

async function call(path: string, body?: Record<string, unknown>): Promise<FriendList> {
  return api(path, body) as unknown as Promise<FriendList>;
}

function setTab(next: typeof tab) { tab = next; void renderFriends(); }

export async function renderFriends() {
  const body = $('frBody'), msg = $('frMsg');
  for (const b of document.querySelectorAll<HTMLElement>('[data-frtab]')) b.classList.toggle('on', b.dataset.frtab === tab);
  $('frAddRow').hidden = tab !== 'add';
  if (!acct || !authToken()) { body.innerHTML = `<p class="michelp">${t('fr.needLogin')}</p>`; msg.textContent = ''; return; }
  const r = await call('friends');
  if (!r.ok) { body.innerHTML = ''; msg.textContent = t('fr.err.' + (r.err ?? 'offline')) || t('acc.err.offline'); return; }
  msg.textContent = '';
  const rows: string[] = [];
  if (tab === 'list') {
    for (const inv of r.invites ?? []) {
      rows.push(`<div class="frrow"><span class="frdot on"></span><b>${esc(inv.name)}</b><span class="frst">${esc(t('fr.invited'))}</span><button class="gbtn sm" data-frjoin="${esc(inv.id)}">${esc(t('fr.join'))}</button></div>`);
    }
    for (const f of r.friends ?? []) {
      const st = f.inLobby ? t('fr.inLobby') : f.online ? t('fr.online') : t('fr.offline');
      const act = f.inLobby ? `<button class="gbtn sm" data-frjoin="${esc(f.id)}">${esc(t('fr.join'))}</button>` : `<button class="wbtn sm" data-frinv="${esc(f.id)}">${esc(t('fr.invite'))}</button>`;
      rows.push(`<div class="frrow"><span class="frdot${f.online ? ' on' : ''}"></span><b>${esc(f.name)}</b><span class="frst">${esc(st)}</span>${act}<button class="wbtn sm" data-frrm="${esc(f.id)}">${esc(t('fr.remove'))}</button></div>`);
    }
    if (!rows.length) rows.push(`<p class="michelp">${esc(t('fr.empty'))}</p>`);
  } else if (tab === 'req') {
    for (const f of r.incoming ?? []) rows.push(`<div class="frrow"><b>${esc(f.name)}</b><button class="gbtn sm" data-fracc="${esc(f.id)}">${esc(t('fr.accept'))}</button><button class="wbtn sm" data-frdec="${esc(f.id)}">${esc(t('fr.decline'))}</button></div>`);
    for (const f of r.outgoing ?? []) rows.push(`<div class="frrow"><b>${esc(f.name)}</b><span class="frst">${esc(t('fr.pending'))}</span><button class="wbtn sm" data-frdec="${esc(f.id)}">${esc(t('fr.cancel'))}</button></div>`);
    if (!rows.length) rows.push(`<p class="michelp">${esc(t('fr.noReq'))}</p>`);
  } else {
    rows.push(`<p class="michelp">${esc(t('fr.addHint'))}</p>`);
  }
  body.innerHTML = rows.join('');
  body.querySelectorAll<HTMLButtonElement>('[data-fracc]').forEach(b => b.onclick = () => void act('friends/accept', { id: b.dataset.fracc }));
  body.querySelectorAll<HTMLButtonElement>('[data-frdec]').forEach(b => b.onclick = () => void act('friends/decline', { id: b.dataset.frdec }));
  body.querySelectorAll<HTMLButtonElement>('[data-frrm]').forEach(b => b.onclick = () => void act('friends/remove', { id: b.dataset.frrm }));
  body.querySelectorAll<HTMLButtonElement>('[data-frinv]').forEach(b => b.onclick = () => void act('friends/invite', { id: b.dataset.frinv }));
  body.querySelectorAll<HTMLButtonElement>('[data-frjoin]').forEach(b => b.onclick = () => void joinFriend(b.dataset.frjoin!));
}

async function act(path: string, body: Record<string, unknown>) {
  const r = await call(path, body);
  $('frMsg').textContent = r.ok ? (path === 'friends/invite' ? t('fr.inviteSent') : '') : (t('fr.err.' + (r.err ?? 'offline')) || r.err || '');
  await renderFriends();
}

async function joinFriend(id: string) {
  const r = await call('friends/join', { id });
  if (!r.ok || !r.code) { $('frMsg').textContent = t('fr.err.' + (r.err ?? 'not_in_lobby')); return; }
  joinFn(r.code);
}

function esc(s: string) { return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!)); }

export function openFriends() {
  if (!acct) { needLogin(); return; }
  tab = 'list';
  $('friendsPanel').hidden = false;
  void renderFriends();
}

export function initFriends(opts: { join: (code: string) => void; needLogin: () => void; open: () => void }) {
  joinFn = opts.join; needLogin = opts.needLogin;
  $('btnFriends').onclick = () => { opts.open(); openFriends(); };
  const lobbyBtn = document.getElementById('btnFriendsLobby');
  if (lobbyBtn) lobbyBtn.onclick = () => { opts.open(); openFriends(); };
  for (const b of document.querySelectorAll<HTMLElement>('[data-frtab]')) b.onclick = () => setTab(b.dataset.frtab as typeof tab);
  $('frSend').onclick = () => {
    const name = ($('frName') as HTMLInputElement).value.trim();
    if (!name) return;
    void act('friends/request', { name }).then(() => { ($('frName') as HTMLInputElement).value = ''; });
  };
}

export function setLobbyFriendsVisible(on: boolean) {
  const b = document.getElementById('btnFriendsLobby'); if (b) b.hidden = !on;
}
