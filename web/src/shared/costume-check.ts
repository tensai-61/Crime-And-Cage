// v0.0.5 kostum/market veri denetimi: characters.json + catalog.json + dosyalar tutarli mi? (Muammer yeni dosyalari
// birakmadan once: node scripts/validate-cosmetics.mjs [catalog.json] [characters.json]). Hata varsa oyun bozulur; uyari bilgi.
export interface CheckResult { errors: string[]; warnings: string[] }
type J = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const KINDS = ['hen', 'rooster', 'chick'];

/** exists(path, base): base 'chars' = public/art/chars, 'market' = public/art/market */
export function checkCosmetics(cat: J, chars: J, exists: (p: string, base: 'chars' | 'market') => boolean): CheckResult {
  const errors: string[] = [], warnings: string[] = [];
  const items: J[] = Array.isArray(cat.items) ? cat.items : (errors.push('catalog.items dizi degil'), []);
  const ids = new Set<string>(), rar = cat.rarities ? Object.keys(cat.rarities) : null;
  const plateSlots = new Set(['plate', 'isimlik', ...Object.entries(cat.slotTypes ?? {}).filter(([, v]) => v === 'nameplate').map(([k]) => k)]);
  const price = (x: unknown, what: string) => { if (!Number.isInteger(x) || (x as number) <= 0 || (x as number) > 100000) errors.push(`${what}: gecersiz fiyat ${x}`); };
  const file = (p: unknown, base: 'chars' | 'market', what: string) => { if (typeof p !== 'string' || !p) errors.push(`${what}: dosya yolu yok`); else if (!exists(p, base)) errors.push(`${what}: dosya yok ${p}`); };
  for (const it of items) {
    const id = String(it.id ?? ''), d = id.indexOf('.'), slot = id.slice(0, d), name = id.slice(d + 1);
    if (d < 1 || !name || !/^[a-z0-9_-]+$/i.test(name)) { errors.push(`esya kimligi bozuk: '${id}' (slot.ad olmali)`); continue; }
    if (it.slot && it.slot !== slot) errors.push(`${id}: slot '${it.slot}' kimlikle uyusmuyor`);
    if (ids.has(id)) errors.push(`${id}: iki kez`); ids.add(id);
    if (it.unlockLevel !== undefined && (!Number.isInteger(it.unlockLevel) || it.unlockLevel < 1)) errors.push(`${id}: gecersiz unlockLevel ${it.unlockLevel}`);
    if (rar && it.rarity && !rar.includes(it.rarity)) errors.push(`${id}: bilinmeyen nadirlik ${it.rarity}`);
    if (['none', 'plain'].includes(name) && it.priceSaman > 0) errors.push(`${id}: varsayilan esya satilamaz`);
    if (it.priceSaman !== undefined && it.purchasable !== false && !['none', 'plain'].includes(name)) price(it.priceSaman, id);
    if (it.unlockLevel && it.purchasable !== false) errors.push(`${id}: seviye odulu purchasable:false olmali`);
    if (plateSlots.has(slot)) {
      const p = chars.plates?.[id] ?? chars.plates?.[name] ?? chars.overlays?.hen?.[id];
      if (!p) errors.push(`${id}: isimlik gorseli yok (characters.json plates)`); else file(p.file, 'chars', id);
    } else if (slot === 'pet' && typeof it.icon === 'string' && it.icon.startsWith('/art/pets/')) {
      continue; // v0.0.6: animasyonlu pet (public/art/pets/pets.json sprite sayfasi; karakter katmani degil, sahibini takip eder)
    } else for (const k of KINDS) {
      const o = chars.overlays?.[k]?.[id];
      if (!o) { errors.push(`${id}: ${k} overlay yok (characters.json overlays.${k})`); continue; }
      file(o.file, 'chars', `${k} ${id}`);
      for (const f of ['w', 'h']) if (!(o[f] > 0)) errors.push(`${k} ${id}: ${f} gecersiz`);
      if (!['pet', 'body', 'top'].includes(o.layer)) warnings.push(`${k} ${id}: bilinmeyen katman '${o.layer}' (ustte cizilir)`);
    }
  }
  if (Array.isArray(cat.slots)) for (const s of new Set(items.map(i => String(i.id).split('.')[0]))) if (!cat.slots.includes(s)) warnings.push(`yeni slot '${s}' (catalog.slots listesinde yok; yine de kullanilir)`);
  // teklifler: bundle | cube (v0.0.5 market duzeni). Seviye odulu esyalar teklife konamaz.
  const lvl = new Set(items.filter(i => i.unlockLevel).map(i => String(i.id))), oids = new Set<string>();
  const offers: J[] = Array.isArray(cat.offers) ? cat.offers : (errors.push('catalog.offers dizi degil'), []);
  if (offers.length && (offers.length < 10 || offers.length > 15)) warnings.push(`teklif sayisi ${offers.length} (hedef 10-15)`);
  for (const o of offers) {
    const w = `teklif ${o.id}`;
    if (typeof o.id !== 'string' || !o.id) { errors.push('teklif kimligi yok'); continue; }
    if (oids.has(o.id)) errors.push(`${w}: iki kez`); oids.add(o.id);
    if (o.type !== 'bundle' && o.type !== 'cube') { errors.push(`${w}: tur 'bundle' ya da 'cube' olmali`); continue; }
    price(o.priceSaman, w);
    if (Number.isInteger(o.priceSaman) && (o.priceSaman < 1000 || o.priceSaman > 10000)) warnings.push(`${w}: fiyat ${o.priceSaman} (hedef 1000-10000)`);
    if (!Array.isArray(o.items) || !o.items.length) { errors.push(`${w}: esya yok`); continue; }
    const keys: string[] = o.type === 'bundle' ? o.items : o.items.map((x: J) => x?.id);
    for (const k of keys) { if (!ids.has(k)) errors.push(`${w}: katalogda olmayan esya ${k}`); else if (lvl.has(k)) errors.push(`${w}: seviye odulu esya satilamaz ${k}`); }
    if (new Set(keys).size !== keys.length) errors.push(`${w}: ayni esya iki kez`);
    if (o.type === 'cube') {
      if (!o.pointsCurrency?.id) errors.push(`${w}: pointsCurrency.id yok`);
      for (const x of o.items) if (typeof x !== 'object' || !Number.isInteger(x.pointsPrice) || x.pointsPrice <= 0) errors.push(`${w}: ${x?.id ?? x} gecersiz pointsPrice`);
      if (o.pointsCurrency?.icon) file(o.pointsCurrency.icon, 'market', `${w} puan ikonu`);
      for (const f of ['pointsPerMatch', 'earnPerMatch', 'pointsWinBonus']) if (o[f] !== undefined && (!Number.isInteger(o[f]) || o[f] < 0)) errors.push(`${w}: gecersiz ${f}`);
    }
    if (o.cover) file(o.cover, 'market', `${w} kapagi`);
  }
  for (const it of items) if (it.cube) { const o = offers.find(x => x.id === it.cube); if (!o || o.type !== 'cube' || !o.items.some((x: J) => x?.id === it.id)) errors.push(`${it.id}: cube '${it.cube}' bu esyayi icermiyor`); }
  for (const t of cat.levelBadges?.tiers ?? []) file(t.file, 'market', `rozet ${t.id}`);
  if (cat.currency?.icon) file(cat.currency.icon, 'market', 'Saman ikonu');
  for (const [r, d] of Object.entries((cat.rarities ?? {}) as J)) if (d?.card) file(d.card, 'market', `${r} kart cercevesi`);
  const walk = (o: unknown, path: string) => { if (typeof o === 'string' && /\.(png|jpe?g|webp)$/i.test(o)) file(o, 'market', `ui ${path}`); else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) walk(v, `${path}.${k}`); };
  walk(cat.ui, 'ui');
  for (const k of KINDS) for (const [key, o] of Object.entries((chars.overlays?.[k] ?? {}) as J)) {
    if (!exists(o.file, 'chars')) errors.push(`${k} ${key}: overlay dosyasi yok ${o.file}`);
    if (!ids.has(key)) warnings.push(`${k} ${key}: cizim var ama katalogda yok (oyunda secilemez)`);
  }
  for (const [key, p] of Object.entries((chars.plates ?? {}) as J)) if (!exists(p.file, 'chars')) errors.push(`isimlik ${key}: dosya yok ${p.file}`);
  return { errors, warnings: [...new Set(warnings)] };
}
