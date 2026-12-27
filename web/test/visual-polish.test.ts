import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const rd = (p: string) => readFileSync(join(root, p), 'utf8');

test('26/26 layered task screens and cage-drop kill art exist', () => {
  const idx = JSON.parse(rd('public/art/tasks/layered/index.json')) as { farm: string[]; mars: string[]; cargo: string[] };
  assert.equal(idx.farm.length, 14);
  assert.equal(idx.mars.length, 12);
  assert.equal(idx.cargo.length, 15);
  for (const id of idx.farm) {
    assert.ok(existsSync(`public/art/tasks/layered/farm/${id}/bg.webp`), id);
    assert.ok(existsSync(`public/art/tasks/layered/farm/${id}/manifest.json`), id);
  }
  for (const id of idx.mars) {
    assert.ok(existsSync(`public/art/tasks/layered/mars/${id}/bg.webp`), id);
    assert.ok(existsSync(`public/art/tasks/layered/mars/${id}/manifest.json`), id);
  }
  for (const id of idx.cargo) {
    assert.ok(existsSync(`public/art/tasks/layered/cargo/${id}/bg.webp`), id);
    assert.ok(existsSync(`public/art/tasks/layered/cargo/${id}/manifest.json`), id);
  }
  assert.ok(existsSync('public/art/tasks/layered/farm/water-pump/fg-tank-glass.webp'));
  assert.ok(existsSync('public/art/kill/02-cage-drop/bg.webp'));
  assert.ok(existsSync('public/art/kill/02-cage-drop/items/cage-front.webp'));
  for (const id of ['01-slash', '03-beak-ko', '04-mars-laser', '05-giant-egg']) {
    assert.ok(existsSync(`public/art/kill/${id}/bg.webp`), id);
    assert.ok(existsSync(`public/art/kill/${id}/manifest.json`), id);
  }
});

test('cosmetics v2 overlays, detective/pirate sets, credits and preloader copy', () => {
  for (const f of ['hen_hat_cap.png', 'hen_pants_jeans.png', 'hen_glasses_round.png', 'hen_skin_spots.png', 'pet_chick_hen.png', 'hen_hat_detectiveDeerstalker.png', 'hen_pants_pirateCaptain.png', 'rooster_hat_detectiveDeerstalker.png', 'chick_hat_detectiveDeerstalker.png', 'rooster_pants_detectiveTrenchcoat.png', 'chick_glasses_detectiveMonocle.png']) {
    assert.ok(existsSync('public/art/chars/ov/' + f), f);
  }
  assert.notEqual(readFileSync('public/art/chars/ov/hen_hat_detectiveDeerstalker.png').length, readFileSync('public/art/chars/ov/chick_hat_detectiveDeerstalker.png').length);
  const cat = JSON.parse(rd('src/shared/data/catalog.json'));
  for (const id of ['hat.detectiveDeerstalker', 'pants.pirateCaptain', 'glasses.pirateEyepatch']) assert.ok(cat.items.some((i: { id: string }) => i.id === id), id);
  assert.match(rd('index.html'), /Özel Teşekkürler/);
  for (const n of ['Onur Çakar', 'Metehan Dündar', 'Ebrar Günenç', 'Buğlem Yılmaz', 'Sıraç Korkmaz']) assert.ok(rd('index.html').includes(n), n);
  assert.match(rd('index.html'), /id="boot"/);
  assert.match(rd('index.html'), /loading-screen\/bg\.jpg/);
  assert.match(rd('index.html'), /id="bootFill"/);
  assert.match(rd('src/client/boot.ts'), /52 \+ Math\.round\(720 \* p\)/);
  assert.match(rd('src/client/boot.ts'), /lang === 'en' \? `\$\{n\}%` : `%\$\{n\}`/);
  assert.match(rd('src/shared/i18n/tr.ts'), /"boot.play": "OYNA"/);
  assert.match(rd('src/shared/i18n/en.ts'), /"boot.play": "PLAY"/);
  for (const f of ['bg.jpg', 'chick-corner.png', 'bar-frame.png', 'bar-fill.png', 'play-btn.png', 'manifest.json']) {
    assert.ok(existsSync('public/art/ui/loading-screen/' + f), f);
  }
  assert.match(rd('src/shared/i18n/tr.ts'), /credits.thanks": "Özel Teşekkürler"/);
  assert.match(rd('index.html'), /credits\.introMusic/);
  assert.match(rd('index.html'), /"Murder" müziğinin kullanım hakları WTS STUDIOS'a aittir\./);
  assert.match(rd('src/shared/i18n/tr.ts'), /\\"Murder\\" müziğinin kullanım hakları WTS STUDIOS'a aittir\./);
  assert.match(rd('src/shared/i18n/en.ts'), /Usage rights of \\"Murder\\" belong to WTS STUDIOS\./);
  assert.doesNotMatch(rd('src/shared/i18n/tr.ts'), /Başlangıç müziği/);
  assert.doesNotMatch(rd('src/shared/i18n/en.ts'), /intro music/);
  assert.match(rd('src/client/main.ts'), /playIntro\(introHooks\)\.then\(enterMenu\)/);
  assert.match(rd('index.html'), /id="btnMarket"/);
  assert.doesNotMatch(rd('src/client/menu.ts'), /mSaman'\)\.textContent = acct/);
  assert.match(rd('src/server/accounts/service.ts'), /Math\.max\(w0\.saman, ADMIN_SAMAN\)/);
  assert.match(rd('src/server/accounts/service.ts'), /Math\.max\(w0\.level, ADMIN_LEVEL\)/);
  assert.ok(!/Mod Men[uü]/i.test(rd('src/shared/version.ts').split("version: '0.0.9'")[0]));
});
