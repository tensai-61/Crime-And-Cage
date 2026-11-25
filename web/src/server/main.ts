import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { startServer } from './server.js';

const here = dirname(fileURLToPath(import.meta.url));
const staticDir = join(here, '..', '..', '..', 'dist', 'client');
const port = Number(process.env.PORT ?? 8080);
startServer({ port, staticDir }).then(s => console.log(`Crime and Cage sunucusu http://localhost:${s.port} (static: ${staticDir})`));
