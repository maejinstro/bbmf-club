import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { PasswordResetComponent } from './password-reset.component';

describe('Password link flow', () => {
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [PasswordResetComponent], providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({ token: 'test-link', purpose: 'activation' }) } } }] });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  function start(valid = true) {
    const f = TestBed.createComponent(PasswordResetComponent); f.detectChanges();
    http.expectOne(r => r.url.endsWith('/auth/password-link-status')).flush({ valid }); f.detectChanges(); return f;
  }
  it('does not request a password for an invalid or consumed link', () => {
    const f = start(false); expect(f.nativeElement.querySelector('input[type=password]')).toBeNull();
    expect(f.nativeElement.textContent).toContain('déjà utilisé');
  });
  it('prevents mismatched confirmation and repeated submission after success', () => {
    const f = start(); const c = f.componentInstance;
    c.resetForm.setValue({ password: 'a long test phrase', confirmation: 'different test phrase' }); c.resetPassword();
    http.expectNone(r => r.url.endsWith('/auth/reset-password')); expect(c.error()).toContain('correspondent');
    c.resetForm.controls.confirmation.setValue('a long test phrase'); c.resetPassword();
    http.expectOne(r => r.url.endsWith('/auth/reset-password')).flush({ success: true }); f.detectChanges();
    expect(c.completed()).toBe(true); expect(f.nativeElement.querySelector('input[type=password]')).toBeNull();
    c.resetPassword(); http.expectNone(r => r.url.endsWith('/auth/reset-password'));
  });
  it('distinguishes a network failure from an invalid link', () => {
    const f = TestBed.createComponent(PasswordResetComponent); f.detectChanges();
    http.expectOne(r => r.url.endsWith('/auth/password-link-status')).error(new ProgressEvent('error'));
    expect(f.componentInstance.linkState()).toBe('error');
  });
});
