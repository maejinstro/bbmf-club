import { inject } from '@angular/core';
import { Router, CanActivateFn, UrlTree } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { toObservable } from '@angular/core/rxjs-interop';
import { filter, map, take } from 'rxjs';

export const joueursGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  const checkJoueursAccess = (): boolean | UrlTree => {
    // 5 & 6. Vérifie si l'utilisateur est authentifié, sinon redirection vers /login
    if (!authService.isAuthenticated()) {
      return router.createUrlTree(['/login']);
    }

    // 7 & 8. Vérifie les quatre rôles autorisés via hasAnyRole()
    const allowedRoles = ['admin', 'coach', 'staff', 'coach_player'];
    if (authService.hasAnyRole(allowedRoles)) {
      return true;
    }

    // 9. Sinon, redirection vers /unauthorized
    return router.createUrlTree(['/unauthorized']);
  };

  // 4. Si AuthService n'est pas encore initialisé, on attend que isInitialized() devienne true
  if (authService.isInitialized()) {
    return checkJoueursAccess();
  }

  return toObservable(authService.isInitialized).pipe(
    filter(isInit => isInit),
    take(1),
    map(() => checkJoueursAccess())
  );
};