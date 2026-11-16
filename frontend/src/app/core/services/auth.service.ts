import { Injectable, signal, computed } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError, tap, catchError, map, timeout, TimeoutError, from, of, switchMap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthUser, LoginRequest, LoginResponse } from '../../features/models/auth/auth.model';
import { Router } from '@angular/router';
import { Capacitor } from '@capacitor/core';
import { NativeSessionCookieStore } from './native-session-cookies';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly apiUrl = `${environment.apiUrl}/auth`;
  private readonly TOKEN_KEY = 'auth_access_token';
  private readonly USER_KEY = 'auth_user';
  private readonly LOGOUT_KEY = 'auth_logout_pending';

  private readonly currentUserSignal = signal<AuthUser | null>(null);
  private readonly isInitializedSignal = signal<boolean>(false);

  public readonly isAuthenticated = computed(() => this.currentUserSignal() !== null);
  public readonly currentUser = this.currentUserSignal.asReadonly();
  public readonly isInitialized = this.isInitializedSignal.asReadonly();

  public readonly userRole = computed(() => this.currentUserSignal()?.role ?? null);

  constructor(private http: HttpClient, private router: Router, private nativeCookies: NativeSessionCookieStore) {
    if (Capacitor.getPlatform() === 'ios') {
      from(this.nativeCookies.restore()).pipe(timeout(5000)).subscribe({
        next: () => this.checkInitialSession(),
        error: () => { this.logoutLocal(); this.isInitializedSignal.set(true); },
      });
    } else {
      this.checkInitialSession();
    }
  }

  private persistNativeCookies<T>(response: T): Observable<T> {
    return Capacitor.getPlatform() === 'ios'
      ? from(this.nativeCookies.persist()).pipe(timeout(5000), map(() => response))
      : of(response);
  }

  private checkInitialSession(): void {
    // A logout requested offline must survive reload, even while its HttpOnly
    // refresh cookie cannot yet be revoked by the server. Store no credentials.
    if (localStorage.getItem(this.LOGOUT_KEY) === 'true') {
      this.logoutLocal();
      this.isInitializedSignal.set(true);
      this.http.post(`${this.apiUrl}/logout`, {}, { withCredentials: true }).pipe(timeout(8000))
        .subscribe({ error: () => {} });
      return;
    }
    this.http.post<LoginResponse>(`${this.apiUrl}/refresh`, {}, { withCredentials: true }).pipe(
      timeout(10000), switchMap(response => this.persistNativeCookies(response)),
    ).subscribe({
      next: (response) => {
        if (!response?.accessToken || !response.user?.username) {
          this.logoutLocal();
          this.isInitializedSignal.set(true);
          return;
        }
        sessionStorage.setItem(this.TOKEN_KEY, response.accessToken);
        sessionStorage.setItem(this.USER_KEY, JSON.stringify(response.user));
        this.currentUserSignal.set(response.user);
        this.isInitializedSignal.set(true);
      },
      error: () => {
        this.logoutLocal();
        this.isInitializedSignal.set(true);
      }
    });
  }

  fetchUserProfile(): Observable<AuthUser> {
    return this.http.get<AuthUser>(`${this.apiUrl}/me`).pipe(
      map((user) => {
        if (!user || user.idUser === undefined || !user.username) {
          throw new Error('Format de profil utilisateur invalide.');
        }
        return user;
      }),
      tap((user) => {
        sessionStorage.setItem(this.USER_KEY, JSON.stringify(user));
        this.currentUserSignal.set(user);
      }),
      catchError((error: unknown) => {
        let userMessage = 'Impossible de récupérer le profil utilisateur.';
        if (error instanceof HttpErrorResponse && error.status === 401) {
          userMessage = 'Session expirée ou non autorisée.';
          this.logoutLocal();
        }

        return throwError(() => ({
          status: error instanceof HttpErrorResponse ? error.status : 0,
          message: userMessage,
          originalError: error
        }));
      })
    );
  }

  login(credentials: LoginRequest): Observable<AuthUser> {
    return this.http.post<LoginResponse>(`${this.apiUrl}/login`, credentials, { withCredentials: true }).pipe(
      timeout(10000),
      tap((response) => {
        if (!response || typeof response.accessToken !== 'string' || !response.user) {
          throw new Error('Format de réponse inattendu du serveur.');
        }
        if (response.user.idUser === undefined || !response.user.username) {
          throw new Error('Données utilisateur incomplètes dans la réponse du serveur.');
        }
      }),
      switchMap(response => this.persistNativeCookies(response)),
      tap((response) => {
        localStorage.removeItem(this.LOGOUT_KEY);
        sessionStorage.setItem(this.TOKEN_KEY, response.accessToken);
        sessionStorage.setItem(this.USER_KEY, JSON.stringify(response.user));

        this.currentUserSignal.set(response.user);
        this.isInitializedSignal.set(true);
      }),
      map((response) => response.user),
      catchError((error: unknown) => {
        let userMessage = 'Une erreur technique est survenue lors de la connexion.';

        if (error instanceof HttpErrorResponse) {
          switch (error.status) {
            case 400:
              userMessage = 'Requête invalide : vérifiez les informations saisies (400).';
              break;
            case 401:
              userMessage = 'Identifiants incorrects. Veuillez réessayer (401).';
              break;
            case 429:
              userMessage = 'Trop de tentatives. Réessayez dans 15 minutes.';
              break;
            case 0:
              userMessage = 'Impossible de contacter le serveur. Vérifiez votre réseau.';
              break;
            default:
              userMessage = `Erreur du serveur (Code : ${error.status}).`;
          }
        } else if (error instanceof TimeoutError) {
          userMessage = 'Le serveur ne répond pas. Vérifiez votre réseau et réessayez.';
        } else if (error instanceof Error) {
          userMessage = error.message;
        }

        return throwError(() => ({
          status: error instanceof HttpErrorResponse ? error.status : 0,
          message: userMessage,
          originalError: error
        }));
      })
    );
  }

  changeInitialPassword(newPassword: string, confirmation: string): Observable<AuthUser> {
    return this.http.post<LoginResponse>(`${this.apiUrl}/change-initial-password`, { newPassword, confirmation }, { withCredentials: true }).pipe(
      timeout(10000), switchMap(response => this.persistNativeCookies(response)),
      tap((response) => {
        if (!response?.accessToken || !response.user) throw new Error('Réponse de changement de mot de passe invalide.');
        sessionStorage.setItem(this.TOKEN_KEY, response.accessToken);
        sessionStorage.setItem(this.USER_KEY, JSON.stringify(response.user));
        this.currentUserSignal.set(response.user);
      }),
      map((response) => response.user),
    );
  }

  getToken(): string | null {
    return sessionStorage.getItem(this.TOKEN_KEY);
  }

  hasRole(requiredRole: string): boolean {
    const current = this.userRole();
    if (!current) return false;
    return current === requiredRole;
  }

  hasAnyRole(allowedRoles: string[]): boolean {
    const current = this.userRole();
    if (!current) return false;
    return allowedRoles.includes(current);
  }

  logout(): void {
    localStorage.setItem(this.LOGOUT_KEY, 'true');
    this.logoutLocal();
    this.http.post(`${this.apiUrl}/logout`, {}, { withCredentials: true }).pipe(timeout(8000)).subscribe({
      complete: () => this.router.navigate(['/login']),
      error: () => this.router.navigate(['/login']),
    });
  }

  private logoutLocal(): void {
    sessionStorage.removeItem(this.TOKEN_KEY);
    sessionStorage.removeItem(this.USER_KEY);
    this.currentUserSignal.set(null);
  }
}
