import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { SKIP_REAUTH } from './auth-http';
import { TOKEN_STORAGE_KEY, USER_STORAGE_KEY, writeStoredSession } from './auth-session';
import { AuthService } from './auth.service';
import { GoogleIdentityService } from './google-identity.service';
import { PageNavigator } from './page-navigator';
import { TEST_USER, createTestToken } from './testing';

describe('AuthService', () => {
  const signInUrl = `${environment.apiBaseUrl}/auth/google`;
  let google: { disableAutoSelect: ReturnType<typeof vi.fn> };
  let pageNavigator: { reloadAtHome: ReturnType<typeof vi.fn> };

  function setup(): { auth: AuthService; httpMock: HttpTestingController } {
    google = { disableAutoSelect: vi.fn().mockResolvedValue(undefined) };
    pageNavigator = { reloadAtHome: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: GoogleIdentityService, useValue: google },
        { provide: PageNavigator, useValue: pageNavigator },
      ],
    });
    return { auth: TestBed.inject(AuthService), httpMock: TestBed.inject(HttpTestingController) };
  }

  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
  });

  it('restores an unexpired stored session on startup', () => {
    const token = createTestToken(Date.now() + 60 * 60_000);
    writeStoredSession({ token, user: TEST_USER });

    const { auth } = setup();

    expect(auth.isAuthenticated()).toBe(true);
    expect(auth.token()).toBe(token);
    expect(auth.user()).toEqual(TEST_USER);
  });

  it('drops an expired stored session on startup', () => {
    writeStoredSession({ token: createTestToken(Date.now() - 1000), user: TEST_USER });

    const { auth } = setup();

    expect(auth.isAuthenticated()).toBe(false);
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
  });

  it('drops corrupt stored data on startup', () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'not-a-jwt');
    localStorage.setItem(USER_STORAGE_KEY, '{broken');

    const { auth } = setup();

    expect(auth.isAuthenticated()).toBe(false);
    expect(localStorage.getItem(USER_STORAGE_KEY)).toBeNull();
  });

  it('signs in with a Google ID token and persists the session', async () => {
    const { auth, httpMock } = setup();
    const token = createTestToken(Date.now() + 60 * 60_000);

    const signIn = auth.signInWithGoogle('google-id-token');
    const req = httpMock.expectOne(signInUrl);
    expect(req.request.body).toEqual({ idToken: 'google-id-token' });
    expect(req.request.context.get(SKIP_REAUTH)).toBe(true);
    req.flush({ token, expiresAt: new Date().toISOString(), user: TEST_USER });
    await signIn;

    expect(auth.isAuthenticated()).toBe(true);
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBe(token);
    httpMock.verify();
  });

  it('replaces the token and keeps the user', () => {
    writeStoredSession({ token: createTestToken(Date.now() + 60_000 * 60), user: TEST_USER });
    const { auth } = setup();
    const refreshed = createTestToken(Date.now() + 7 * 24 * 60 * 60_000);

    auth.replaceToken(refreshed);

    expect(auth.token()).toBe(refreshed);
    expect(auth.user()).toEqual(TEST_USER);
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBe(refreshed);
  });

  it('reports an invalid session once the token expires while the app is open', () => {
    vi.useFakeTimers();
    writeStoredSession({ token: createTestToken(Date.now() + 5 * 60_000), user: TEST_USER });
    const { auth } = setup();
    expect(auth.hasValidSession()).toBe(true);

    vi.setSystemTime(Date.now() + 10 * 60_000);

    expect(auth.hasValidSession()).toBe(false);
    expect(auth.isAuthenticated()).toBe(false);
  });

  it('shares one re-auth prompt and resolves it with true after the same user signs in', async () => {
    writeStoredSession({ token: createTestToken(Date.now() + 60 * 60_000), user: TEST_USER });
    const { auth, httpMock } = setup();

    const first = auth.requestReauth();
    const second = auth.requestReauth();
    expect(first).toBe(second);
    expect(auth.reauthRequired()).toBe(true);

    const signIn = auth.signInWithGoogle('google-id-token');
    httpMock.expectOne(signInUrl).flush({
      token: createTestToken(Date.now() + 60 * 60_000),
      expiresAt: new Date().toISOString(),
      user: TEST_USER,
    });
    await signIn;

    await expect(first).resolves.toBe(true);
    expect(auth.reauthRequired()).toBe(false);
  });

  it('resolves re-auth with false and reloads at home when a different account signs in', async () => {
    writeStoredSession({ token: createTestToken(Date.now() + 60 * 60_000), user: TEST_USER });
    const { auth, httpMock } = setup();
    const result = auth.requestReauth();

    const signIn = auth.signInWithGoogle('google-id-token');
    httpMock.expectOne(signInUrl).flush({
      token: createTestToken(Date.now() + 60 * 60_000, 'other-user'),
      expiresAt: new Date().toISOString(),
      user: { id: 'other-user', email: 'other@example.com', displayName: 'Other' },
    });
    await signIn;

    await expect(result).resolves.toBe(false);
    expect(auth.user()?.id).toBe('other-user');
    expect(pageNavigator.reloadAtHome).toHaveBeenCalledTimes(1);
  });

  it('does not reload when the same account signs in again', async () => {
    writeStoredSession({ token: createTestToken(Date.now() + 60 * 60_000), user: TEST_USER });
    const { auth, httpMock } = setup();

    const signIn = auth.signInWithGoogle('google-id-token');
    httpMock.expectOne(signInUrl).flush({
      token: createTestToken(Date.now() + 60 * 60_000),
      expiresAt: new Date().toISOString(),
      user: TEST_USER,
    });
    await signIn;

    expect(pageNavigator.reloadAtHome).not.toHaveBeenCalled();
  });

  it('resolves re-auth with false when cancelled', async () => {
    const { auth } = setup();
    const result = auth.requestReauth();

    auth.cancelReauth();

    await expect(result).resolves.toBe(false);
    expect(auth.reauthRequired()).toBe(false);
  });

  it('signs out: clears storage, goes to /sign-in and disables Google auto-select', () => {
    writeStoredSession({ token: createTestToken(Date.now() + 60 * 60_000), user: TEST_USER });
    const { auth } = setup();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);

    auth.signOut();

    expect(auth.isAuthenticated()).toBe(false);
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
    expect(navigate).toHaveBeenCalledWith('/sign-in');
    expect(google.disableAutoSelect).toHaveBeenCalled();
  });

  it('closes the overlay and fails pending requests when the session expires while it is open', async () => {
    vi.useFakeTimers();
    writeStoredSession({ token: createTestToken(Date.now() + 5 * 60_000), user: TEST_USER });
    const { auth } = setup();
    const pending = auth.requestReauth();

    vi.setSystemTime(Date.now() + 10 * 60_000);
    expect(auth.hasValidSession()).toBe(false);

    await expect(pending).resolves.toBe(false);
    expect(auth.reauthRequired()).toBe(false);
  });
});
