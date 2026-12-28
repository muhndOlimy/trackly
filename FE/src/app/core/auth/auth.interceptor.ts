import {
  HttpErrorResponse,
  HttpEvent,
  HttpHandlerFn,
  HttpInterceptorFn,
  HttpRequest,
  HttpResponse,
  HttpStatusCode,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { Observable, catchError, from, switchMap, tap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { REFRESHED_TOKEN_HEADER, SKIP_REAUTH } from './auth-http';
import { AuthService } from './auth.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  // Never leak the app token to third-party URLs.
  if (!isApiUrl(req.url)) {
    return next(req);
  }
  const auth = inject(AuthService);
  const usedToken = auth.token();
  const usedUserId = auth.user()?.id;

  return send(req, next, auth, usedToken).pipe(
    catchError((error: unknown) => {
      if (!isUnauthorized(error) || req.context.get(SKIP_REAUTH)) {
        return throwError(() => error);
      }
      // Only the user who sent the request may have it retried; a request is never replayed under
      // another account (or when nobody was signed in, or the session was cleared meanwhile).
      if (usedUserId === undefined || auth.user()?.id !== usedUserId) {
        return throwError(() => error);
      }
      // A newer sign-in already replaced the token this request used: just retry with it.
      const currentToken = auth.token();
      if (currentToken && currentToken !== usedToken) {
        return send(req, next, auth, currentToken);
      }
      // Stay on the current screen (typed input survives), ask for sign-in, then retry once.
      return from(auth.requestReauth()).pipe(
        switchMap((signedIn) =>
          signedIn ? send(req, next, auth, auth.token()) : throwError(() => error),
        ),
      );
    }),
  );
};

// Exact origin match: a plain prefix would also accept "http://localhost:50801" or look-alike hosts.
function isApiUrl(url: string): boolean {
  const base = environment.apiBaseUrl.replace(/\/+$/, '');
  return url === base || url.startsWith(`${base}/`);
}

function send(
  req: HttpRequest<unknown>,
  next: HttpHandlerFn,
  auth: AuthService,
  token: string | null,
): Observable<HttpEvent<unknown>> {
  const authorized = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;
  return next(authorized).pipe(
    tap((event) => {
      if (!(event instanceof HttpResponse)) {
        return;
      }
      const refreshed = event.headers.get(REFRESHED_TOKEN_HEADER);
      // A renewal for a token that is no longer current (another sign-in happened meanwhile) is stale.
      if (refreshed && auth.token() === token) {
        auth.replaceToken(refreshed);
      }
    }),
  );
}

function isUnauthorized(error: unknown): boolean {
  return error instanceof HttpErrorResponse && error.status === HttpStatusCode.Unauthorized;
}
