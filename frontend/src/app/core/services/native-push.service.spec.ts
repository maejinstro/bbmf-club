import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from './auth.service';
import { NativePushService } from './native-push.service';
import { Capacitor } from '@capacitor/core';
import { environment } from '../../../environments/environment';

describe('Native push preferences',()=>{
  const user=signal<{idUser:number}|null>(null);
  beforeEach(()=>{
    user.set(null);
    TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting(),provideRouter([]),
      {provide:AuthService,useValue:{currentUser:user}}]});
  });
  afterEach(()=>{TestBed.inject(HttpTestingController).verify();vi.restoreAllMocks();});
  it('does not register web browsers or ask for permissions',async()=>{
    vi.spyOn(Capacitor,'isNativePlatform').mockReturnValue(false);
    const service=TestBed.inject(NativePushService);user.set({idUser:1});await TestBed.tick();
    await service.enable();expect(service.settings().enabled).toBe(false);
    TestBed.inject(HttpTestingController).expectNone(req=>req.url.includes('/notifications'));
  });
  it('does not accept a late preferences response after logout',async()=>{
    vi.spyOn(Capacitor,'isNativePlatform').mockReturnValue(true);
    vi.spyOn(Capacitor,'getPlatform').mockReturnValue('ios');
    const service=TestBed.inject(NativePushService);user.set({idUser:1});await TestBed.tick();
    const request=TestBed.inject(HttpTestingController).expectOne(`${environment.apiUrl}/notifications/settings?platform=ios`);
    user.set(null);await TestBed.tick();
    request.flush({enabled:true,changes:true,reminders:true,available:true});await Promise.resolve();
    expect(service.settings().enabled).toBe(false);expect(service.settings().available).toBe(false);
  });
  it('does not activate when the server is not configured',async()=>{
    vi.spyOn(Capacitor,'isNativePlatform').mockReturnValue(true);
    vi.spyOn(Capacitor,'getPlatform').mockReturnValue('android');
    const service=TestBed.inject(NativePushService);user.set({idUser:1});await TestBed.tick();
    TestBed.inject(HttpTestingController).expectOne(`${environment.apiUrl}/notifications/settings?platform=android`)
      .flush({enabled:false,changes:true,reminders:true,available:false});await Promise.resolve();
    await service.enable();expect(service.settings().enabled).toBe(false);
    TestBed.inject(HttpTestingController).expectNone(req=>req.url.endsWith('/devices'));
  });
});
