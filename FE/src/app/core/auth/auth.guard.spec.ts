import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import {
  ActivatedRouteSnapshot,
  Router,
  RouterStateSnapshot,
  UrlTree,
  provideRouter,
} from '@angular/router';
import { authGuard, guestGuard } from './auth.guard';
import { TOKEN_STORAGE_KEY, writeStoredSession } from './auth-session';
import { GoogleIdentityService } from './google-identity.service';
import { TEST_USER, createTestToken } from './testing';

describe('authGuard', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: GoogleIdentityService, useValue: {} },
      ],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
  });

  const runGuard = (url: string) =>
    TestBed.runInInjectionContext(() =>
      authGuard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot),
    );

  it('allows navigation with a valid session', () => {
    writeStoredSession({ token: createTestToken(Date.now() + 60 * 60_000), user: TEST_USER });

    expect(runGuard('/')).toBe(true);
  });

  it('redirects to /sign-in with the return URL when signed out', () => {
    const result = runGuard('/expenses');

    expect(result).toBeInstanceOf(UrlTree);
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe(
      '/sign-in?returnUrl=%2Fexpenses',
    );
  });

  it('redirects and clears the session when the token expired while the app was open', () => {
    vi.useFakeTimers();
    writeStoredSession({ token: createTestToken(Date.now() + 5 * 60_000), user: TEST_USER });
    TestBed.inject(Router);
    vi.setSystemTime(Date.now() + 10 * 60_000);

    const result = runGuard('/');

    expect(result).toBeInstanceOf(UrlTree);
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
  });

  describe('guestGuard', () => {
    const runGuestGuard = () =>
      TestBed.runInInjectionContext(() =>
        guestGuard({} as ActivatedRouteSnapshot, { url: '/sign-in' } as RouterStateSnapshot),
      );

    it('allows signed-out users onto the sign-in page', () => {
      expect(runGuestGuard()).toBe(true);
    });

    it('redirects a signed-in user to home', () => {
      writeStoredSession({ token: createTestToken(Date.now() + 60 * 60_000), user: TEST_USER });

      const result = runGuestGuard();

      expect(result).toBeInstanceOf(UrlTree);
      expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/');
    });
  });
});
