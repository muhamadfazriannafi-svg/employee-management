import { HttpInterceptorFn, provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
  isDevMode,
} from '@angular/core';
import {
  Router,
  provideRouter,
  withComponentInputBinding,
  withInMemoryScrolling,
} from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { routes } from './app.routes';
import { AuthService } from './core/services/auth.service';
import { provideServiceWorker } from '@angular/service-worker';

/**
 * A 401 from any endpoint means the cookie expired or was cleared on the
 * server; drop the local session so the guard sends the user to /login.
 */
const sessionExpiryInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  const auth = inject(AuthService);

  return next(req).pipe(
    catchError((error: unknown) => {
      const status = (error as { status?: number } | null)?.status;
      if (status === 401 && auth.isAuthenticated() && !req.url.startsWith('/api/auth/')) {
        auth.clearSession();
        void router.navigate(['/login']);
      }
      return throwError(() => error);
    }),
  );
};

/**
 * Resolves the session before the router runs its guards.
 *
 * The login state is no longer in localStorage: it is an HttpOnly cookie owned
 * by the BFF, so the first thing the app does is ask `/api/auth/me`.
 */
function restoreSession(): Promise<void> {
  const auth = inject(AuthService);
  return auth.restore();
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(withInterceptors([sessionExpiryInterceptor])),
    provideAppInitializer(restoreSession),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'top' }),
    ),
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
  ],
};
