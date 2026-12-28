import { Component, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { GoogleSignInButton } from '../../core/auth/google-sign-in-button';

@Component({
  selector: 'app-sign-in-page',
  imports: [GoogleSignInButton],
  templateUrl: './sign-in-page.html',
  styleUrl: './sign-in-page.scss',
})
export class SignInPage {
  private readonly router = inject(Router);

  /** Bound from the `returnUrl` query param (withComponentInputBinding). */
  readonly returnUrl = input<string>();

  protected onSignedIn(): void {
    void this.router.navigateByUrl(safeReturnUrl(this.returnUrl()));
  }
}

// Only in-app paths; "//host" would be read as a protocol-relative external URL.
function safeReturnUrl(url: string | undefined): string {
  return url?.startsWith('/') && !url.startsWith('//') ? url : '/';
}
