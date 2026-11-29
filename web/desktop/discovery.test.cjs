// node desktop/discovery.test.cjs — responder + discover, loopback uzerinden
const assert = require('assert');
const { startResponder, discover } = require('./discovery.cjs');
(async () => {
  const r = startResponder({ port: 8080, countLocal: () => 2, discoPort: 41299 });
  await new Promise(ok => r.once('listening', ok));
  const hosts = await discover({ discoPort: 41299, target: '127.0.0.1', id: 'other' });
  assert.deepStrictEqual(hosts, [{ url: 'http://127.0.0.1:8080', local: 2 }]);
  const self = await discover({ discoPort: 41299, target: '127.0.0.1' }); // kendi id'miz: cevap yok
  assert.deepStrictEqual(self, []);
  r.close(); console.log('discovery ok');
})().catch(e => { console.error(e); process.exit(1); });
