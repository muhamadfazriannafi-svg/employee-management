/**
 * Session-based auth for the BFF.
 *
 * The browser only receives an opaque, HttpOnly cookie; the session itself
 * lives in memory. "Remember me" changes the cookie lifetime, not the payload.
 *
 * This replaces the previous localStorage/sessionStorage session: the client
 * can no longer forge a login, which is one of the reasons to add a BFF.
 */

import { randomUUID } from 'node:crypto';
import { HttpError, parseCookies, serializeCookie } from './lib/http.mjs';

export const SESSION_COOKIE = 'em_session';

/** Demo credential, as allowed by the brief. */
const DEMO_USER = { username: 'admin', password: 'admin123', displayName: 'Admin User' };

const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
const REMEMBER_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export function createAuth() {
  /** @type {Map<string, {user: {username: string, displayName: string}, expiresAt: number}>} */
  const sessions = new Map();

  const cleanup = setInterval(
    () => {
      const now = Date.now();
      for (const [token, session] of sessions) {
        if (session.expiresAt <= now) {
          sessions.delete(token);
        }
      }
    },
    60 * 60 * 1000,
  );
  cleanup.unref();

  return {
    /**
     * @returns {{ token: string, user: {username: string, displayName: string}, maxAge: number }}
     */
    login(username, password, remember) {
      const isValid =
        String(username ?? '')
          .trim()
          .toLowerCase() === DEMO_USER.username && password === DEMO_USER.password;

      if (!isValid) {
        throw new HttpError(401, 'invalid_credentials', 'Username atau password salah.');
      }

      const token = randomUUID();
      const ttl = remember ? REMEMBER_TTL_MS : SESSION_TTL_MS;
      const user = { username: DEMO_USER.username, displayName: DEMO_USER.displayName };

      sessions.set(token, { user, expiresAt: Date.now() + ttl });

      return { token, user, maxAge: Math.floor(ttl / 1000) };
    },

    logout(token) {
      if (token) {
        sessions.delete(token);
      }
    },

    /** @returns {{username: string, displayName: string} | null} */
    resolve(token) {
      if (!token) {
        return null;
      }

      const session = sessions.get(token);
      if (!session) {
        return null;
      }

      if (session.expiresAt <= Date.now()) {
        sessions.delete(token);
        return null;
      }

      return session.user;
    },
  };
}

/** Extracts the session token from the request cookie. */
export function sessionToken(req) {
  return parseCookies(req)[SESSION_COOKIE] ?? '';
}

/** Throws 401 unless the request carries a valid session. */
export function requireSession(auth, req) {
  const user = auth.resolve(sessionToken(req));
  if (!user) {
    throw new HttpError(401, 'unauthenticated', 'Sesi tidak valid atau sudah berakhir.');
  }
  return user;
}

export function loginCookie(token, maxAge) {
  return serializeCookie(SESSION_COOKIE, token, { maxAge });
}

export function clearCookie() {
  return serializeCookie(SESSION_COOKIE, '', { maxAge: 0 });
}
