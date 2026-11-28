export type NotificationTone = 'success' | 'warning' | 'danger' | 'info';

/** One entry in the bell's activity log. */
export interface AppNotification {
  id: string;
  /** ISO timestamp, set by the server when available. */
  at: string;
  tone: NotificationTone;
  title: string;
  message?: string;
  /** In-app route to open when the entry is clicked. */
  link?: string;
  read: boolean;
}

/**
 * Messages exchanged with the BFF notification socket
 * (`server/notifications.mjs`, mounted at `/api/notifications`).
 *
 * Kept as a discriminated union so the client never has to trust the shape of
 * an incoming frame.
 */
export type ServerMessage =
  | { type: 'hello'; clientId: string; online: number; history: AppNotification[] }
  | { type: 'notification'; item: AppNotification }
  | { type: 'presence'; online: number };
