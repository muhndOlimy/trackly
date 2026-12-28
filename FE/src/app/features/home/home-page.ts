import { Component, inject } from '@angular/core';
import { httpResource } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/auth/auth.service';
import { UserProfile } from '../../core/auth/auth.models';

// Placeholder until F2. Loading /auth/me also triggers sliding token renewal on every app open.
@Component({
  selector: 'app-home-page',
  templateUrl: './home-page.html',
  styleUrl: './home-page.scss',
})
export class HomePage {
  private readonly auth = inject(AuthService);
  protected readonly profile = httpResource<UserProfile>(() => `${environment.apiBaseUrl}/auth/me`);

  protected signOut(): void {
    this.auth.signOut();
  }
}
