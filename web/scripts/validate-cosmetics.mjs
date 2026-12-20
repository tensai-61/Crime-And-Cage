// Kullanim: node scripts/validate-cosmetics.mjs [catalog.json] [characters.json] [chars klasoru] [market klasoru]
// Varsayilan: oyundaki dosyalar. Once `npm run build:server`. Hata varsa cikis kodu 1.
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkCosmetics } from '../out/src/shared/costume-check.js';
const web = join(dirname(fileURLToPath(import.meta.url)), '..');
const [catP = join(web, 'src/shared/data/catalog.json'), chP = join(web, 'public/art/chars/characters.json'), chDir = join(web, 'public/art/chars'), mkDir = join(web, 'public/art/market')] = process.argv.slice(2);
const r = checkCosmetics(JSON.parse(readFileSync(catP, 'utf8')), JSON.parse(readFileSync(chP, 'utf8')), (p, b) => existsSync(join(b === 'chars' ? chDir : mkDir, p)));
for (const w of r.warnings) console.log('uyari:', w);
for (const e of r.errors) console.log('HATA:', e);
console.log(r.errors.length ? `${r.errors.length} hata` : 'tamam: hata yok', `(${r.warnings.length} uyari)`);
process.exit(r.errors.length ? 1 : 0);
