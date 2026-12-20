// v0.0.6: Render soguk baslangic (ucretsiz plan ~50 sn uyanir) icin baglanti yeniden deneme kurallari (istemci net.ts kullanir; testlenebilir).
/** Sunucu uyanirken create/join en fazla bu kadar sure denenir; sonra 'failed' (hata bildirimi). */
export const WAKE_BUDGET_MS = 75000;
/** Ustel geri cekilme: 300 ms, 600, 1200, 2400, en fazla 4 sn. */
export function retryDelay(tries: number): number { return Math.min(4000, 300 * 2 ** Math.max(0, tries)); }
