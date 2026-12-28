// Oyun ici istemci mesajlarini Room metodlarina yonlendirir. Hem ws sunucusu (server.ts) hem tarayicidaki
// Antrenman modu (local.ts) ayni yolu kullanir: kurallar tek yerde (sunucu yetkili Room).
import { sanitizeCos } from '../shared/cosmetics.js';
import { sanitizeName } from '../shared/constants.js';
import { ERR, type ClientMsg } from '../shared/protocol.js';
import type { Player, Room } from './room.js';

export function dispatchGame(room: Room, me: Player, m: ClientMsg, bad: () => void): { code: string; message: string } | null {
  const anyM = m as unknown as Record<string, unknown>;
  let f: { code: string; message: string } | null = null;
  switch (m.t) {
    case 'color': f = room.setColor(me, anyM.color); break;
    case 'profile': {
      const nm = anyM.name === undefined ? null : sanitizeName(anyM.name);
      if (anyM.name !== undefined && !nm) { f = { code: ERR.BAD_NAME, message: 'Geçerli bir isim yaz.' }; break; }
      f = room.profile(me, nm, anyM.cos === undefined ? null : sanitizeCos(anyM.cos)); break;
    }
    case 'setting': f = room.setSetting(me, anyM.key, anyM.value); break;
    case 'start': f = room.start(me); break;
    case 'toLobby': f = room.toLobby(me); break;
    case 'loaded': room.markLoaded(me, anyM.map); break;
    case 'input': if (!room.input(me, anyM.seq, anyM.mx, anyM.my)) bad(); break;
    case 'kill': f = room.kill(me, anyM.target); break;
    case 'report': f = room.report(me); break;
    case 'emergency': f = room.emergency(me); break;
    case 'vote': f = room.vote(me, anyM.target); break;
    case 'chat': f = room.chat(me, anyM.text); break;
    case 'taskStart': f = room.taskStart(me, anyM.id); break;
    case 'taskDone': f = room.taskDone(me, anyM.id, anyM.a); break;
    case 'sabotage': f = room.sabotage(me, anyM.kind, anyM.room); break;
    case 'fix': f = room.fix(me, anyM.id); break;
    case 'ability': f = room.ability(me, anyM.target, anyM.action); break;
    case 'vent': f = room.vent(me, anyM.action, anyM.to); break;
    case 'soul': f = room.soul(me, anyM.target); break; // v0.0.6 Souler
    case 'cam': f = room.camera(me, anyM.on); break; // v0.0.6 (3) guvenlik kameralari
    case 'power': f = room.power(me, anyM.target); break; // v0.0.6 (3) Judge / Impatient
    case 'admin': f = room.admin(me, anyM.action, anyM); break; // v0.0.6 (1) TEST lobisi (room.admin isAdmin + test dogrular)
    case 'photo': f = room.photo(me, anyM.data); break; // v0.0.7 (1) Photographer
    case 'photoShare': f = room.photoShare(me, anyM.idx); break;
    case 'stall': f = room.stall(me, anyM.id); break; // v0.0.7 (1) Mars WC kabini
    case 'rtc': f = room.rtc(me, anyM.to, anyM.line, anyM.d); break; // v0.0.5 (4) ses sinyali
    case 'arrest': f = room.arrest(me, anyM.target); break;
    case 'rescue': f = room.rescue(me); break;
    case 'kick': f = room.kickPlayer(me, anyM.target, anyM.reason); break;
    case 'mute': void room.mutePlayer(me, anyM.target, anyM.duration, anyM.reason).then(x => { if (x) me.send?.({ t: 'error', code: x.code, message: x.message }); }); break;
    case 'reportPlayer': void room.reportPlayer(me, anyM.target, anyM.cat, anyM.reason).then(x => { if (x) me.send?.({ t: 'error', code: x.code, message: x.message }); }); break;
    default: bad();
  }
  return f;
}
