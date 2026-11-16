import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from './auth.service';
import { environment } from '../../../environments/environment';
import { vi } from 'vitest';
import { Capacitor } from '@capacitor/core';
import { NativeSessionCookieStore } from './native-session-cookies';

describe('Session recovery after offline logout', () => {
  const base = environment.apiUrl + '/auth';
  beforeEach(() => {
    localStorage.clear(); sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
  });
  afterEach(() => { TestBed.inject(HttpTestingController).verify(); vi.useRealTimers(); vi.restoreAllMocks(); localStorage.clear(); sessionStorage.clear(); });
  it('restores the iOS cookie jar before requesting a new session', async () => {
    vi.spyOn(Capacitor,'getPlatform').mockReturnValue('ios');
    let restore!:()=>void;
    TestBed.overrideProvider(NativeSessionCookieStore,{useValue:{restore:()=>new Promise<void>(resolve=>restore=resolve)}});
    const auth=TestBed.inject(AuthService),http=TestBed.inject(HttpTestingController);
    http.expectNone(base+'/refresh');
    expect(auth.isInitialized()).toBe(false);
    restore();await Promise.resolve();
    http.expectOne(base+'/refresh').flush({}, {status:401,statusText:'Unauthorized'});
    expect(auth.isInitialized()).toBe(true);
    expect(auth.isAuthenticated()).toBe(false);
  });
  it('acknowledges an iOS login only after the persistent native cookie store completes', async () => {
    vi.spyOn(Capacitor,'getPlatform').mockReturnValue('ios');
    let commit!:()=>void;
    const persist=vi.fn(()=>new Promise<void>(resolve=>commit=resolve));
    TestBed.overrideProvider(NativeSessionCookieStore,{useValue:{restore:()=>Promise.resolve(),persist}});
    const auth=TestBed.inject(AuthService),http=TestBed.inject(HttpTestingController);
    await Promise.resolve();
    http.expectOne(base+'/refresh').flush({}, {status:401,statusText:'Unauthorized'});
    auth.login({username:'qa',password:'not-a-real-password'}).subscribe();
    http.expectOne(base+'/login').flush({accessToken:'test-only',user:{idUser:1,username:'qa',role:'player'}});
    expect(auth.isAuthenticated()).toBe(false);
    expect(sessionStorage.getItem('auth_access_token')).toBeNull();
    expect(persist).toHaveBeenCalledWith();
    commit();await Promise.resolve();
    expect(auth.isAuthenticated()).toBe(true);
    expect(sessionStorage.getItem('auth_access_token')).toBe('test-only');
  });
  it('finishes session initialization when a disconnected server never responds', () => {
    vi.useFakeTimers();
    const auth = TestBed.inject(AuthService), http = TestBed.inject(HttpTestingController);
    const pending = http.expectOne(base + '/refresh');
    vi.advanceTimersByTime(10000);
    expect(pending.cancelled).toBe(true);
    expect(auth.isInitialized()).toBe(true);
    expect(auth.isAuthenticated()).toBe(false);
  });
  it('ends a stalled login with a retryable network message', () => {
    vi.useFakeTimers();
    const auth = TestBed.inject(AuthService), http = TestBed.inject(HttpTestingController);
    http.expectOne(base + '/refresh').flush({}, {status:401,statusText:'Unauthorized'});
    let message = '';
    auth.login({username:'qa',password:'not-a-real-password'}).subscribe({error:error=>message=error.message});
    const pending = http.expectOne(base + '/login');
    vi.advanceTimersByTime(10000);
    expect(pending.cancelled).toBe(true);
    expect(message).toContain('Le serveur ne répond pas');
    expect(auth.isAuthenticated()).toBe(false);
  });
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
