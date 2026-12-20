// Electron paketine girecek dosyalari app/ altina kopyalar (once web'de `npm run build`).
const fs = require('fs'), path = require('path');
const web = path.join(__dirname, '..'), app = path.join(__dirname, 'app');
fs.rmSync(app, { recursive: true, force: true });
const cp = (a, b) => fs.cpSync(path.join(web, a), path.join(app, b), { recursive: true });
cp('out/src', 'server/src'); cp('dist/client', 'client'); cp('node_modules/ws', 'node_modules/ws');
fs.writeFileSync(path.join(app, 'server', 'package.json'), '{ "type": "module" }\n');
// surum: tek kaynak src/shared/version.ts (desktop/package.json ve exe adi buna esitlenir)
const ver = /version: '(\d+\.\d+\.\d+)'/.exec(fs.readFileSync(path.join(web, 'src', 'shared', 'version.ts'), 'utf8'))[1];
const pj = path.join(__dirname, 'package.json'), pd = JSON.parse(fs.readFileSync(pj, 'utf8'));
if (pd.version !== ver) { pd.version = ver; fs.writeFileSync(pj, JSON.stringify(pd, null, 2) + '\n'); console.log('desktop surumu ->', ver); }
console.log('app/ hazir', 'v' + ver);
