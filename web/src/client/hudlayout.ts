// v0.0.9 (2) HUD dugme ve joystick yerlesim duzenleyici ("Ayarla").
// Mantiksal 1920x1080 koordinat sisteminde calisir; localStorage'a kaydeder.
// Ayni dikdortgen hem cizimde (drawButton) hem dokunma/tiklama algilamada (hits) kullanilir.
export const HUD_W = 1920;
export const HUD_H = 1080;
export const HUD_MIN_SCALE = 0.6;
export const HUD_MAX_SCALE = 1.6;
export const HUD_STORAGE_KEY = 'cc.hud.v1';

export type HudSlot = 'use' | 'report' | 'kill' | 'vent' | 'ability' | 'ability2' | 'ability3' | 'joystick';
export interface HudRect { x: number; y: number; w: number; h: number }
export interface HudSlotState { /** merkez x (0..1920) */ cx: number; /** merkez y (0..1080) */ cy: number; /** olcek (0.6..1.6) */ scale: number }
export type HudLayout = Record<HudSlot, HudSlotState>;
export interface SimpleStorage { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }
const webStorage = (): SimpleStorage | undefined => (globalThis as unknown as { localStorage?: SimpleStorage }).localStorage;

const R = (fx: number, fy: number, fw: number, fh: number): HudRect => ({ x: fx * HUD_W, y: fy * HUD_H, w: fw * HUD_W, h: fh * HUD_H });

export const HUD_BASE_RECTS: Record<Exclude<HudSlot, 'joystick'>, HudRect> = {
  use: R(0.885, 0.800, 0.100, 0.178),
  report: R(0.885, 0.610, 0.100, 0.178),
  kill: R(0.775, 0.800, 0.100, 0.178),
  vent: R(0.775, 0.610, 0.100, 0.178),
  ability: R(0.665, 0.800, 0.100, 0.178),
  ability2: R(0.665, 0.610, 0.100, 0.178),
  ability3: R(0.555, 0.800, 0.100, 0.178),
};

export const JOY_BASE = { cx: 250, cy: 830, r: 120, padR: 170 };

export const HUD_SLOTS: HudSlot[] = ['use', 'report', 'kill', 'vent', 'ability', 'ability2', 'ability3', 'joystick'];

export function defaultHudLayout(): HudLayout {
  const out = {} as HudLayout;
  for (const k of Object.keys(HUD_BASE_RECTS) as Exclude<HudSlot, 'joystick'>[]) {
    const b = HUD_BASE_RECTS[k];
    out[k] = { cx: Math.round(b.x + b.w / 2), cy: Math.round(b.y + b.h / 2), scale: 1 };
  }
  out.joystick = { cx: JOY_BASE.cx, cy: JOY_BASE.cy, scale: 1 };
  return out;
}

export function clampScale(s: number): number {
  if (!Number.isFinite(s)) return 1;
  return Math.round(Math.max(HUD_MIN_SCALE, Math.min(HUD_MAX_SCALE, s)) * 100) / 100;
}

export function clampSlot(slot: HudSlot, st: HudSlotState): HudSlotState {
  const scale = clampScale(st.scale);
  let hw: number, hh: number;
  if (slot === 'joystick') {
    hw = hh = JOY_BASE.r * scale;
  } else {
    const b = HUD_BASE_RECTS[slot];
    hw = (b.w * scale) / 2;
    hh = (b.h * scale) / 2;
  }
  const cx = Math.round(Math.max(hw + 12, Math.min(HUD_W - hw - 12, Number.isFinite(st.cx) ? st.cx : defaultHudLayout()[slot].cx)));
  const cy = Math.round(Math.max(hh + 12, Math.min(HUD_H - hh - 12, Number.isFinite(st.cy) ? st.cy : defaultHudLayout()[slot].cy)));
  return { cx, cy, scale };
}

export function sanitizeHudLayout(raw: unknown): HudLayout {
  const def = defaultHudLayout();
  if (!raw || typeof raw !== 'object') return def;
  const src = raw as Record<string, unknown>;
  for (const k of HUD_SLOTS) {
    const v = src[k];
    if (v && typeof v === 'object') {
      const o = v as { cx?: unknown; cy?: unknown; scale?: unknown };
      def[k] = clampSlot(k, {
        cx: typeof o.cx === 'number' ? o.cx : def[k].cx,
        cy: typeof o.cy === 'number' ? o.cy : def[k].cy,
        scale: typeof o.scale === 'number' ? o.scale : def[k].scale,
      });
    }
  }
  return def;
}

let current: HudLayout = defaultHudLayout();

export function loadHudLayout(storage?: Pick<SimpleStorage, 'getItem'>): HudLayout {
  try {
    const st = storage ?? webStorage();
    const raw = st?.getItem(HUD_STORAGE_KEY);
    current = raw ? sanitizeHudLayout(JSON.parse(raw)) : defaultHudLayout();
  } catch {
    current = defaultHudLayout();
  }
  return current;
}

export function saveHudLayout(storage?: Pick<SimpleStorage, 'setItem'>): void {
  try {
    const st = storage ?? webStorage();
    st?.setItem(HUD_STORAGE_KEY, JSON.stringify(current));
  } catch { /* yok */ }
}

export function getHudLayout(): HudLayout { return current; }
export function getHudSlot(slot: HudSlot): HudSlotState { return current[slot]; }

export function setHudSlot(slot: HudSlot, patch: Partial<HudSlotState>): HudSlotState {
  current[slot] = clampSlot(slot, { ...current[slot], ...patch });
  return current[slot];
}

export function resetHudLayout(storage?: Pick<SimpleStorage, 'setItem' | 'removeItem'>): HudLayout {
  current = defaultHudLayout();
  try {
    const st = storage ?? webStorage();
    st?.removeItem(HUD_STORAGE_KEY);
  } catch { /* yok */ }
  return current;
}

/** Dugmenin ekrandaki guncel dikdortgeni (hem cizim hem tiklama/dokunma icin). */
export function hudRect(slot: Exclude<HudSlot, 'joystick'>): HudRect {
  const b = HUD_BASE_RECTS[slot], s = current[slot];
  const w = b.w * s.scale, h = b.h * s.scale;
  return { x: s.cx - w / 2, y: s.cy - h / 2, w, h };
}

/** Joystick cemberi ve masaustu baslangic alani. */
export function hudJoyPad(): { x: number; y: number; r: number; padR: number; scale: number } {
  const s = current.joystick;
  return { x: s.cx, y: s.cy, r: JOY_BASE.r * s.scale, padR: JOY_BASE.padR * s.scale, scale: s.scale };
}

loadHudLayout();
