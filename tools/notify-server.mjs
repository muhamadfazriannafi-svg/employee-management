/**
 * Notification WebSocket server.
 *
 * The Angular app stays a pure frontend: this process only relays "activity"
 * events so a notification raised in one tab shows up in every other tab in
 * real time. It keeps the last few items so a freshly opened tab can render a
 * history immediately.
 *
 * Run standalone with `npm run notify`, or together with `ng serve` via
 * `npm start` (see tools/dev.mjs, which imports `startNotificationServer`).
 */
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';

const DEFAULT_PORT = 4201;
const HISTORY_LIMIT = 50;
const HEARTBEAT_MS = 30_000;

/** Limits a string so a rogue client cannot grow the history without bound. */
function clean(value, maxLength) {
  return typeof value === 'string' ? value.slice(0, maxLength) : undefined;
}

/**
 * Validates an incoming activity message and turns it into a notification.
 *
 * The client already shows the entry immediately and sends its id along, so
 * reusing that id makes the broadcast an update instead of a duplicate.
 */
function normaliseActivity(message) {
  const title = clean(message.title, 120);
  if (!title) {
    return null;
  }

  const tone = ['success', 'warning', 'danger', 'info'].includes(message.tone)
    ? message.tone
    : 'info';

  const clientId =
    typeof message.id === 'string' && /^[A-Za-z0-9._-]{6,64}$/.test(message.id) ? message.id : null;

  return {
    id: clientId ?? randomUUID(),
    at: new Date().toISOString(),
    tone,
    title,
    message: clean(message.message, 200),
    link: clean(message.link, 200),
  };
}

/**
 * Starts the relay.
 *
 * Returns a handle with `close()` so the caller owns the lifecycle; nothing is
 * registered on `process` here, which keeps `npm start` alive even when the
 * port is already taken by another instance.
 */
export function startNotificationServer({ port = DEFAULT_PORT, quiet = false } = {}) {
  /** @type {Array<{id: string, at: string, tone: string, title: string, message?: string, link?: string}>} */
  const history = [];
  const log = quiet ? () => {} : (message) => console.log(message);

  const server = createServer((request, response) => {
    // Plain HTTP request: give a tiny health page instead of a confusing hang.
    response.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end(
      `Notification WebSocket is running on ws://localhost:${port}\n` +
        `Connected clients: ${wss.clients.size}\n` +
        `History items: ${history.length}\n`,
    );
  });

  const wss = new WebSocketServer({
    server,
    path: '/notifications',
    /**
     * Only allow local dev origins. This is not authentication — the app has no
     * backend and no secrets — it just keeps stray pages from posting here.
     */
    verifyClient: ({ origin }) => {
      if (!origin) {
        return true;
      }
      try {
        const { hostname } = new URL(origin);
        return hostname === 'localhost' || hostname === '127.0.0.1';
      } catch {
        return false;
      }
    },
  });

  function send(socket, payload) {
    if (socket.readyState === socket.OPEN) {
      socket.send(JSON.stringify(payload));
    }
  }

  function broadcast(payload, except) {
    for (const client of wss.clients) {
      if (client !== except) {
        send(client, payload);
      }
    }
  }

  wss.on('connection', (socket) => {
    socket.isAlive = true;
    socket.on('pong', () => {
      socket.isAlive = true;
    });

    // Keep every tab's "N tab" indicator accurate.
    socket.on('close', () => broadcast({ type: 'presence', online: wss.clients.size }));

    socket.on('message', (raw) => {
      let message;
      try {
        message = JSON.parse(raw.toString());
      } catch {
        return;
      }

      if (!message || message.type !== 'activity') {
        return;
      }

      const item = normaliseActivity(message);
      if (!item) {
        return;
      }

      history.push(item);
      if (history.length > HISTORY_LIMIT) {
        history.shift();
      }

      log(`[notify] ${item.tone.padEnd(7)} ${item.title} — ${item.message ?? ''}`);
      // Everyone gets it, including the sender, so every tab shows the same feed.
      broadcast({ type: 'notification', item });
    });

    send(socket, {
      type: 'hello',
      clientId: randomUUID(),
      online: wss.clients.size,
      history,
    });
    broadcast({ type: 'presence', online: wss.clients.size }, socket);
  });

  // Drop dead connections so `online` stays accurate.
  const heartbeat = setInterval(() => {
    for (const client of wss.clients) {
      if (client.isAlive === false) {
        client.terminate();
        continue;
      }
      client.isAlive = false;
      client.ping();
    }
  }, HEARTBEAT_MS);

  wss.on('close', () => clearInterval(heartbeat));

  let reportedListenError = false;

  function reportListenError(error) {
    // `ws` re-emits the listen error on its own instance, so both handlers fire.
    if (reportedListenError) {
      return;
    }
    reportedListenError = true;

    if (error.code === 'EADDRINUSE') {
      console.warn(
        `\n[notify] Port ${port} is already in use, so this instance stopped listening.\n` +
          `[notify] Notifications keep working: the app attaches to the instance already\n` +
          `[notify] running on that port, or falls back to local storage.\n`,
      );
      return;
    }
    console.error('[notify] Server error:', error.message);
  }

  // `ws` re-emits the listen error on its own instance, so both need a handler;
  // otherwise an occupied port would crash the whole dev runner.
  server.on('error', reportListenError);
  wss.on('error', reportListenError);

  server.listen(port, '127.0.0.1', () => {
    log(`[notify] WebSocket ready on ws://localhost:${port}/notifications`);
  });

  return {
    port,
    /** Closes every socket, then the HTTP server. Safe to call twice. */
    close() {
      clearInterval(heartbeat);
      for (const client of wss.clients) {
        client.close(1001, 'Server shutting down');
      }
      return new Promise((resolve) => {
        wss.close(() => server.close(() => resolve()));
        // Do not hang forever if a socket refuses to close.
        setTimeout(resolve, 1500).unref();
      });
    },
  };
}

// CLI mode: `npm run notify`.
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const handle = startNotificationServer({
    port: Number(process.env.NOTIFY_PORT ?? DEFAULT_PORT),
  });

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => {
      console.log('\n[notify] Shutting down.');
      handle.close().then(() => process.exit(0));
    });
  }
}
