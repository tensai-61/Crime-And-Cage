// Crime and Cage masaustu: oyun sunucusunu ayni surecte baslatir (0.0.0.0:PORT), pencereyi localhost'a acar.
// Bu PC host olur; ayni agdaki arkadaslar http://<LAN-IP>:PORT ile (tarayici veya baska bir exe) katilir.
const { app, BrowserWindow, Menu, dialog, shell, ipcMain } = require('electron');
const { startResponder, discover } = require('./discovery.cjs');
const path = require('path'), os = require('os'), { pathToFileURL } = require('url');
const PORT = Number(process.env.PORT || 8080);
function lanIp() {
  for (const list of Object.values(os.networkInterfaces())) for (const a of list || []) if (a.family === 'IPv4' && !a.internal) return a.address;
  return '127.0.0.1';
}
let win, hostUrl = null;
function title() { return hostUrl ? `Crime and Cage — HOST: ${hostUrl} (arkadaşların bu adrese girsin)` : 'Crime and Cage'; }
function openJoin() { win.loadFile(path.join(__dirname, 'join.html'), { query: { host: hostUrl ? `Senin host adresin: ${hostUrl}` : '' } }); }
async function startHost() {
  const { startServer } = await import(pathToFileURL(path.join(__dirname, 'app', 'server', 'src', 'server', 'server.js')).href);
  // v0.0.5: hesaplar canli sunucuda; bu host /api isteklerini oraya iletir, oturumlari orada dogrular (LAN maclari Saman vermez)
  const { remoteGate } = await import(pathToFileURL(path.join(__dirname, 'app', 'server', 'src', 'server', 'accounts', 'http.js')).href);
  const gate = remoteGate(process.env.CC_ACCOUNTS_URL || 'https://crime-and-cage-live.onrender.com');
  const srv = await startServer({ port: PORT, staticDir: path.join(__dirname, 'app', 'client'), gate });
  // LAN kesfi: diger exe'ler "Local" ile bu hostun acik Local lobisini bulur
  startResponder({ port: PORT, countLocal: () => [...srv.rooms.values()].filter(r => r.localLobby && r.phase === 'lobby' && r.size > 0 && r.size < 20).length });
  hostUrl = `http://${lanIp()}:${PORT}`;
}
app.whenReady().then(async () => {
  // v0.0.5 (4) sesli sohbet: mikrofon (yalniz ses) iznine evet; kamera/ekran paylasimi reddedilir
  const { session } = require('electron');
  const audioOnly = (perm, details) => perm === 'media' && (!details || !details.mediaTypes || details.mediaTypes.every(t => t === 'audio'));
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb, details) => cb(perm === 'media' ? audioOnly(perm, details) : ['fullscreen', 'clipboard-sanitized-write', 'pointerLock'].includes(perm)));
  session.defaultSession.setPermissionCheckHandler((wc, perm, origin, details) => perm === 'media' ? (!details || !details.mediaType || details.mediaType === 'audio') : true);
  ipcMain.handle('cc-discover', () => discover());
  win = new BrowserWindow({ width: 1280, height: 760, title: 'Crime and Cage', backgroundColor: '#14100c', autoHideMenuBar: false,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: false, autoplayPolicy: 'no-user-gesture-required' } });
  win.on('page-title-updated', e => { e.preventDefault(); win.setTitle(title()); });
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'Oyun', submenu: [
      { label: 'Kendi oyunum (host)', click: () => hostUrl ? win.loadURL(`http://localhost:${PORT}/`) : dialog.showMessageBox(win, { message: `Port ${PORT} kullanımda, host başlatılamadı.` }) },
      { label: 'Başka hosta katıl…', click: openJoin },
      { label: 'Host adresini göster', click: () => dialog.showMessageBox(win, { message: hostUrl ? `Arkadaşların tarayıcıdan şu adrese girsin:\n${hostUrl}` : 'Host çalışmıyor.' }) },
      { type: 'separator' }, { role: 'togglefullscreen', label: 'Tam ekran' }, { role: 'reload', label: 'Yenile' }, { role: 'quit', label: 'Çıkış' },
    ] },
  ]));
  try { await startHost(); win.setTitle(title()); win.loadURL(`http://localhost:${PORT}/`); }
  catch (e) { win.setTitle(title()); openJoin(); dialog.showMessageBox(win, { type: 'warning', message: `Host başlatılamadı (port ${PORT}): ${e && e.message}. Başka bir hosta katılabilirsin.` }); }
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
});
app.on('window-all-closed', () => app.quit());
