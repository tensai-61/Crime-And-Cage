// v0.0.7 (1) 4. Buyuk Guncelleme rolleri: Assassin (civciv), Scout (tavuk). Photographer 'photo' mesajiyla, Captain oylamada (room.ts).
import type { RoleHooks } from './index.js';
import { KILL_DIST } from '../../shared/constants.js';
import { ASSASSIN_GOAL } from '../../shared/v007.js';
const fail = (message: string) => ({ ok: false as const, code: 'denied', message });
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

export const v007Hooks: Record<string, RoleHooks> = {
  /** Assassin: yalniz verilen hedefi oldurur (horoz da olabilir). Kill bekleme yok, tur basina 1 kill.
   *  Yanlis hedef ya da ayni turda 2. kill denemesi = Assassin olur (kurban yasar). 3 dogru kill = kazanir. */
  assassin: {
    ability(room, p, target) {
      const t = typeof target === 'number' ? room.players.get(target) : undefined;
      if (!t || t === p || !t.alive || t.vent >= 0) return fail('Geçersiz hedef.');
      if (p.vent >= 0) return fail('Ventteyken öldüremezsin.');
      if (dist(p, t) > KILL_DIST[room.settings.killDistance]) return fail('Çok uzak.');
      if ((p.rkills ?? 0) >= 1) { // ayni turda ikinci kill: Assassin olur
        p.send?.({ t: 'notice', key: 'notice.assassinGreedy', p: {} });
        room.killPlayer(p, 'misfire', p.id); return null;
      }
      p.rkills = 1;
      if (t.id !== room.assassinT.get(p.id)) { // yanlis hedef: Assassin olur
        p.send?.({ t: 'notice', key: 'notice.assassinWrong', p: {} });
        room.killPlayer(p, 'misfire', p.id); return null;
      }
      p.x = t.x; p.y = t.y; p.inputs = []; p.send?.({ t: 'tp', x: p.x, y: p.y });
      if (room.consumeShield(t, p)) { room.sendMe(p); return null; } // Angel kalkani: hak bu tur harcandi
      p.count++;
      room.killPlayer(t, 'kill', p.id); // 3. dogru kill -> checkWin -> chickWin
      if (room.phase === 'playing') room.assignAssassinTarget(p);
      room.sendMe(p);
      return null;
    },
    onMeeting(room) { for (const p of room.players.values()) if (p.kind === 'assassin') p.rkills = 0; },
    chickWin(_room, p) { return p.count >= ASSASSIN_GOAL; },
  },
  /** Scout: yakindaki oyuncuya fark ettirmeden takip cihazi takar (hedefe bildirim YOK). */
  scout: {
    ability(room, p, target) {
      const t = typeof target === 'number' ? room.players.get(target) : undefined;
      if (!t || t === p || !t.alive || t.vent >= 0) return fail('Geçersiz hedef.');
      if (room.tracks.has(p.id)) return fail('Zaten birini takip ediyorsun.');
      if (dist(p, t) > KILL_DIST[2]) return fail('Çok uzak.');
      room.startTrack(p, t);
      return null;
    },
  },
};
