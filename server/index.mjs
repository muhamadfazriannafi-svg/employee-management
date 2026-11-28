/**
 * Starts the BFF on its own.
 *
 * Useful for running only the API (e.g. while the Angular dev server is already
 * running elsewhere) or for serving the production build from `dist/`.
 *
 *   npm run start:bff
 *   BFF_PORT=4400 node server/index.mjs
 */
import process from 'node:process';
import { createBff } from './app.mjs';

const port = Number(process.env.BFF_PORT ?? 4300);
const bff = createBff();

const effectivePort = await bff.listen(port);
console.log(`[bff] API + WebSocket ready on http://localhost:${effectivePort}`);
console.log('[bff] Data file:', bff.dataFile);
console.log('[bff] Organization file:', bff.organizationFile);

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, async () => {
    console.log('\n[bff] Shutting down.');
    await bff.close();
    process.exit(0);
  });
}
