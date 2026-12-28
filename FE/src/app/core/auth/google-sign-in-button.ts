import {
  Component,
  DestroyRef,
  ErrorHandler,
  ElementRef,
  afterNextRender,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { AuthService } from './auth.service';
import { GoogleIdentityService } from './google-identity.service';

type ButtonStatus = 'loading' | 'ready' | 'signing-in' | 'load-error' | 'sign-in-error';

@Component({
  selector: 'app-google-sign-in-button',
  templateUrl: './google-sign-in-button.html',
  styleUrl: './google-sign-in-button.scss',
})
export class GoogleSignInButton {
  private readonly auth = inject(AuthService);
  private readonly google = inject(GoogleIdentityService);
  private readonly errorHandler = inject(ErrorHandler);
  private unregisterCredentialCallback: (() => void) | null = null;
  private destroyed = false;
  private readonly buttonHost = viewChild.required<ElementRef<HTMLElement>>('buttonHost');

  readonly signedIn = output<void>();
  protected readonly status = signal<ButtonStatus>('loading');

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.unregisterCredentialCallback?.();
    });
    afterNextRender(() => void this.renderButton());
  }

  protected retry(): void {
    this.status.set('loading');
    void this.renderButton();
  }

  private async renderButton(): Promise<void> {
    try {
      this.unregisterCredentialCallback?.();
      this.unregisterCredentialCallback = await this.google.renderButton(
        this.buttonHost().nativeElement,
        (idToken) => void this.signIn(idToken),
      );
      if (this.destroyed) {
        this.unregisterCredentialCallback?.();
        return;
      }
      this.status.set('ready');
    } catch (error) {
      // Shown to the user with a retry button, and reported for diagnosis.
      this.errorHandler.handleError(error);
      this.status.set('load-error');
    }
  }

  // Google calls back outside Angular; signal updates schedule change detection (zoneless).
  private async signIn(idToken: string): Promise<void> {
    this.status.set('signing-in');
    try {
      await this.auth.signInWithGoogle(idToken);
      this.status.set('ready');
      this.signedIn.emit();
    } catch (error) {
      // Shown to the user and reported; the Google button stays usable.
      this.errorHandler.handleError(error);
      this.status.set('sign-in-error');
    }
  }
}
