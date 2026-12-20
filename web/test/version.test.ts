import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { VERSION, VERSION_LABEL, NOTES } from '../src/shared/version.js';
const j = (p: string) => JSON.parse(readFileSync(join(process.cwd(), p), 'utf8'));
test('surum: tek kaynak, menu etiketi, notlar TR+EN, exe adi', () => {
  assert.match(VERSION, /^\d+\.\d+\.\d+$/);
  assert.equal(VERSION_LABEL, `v${VERSION}`);
  assert.equal(j('package.json').version, VERSION, 'web/package.json');
  assert.equal(j('desktop/package.json').version, VERSION, 'desktop/package.json');
  assert.equal(j('desktop/package.json').build.portable.artifactName, 'CrimeAndCage-v${version}.exe');
  for (const n of NOTES) { assert.ok(n.tr.length > 0 && n.tr.length === n.en.length, n.version); }
  assert.equal(new Set(NOTES.map(n => `${n.version}/${n.part ?? ''}`)).size, NOTES.length, 'tekrarsiz surumler');
});
test('robot karakter kalmadi: orbi sprite/dosya yok', () => {
  const m = j('public/art/manifest.json');
  assert.ok(!Object.keys(m.sprites).some(k => /orbi|robot/i.test(k)));
  for (const f of ['src/client/draw.ts', 'src/client/procart.ts', 'src/client/menu.ts', 'src/client/main.ts', 'index.html'])
    assert.ok(!/orbi|robot/i.test(readFileSync(join(process.cwd(), f), 'utf8')), f);
});
