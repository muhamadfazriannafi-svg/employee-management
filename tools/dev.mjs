/**
 * One-command dev runner: `npm start`.
 *
 * Starts the notification WebSocket server (in this process) and `ng serve`
 * in the same terminal. Ctrl+C stops both.
 *
 * Extra arguments are forwarded to `ng serve`, e.g.
 *   npm start -- --port 4300
 */
import { spawn, spawnSync } from 'node:child_process';
import process from 'node:process';
import { startNotificationServer } from './notify-server.mjs';

const isWindows = process.platform === 'win32';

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
  void notify.close();
  setTimeout(() => process.exit(code), 300).unref();
}

const notify = startNotificationServer({ port: Number(process.env.NOTIFY_PORT ?? 4201) });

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
    console.log(`\n[dev] ng serve exited (code ${code ?? 0}). Stopping notification server.`);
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
