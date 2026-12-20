// v0.0.6 bagimsiz, animasyonlu evcil hayvanlar (Muammer: public/art/pets/<id>-sheet.png, 6 kare x 256: idle0-1, walk0-3).
// Kareler SAGA bakar (sola giderken aynalanir). Ayak noktasi feetAnchor (128,240), dunya olcegi worldScale (~0.531 -> ~136 px).
// Sprite yuklenmediyse kucuk cizim yedegi. Takip: shared/petfollow.ts.
import { loadImg, imgOk } from './imgload.js';
import { COS_ITEMS, type Cos } from '../shared/cosmetics.js';
import { petFrame, type PetState } from '../shared/petfollow.js';
type Ctx = CanvasRenderingContext2D;
interface PetDef { id: string; petId: string; sheet: string; frameWidth: number; frameHeight: number; idleFrames: number[]; walkFrames: number[]; fps: { idle: number; walk: number }; motion?: string; feetAnchor: { x: number; y: number }; worldScale: number }
const defs = new Map<string, PetDef>();
const imgs = new Map<string, HTMLImageElement>();
let loaded = false;
export async function loadPets(): Promise<void> {
  try {
    const j = await (await fetch('/art/pets/pets.json')).json() as { pets: PetDef[] };
    for (const p of j.pets) { defs.set(p.petId, p); loadImg(imgs, p.sheet); }
    loaded = true;
  } catch { loaded = false; }
}
export const petsReady = () => loaded;
/** Kostumdeki pet kimligi ('tux', 'mini-pc'...), yoksa null. */
export function petOf(cos: Cos | undefined): string | null { const id = cos ? COS_ITEMS.pet?.[cos.pet] : undefined; return id && id !== 'none' ? id : null; }
export const hasPetSheet = (id: string) => defs.has(id);
export const petSheetUrl = (id: string) => defs.get(id)?.sheet ?? null;
/** v0.0.9 (2): loadImg onbellegi sheet URL'si ile anahtarlar; petId yerine d.sheet ile aranir (once hep undefined donup siyah oval yedegine dusuyordu). */
function petImg(d: PetDef): HTMLImageElement | undefined { return imgs.get(d.sheet) ?? loadImg(imgs, d.sheet); }
/** (x,y) = petin ayak noktasi (dunya). s = ek olcek (onizlemeler). */
export function drawPet(c: Ctx, id: string, x: number, y: number, facing: number, st: { moving: boolean; anim: number }, s = 1) {
  const d = defs.get(id), im = d ? petImg(d) : undefined;
  const bob = st.moving && d?.motion === 'hop' ? -Math.abs(Math.sin(st.anim * 9)) * 6 * s : 0;
  if (d && imgOk(im)) {
    const f = petFrame(st, d.idleFrames, d.walkFrames, d.fps), k = d.worldScale * s;
    c.save(); c.translate(x, y + bob); c.scale(facing < 0 ? -k : k, k);
    c.drawImage(im, f * d.frameWidth, 0, d.frameWidth, d.frameHeight, -d.feetAnchor.x, -d.feetAnchor.y, d.frameWidth, d.frameHeight);
    c.restore(); return;
  }
  // yedek: yuvarlak minik govde + adim (yalniz sprite henuz yuklenirken)
  const step = st.moving ? Math.sin(st.anim * 16) * 5 * s : 0;
  c.save(); c.fillStyle = 'rgba(0,0,0,0.22)'; c.beginPath(); c.ellipse(x, y, 34 * s, 9 * s, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = id === 'tux' ? '#1d1d24' : id === 'mini-pc' ? '#c9ced6' : '#ffd93b';
  c.beginPath(); c.ellipse(x, y - 34 * s + bob - Math.abs(step), 28 * s, 32 * s, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#111'; c.beginPath(); c.arc(x + (facing < 0 ? -10 : 10) * s, y - 44 * s + bob, 4 * s, 0, Math.PI * 2); c.fill();
  c.restore();
}
export type { PetState };
