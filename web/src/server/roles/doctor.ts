import { doctorCooldownS } from '../../shared/constants.js';
import type { RoleHooks } from './index.js';
import type { Player, Room } from '../room.js';
const fail = (message: string) => ({ ok: false as const, code: 'denied', message });

/** Doktor: secilen Crewmate'e uzaktan kalp krizi. Kurban katili gormez; HEART_MS sonra olur (Profesor kurtarmazsa). */
export const doctorHooks: RoleHooks = {
  ability(room: Room, p: Player, target: unknown) {
    if (room.phase !== 'playing' || !p.alive || p.vent >= 0) return fail('Şu an kullanamazsın.');
    if (Date.now() < p.abilityReadyAt) return fail('Bekleme süresi dolmadı.');
    const t = typeof target === 'number' ? room.players.get(target) : undefined;
    if (!t || !t.alive || t.role !== 'antivirus') return fail('Geçersiz hedef.');
    if (t.heartUntil) return fail('Zaten kriz geçiriyor.');
    t.heartUntil = Date.now() + room.timings.heartMs;
    p.abilityReadyAt = Date.now() + (room.timings.killCdOverrideS ?? doctorCooldownS(room.settings)) * 1000;
    room.sendMe(p);
    const tick = () => {
      if (!t.heartUntil || !t.alive || room.phase !== 'playing') return;
      const left = t.heartUntil - Date.now();
      if (left <= 0) { t.heartUntil = 0; room.alertProfessors({ t: 'alert', kind: 'heartEnd', victim: t.id, x: t.x, y: t.y, leftMs: 0, saved: false }); room.killPlayer(t, 'heart', -1); return; }
      room.alertProfessors({ t: 'alert', kind: 'heart', victim: t.id, x: t.x, y: t.y, leftMs: left });
      room.later(tick, Math.min(1000, left));
    };
    tick();
    return null;
  },
};
