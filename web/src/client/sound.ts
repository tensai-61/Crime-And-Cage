// Ses efektleri: public/art/manifest.json 'sounds' bolumu (ogg). Dosya yoksa sessiz gecer.
const base = '/art/';
const defs = new Map<string, { file: string; volume?: number }>();
const cache = new Map<string, HTMLAudioElement>();
fetch(base + 'manifest.json').then(r => r.json()).then(m => { for (const [k, v] of Object.entries<any>(m.sounds ?? {})) defs.set(k, v); }).catch(() => {});
export function sfx(id: string) {
  const d = defs.get(id); if (!d) return;
  try {
    let a = cache.get(id);
    if (!a) { a = new Audio(base + d.file); a.preload = 'auto'; cache.set(id, a); }
    const n = a.cloneNode() as HTMLAudioElement; n.volume = d.volume ?? 0.8; void n.play().catch(() => {});
  } catch { /* ses yok */ }
}
document.addEventListener('click', e => { if ((e.target as HTMLElement)?.closest?.('button')) sfx('ui_click'); }, true);
