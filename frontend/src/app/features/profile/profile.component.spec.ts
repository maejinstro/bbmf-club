import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { AuthService } from '../../core/services/auth.service';
import { NativePushService } from '../../core/services/native-push.service';
import { ProfileComponent } from './profile.component';
import { environment } from '../../../environments/environment';
import { vi } from 'vitest';

describe('Profile network recovery', () => {
  afterEach(() => vi.useRealTimers());
  it('releases a stalled save without losing the entered profile', () => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({imports:[ProfileComponent],providers:[provideHttpClient(),provideHttpClientTesting(),
      {provide:AuthService,useValue:{currentUser:()=>({idUser:1})}},
      {provide:NativePushService,useValue:{native:false}}]});
    const fixture=TestBed.createComponent(ProfileComponent), http=TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne(environment.apiUrl+'/users/1').flush({firstName:'Original'});
    fixture.componentInstance.profile.firstName='Saisie conservée';
    fixture.componentInstance.save();
    const pending=http.expectOne(req=>req.method==='PATCH');
    expect(fixture.componentInstance.saving()).toBe(true);
    vi.advanceTimersByTime(10000);
    expect(pending.cancelled).toBe(true);
    expect(fixture.componentInstance.saving()).toBe(false);
    expect(fixture.componentInstance.profile.firstName).toBe('Saisie conservée');
    expect(fixture.componentInstance.error()).toContain('Réessayez');
    http.verify();
  });
  it('cannot overwrite a profile that failed to load and offers a retry', async () => {
    TestBed.configureTestingModule({imports:[ProfileComponent],providers:[provideHttpClient(),provideHttpClientTesting(),
      {provide:AuthService,useValue:{currentUser:()=>({idUser:1})}},
      {provide:NativePushService,useValue:{native:false}}]});
    const fixture=TestBed.createComponent(ProfileComponent), http=TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne(environment.apiUrl+'/users/1').error(new ProgressEvent('offline'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('form')).toBeNull();
    fixture.componentInstance.save();
    http.expectNone(req=>req.method==='PATCH');
    fixture.nativeElement.querySelector('button').click();
    http.expectOne(environment.apiUrl+'/users/1').flush({firstName:'Test',lastName:'Local'});
    fixture.detectChanges();await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('input[name="firstName"]').value).toBe('Test');
    expect(fixture.nativeElement.querySelector('form')).not.toBeNull();
    http.verify();
  });
});
