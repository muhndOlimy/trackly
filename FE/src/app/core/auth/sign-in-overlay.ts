import { Component, inject } from '@angular/core';
import { AuthService } from './auth.service';
import { GoogleSignInButton } from './google-sign-in-button';

// Rendered above the current screen on 401, so the page underneath (and its typed input) stays mounted.
@Component({
  selector: 'app-sign-in-overlay',
  imports: [GoogleSignInButton],
  templateUrl: './sign-in-overlay.html',
  styleUrl: './sign-in-overlay.scss',
  host: { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'reauth-title' },
})
export class SignInOverlay {
  private readonly auth = inject(AuthService);

  protected cancel(): void {
    this.auth.cancelReauth();
  }
}
