// v0.1.0 (2): Arkadaslar, Kargo Gemisi Kozmikupu + yeni petler, Texture Pack+, rol/yetenek ikonlari, surum.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { VERSION, NOTES } from '../src/shared/version.js';
import { CATALOG, cubeOf, buyOffer, buyCubeItem, newWallet, applyReward, matchReward } from '../src/shared/economy.js';
import { COS_ITEMS } from '../src/shared/cosmetics.js';
import { parsePackManifest, resolveOverride, templateJson, PACK_TEMPLATE } from '../src/shared/texturepack.js';
import { TR } from '../src/shared/i18n/tr.js';
import { EN } from '../src/shared/i18n/en.js';
import { Accounts } from '../src/server/accounts/service.js';
import { MemoryKV } from '../src/server/accounts/store.js';
import { localGate } from '../src/server/accounts/http.js';
import { startServer } from '../src/server/server.js';
import { presence } from '../src/server/presence.js';
import type { Mail } from '../src/server/accounts/mail.js';

const rd = (p: string) => readFileSync(join(process.cwd(), p), 'utf8');

test('v0.1.0 (2) surum ve notlar', () => {
  assert.equal(VERSION, '0.1.0');
  assert.equal(NOTES[0].part, 2);
  assert.ok(NOTES[0].tr.some(l => /Arkadaşlar/.test(l)));
  assert.ok(NOTES[0].en.some(l => /Friends/.test(l)));
  assert.ok(NOTES[0].tr.some(l => /Kargo Gemisi Kozmiküpü/.test(l)));
  assert.ok(NOTES[0].en.some(l => /Cargo Ship Cosmicube/.test(l)));
  assert.ok(NOTES[0].tr.some(l => /Texture Pack\+/.test(l)));
  assert.ok(NOTES[0].en.some(l => /Texture Pack\+/.test(l)));
  assert.ok(!NOTES[0].tr.join(' ').includes('Mod Menu') && !NOTES[0].en.join(' ').includes('Mod Menu'));
  for (const k of ['menu.friends', 'fr.join', 'fr.accept', 'pack.title', 'pack.import']) { assert.ok(TR[k] && EN[k], k); }
});

test('Kargo Gemisi Kozmikupu: 28 pet, mac puani, katalog ve dosyalar', () => {
  const cube = cubeOf('cube-cargo')!;
  assert.ok(cube);
  assert.equal(cube.nameTr, 'Kargo Gemisi Kozmiküpü');
  assert.equal(cube.nameEn, 'Cargo Ship Cosmicube');
  assert.equal(cube.items.length, 28);
  assert.equal(cube.pointsCurrency.nameTr, 'Kargo Podu');
  const man = JSON.parse(rd('public/art/pets/v010-pets-manifest.json')) as { count: number; pets: { id: string; file: string }[] };
  assert.equal(man.count, 28);
  const pets = JSON.parse(rd('public/art/pets/pets.json')).pets as { petId: string; sheet: string }[];
  for (const p of man.pets) {
    const id = p.id.slice(4);
    assert.ok(COS_ITEMS.pet.includes(id), id);
    assert.ok(CATALOG.items.some(i => i.id === p.id && i.cube === 'cube-cargo'), p.id);
    assert.ok(existsSync(join('public/art/pets', p.file)), p.file);
    assert.ok(pets.some(x => x.petId === id), id);
  }
  assert.ok(existsSync('public/art/market/cubes/cube-cargo.png'));
  const w0 = { ...newWallet(), saman: 1e6 };
  const bought = buyOffer(w0, 'cube-cargo'); assert.ok(bought.ok);
  const earned = applyReward(bought.ok ? bought.w : w0, matchReward({ won: true, tasksDone: 0, training: false, connected: true }));
  assert.ok((earned.w.points['cube-cargo'] ?? 0) >= 80);
  const first = cube.items[0];
  const funded = { ...earned.w, points: { ...earned.w.points, 'cube-cargo': 5000 } };
  const item = buyCubeItem(funded, 'cube-cargo', first.id); assert.ok(item.ok);
});

test('Texture Pack+ yardimcilari: sablon, gecersiz paket, yol cozumleme, varsayilan dusus', () => {
  const man = parsePackManifest(JSON.parse(templateJson()));
  assert.ok(man); assert.equal(man!.id, PACK_TEMPLATE.id);
  assert.equal(parsePackManifest({ id: 'x' }), null);
  assert.equal(parsePackManifest({ id: 'builtin-default', name: 'n', overrides: { '/art/a.png': 'a.png' } }), null);
  assert.equal(parsePackManifest({ id: 'ok-pack', name: 'Ok', overrides: { '/art/../etc/passwd': 'x.png' } }), null);
  const hit = resolveOverride('/art/pets/chick-icon.png', [{ id: 'a', overrides: { '/art/pets/chick-icon.png': 'data:image/png;base64,aa' } }]);
  assert.equal(hit, 'data:image/png;base64,aa');
  assert.equal(resolveOverride('/art/missing.png', [{ id: 'a', overrides: {} }]), null);
  assert.ok(rd('src/client/texturepack.ts').includes('localStorage'));
  assert.ok(rd('index.html').includes('pack.title') && rd('index.html').includes('btnFriends'));
});

