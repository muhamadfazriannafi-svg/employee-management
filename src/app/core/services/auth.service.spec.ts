import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('starts unauthenticated and unresolved', () => {
    expect(service.isAuthenticated()).toBe(false);
    expect(service.initialized()).toBe(false);
  });

  it('restore() picks up an existing cookie session', async () => {
    const promise = service.restore();

    http
      .expectOne('/api/auth/me')
      .flush({ user: { username: 'admin', displayName: 'Admin User' } });

    await promise;
    expect(service.isAuthenticated()).toBe(true);
    expect(service.displayName()).toBe('Admin User');
    expect(service.initialized()).toBe(true);
  });

  it('restore() treats a 401 as "not signed in"', async () => {
    const promise = service.restore();

    http
      .expectOne('/api/auth/me')
      .flush(
        { error: { message: 'unauthenticated' } },
        { status: 401, statusText: 'Unauthorized' },
      );

    await promise;
    expect(service.isAuthenticated()).toBe(false);
    expect(service.initialized()).toBe(true);
  });

  it('login() posts credentials and stores the returned user', async () => {
    const promise = service.login('admin', 'admin123', false);

    const req = http.expectOne('/api/auth/login');
    expect(req.request.body).toEqual({ username: 'admin', password: 'admin123', remember: false });
    req.flush({ user: { username: 'admin', displayName: 'Admin User' } });

    await expect(promise).resolves.toEqual({ username: 'admin', displayName: 'Admin User' });
    expect(service.isAuthenticated()).toBe(true);
  });

  it('logout() clears the session even if the request fails', async () => {
    const login = service.login('admin', 'admin123');
    http
      .expectOne('/api/auth/login')
      .flush({ user: { username: 'admin', displayName: 'Admin User' } });
    await login;

    const promise = service.logout();
    http
      .expectOne('/api/auth/logout')
      .flush({ error: { message: 'down' } }, { status: 500, statusText: 'Server Error' });

    await expect(promise).resolves.toBeUndefined();
    expect(service.isAuthenticated()).toBe(false);
  });
});
