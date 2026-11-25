// Electron paketine girecek dosyalari app/ altina kopyalar (once web'de `npm run build`).
const fs = require('fs'), path = require('path');
const web = path.join(__dirname, '..'), app = path.join(__dirname, 'app');
fs.rmSync(app, { recursive: true, force: true });
const cp = (a, b) => fs.cpSync(path.join(web, a), path.join(app, b), { recursive: true });
cp('out/src', 'server/src'); cp('dist/client', 'client'); cp('node_modules/ws', 'node_modules/ws');
fs.writeFileSync(path.join(app, 'server', 'package.json'), '{ "type": "module" }\n');
console.log('app/ hazir');
