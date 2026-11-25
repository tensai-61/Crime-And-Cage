// Crime and Cage masaustu: oyun sunucusunu ayni surecte baslatir (0.0.0.0:PORT), pencereyi localhost'a acar.
// Bu PC host olur; ayni agdaki arkadaslar http://<LAN-IP>:PORT ile (tarayici veya baska bir exe) katilir.
const { app, BrowserWindow, Menu, dialog, shell } = require('electron');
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
  await startServer({ port: PORT, staticDir: path.join(__dirname, 'app', 'client') });
  hostUrl = `http://${lanIp()}:${PORT}`;
}
app.whenReady().then(async () => {
  win = new BrowserWindow({ width: 1280, height: 760, title: 'Crime and Cage', backgroundColor: '#14100c', autoHideMenuBar: false });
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
