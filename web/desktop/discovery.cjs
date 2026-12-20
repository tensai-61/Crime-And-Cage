// LAN kesfi (exe): her exe UDP 41234'te "CC_DISCOVER" sorularina {port, local} ile cevap verir.
// local = bu hosttaki, lobi asamasinda ve yer olan Local lobi sayisi. Kendi sorumuza cevap vermeyiz (id).
const dgram = require('dgram'), crypto = require('crypto');
const DISCO_PORT = 41234, MAGIC = 'CC_DISCOVER';
const ID = crypto.randomBytes(6).toString('hex');

function startResponder({ port, countLocal, discoPort = DISCO_PORT }) {
  const sock = dgram.createSocket({ type: 'udp4', reuseAddr: true });
  sock.on('error', () => { try { sock.close(); } catch { /* */ } });
  sock.on('message', (buf, rinfo) => {
    let m; try { m = JSON.parse(buf.toString()); } catch { return; }
    if (!m || m.t !== MAGIC || m.id === ID) return;
    const reply = Buffer.from(JSON.stringify({ t: 'CC_HOST', port, local: countLocal() }));
    sock.send(reply, rinfo.port, rinfo.address);
  });
  sock.bind(discoPort);
  return sock;
}

function discover({ timeoutMs = 700, discoPort = DISCO_PORT, target = '255.255.255.255', id = ID } = {}) {
  return new Promise(resolve => {
    const found = new Map();
    const sock = dgram.createSocket('udp4');
    const done = () => { try { sock.close(); } catch { /* */ } resolve([...found.values()]); };
    sock.on('error', done);
    sock.on('message', (buf, rinfo) => {
      let m; try { m = JSON.parse(buf.toString()); } catch { return; }
      if (!m || m.t !== 'CC_HOST' || !Number.isInteger(m.port)) return;
      const url = `http://${rinfo.address}:${m.port}`;
      found.set(url, { url, local: Number(m.local) || 0 });
    });
    sock.bind(0, () => {
      try { sock.setBroadcast(true); } catch { /* */ }
      sock.send(Buffer.from(JSON.stringify({ t: MAGIC, id })), discoPort, target);
      setTimeout(done, timeoutMs);
    });
  });
}

module.exports = { startResponder, discover, DISCO_PORT, ID };
