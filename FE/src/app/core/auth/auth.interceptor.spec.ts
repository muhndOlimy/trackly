import { TestBed } from '@angular/core/testing';
import { HttpClient, HttpContext, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { REFRESHED_TOKEN_HEADER, SKIP_REAUTH } from './auth-http';
import { authInterceptor } from './auth.interceptor';
import { writeStoredSession } from './auth-session';
import { AuthService } from './auth.service';
import { GoogleIdentityService } from './google-identity.service';
import { TEST_USER, createTestToken } from './testing';

describe('authInterceptor', () => {
  const meUrl = `${environment.apiBaseUrl}/auth/me`;
  const signInUrl = `${environment.apiBaseUrl}/auth/google`;
  const settle = () => new Promise((resolve) => setTimeout(resolve));
  let oldToken: string;
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let auth: AuthService;

  beforeEach(() => {
    oldToken = createTestToken(Date.now() + 60 * 60_000);
    writeStoredSession({ token: oldToken, user: TEST_USER });
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        {
          provide: GoogleIdentityService,
          useValue: { disableAutoSelect: vi.fn().mockResolvedValue(undefined) },
        },
      ],
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('attaches the bearer token to API requests', () => {
    http.get(meUrl).subscribe();

    expect(httpMock.expectOne(meUrl).request.headers.get('Authorization')).toBe(
      `Bearer ${oldToken}`,
    );
  });

  it('does not attach the token to other origins', () => {
    http.get('https://example.com/data').subscribe();

    expect(
      httpMock.expectOne('https://example.com/data').request.headers.has('Authorization'),
    ).toBe(false);
  });

  it('stores a refreshed token from the response header', () => {
    const refreshed = createTestToken(Date.now() + 7 * 24 * 60 * 60_000);
    http.get(meUrl).subscribe();

    httpMock.expectOne(meUrl).flush({}, { headers: { [REFRESHED_TOKEN_HEADER]: refreshed } });

    expect(auth.token()).toBe(refreshed);
  });

  it('on 401 opens the overlay without navigating, then retries once with the new token', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl');
    const newToken = createTestToken(Date.now() + 7 * 24 * 60 * 60_000);
    const result = firstValueFrom(http.get(meUrl));

    httpMock.expectOne(meUrl).flush(null, { status: 401, statusText: 'Unauthorized' });
    expect(auth.reauthRequired()).toBe(true);

    const signIn = auth.signInWithGoogle('google-id-token');
    httpMock
      .expectOne(signInUrl)
      .flush({ token: newToken, expiresAt: new Date().toISOString(), user: TEST_USER });
    await signIn;
    await settle();

    const retry = httpMock.expectOne(meUrl);
    expect(retry.request.headers.get('Authorization')).toBe(`Bearer ${newToken}`);
    retry.flush({ ok: true });
    await expect(result).resolves.toEqual({ ok: true });
    expect(navigate).not.toHaveBeenCalled();
  });

  it('propagates the error when the retry is also 401 (no second retry)', async () => {
    const result = firstValueFrom(http.get(meUrl));
    httpMock.expectOne(meUrl).flush(null, { status: 401, statusText: 'Unauthorized' });

    const signIn = auth.signInWithGoogle('google-id-token');
    httpMock.expectOne(signInUrl).flush({
      token: createTestToken(Date.now() + 60 * 60_000),
      expiresAt: new Date().toISOString(),
      user: TEST_USER,
    });
    await signIn;
    await settle();
    httpMock.expectOne(meUrl).flush(null, { status: 401, statusText: 'Unauthorized' });

    await expect(result).rejects.toMatchObject({ status: 401 });
  });

  it('propagates the original 401 when the user cancels the overlay', async () => {
    const result = firstValueFrom(http.get(meUrl));
    httpMock.expectOne(meUrl).flush(null, { status: 401, statusText: 'Unauthorized' });

    auth.cancelReauth();

    await expect(result).rejects.toMatchObject({ status: 401 });
  });

  it('lets 401 through without the overlay for SKIP_REAUTH requests', async () => {
    const result = firstValueFrom(
      http.post(signInUrl, {}, { context: new HttpContext().set(SKIP_REAUTH, true) }),
    );

    httpMock.expectOne(signInUrl).flush(null, { status: 401, statusText: 'Unauthorized' });

    await expect(result).rejects.toMatchObject({ status: 401 });
    expect(auth.reauthRequired()).toBe(false);
  });

  it('handles two concurrent 401s with one overlay, one sign-in and a retry of both requests', async () => {
    const otherUrl = `${environment.apiBaseUrl}/other`;
    const newToken = createTestToken(Date.now() + 7 * 24 * 60 * 60_000);
    const first = firstValueFrom(http.get(meUrl));
    const second = firstValueFrom(http.get(otherUrl));

    httpMock.expectOne(meUrl).flush(null, { status: 401, statusText: 'Unauthorized' });
    httpMock.expectOne(otherUrl).flush(null, { status: 401, statusText: 'Unauthorized' });
    expect(auth.reauthRequired()).toBe(true);

    const signIn = auth.signInWithGoogle('google-id-token');
    httpMock
      .expectOne(signInUrl)
      .flush({ token: newToken, expiresAt: new Date().toISOString(), user: TEST_USER });
    await signIn;
    await settle();

    const firstRetry = httpMock.expectOne(meUrl);
    const secondRetry = httpMock.expectOne(otherUrl);
    expect(firstRetry.request.headers.get('Authorization')).toBe(`Bearer ${newToken}`);
    expect(secondRetry.request.headers.get('Authorization')).toBe(`Bearer ${newToken}`);
    firstRetry.flush({ n: 1 });
    secondRetry.flush({ n: 2 });
    await expect(first).resolves.toEqual({ n: 1 });
    await expect(second).resolves.toEqual({ n: 2 });
  });

  it('retries a late 401 without reopening the overlay when the token was already replaced', async () => {
    const newToken = createTestToken(Date.now() + 7 * 24 * 60 * 60_000);
    const result = firstValueFrom(http.get(meUrl));
    const lateRequest = httpMock.expectOne(meUrl);

    const signIn = auth.signInWithGoogle('google-id-token');
    httpMock
      .expectOne(signInUrl)
      .flush({ token: newToken, expiresAt: new Date().toISOString(), user: TEST_USER });
    await signIn;
    lateRequest.flush(null, { status: 401, statusText: 'Unauthorized' });
    await settle();

    expect(auth.reauthRequired()).toBe(false);
    const retry = httpMock.expectOne(meUrl);
    expect(retry.request.headers.get('Authorization')).toBe(`Bearer ${newToken}`);
    retry.flush({ ok: true });
    await expect(result).resolves.toEqual({ ok: true });
  });

  it('ignores a refreshed token that belongs to a replaced session', async () => {
    const newToken = createTestToken(Date.now() + 7 * 24 * 60 * 60_000);
    const staleRefreshed = createTestToken(Date.now() + 8 * 24 * 60 * 60_000);
    http.get(meUrl).subscribe();
    const inFlight = httpMock.expectOne(meUrl);

    const signIn = auth.signInWithGoogle('google-id-token');
    httpMock
      .expectOne(signInUrl)
      .flush({ token: newToken, expiresAt: new Date().toISOString(), user: TEST_USER });
    await signIn;
    inFlight.flush({}, { headers: { [REFRESHED_TOKEN_HEADER]: staleRefreshed } });

    expect(auth.token()).toBe(newToken);
  });

  it.each([
    [`${environment.apiBaseUrl}`, true],
    [`${environment.apiBaseUrl}/auth/me`, true],
    [`${environment.apiBaseUrl}1/auth/me`, false],
    [`${environment.apiBaseUrl}.evil.example/auth/me`, false],
    [`${environment.apiBaseUrl}@evil.example/auth/me`, false],
  ])('attaches the token only to exact API URLs: %s -> %s', (url, attached) => {
    http.get(url).subscribe();

    expect(httpMock.expectOne(url).request.headers.has('Authorization')).toBe(attached);
  });

  it('does not replay a late 401 under another account that signed in meanwhile', async () => {
    vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const result = firstValueFrom(http.get(meUrl));
    const lateRequest = httpMock.expectOne(meUrl);

    auth.signOut();
    const signIn = auth.signInWithGoogle('google-id-token');
    httpMock.expectOne(signInUrl).flush({
      token: createTestToken(Date.now() + 60 * 60_000, 'other-user'),
      expiresAt: new Date().toISOString(),
      user: { id: 'other-user', email: 'other@example.com', displayName: 'Other' },
    });
    await signIn;
    lateRequest.flush(null, { status: 401, statusText: 'Unauthorized' });

    await expect(result).rejects.toMatchObject({ status: 401 });
    expect(auth.reauthRequired()).toBe(false);
    httpMock.expectNone(meUrl);
  });

  it('does not open the overlay for a 401 when the session was cleared before it arrived', async () => {
    vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const result = firstValueFrom(http.get(meUrl));
    const lateRequest = httpMock.expectOne(meUrl);

    auth.signOut();
    lateRequest.flush(null, { status: 401, statusText: 'Unauthorized' });

    await expect(result).rejects.toMatchObject({ status: 401 });
    expect(auth.reauthRequired()).toBe(false);
  });
});
