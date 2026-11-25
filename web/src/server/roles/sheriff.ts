import { KILL_DIST } from '../../shared/constants.js';
import type { RoleHooks } from './index.js';
const fail = (message: string) => ({ ok: false as const, code: 'denied', message });

/** Serif: Impostor'u vurursa Impostor olur (ceset kalir); Crewmate'i vurursa Serif olur. */
export const sheriffHooks: RoleHooks = {
  ability(room, p, target) {
    if (room.phase !== 'playing' || !p.alive) return fail('Şu an vuramazsın.');
    if (Date.now() < p.abilityReadyAt) return fail('Bekleme süresi dolmadı.');
    const t = typeof target === 'number' ? room.players.get(target) : undefined;
    if (!t || t === p || !t.alive || t.vent >= 0) return fail('Geçersiz hedef.');
    if (Math.hypot(t.x - p.x, t.y - p.y) > KILL_DIST[room.settings.killDistance]) return fail('Çok uzak.');
    p.abilityReadyAt = Date.now() + (room.timings.killCdOverrideS ?? room.settings.sheriffCooldown) * 1000;
    room.sendMe(p);
    if (t.role === 'impostor') room.killPlayer(t, 'shot', p.id);
    else room.killPlayer(p, 'misfire', -1);
    return null;
  },
};
