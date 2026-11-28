/**
 * Activity log for the notification bell, owned by the BFF.
 *
 * Mutations happen on the server (create/update/delete/export), so the server is
 * the natural place to publish activity: it broadcasts to every connected tab
 * and keeps a short history for tabs that connect later.
 */

import { randomUUID } from 'node:crypto';
import { WebSocketServer } from 'ws';

const HISTORY_LIMIT = 50;
const HEARTBEAT_MS = 30_000;
const TONES = ['success', 'warning', 'danger', 'info'];

function clean(value, maxLength) {
  return typeof value === 'string' ? value.slice(0, maxLength) : undefined;
}

/**
 * @param {object} options
 * @param {import('node:http').Server} options.server HTTP server to attach to
 * @param {string} [options.path]
 */
export function createNotificationHub({ server, path = '/api/notifications' }) {
  /** @type {Array<{id: string, at: string, tone: string, title: string, message?: string, link?: string}>} */
  const history = [];

  const wss = new WebSocketServer({ server, path });

  // `ws` re-emits HTTP server errors (e.g. EADDRINUSE) as its own `error`
  // events. The HTTP server already reports those to the caller of `listen()`,
  // so swallow the duplicate here instead of crashing the process.
  wss.on('error', () => {});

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

  function onlineCount() {
    return wss.clients.size;
  }

  wss.on('connection', (socket) => {
    socket.isAlive = true;
    socket.on('pong', () => {
      socket.isAlive = true;
    });

    socket.on('close', () => broadcast({ type: 'presence', online: onlineCount() }));

    socket.on('message', (raw) => {
      let message;
      try {
        message = JSON.parse(raw.toString());
      } catch {
        return;
      }

      // The bell is server-side now: clients only listen. An inbound
      // "activity" frame is still accepted so the client can log actions the
      // server cannot see (e.g. opening the export menu).
      if (!message || message.type !== 'activity') {
        return;
      }

      const item = hub.publish(message);
      if (item) {
        broadcast({ type: 'notification', item });
      }
    });

    send(socket, {
      type: 'hello',
      clientId: randomUUID(),
      online: onlineCount(),
      history,
    });
    broadcast({ type: 'presence', online: onlineCount() }, socket);
  });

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
  heartbeat.unref();

  wss.on('close', () => clearInterval(heartbeat));

  const hub = {
    /** @returns {Array<{id: string, at: string, tone: string, title: string}>} */
    get history() {
      return [...history];
    },

    get online() {
      return onlineCount();
    },

    /**
     * Records an activity and pushes it to every connected tab.
     *
     * @param {{tone?: string, title?: string, message?: string, link?: string, id?: string}} input
     * @returns the stored item, or `null` when the input has no title
     */
    publish(input) {
      const title = clean(input.title, 120);
      if (!title) {
        return null;
      }

      const tone = TONES.includes(input.tone) ? input.tone : 'info';
      const clientId =
        typeof input.id === 'string' && /^[A-Za-z0-9._-]{6,64}$/.test(input.id) ? input.id : null;

      const item = {
        id: clientId ?? randomUUID(),
        at: new Date().toISOString(),
        tone,
        title,
        message: clean(input.message, 200),
        link: clean(input.link, 200),
      };

      history.push(item);
      if (history.length > HISTORY_LIMIT) {
        history.shift();
      }

      broadcast({ type: 'notification', item });
      return item;
    },

    /** Closes every socket. Safe to call twice. */
    close() {
      clearInterval(heartbeat);
      for (const client of wss.clients) {
        client.close(1001, 'Server shutting down');
      }
      return new Promise((resolve) => {
        wss.close(() => resolve());
        setTimeout(resolve, 1500).unref();
      });
    },
  };

  return hub;
}
