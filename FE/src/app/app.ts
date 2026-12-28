import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AuthService } from './core/auth/auth.service';
import { SignInOverlay } from './core/auth/sign-in-overlay';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, SignInOverlay],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected readonly auth = inject(AuthService);
}
