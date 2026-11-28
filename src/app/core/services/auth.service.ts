import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

export interface SessionUser {
  username: string;
  displayName: string;
}

interface SessionResponse {
  user: SessionUser;
}

/**
 * Session state backed by the BFF.
 *
 * The browser never sees a credential or a token: the BFF sets an HttpOnly
 * cookie and `/api/auth/me` is the single source of truth for "am I signed in".
 * "Remember me" is a cookie lifetime decision made on the server.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);

  private readonly session = signal<SessionUser | null>(null);
  private readonly ready = signal(false);

  readonly user = this.session.asReadonly();
  readonly isAuthenticated = computed(() => this.session() !== null);
  readonly displayName = computed(() => this.session()?.displayName ?? '');
  /** `true` once the initial `/api/auth/me` check has completed. */
  readonly initialized = this.ready.asReadonly();

  /**
   * Restores the session from the cookie. Called once at startup by the app
   * initializer, before the router evaluates any guard.
   */
  async restore(): Promise<void> {
    try {
      const { user } = await firstValueFrom(this.http.get<SessionResponse>('/api/auth/me'));
      this.session.set(user);
    } catch {
      // 401 is the normal "not signed in" answer, not an error to surface.
      this.session.set(null);
    } finally {
      this.ready.set(true);
    }
  }

  /** @throws Error with a user-facing message when the credentials are wrong. */
  async login(username: string, password: string, remember = true): Promise<SessionUser> {
    const { user } = await firstValueFrom(
      this.http.post<SessionResponse>('/api/auth/login', { username, password, remember }),
    );
    this.session.set(user);
    return user;
  }

  async logout(): Promise<void> {
    try {
      await firstValueFrom(this.http.post('/api/auth/logout', {}));
    } catch {
      // The cookie may already be gone; local state is cleared either way.
    } finally {
      this.session.set(null);
    }
  }

  /** Clears local state when the BFF reports the cookie is no longer valid. */
  clearSession(): void {
    this.session.set(null);
  }
}
