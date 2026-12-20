// v0.0.6 (1): admin TEST lobisi oyun ici paneli (DOM). Sunucu her eylemi ayrica dogrular (room.admin: test && p.admin).
import { SETTING_SPECS } from '../shared/constants.js';
import { ROLE_REGISTRY } from '../shared/roles/index.js';
import { t } from '../shared/i18n/index.js';
import type { ClientMsg, PlayerInfo } from '../shared/protocol.js';

type AdminMsg = Extract<ClientMsg, { t: 'admin' }>;
type RoomLike = { test?: boolean; autoWin?: boolean; phase: string; settings: Record<string, unknown> | object; players: PlayerInfo[] };

/** Paneli gosterme kurali: sadece TEST odasinda ve sunucunun admin isaretledigi oyuncuya. */
export const adminPanelAllowed = (room: RoomLike | null, you: number) => !!room?.test && !!room.players.find(p => p.id === you)?.admin;

/** Atanabilir roller: temel + uygulanmis ozel roller (sunucu kurali ile ayni). */
export const adminRoles = () => [...ROLE_REGISTRY.values()].filter(r => r.base || r.implemented).map(r => r.id);

const esc = (s: string) => s.replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]!));

export function renderAdmin(el: HTMLElement, room: RoomLike, you: number, send: (m: AdminMsg) => void) {
  const keep = { tgt: (el.querySelector('#admTgt') as HTMLSelectElement | null)?.value, key: (el.querySelector('#admKey') as HTMLSelectElement | null)?.value, role: (el.querySelector('#admRole') as HTMLSelectElement | null)?.value };
  const players = room.players.map(p => `<option value="${p.id}">${esc(p.name)}#${p.id}${p.id === you ? ' (sen)' : ''}${p.dead ? ' †' : ''}</option>`).join('');
  const keys = Object.keys(SETTING_SPECS).map(k => `<option value="${k}">${esc(t(SETTING_SPECS[k].label))}${SETTING_SPECS[k].role ? ' (' + k.slice(0, 2) + ')' : ''}</option>`).join('');
  const roles = adminRoles().map(r => `<option value="${r}">${esc(t('role.' + r + '.name'))}</option>`).join('');
  el.innerHTML = `<h3>TEST · Admin</h3>
  <div class="arow"><label>Hedef</label><select id="admTgt">${players}</select></div>
  <div class="arow"><button data-a="kill">Öldür</button><button data-a="revive">Dirilt</button><button data-a="eject">At</button><button data-a="bring">Yanıma getir</button></div>
  <div class="arow"><label>Rol</label><select id="admRole">${roles}</select><button data-a="role">Ata</button></div>
  <div class="arow"><label>Ayar</label><select id="admKey">${keys}</select><input id="admVal" size="5" placeholder="değer"><button data-a="setting">Uygula</button></div>
  <div class="arow"><button data-a="cooldowns">Bekleme sürelerini sıfırla</button><button data-a="meeting">Toplantı</button></div>
  <div class="arow"><label><input type="checkbox" id="admWin" ${room.autoWin ? 'checked' : ''}> Kazanma kontrolü</label></div>
  <div class="arow"><button data-a="restart">Yeniden başlat</button><button data-a="lobby">Lobiye dön</button></div>`;
  const sel = (id: string) => el.querySelector('#' + id) as HTMLSelectElement;
  if (keep.tgt) sel('admTgt').value = keep.tgt; else sel('admTgt').value = String(you);
  if (keep.key) sel('admKey').value = keep.key;
  if (keep.role) sel('admRole').value = keep.role;
  const showVal = () => { const k = sel('admKey').value; const v = (room.settings as Record<string, unknown>)[k]; (el.querySelector('#admVal') as HTMLInputElement).value = v === undefined ? '' : String(v); };
  sel('admKey').onchange = showVal; showVal();
  (el.querySelector('#admWin') as HTMLInputElement).onchange = e => send({ t: 'admin', action: 'autoWin', value: (e.target as HTMLInputElement).checked });
  el.querySelectorAll<HTMLButtonElement>('button[data-a]').forEach(b => b.onclick = () => {
    const action = b.dataset.a as AdminMsg['action'], target = Number(sel('admTgt').value);
    if (action === 'setting') { const key = sel('admKey').value, raw = (el.querySelector('#admVal') as HTMLInputElement).value.trim(); send({ t: 'admin', action, key, value: parseSettingValue(raw) }); return; }
    if (action === 'role') { send({ t: 'admin', action, target, kind: sel('admRole').value }); return; }
    send({ t: 'admin', action, target });
  });
}
/** "true"/"false" -> boolean, sayi -> number (sunucu validateSetting ile yeniden dogrular). */
export function parseSettingValue(raw: string): number | boolean { if (raw === 'true' || raw === 'açık') return true; if (raw === 'false' || raw === 'kapalı') return false; const n = Number(raw.replace(',', '.')); return Number.isFinite(n) ? n : 0; }
