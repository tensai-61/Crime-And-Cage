// v0.1.0 (2) canli durum: hesap e-postasi -> oda kodu / faz. Arkadas listesi bunu okur.
export interface LivePresence { name: string; roomCode: string; phase: string; connected: boolean }

const live = new Map<string, LivePresence>();

export const presence = {
  set(email: string, p: LivePresence) { if (email) live.set(email, p); },
  del(email: string) { if (email) live.delete(email); },
  get(email: string): LivePresence | null { return live.get(email) ?? null; },
  clear() { live.clear(); },
};
