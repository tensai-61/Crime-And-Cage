// Acilis introsu (Muammer'in final intro-v3'u). Ana menuden once oynar. v0.0.3 (Zeyd): GECILEMEZ — dokunma/tiklama/tus
// introyu bitirmez; yalnizca web'de sesli oynatma icin ilk "Dokun / Basla" dokunusu baslatir.
// Kendiliginden YALNIZCA ilk acilista oynar (localStorage 'cc.introSeen'; Electron'da da ayni), Ayarlar > "Introyu izle" ile tekrar.
// Web'de tarayici sesli otomatik oynatmaya izin vermedigi icin once "Dokun / Basla" ekrani gelir; Electron dogrudan oynatir.
// VARSAYILAN (v0.0.3, Zeyd'in secimi): tam intro-v3 (Unreal kartli). Kartsiz surume donmek icin
// asagidaki satiri '/intro/intro-no-unreal.mp4' yap (tek satir).
export const INTRO_FILE = '/intro/intro-full.mp4';
export const INTRO_SKIPPABLE = false;
/** Yalnizca test/ekran goruntusu betikleri: localStorage 'cc.introBypass'='1' iken intro hic acilmaz. */
export const introBypassed = () => { try { return localStorage.getItem('cc.introBypass') === '1'; } catch { return false; } };
export const INTRO_FULL = '/intro/intro-full.mp4';
const KEY = 'cc.introSeen';
export const introSeen = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return true; } };
export const isElectron = () => /Electron/i.test(navigator.userAgent);
let playing = false;
/** Introyu oynat; bitince/gecilince resolve. hooks: muzigi durdur/surdur. */
export function playIntro(hooks: { before?(): void; after?(): void } = {}): Promise<void> {
  if (playing || introBypassed()) return Promise.resolve();
  playing = true; hooks.before?.();
  const box = document.getElementById('intro')!, v = document.getElementById('introVid') as HTMLVideoElement, tap = document.getElementById('introTap')!;
  box.hidden = false; v.src = INTRO_FILE; v.currentTime = 0; v.muted = false;
  return new Promise<void>(done => {
    let started = false;
    const end = () => {
      if (!playing) return; playing = false;
      try { localStorage.setItem(KEY, '1'); } catch { /* gizli mod */ }
      v.pause(); v.removeAttribute('src'); v.load(); box.hidden = true; tap.hidden = true;
      removeEventListener('keydown', key, true); box.onpointerdown = null; v.onended = null;
      hooks.after?.(); done();
    };
    const start = () => { started = true; tap.hidden = true; v.play().catch(() => { v.muted = true; v.play().catch(end); }); };
    // gecilemez: oynarken tus/dokunma yutulur; sadece baslamadan once (web) baslatir
    const key = (e: KeyboardEvent) => { e.preventDefault(); e.stopPropagation(); if (!started) start(); else if (INTRO_SKIPPABLE) end(); };
    addEventListener('keydown', key, true);
    box.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); if (!started) start(); else if (INTRO_SKIPPABLE) end(); };
    v.onended = end; v.onerror = end; v.onpause = () => { if (playing && started && !v.ended) void v.play().catch(() => {}); };
    v.controls = false; v.disablePictureInPicture = true;
    // Play click already unlocked audio, so the first-launch intro starts immediately with sound.
    if (isElectron() || (window as unknown as { __ccAudioUnlocked?: boolean }).__ccAudioUnlocked) start();
    else tap.hidden = false; // web: once dokun (sesli oynatma icin kullanici hareketi)
  });
}
