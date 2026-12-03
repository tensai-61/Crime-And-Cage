// Acilis introsu (Muammer'in final intro-v3'u). Ana menuden once oynar; dokunma / tiklama / herhangi bir tus ile gecilir.
// Kendiliginden YALNIZCA ilk acilista oynar (localStorage 'cc.introSeen'; Electron'da da ayni), Ayarlar > "Introyu izle" ile tekrar.
// Web'de tarayici sesli otomatik oynatmaya izin vermedigi icin once "Dokun / Basla" ekrani gelir; Electron dogrudan oynatir.
// VARSAYILAN: "Made with Unreal Engine" karti cikarilmis surum (oyun Unreal ile yapilmiyor). Zeyd tam surumu isterse
// asagidaki satiri '/intro/intro-full.mp4' yap (tek satir).
export const INTRO_FILE = '/intro/intro-no-unreal.mp4';
export const INTRO_FULL = '/intro/intro-full.mp4';
const KEY = 'cc.introSeen';
export const introSeen = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return true; } };
export const isElectron = () => /Electron/i.test(navigator.userAgent);
let playing = false;
/** Introyu oynat; bitince/gecilince resolve. hooks: muzigi durdur/surdur. */
export function playIntro(hooks: { before?(): void; after?(): void } = {}): Promise<void> {
  if (playing) return Promise.resolve();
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
    const key = (e: KeyboardEvent) => { e.preventDefault(); e.stopPropagation(); if (!started) start(); else end(); };
    addEventListener('keydown', key, true);
    box.onpointerdown = e => { e.preventDefault(); if (!started) start(); else end(); };
    v.onended = end; v.onerror = end;
    if (isElectron()) start(); else tap.hidden = false; // web: once dokun (sesli oynatma icin kullanici hareketi)
  });
}
