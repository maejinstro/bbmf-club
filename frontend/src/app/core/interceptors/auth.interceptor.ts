import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject, Injector } from '@angular/core';
import { AuthService } from '../services/auth.service';
import { environment } from '../../../environments/environment';
import { catchError, throwError } from 'rxjs';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const injector = inject(Injector);
  const token = sessionStorage.getItem('auth_access_token');

  // Résolution et vérification exacte de l'origine et du chemin de l'API
  const reqUrlObj = new URL(req.url, window.location.origin);
  const apiUrlObj = new URL(environment.apiUrl, window.location.origin);

  const apiPath = apiUrlObj.pathname.replace(/\/$/, '');
  const isSameOriginAndApiPath = 
    reqUrlObj.origin === apiUrlObj.origin && 
    (reqUrlObj.pathname === apiPath || reqUrlObj.pathname.startsWith(`${apiPath}/`));

  // Verification explicite du chemin d'authentification
  const isAuthEndpoint = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout']
    .some((path) => reqUrlObj.pathname.endsWith(path));

  if (token && isSameOriginAndApiPath && !isAuthEndpoint) {
    req = req.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`
      }
    });
  }

  return next(req).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        if (!isAuthEndpoint && isSameOriginAndApiPath) {
          injector.get(AuthService).logout();
        }
      }
      return throwError(() => error);
    })
  );
};
