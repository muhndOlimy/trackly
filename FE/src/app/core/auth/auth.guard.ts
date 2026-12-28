import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

export const authGuard: CanActivateFn = (_route, state) => {
  if (inject(AuthService).hasValidSession()) {
    return true;
  }
  return inject(Router).createUrlTree(['/sign-in'], { queryParams: { returnUrl: state.url } });
};

/** Keeps signed-in users off the sign-in page. */
export const guestGuard: CanActivateFn = () =>
  inject(AuthService).hasValidSession() ? inject(Router).createUrlTree(['/']) : true;
