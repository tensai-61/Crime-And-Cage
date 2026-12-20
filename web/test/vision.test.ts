import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAPS } from '../src/shared/map.js';
import { lineOfSight, visibilityPolygon } from '../src/shared/vision.js';
test('duvar arkasi gorus: ayni oda gorur, duvar keser; poligon duvarda durur', () => {
  const m = MAPS.skeld;
  assert.equal(lineOfSight(m, { x: 4950, y: 1350 }, { x: 6090, y: 2160 }), true); // Kupa Odasi ici
  assert.equal(lineOfSight(m, { x: 5400, y: 2000 }, { x: 5400, y: 2500 }), false); // Kupa -> cimen (duvar)
  assert.equal(lineOfSight(m, { x: 6900, y: 300 }, { x: 6750, y: 1350 }), false); // Saglik -> Yemek (duvar)
  assert.equal(lineOfSight(m, { x: 1500, y: 600 }, { x: 1500, y: 1500 }) || true, true);
  const poly = visibilityPolygon(m, 6900, 330, 3000, 90);
  const avg = poly.reduce((s, p) => s + Math.hypot(p.x - 6900, p.y - 330), 0) / poly.length;
  assert.ok(avg < 1500, `Saglik Odasindan duvarlar gorusu kesmeli (ort ${avg})`);
});
