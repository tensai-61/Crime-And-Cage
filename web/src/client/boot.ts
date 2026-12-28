// Blocking 0-100% asset preloader. Main menu stays hidden until critical assets are ready.
// At 100% a centered Play / Oyna button unlocks Web Audio and intro sound on a real user gesture.
import { loadArt } from './art.js';
import { loadChars } from './chicken.js';
import { loadPets } from './pets.js';
import { preloadLayered } from './layered.js';
import { applyPacks } from './texturepack.js';
import { getLang, t } from '../shared/i18n/index.js';

const SHELL = [
  '/art/ui/loading-screen/bg.jpg',
  '/art/ui/loading-screen/bar-frame.png',
  '/art/ui/loading-screen/bar-fill.png',
  '/art/ui/loading-screen/play-btn.png',
  '/art/ui/loading-screen/chick-corner.png',
  '/art/ui/logo@2x.png',
];

const CRITICAL = [
  '/art/ui/menu-bg-1920.jpg', '/art/ui/logo@2x.png', '/fonts/Baloo2.ttf',
  '/intro/intro-full.mp4', '/art/map-v5/hi/c3_r1.webp', '/art/chars/hen/idle_body.png',
  '/art/kill/02-cage-drop/bg.webp', '/sfx/vent_metal.ogg',
];

/** Bar-canvas clip: visible fill width = fillRect.x + round(fillRect.w * progress). */
export function fillClipWidth(progress: number): number {
  const p = Math.max(0, Math.min(1, progress));
  return 52 + Math.round(720 * p);
}

export function bootPercentText(n: number, lang = getLang()): string {
  return lang === 'en' ? `${n}%` : `%${n}`;
}

function loadOne(src: string): Promise<void> {
  if (src.endsWith('.mp4') || src.endsWith('.ogg') || src.endsWith('.ttf')) {
    return fetch(src, { cache: 'force-cache' }).then(() => undefined).catch(() => undefined);
  }
  return new Promise(resolve => {
    const im = new Image();
    im.onload = () => resolve(); im.onerror = () => resolve();
    im.src = src;
  });
}

export function unlockAudio() {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AC) { const ctx = new AC(); void ctx.resume().catch(() => {}); }
  } catch { /* no audio */ }
  (window as unknown as { __ccAudioUnlocked?: boolean }).__ccAudioUnlocked = true;
  document.querySelectorAll('audio,video').forEach(el => { try { (el as HTMLMediaElement).muted = false; } catch { /* */ } });
}

async function preloadMapTiles(): Promise<void> {
  const packs = ['/art/map-v5/tiles.json', '/art/map-mars/tiles.json'];
  const jobs: Promise<void>[] = [];
  for (const src of packs) {
    jobs.push((async () => {
      try {
        const j = await (await fetch(src)).json() as { tiles: { c: number; r: number }[] };
        const dir = src.replace(/tiles\.json$/, 'hi');
        await Promise.all(j.tiles.map(t => loadOne(`${dir}/c${t.c}_r${t.r}.webp`)));
      } catch { /* map pack optional during boot */ }
    })());
  }
  await Promise.all(jobs);
}

export async function runPreloader(onReady: () => void): Promise<void> {
  const box = document.getElementById('boot')!;
  const fill = document.getElementById('bootFill')!;
  const pct = document.getElementById('bootPct')!;
  const play = document.getElementById('bootPlay') as HTMLButtonElement;
  const playLbl = document.getElementById('bootPlayLbl')!;
  const menu = document.getElementById('menu')!;
  box.hidden = false; menu.hidden = true; play.hidden = true; pct.hidden = false;
  await Promise.all(SHELL.map(loadOne));
  let done = 0, total = CRITICAL.length + 4;
  const tick = () => {
    const p = Math.max(0, Math.min(100, Math.round(done / total * 100)));
    fill.style.width = fillClipWidth(p / 100) + 'px';
    pct.textContent = bootPercentText(p);
    pct.hidden = p >= 100;
  };
  tick();
  const bump = () => { done++; tick(); };
  await Promise.all(CRITICAL.map(src => loadOne(src).then(bump)));
  applyPacks();
  await loadArt().then(bump);
  await loadChars().then(bump);
  await loadPets().then(bump);
  await preloadLayered().catch(() => undefined).then(bump);
  done = total; tick();
  play.hidden = false;
  playLbl.textContent = t('boot.play');
  await new Promise<void>(resolve => {
    const go = () => { unlockAudio(); play.onclick = null; resolve(); };
    play.onclick = go;
    play.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } };
  });
  box.hidden = true;
  onReady();
}
