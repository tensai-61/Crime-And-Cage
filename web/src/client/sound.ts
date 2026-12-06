// Ses efektleri + muzik: public/art/manifest.json 'sounds' bolumu (ogg). Dosya yoksa sessiz gecer.
// Ses seviyeleri profil ayarlarindan (localStorage 'cc.prof': sfx, music 0..1).
const base = '/art/';
const defs = new Map<string, { file: string; volume?: number }>();
const cache = new Map<string, HTMLAudioElement>();
const vol = { sfx: 0.8, music: 0.4 };
let music: HTMLAudioElement | null = null, musicWanted = '';
const ready = fetch(base + 'manifest.json').then(r => r.json()).then(m => { for (const [k, v] of Object.entries<any>(m.sounds ?? {})) defs.set(k, v); }).catch(() => {});
/** v0.0.5 (3): Sessiz mod hepsini (efekt, muzik; v0.0.5 (4) sesli sohbet de) aninda susturur. */
export let muted = false;
export function setVolumes(sfxV: number, musicV: number, mute = false) {
  muted = mute; vol.sfx = mute ? 0 : Math.max(0, Math.min(1, sfxV)); vol.music = mute ? 0 : Math.max(0, Math.min(1, musicV));
  if (music) music.volume = (defs.get(musicWanted)?.volume ?? 0.5) * vol.music;
}
export function sfx(id: string) {
  const d = defs.get(id); if (!d || vol.sfx <= 0) return;
  try {
    let a = cache.get(id);
    if (!a) { a = new Audio(base + d.file); a.preload = 'auto'; cache.set(id, a); }
    const n = a.cloneNode() as HTMLAudioElement; n.volume = (d.volume ?? 0.8) * vol.sfx; void n.play().catch(() => {});
  } catch { /* ses yok */ }
}
/** Dongulu muzik/ambiyans ('' = durdur). Tarayici ilk dokunustan once calmayabilir; o zaman tiklamada tekrar denenir. */
let suspended = false;
/** Intro sirasinda muzik durur; bitince istenen muzik surer. */
export function suspendMusic(on: boolean) {
  suspended = on;
  if (on && music) { music.pause(); music = null; }
  if (!on && musicWanted) playMusic(musicWanted);
}
export function playMusic(id: string) {
  musicWanted = id;
  if (suspended) return;
  void ready.then(() => {
    if (music && (!id || music.dataset.id !== id)) { music.pause(); music = null; }
    const d = defs.get(id); if (!id || !d || music) return;
    music = new Audio(base + d.file); music.loop = true; music.dataset.id = id; music.volume = (d.volume ?? 0.5) * vol.music;
    void music.play().catch(() => { music = null; });
  });
}
document.addEventListener('click', e => {
  if ((e.target as HTMLElement)?.closest?.('button')) sfx('ui_click');
  if (musicWanted && !music && !suspended) playMusic(musicWanted);
}, true);
