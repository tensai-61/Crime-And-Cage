// v0.0.5 (4) sesli sohbet: SUNUCU yetkisi. Ses P2P (WebRTC) akar; sunucu (1) kimin kimi DUYABILECEGINI (dinleyici kumesi) hesaplar
// ve her istemciye yalniz kendi kumesini yollar, (2) sinyali (SDP/ICE) yalniz izinli ciftler arasinda iletir. Gonderen istemci
// sesini yalniz kumesindeki eslere yollar (replaceTrack); dinleyicinin "susturmasina" guvenilmez.
// Kurallar (Zeyd):
// - Lobi/geri sayim/yukleme/rol/son: herkes herkesi duyar (olu kurali disinda).
// - Toplanti/oylama/atilma: yasayan herkes herkese konusur (olular da yasayanlari duyar).
// - Oyun: yakinlik = sunucunun gorus kurali (gorus yaricapi + gorus hatti; menfezdeki duyulmaz; gorunmez horozu tavuklar duymaz).
// - OLU / ATILAN: sesi HER evrede yalniz diger olulere gider; olular yasayanlari duyar; yasayanlar oluleri asla duymaz.
// - Horoz hatti: yasayan horoz -> diger horozlar (yasayan + olu: olu yasayani duyabilir); olu horoz hatta konusamaz.
//   Baska takim bu hattin ne sinyalini ne akisini alir. Civciv hatti YOK (Zeyd t219u).
import type { Phase } from '../shared/constants.js';

export type Line = 'open' | 'team';
export interface VoicePlayer { id: number; x: number; y: number; alive: boolean; role: string | null; vent: number; connected: boolean; invisUntil: number; muteUntil?: number; deafUntil?: number }
export interface VoiceRoom {
  phase: Phase; voiceOn: boolean; players: Iterable<VoicePlayer>;
  /** sunucunun gorus kurali: viewer o'yu su an goruyor mu (snapshotFor ile ayni) */
  sees(viewer: VoicePlayer, o: VoicePlayer): boolean;
  /** v0.1.1 (1) Hirsiz Polis: takim hatti ayni takim (hen=Polis, rooster=Hirsiz) */
  cops?: boolean;
}
export interface Audience { open: number[]; team: number[] }
const GAME: Phase[] = ['reveal', 'playing', 'meeting', 'eject'];
const isRooster = (p: VoicePlayer) => p.role === 'rooster';

export function audienceOf(room: VoiceRoom, me: VoicePlayer, now = Date.now()): Audience {
  if (!room.voiceOn || !me.connected) return { open: [], team: [] };
  const others = [...room.players].filter(o => o.id !== me.id && o.connected);
  const muted = (p: VoicePlayer) => (p.muteUntil ?? 0) > now;
  const deaf = (p: VoicePlayer) => (p.deafUntil ?? 0) > now;
  if (!me.alive) return { open: muted(me) ? [] : others.filter(o => !o.alive && !deaf(o)).map(o => o.id), team: [] }; // olu -> yalniz olulere
  if (muted(me)) return { open: [], team: [] };
  const dead = others.filter(o => !o.alive && !deaf(o)).map(o => o.id); // olular yasayanlari duyar
  let near: number[];
  if (room.phase === 'playing') {
    const inv = me.invisUntil > now;
    near = me.vent >= 0 ? [] : others.filter(o => o.alive && !deaf(o) && (!inv || isRooster(o)) && room.sees(me, o)).map(o => o.id);
  } else near = others.filter(o => o.alive && !deaf(o)).map(o => o.id);
  const teamOk = (p: VoicePlayer) => room.cops ? (p.role === 'hen' || p.role === 'rooster') : isRooster(p);
  const team = teamOk(me) && GAME.includes(room.phase) ? others.filter(o => (room.cops ? o.role === me.role : isRooster(o)) && !deaf(o)).map(o => o.id) : [];
  return { open: [...near, ...dead].sort((a, b) => a - b), team: team.sort((a, b) => a - b) };
}

/** Sinyal (SDP/ICE) iletimi: acik hat odadaki herkes arasinda (akisi gonderen kapilar); takim hatti yalniz iki horoz arasinda. */
export function canSignal(room: VoiceRoom, a: VoicePlayer, b: VoicePlayer, line: Line): boolean {
  if (!room.voiceOn || a.id === b.id) return false;
  if (line === 'open') return true;
  if (line !== 'team' || !GAME.includes(room.phase)) return false;
  if (room.cops) return (a.role === 'hen' || a.role === 'rooster') && a.role === b.role;
  return isRooster(a) && isRooster(b);
}

/** Istemciden gelen sinyal yukunu daralt (yalniz sdp ya da ice, boyut sinirli). */
export function sanitizeSignal(d: unknown): { sdp?: { type: 'offer' | 'answer'; sdp: string }; ice?: { candidate: string; sdpMid: string | null; sdpMLineIndex: number | null } } | null {
  if (!d || typeof d !== 'object') return null;
  const o = d as Record<string, any>;
  if (o.sdp && (o.sdp.type === 'offer' || o.sdp.type === 'answer') && typeof o.sdp.sdp === 'string' && o.sdp.sdp.length <= 20000) return { sdp: { type: o.sdp.type, sdp: o.sdp.sdp } };
  if (o.ice && typeof o.ice.candidate === 'string' && o.ice.candidate.length <= 2000)
    return { ice: { candidate: o.ice.candidate, sdpMid: typeof o.ice.sdpMid === 'string' ? o.ice.sdpMid.slice(0, 64) : null, sdpMLineIndex: Number.isInteger(o.ice.sdpMLineIndex) ? o.ice.sdpMLineIndex : null } };
  return null;
}
