// v0.0.6 bagimsiz evcil hayvan takibi (saf matematik; istemci cizer, testler dogrular).
// Pet sahibine yapisik degil: kendi konumu/hizi var, hedefe yumusak (lerp) gider. Hedef sahibinin hareket yonune gore
// ARKASI; yan hareketlerde sahibinin soluna/sagina gecer (bulundugu tarafta kalir, histerezisli), dururken yanina oturur.
export interface PetState { x: number; y: number; facing: 1 | -1; side: 1 | -1; moving: boolean; anim: number; }
export const PET_FOLLOW = { trail: 70, lerp: 0.12, idleBelow: 25, snapDist: 650, sideBias: 0.55 } as const;

export function newPet(x: number, y: number, facing: 1 | -1 = 1): PetState { return { x: x - facing * PET_FOLLOW.trail, y, facing, side: (facing > 0 ? -1 : 1), moving: false, anim: 0 }; }

/** Sahibe gore hedef nokta. vx,vy: sahibin hizi (birim/sn), facing: sahibin baktigi yon. */
export function petTarget(owner: { x: number; y: number }, vx: number, vy: number, facing: 1 | -1, side: 1 | -1, trail: number = PET_FOLLOW.trail): { x: number; y: number; side: 1 | -1 } {
  const sp = Math.hypot(vx, vy);
  if (sp < PET_FOLLOW.idleBelow) return { x: owner.x + side * trail, y: owner.y + 6, side }; // dururken: bulundugu yanda
  const ux = vx / sp, uy = vy / sp;
  // yatay hareket: tam arkasi (sola gidiyorsa sagda, saga gidiyorsa solda)
  if (Math.abs(ux) >= 0.7) { const s = (ux > 0 ? -1 : 1) as 1 | -1; return { x: owner.x - ux * trail, y: owner.y - uy * trail * 0.6 + 6, side: s }; }
  // dikey/kosegen hareket: arkada ama bulundugu yanda (sol/sag), yon degistirince yan korunur
  return { x: owner.x - ux * trail * 0.6 + side * trail * PET_FOLLOW.sideBias, y: owner.y - uy * trail + 6, side };
}

/** Bir kare ilerlet (dt saniye). Kare hizindan bagimsiz lerp; cok uzaksa (isinlanma) aninda yanina. */
export function stepPet(p: PetState, owner: { x: number; y: number }, vx: number, vy: number, facing: 1 | -1, dt: number): PetState {
  const tg = petTarget(owner, vx, vy, facing, p.side);
  const dx0 = tg.x - p.x, dy0 = tg.y - p.y;
  if (Math.hypot(owner.x - p.x, owner.y - p.y) > PET_FOLLOW.snapDist) return { ...p, x: tg.x, y: tg.y, side: tg.side, moving: false };
  const k = 1 - Math.pow(1 - PET_FOLLOW.lerp, Math.max(0, dt) * 60);
  const nx = p.x + dx0 * k, ny = p.y + dy0 * k, v = Math.hypot(nx - p.x, ny - p.y) / Math.max(dt, 1e-3);
  const moving = v > PET_FOLLOW.idleBelow;
  const f = Math.abs(nx - p.x) > 0.3 ? (nx > p.x ? 1 : -1) : moving ? p.facing : facing;
  return { x: nx, y: ny, facing: f as 1 | -1, side: tg.side, moving, anim: p.anim + dt };
}

/** Sprite karesi: idle (3 fps) 0-1, yurume (8 fps) 2-5. */
export function petFrame(p: { moving: boolean; anim: number }, idle: number[] = [0, 1], walk: number[] = [2, 3, 4, 5], fps = { idle: 3, walk: 8 }): number {
  const seq = p.moving ? walk : idle, r = p.moving ? fps.walk : fps.idle;
  return seq[Math.floor(p.anim * r) % seq.length];
}
