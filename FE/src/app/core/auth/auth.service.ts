import { ErrorHandler, Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpContext } from '@angular/common/http';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { SKIP_REAUTH } from './auth-http';
import { AuthResponse } from './auth.models';
import {
  Session,
  clearStoredSession,
  isTokenUnexpired,
  readStoredSession,
  writeStoredSession,
} from './auth-session';
import { GoogleIdentityService } from './google-identity.service';
import { PageNavigator } from './page-navigator';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly google = inject(GoogleIdentityService);
  private readonly errorHandler = inject(ErrorHandler);
  private readonly pageNavigator = inject(PageNavigator);

  // Restored on startup; an expired or corrupt stored session is dropped here.
  private readonly session = signal<Session | null>(readStoredSession());
  private readonly reauthPending = signal(false);
  private reauthResult: Promise<boolean> | null = null;
  private resolveReauth: ((signedIn: boolean) => void) | null = null;

  readonly token = computed(() => this.session()?.token ?? null);
  readonly user = computed(() => this.session()?.user ?? null);
  readonly isAuthenticated = computed(() => this.session() !== null);
  readonly reauthRequired = this.reauthPending.asReadonly();

  /** Checks expiry against the clock now (tokens can expire while the app stays open). */
  hasValidSession(): boolean {
    const session = this.session();
    if (session && isTokenUnexpired(session.token)) {
      return true;
    }
    if (session) {
      this.finishReauth(false);
      this.clearSession();
    }
    return false;
  }

  async signInWithGoogle(idToken: string): Promise<void> {
    const previousUserId = this.user()?.id;
    const response = await firstValueFrom(
      this.http.post<AuthResponse>(
        `${environment.apiBaseUrl}/auth/google`,
        { idToken },
        { context: new HttpContext().set(SKIP_REAUTH, true) },
      ),
    );
    this.saveSession({ token: response.token, user: response.user });
    if (previousUserId !== undefined && previousUserId !== response.user.id) {
      // Retrying under another account could save data to the wrong user, and the screen may still
      // show the previous user's data, so drop the request and reload the app from scratch.
      this.finishReauth(false);
      this.pageNavigator.reloadAtHome();
      return;
    }
    this.finishReauth(true);
  }

  replaceToken(token: string): void {
    const user = this.user();
    if (user) {
      this.saveSession({ token, user });
    }
  }

  /** Opens the sign-in overlay; concurrent callers share one result. */
  requestReauth(): Promise<boolean> {
    this.reauthResult ??= new Promise<boolean>((resolve) => {
      this.resolveReauth = resolve;
    });
    this.reauthPending.set(true);
    return this.reauthResult;
  }

  cancelReauth(): void {
    this.finishReauth(false);
  }

  signOut(): void {
    this.finishReauth(false);
    this.clearSession();
    void this.router.navigateByUrl('/sign-in');
    // Stops Google from silently picking the same account next time.
    this.google.disableAutoSelect().catch((error: unknown) => this.errorHandler.handleError(error));
  }

  private saveSession(session: Session): void {
    writeStoredSession(session);
    this.session.set(session);
  }

  private clearSession(): void {
    clearStoredSession();
    this.session.set(null);
  }

  private finishReauth(signedIn: boolean): void {
    this.reauthPending.set(false);
    this.resolveReauth?.(signedIn);
    this.resolveReauth = null;
    this.reauthResult = null;
  }
}
