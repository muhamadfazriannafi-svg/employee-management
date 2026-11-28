import { computed, Injectable, signal } from '@angular/core';

export interface SessionUser {
  username: string;
  displayName: string;
}

const SESSION_STORAGE_KEY = 'em.session.v1';

/** Hardcoded credential, as allowed by the brief. */
const CREDENTIALS = { username: 'admin', password: 'admin123' };

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly session = signal<SessionUser | null>(this.restoreSession());

  readonly user = this.session.asReadonly();
  readonly isAuthenticated = computed(() => this.session() !== null);
  readonly displayName = computed(() => this.session()?.displayName ?? '');

  /**
   * @param remember `true` keeps the session in `localStorage` (survives a
   *   browser restart), `false` uses `sessionStorage` (cleared when the tab
   *   closes) — mirroring what the "Remember me" checkbox promises.
   */
  login(username: string, password: string, remember = true): boolean {
    const isValid =
      username.trim().toLowerCase() === CREDENTIALS.username && password === CREDENTIALS.password;

    if (!isValid) {
      return false;
    }

    const user: SessionUser = { username: CREDENTIALS.username, displayName: 'Admin User' };
    this.session.set(user);

    // Never leave a stale copy in the other storage.
    this.clearStoredSession();
    (remember ? localStorage : sessionStorage).setItem(SESSION_STORAGE_KEY, JSON.stringify(user));
    return true;
  }

  logout(): void {
    this.session.set(null);
    this.clearStoredSession();
  }

  private clearStoredSession(): void {
    try {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      /* storage unavailable — nothing to clean up */
    }
  }

  private restoreSession(): SessionUser | null {
    try {
      const raw =
        localStorage.getItem(SESSION_STORAGE_KEY) ?? sessionStorage.getItem(SESSION_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as SessionUser) : null;
    } catch {
      return null;
    }
  }
}
