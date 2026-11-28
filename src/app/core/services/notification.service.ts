import { Injectable, computed, inject, signal } from '@angular/core';
import { AppNotification, NotificationTone, ServerMessage } from '../models/notification';

const HISTORY_LIMIT = 50;
const RECONNECT_MIN_MS = 1_000;
const RECONNECT_MAX_MS = 10_000;

export interface NotificationInput {
  tone: NotificationTone;
  title: string;
  message?: string;
  link?: string;
}

/**
 * Activity log behind the topbar bell.
 *
 * The BFF owns the feed: every mutation it performs (create, update, delete,
 * export) is broadcast over a WebSocket on the same origin, so all tabs see the
 * same history. The browser only renders it.
 *
 * The service degrades gracefully — if the socket is down, actions triggered
 * locally are still recorded and the bell shows an "Offline" badge.
 */
@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly items = signal<AppNotification[]>([]);

  /** Pending reconnect timer, kept so `visibilitychange` can retry instantly. */
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private socket: WebSocket | null = null;
  private attempt = 0;
  private manualClose = false;
  private listening = false;

  private readonly connectionState = signal<'live' | 'offline'>('offline');
  private readonly onlineClients = signal(0);

  readonly notifications = computed(() =>
    [...this.items()].sort((a, b) => b.at.localeCompare(a.at)),
  );
  readonly unreadCount = computed(() => this.items().filter((item) => !item.read).length);
  readonly hasUnread = computed(() => this.unreadCount() > 0);
  /** `live` when the BFF socket is connected, `offline` otherwise. */
  readonly connection = this.connectionState.asReadonly();
  /** Number of connected tabs, including this one. */
  readonly online = this.onlineClients.asReadonly();

  // --- Connection -----------------------------------------------------------

  connect(): void {
    if (this.socket || typeof WebSocket === 'undefined') {
      return;
    }

    this.manualClose = false;
    this.listenForVisibility();

    try {
      const socket = new WebSocket(this.socketUrl());
      this.socket = socket;
      socket.addEventListener('open', this.handleOpen);
      socket.addEventListener('message', this.handleMessage);
      socket.addEventListener('close', this.handleClose);
      socket.addEventListener('error', this.handleError);
    } catch {
      this.scheduleReconnect();
    }
  }

  /** Stops reconnecting. Used by tests; the app keeps the socket for its lifetime. */
  disconnect(): void {
    this.manualClose = true;
    this.clearReconnect();
    this.socket?.close();
    this.socket = null;
    this.connectionState.set('offline');
    this.onlineClients.set(0);
  }

  // --- Activity log ---------------------------------------------------------

  /**
   * Records a local action when no socket is available.
   *
   * With the BFF running, mutations are published by the server, so calling
   * this would duplicate them. It is only used as an offline fallback.
   */
  notify(input: NotificationInput): void {
    if (this.connectionState() === 'live') {
      return;
    }

    const item: AppNotification = {
      id: createId(),
      at: new Date().toISOString(),
      tone: input.tone,
      title: input.title,
      message: input.message,
      link: input.link,
      read: false,
    };

    this.merge([item]);
  }

  markRead(id: string): void {
    this.items.update((list) =>
      list.map((item) => (item.id === id ? { ...item, read: true } : item)),
    );
  }

  markAllRead(): void {
    this.items.update((list) => list.map((item) => (item.read ? item : { ...item, read: true })));
  }

  clear(): void {
    this.items.set([]);
  }

  // --- Socket handlers (arrow functions keep `this` for removeEventListener) --

  private readonly handleOpen = (): void => {
    this.attempt = 0;
    this.connectionState.set('live');
  };

  private readonly handleMessage = (event: MessageEvent<string>): void => {
    let message: ServerMessage;
    try {
      message = JSON.parse(event.data) as ServerMessage;
    } catch {
      return;
    }

    switch (message.type) {
      case 'hello':
        this.onlineClients.set(message.online);
        this.merge(message.history ?? []);
        break;
      case 'notification':
        this.merge([message.item]);
        break;
      case 'presence':
        this.onlineClients.set(message.online);
        break;
    }
  };

  private readonly handleClose = (): void => {
    this.socket = null;
    this.connectionState.set('offline');
    this.onlineClients.set(0);
    this.scheduleReconnect();
  };

  private readonly handleError = (): void => {
    // A close event always follows, which is where reconnecting happens.
    this.connectionState.set('offline');
  };

  private readonly handleVisibility = (): void => {
    if (document.visibilityState === 'visible' && !this.socket && !this.manualClose) {
      this.clearReconnect();
      this.attempt = 0;
      this.connect();
    }
  };

  // --- Internals ------------------------------------------------------------

  private merge(incoming: AppNotification[]): void {
    if (incoming.length === 0) {
      return;
    }

    const byId = new Map(this.items().map((item) => [item.id, item]));
    for (const item of incoming) {
      if (!isNotification(item)) {
        continue;
      }
      // Existing entries win so a read flag is never reset by a history replay.
      if (!byId.has(item.id)) {
        byId.set(item.id, { ...item, read: item.read === true });
      }
    }

    this.items.set(
      [...byId.values()].sort((a, b) => b.at.localeCompare(a.at)).slice(0, HISTORY_LIMIT),
    );
  }

  private scheduleReconnect(): void {
    if (this.manualClose || this.socket || this.reconnectTimer) {
      return;
    }

    const delay = Math.min(RECONNECT_MIN_MS * 2 ** this.attempt, RECONNECT_MAX_MS);
    this.attempt += 1;

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, delay);
  }

  private clearReconnect(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private listenForVisibility(): void {
    if (this.listening || typeof document === 'undefined') {
      return;
    }
    this.listening = true;
    document.addEventListener('visibilitychange', this.handleVisibility);
  }

  /** Same origin as the app, so no second port and no origin allow-list. */
  private socketUrl(): string {
    if (typeof location === 'undefined') {
      return 'ws://localhost:4201/api/notifications';
    }
    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${location.host}/api/notifications`;
  }
}

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `n-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function isNotification(value: unknown): value is AppNotification {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const item = value as Partial<AppNotification>;
  return (
    typeof item.id === 'string' &&
    typeof item.at === 'string' &&
    typeof item.title === 'string' &&
    typeof item.tone === 'string'
  );
}
