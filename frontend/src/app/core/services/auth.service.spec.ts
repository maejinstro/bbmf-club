import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from './auth.service';
import { environment } from '../../../environments/environment';

describe('Session recovery after offline logout', () => {
  const base = environment.apiUrl + '/auth';
  beforeEach(() => {
    localStorage.clear(); sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
  });
  afterEach(() => { TestBed.inject(HttpTestingController).verify(); localStorage.clear(); sessionStorage.clear(); });
  it('does not restore a refresh cookie after a logout requested offline', () => {
    localStorage.setItem('auth_logout_pending', 'true');
    sessionStorage.setItem('auth_access_token', 'stale');
    const auth = TestBed.inject(AuthService), http = TestBed.inject(HttpTestingController);
    http.expectNone(base + '/refresh');
    http.expectOne(base + '/logout').error(new ProgressEvent('offline'));
    expect(auth.isInitialized()).toBe(true);
    expect(auth.isAuthenticated()).toBe(false);
    expect(sessionStorage.getItem('auth_access_token')).toBeNull();
    expect(localStorage.getItem('auth_logout_pending')).toBe('true');
  });
  it('requires a successful explicit login to clear the logout marker', () => {
    localStorage.setItem('auth_logout_pending', 'true');
    const auth = TestBed.inject(AuthService), http = TestBed.inject(HttpTestingController);
    http.expectOne(base + '/logout').flush({});
    auth.login({username:'qa',password:'not-a-real-password'}).subscribe({error:()=>{}});
    http.expectOne(base + '/login').error(new ProgressEvent('offline'));
    expect(localStorage.getItem('auth_logout_pending')).toBe('true');
    auth.login({username:'qa',password:'not-a-real-password'}).subscribe();
    http.expectOne(base + '/login').flush({accessToken:'test-only', user:{idUser:1,username:'qa',role:'player'}});
    expect(localStorage.getItem('auth_logout_pending')).toBeNull();
    expect(auth.isAuthenticated()).toBe(true);
  });
});
