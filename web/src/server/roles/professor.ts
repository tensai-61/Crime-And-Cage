import { SAVE_DIST, professorCooldownS } from '../../shared/constants.js';
import type { RoleHooks } from './index.js';
const fail = (message: string) => ({ ok: false as const, code: 'denied', message });

/** Profesor: kriz gecirene SAVE_DIST icinde dugmeye basarsa kurtarir. Bekleme en az 20 sn. */
export const professorHooks: RoleHooks = {
  ability(room, p) {
    if (room.phase !== 'playing' || !p.alive) return fail('Şu an kullanamazsın.');
    if (Date.now() < p.abilityReadyAt) return fail('Kurtarma henüz hazır değil.');
    const t = [...room.players.values()].find(o => o.heartUntil && o.alive && Math.hypot(o.x - p.x, o.y - p.y) <= SAVE_DIST);
    if (!t) return fail('Yakında kriz geçiren yok.');
    t.heartUntil = 0;
    p.abilityReadyAt = Date.now() + professorCooldownS(room.settings) * 1000;
    room.sendMe(p);
    room.alertProfessors({ t: 'alert', kind: 'heartEnd', victim: t.id, x: t.x, y: t.y, leftMs: 0, saved: true });
    return null;
  },
};
