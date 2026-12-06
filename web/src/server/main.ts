import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { startServer } from './server.js';
import { Accounts } from './accounts/service.js';
import { storeFromEnv } from './accounts/store.js';
import { mailerFromEnv } from './accounts/mail.js';
import { localGate } from './accounts/http.js';

const here = dirname(fileURLToPath(import.meta.url));
const staticDir = join(here, '..', '..', '..', 'dist', 'client');
const port = Number(process.env.PORT ?? 8080);
// v0.0.5 hesaplar: depo CC_TURSO_URL/CC_TURSO_TOKEN (yoksa CC_ACCOUNTS_FILE / bellek), posta BREVO_API_KEY+MAIL_FROM (yoksa SMTP_*). Degerler loglanmaz.
const kv = await storeFromEnv();
await kv.init?.(); // Turso: cc_kv tablosu yoksa olusturulur
if (kv.kind === 'memory') console.log('accounts: in-memory store (CC_TURSO_URL not set) - accounts are lost on restart');
else console.log(`accounts: ${kv.kind} store`);
const gate = localGate(new Accounts(kv, mailerFromEnv()));
startServer({ port, staticDir, gate }).then(s => console.log(`Crime and Cage sunucusu http://localhost:${s.port} (static: ${staticDir})`));
