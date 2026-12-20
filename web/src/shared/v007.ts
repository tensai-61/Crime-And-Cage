// v0.0.7 (1) 4. Buyuk Guncelleme: yeni rollerin ortak sabitleri (sunucu + istemci + testler).
/** Photographer: istemci kanvasi kucultup (en fazla 320x180) JPEG/WebP data URL olarak yollar; WS limiti icin ust sinir */
export const PHOTO_MAX_CHARS = 48000;
export const PHOTO_W = 320, PHOTO_H = 180, PHOTO_Q = 0.6;
export const PHOTO_RE = /^data:image\/(jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
/** iki fotograf arasi en az (cift tiklama korumasi) */
export const PHOTO_GAP_MS = 1500;
/** WebSocket: fotograf mesaji buyuk olabilir; diger tum mesajlar eskisi gibi 2048 bayt ile sinirli */
export const WS_MAX_PAYLOAD = 65536, WS_SMALL_MSG = 2048;
/** Assassin: kazanmak icin dogru hedef sayisi */
export const ASSASSIN_GOAL = 3;
/** Scout: takip edilen bu kadar yurudukce bir ayak izi (px) ve izin ekranda kalma suresi */
export const PRINT_STEP = 40, PRINT_LIFE_MS = 12000;
/** ayak izi rengi: siyah (normal), kirmizi (kill sonrasi), gri (vent/isinlanma cikisi). Ninja izleri HER ZAMAN siyah. */
export type PrintMode = 'black' | 'red' | 'grey';
export const PRINT_COLOR: Record<PrintMode, string> = { black: '#111111', red: '#d4202a', grey: '#8d8d8d' };
