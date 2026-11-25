import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAPS } from '../src/shared/map.js';
import { lineOfSight, visibilityPolygon } from '../src/shared/vision.js';
test('duvar arkasi gorus: ayni oda gorur, duvar keser; poligon duvarda durur', () => {
  const m = MAPS.skeld;
  assert.equal(lineOfSight(m, { x: -1000, y: -2800 }, { x: 1000, y: -1500 }), true); // kafeterya ici
  assert.equal(lineOfSight(m, { x: -1600, y: 1000 }, { x: -2400, y: 150 }), false); // Elektrik -> Guvenlik (duvar)
  assert.equal(lineOfSight(m, { x: 1500, y: 200 }, { x: 0, y: 1500 }), false); // Yonetim -> Depo (duvar)
  const poly = visibilityPolygon(m, -1600, 1000, 3000, 90);
  assert.ok(poly.every(p => Math.hypot(p.x + 1600, p.y - 1000) < 1800), 'Elektrik odasindan 3000 birim gorulmez');
});
