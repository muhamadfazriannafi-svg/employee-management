/**
 * One-command dev runner: `npm start`.
 *
 * Starts the BFF (HTTP API + WebSocket) and `ng serve` in the same terminal.
 * `ng serve` proxies `/api` to the BFF, so the browser sees one origin and the
 * session cookie works exactly like in production.
 *
 * Extra arguments are forwarded to `ng serve`, e.g.
 *   npm start -- --port 4300
 */
import { spawn, spawnSync } from 'node:child_process';
import process from 'node:process';
import { createBff } from '../server/app.mjs';

const isWindows = process.platform === 'win32';
const BFF_PORT = Number(process.env.BFF_PORT ?? 4300);

let shuttingDown = false;
let child = null;

function stopChild() {
  if (!child || child.killed) {
    return;
  }

  if (isWindows) {
    // `child.kill()` only stops the npm shim; taskkill removes ng serve too.
    spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    return;
  }

  child.kill('SIGTERM');
}

function shutdown(code = 0) {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;
  stopChild();
  void bff.close();
  setTimeout(() => process.exit(code), 300).unref();
}

const bff = createBff();

try {
  const port = await bff.listen(BFF_PORT);
  console.log(`[bff] API + WebSocket ready on http://localhost:${port}`);
} catch (error) {
  if (error.code === 'EADDRINUSE') {
    console.warn(
      `\n[bff] Port ${BFF_PORT} is already in use, so this instance did not start.\n` +
        `[bff] The app will keep talking to the BFF already running there.\n`,
    );
  } else {
    console.error('[bff] Could not start:', error.message);
  }
}

const forwarded = process.argv.slice(2);
const scriptArgs = ['run', 'start:web'];
if (forwarded.length > 0) {
  scriptArgs.push('--', ...forwarded);
}

child = spawn(isWindows ? 'npm.cmd' : 'npm', scriptArgs, {
  stdio: 'inherit',
  shell: isWindows,
  env: process.env,
});

child.on('exit', (code) => {
  if (!shuttingDown) {
    console.log(`\n[dev] ng serve exited (code ${code ?? 0}). Stopping the BFF.`);
  }
  shutdown(code ?? 0);
});

child.on('error', (error) => {
  console.error('[dev] Could not start ng serve:', error.message);
  shutdown(1);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    console.log('\n[dev] Stopping…');
    shutdown(0);
  });
}