test('v010 rol ikonlari ve yetenek dugmeleri manifestte, eski ikonlar duruyor', () => {
  const m = JSON.parse(rd('public/art/manifest.json')).sprites as Record<string, { file: string }>;
  for (const id of ['judge', 'photographer', 'scout', 'captain', 'poisoner', 'witch', 'impatient', 'arsonist', 'cannibal', 'joker', 'assassin', 'sheriff', 'icemaker', 'hacker']) {
    assert.ok(m[`roleicon.${id}`], id);
    assert.ok(existsSync(join('public/art', m[`roleicon.${id}`].file)), m[`roleicon.${id}`].file);
  }
  for (const id of ['angel', 'ninja', 'sherlock']) assert.ok(m[`roleicon.${id}`] && m[`icon.role.${id}`], id);
  for (const k of ['icon.role.icemaker', 'icon.role.sheriff', 'icon.role.hacker', 'icon.role.chronos', 'icon.role.halfDead']) {
    assert.ok(m[k], k); assert.ok(existsSync(join('public/art', m[k].file)), m[k].file);
  }
});

async function verified(acc: Accounts, mails: Mail[], email: string, name: string) {
  assert.equal((await acc.register(email, 'sifre1234', '1.1.1.1')).ok, true);
  const code = mails.at(-1)!.devCode!;
  const v = await acc.verify(email, code); assert.ok(v.ok);
  const tok = (v as { token: string }).token;
  assert.equal((await acc.setProfile(tok, name, undefined)).ok, true);
  return tok;
}

test('Arkadaslar API: istek, kabul, liste, davet/katil, cikar', async () => {
  presence.clear();
  const mails: Mail[] = [];
  const acc = new Accounts(new MemoryKV(), async m => { mails.push(m); return true; }); acc.awaitMail = true;
  const srv = await startServer({ port: 0, gate: localGate(acc) });
  const base = `http://127.0.0.1:${srv.port}`;
  const post = async (path: string, tok: string, body: unknown) => {
    const r = await fetch(`${base}/api/${path}`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${tok}` }, body: JSON.stringify(body) });
    return { status: r.status, j: await r.json() as Record<string, unknown> };
  };
  const get = async (path: string, tok: string) => {
    const r = await fetch(`${base}/api/${path}`, { headers: { authorization: `Bearer ${tok}` } });
    return { status: r.status, j: await r.json() as Record<string, unknown> };
  };
  try {
    const ta = await verified(acc, mails, 'ali@cc.test', 'AliK');
    const tb = await verified(acc, mails, 'ece@cc.test', 'EceK');
    assert.equal((await get('friends', '')).status, 401);
    const req = await post('friends/request', ta, { name: 'EceK' });
    assert.equal(req.j.ok, true);
    const incoming = (await get('friends', tb)).j.incoming as { name: string; id: string }[];
    assert.equal(incoming.length, 1); assert.equal(incoming[0].name, 'AliK');
    const accpt = await post('friends/accept', tb, { id: incoming[0].id });
    assert.equal(accpt.j.ok, true);
    const listA = (await get('friends', ta)).j.friends as { name: string; id: string; online: boolean }[];
    assert.equal(listA.length, 1); assert.equal(listA[0].name, 'EceK'); assert.equal(listA[0].online, false);

    const meA = await acc.session(ta); const meB = await acc.session(tb);
    presence.set(meA!.email, { name: 'AliK', roomCode: 'ABCDEF', phase: 'lobby', connected: true });
    presence.set(meB!.email, { name: 'EceK', roomCode: 'ABCDEF', phase: 'lobby', connected: true });
    const live = (await get('friends', ta)).j.friends as { online: boolean; inLobby: boolean; roomCode: string }[];
    assert.equal(live[0].online, true); assert.equal(live[0].inLobby, true); assert.equal(live[0].roomCode, 'ABCDEF');
    const inv = await post('friends/invite', ta, { id: listA[0].id });
    assert.equal(inv.j.ok, true);
    const invites = (await get('friends', tb)).j.invites as { id: string; roomCode: string }[];
    assert.equal(invites[0].roomCode, 'ABCDEF');
    const join = await post('friends/join', tb, { id: invites[0].id });
    assert.equal(join.j.ok, true); assert.equal(join.j.code, 'ABCDEF');

    const rm = await post('friends/remove', ta, { id: listA[0].id });
    assert.equal(rm.j.ok, true);
    assert.equal(((await get('friends', ta)).j.friends as unknown[]).length, 0);
    const self = await post('friends/request', ta, { name: 'AliK' });
    assert.equal(self.j.ok, false);
  } finally { presence.clear(); await srv.close(); }
});
