import { Injectable, computed, signal } from '@angular/core';
import { AppNotification, NotificationTone, ServerMessage } from '../models/notification';

const STORAGE_KEY = 'em.notifications.v1';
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
 * Real-time behaviour comes from a small WebSocket relay
 * (`tools/notify-server.mjs`): an action in one tab is broadcast to every other
 * tab. The service degrades gracefully — if the relay is not running, actions
 * are still recorded locally and the bell simply shows an "Offline" badge.
 */
@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly items = signal<AppNotification[]>(this.restore());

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
  /** `live` when the relay is connected, `offline` otherwise. */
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
   * Records an action and relays it to the other tabs.
   *
   * The item is added locally first so the UI reacts instantly and still works
   * with the relay down. When the relay echoes it back the id matches, so
   * `merge()` keeps a single copy.
   */
  notify(input: NotificationInput): void {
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
    this.send({ type: 'activity', ...item });
  }

  markRead(id: string): void {
    this.updateReadState((item) => (item.id === id ? { ...item, read: true } : item));
  }

  markAllRead(): void {
    this.updateReadState((item) => (item.read ? item : { ...item, read: true }));
  }

  clear(): void {
    this.items.set([]);
    this.persist();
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

    const next = [...byId.values()]
      .sort((a, b) => b.at.localeCompare(a.at))
      .slice(0, HISTORY_LIMIT);

    this.items.set(next);
    this.persist();
  }

  private updateReadState(map: (item: AppNotification) => AppNotification): void {
    this.items.set(this.items().map(map));
    this.persist();
  }

  private send(payload: Record<string, unknown>): void {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      return;
    }
    try {
      this.socket.send(JSON.stringify(payload));
    } catch {
      /* the entry is already stored locally, nothing else to do */
    }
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

  private socketUrl(): string {
    const host =
      typeof location === 'undefined' || !location.hostname ? 'localhost' : location.hostname;
    return `ws://${host}:4201/notifications`;
  }

  private persist(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.items()));
    } catch {
      /* storage full or unavailable — keep working in memory */
    }
  }

  private restore(): AppNotification[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw === null) {
        return [welcomeItem()];
      }
      const parsed = JSON.parse(raw) as unknown;
      // An intentionally cleared log stays empty instead of coming back.
      return Array.isArray(parsed) ? parsed.filter(isNotification) : [welcomeItem()];
    } catch {
      return [welcomeItem()];
    }
  }
}

function welcomeItem(): AppNotification {
  return {
    id: createId(),
    at: new Date().toISOString(),
    tone: 'info',
    title: 'Notification center aktif',
    message: 'Aktivitas tambah, edit, dan hapus karyawan akan tercatat di sini.',
    read: false,
  };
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
