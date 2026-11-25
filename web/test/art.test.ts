import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
const dir = join(process.cwd(), 'public', 'art');
test('art manifest: her sprite dosyasi var, PNG ve oran dogru, karakter katmanlari tam', () => {
  const m = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
  const names = Object.keys(m.sprites);
  for (const k of ['orbi.back.idle', 'orbi.back.walk1', 'orbi.back.walk2', 'orbi.mask', 'orbi.front', 'icon.kill', 'icon.heart', 'icon.save', 'icon.shoot', 'prop.table', 'tile.floor']) assert.ok(names.includes(k), k);
  assert.equal(m.sprites['orbi.mask'].tint, 'mask');
  for (const [name, d] of Object.entries<any>(m.sprites)) {
    const f = join(dir, d.file); assert.ok(existsSync(f), `${name}: ${d.file} yok`);
    const b = readFileSync(f);
    if (d.file.endsWith('.jpg')) { assert.equal(b[0], 0xff, name); assert.equal(b[1], 0xd8, name); continue; } // buyuk harita gorseli JPEG
    assert.equal(b.toString('latin1', 1, 4), 'PNG', name);
    const w = b.readUInt32BE(16), h = b.readUInt32BE(20);
    assert.ok(Math.abs(w / h - d.w / d.h) < 0.02, `${name} oran ${w}x${h}`);
  }
});
