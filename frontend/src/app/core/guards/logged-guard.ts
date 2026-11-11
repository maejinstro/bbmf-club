import { inject } from '@angular/core';
import { Router, CanActivateFn } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { toObservable } from '@angular/core/rxjs-interop';
import { filter, map, take } from 'rxjs';

export const loggedGuard: CanActivateFn = (_route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.isInitialized()) {
    if (!authService.isAuthenticated()) return router.createUrlTree(['/login']);
    const mustChangePassword = authService.currentUser()?.mustChangePassword;
    if (mustChangePassword && !state.url.startsWith('/change-password')) return router.createUrlTree(['/change-password']);
    if (!mustChangePassword && state.url.startsWith('/change-password')) return router.createUrlTree(['/dashboard']);
    return true;
  }

  return toObservable(authService.isInitialized).pipe(
    filter(isInit => isInit),
    take(1),
    map(() => {
      if (!authService.isAuthenticated()) return router.createUrlTree(['/login']);
      const mustChangePassword = authService.currentUser()?.mustChangePassword;
      if (mustChangePassword && !state.url.startsWith('/change-password')) return router.createUrlTree(['/change-password']);
      if (!mustChangePassword && state.url.startsWith('/change-password')) return router.createUrlTree(['/dashboard']);
      return true;
    })
  );
};
