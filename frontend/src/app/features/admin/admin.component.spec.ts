import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { describe, beforeEach, afterEach, it, expect, vi } from 'vitest';
import { signal } from '@angular/core';
import { AdminComponent } from './admin.component';
import { AuthService } from '../../core/services/auth.service';
import { environment } from '../../../environments/environment';

describe('Administration interactions', () => {
  let component: AdminComponent, http: HttpTestingController;
  const user = { idUser: 33, username: 'joueurtest01', email: 'test@example.test', role: 'player' as const, firstName: null, lastName: null, birthdate: null, phone: null, position: null };
  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [AdminComponent], providers: [provideHttpClient(), provideHttpClientTesting(), { provide: AuthService, useValue: { currentUser: signal({ idUser: 31, role: 'admin' }), logout: vi.fn() } }] });
    component = TestBed.createComponent(AdminComponent).componentInstance;
    http = TestBed.inject(HttpTestingController);
    component.ngOnInit(); finishLoad();
  });
  function finishLoad() {
    http.expectOne(`${environment.apiUrl}/users`).flush([user]);
    http.expectOne(`${environment.apiUrl}/saisons`).flush([{ idSaison: 1, year: '2026-2027', isCurrent: true }]);
  }
  afterEach(() => { http.verify(); TestBed.resetTestingModule(); });
  it('loads and searches actual users', () => { expect(component.users()).toHaveLength(1); component.search = 'absent'; expect(component.filteredUsers()).toHaveLength(0); });
  it('requires explicit confirmation before changing a role', () => {
    component.edit(user); component.selectedRole = 'staff'; component.askRoleChange();
    http.expectNone(`${environment.apiUrl}/users/33/role`); expect(component.pendingAction).not.toBeNull();
    component.confirm(); const req = http.expectOne(`${environment.apiUrl}/users/33/role`);
    expect(req.request.method).toBe('PATCH'); expect(req.request.body).toEqual({ role: 'staff' }); req.flush({}); finishLoad();
  });
  it('does not send a role in profile updates', () => {
    component.edit(user); component.profile.firstName = 'Test'; component.saveProfile();
    const req = http.expectOne(`${environment.apiUrl}/users/33`); expect(req.request.body).not.toHaveProperty('role'); expect(req.request.body.firstName).toBe('Test'); req.flush({}); finishLoad();
  });
  it('creates an invitation without asking the admin for a password', () => {
    component.newUser = { username: 'new', email: 'new@example.test', firstName: 'Nouveau', lastName: '' }; component.createUser();
    const req = http.expectOne(`${environment.apiUrl}/auth/admin/invitations`);
    expect(req.request.body).toEqual({ username: 'new', email: 'new@example.test', firstName: 'Nouveau', lastName: undefined });
    req.flush({ message: 'Invitation créée.' });
    expect(component.newUser).toEqual({ username: '', email: '', firstName: '', lastName: '' });
    finishLoad();
  });
  it('keeps failures visible and does not claim success', () => {
    component.edit(user); component.saveProfile(); http.expectOne(`${environment.apiUrl}/users/33`).flush({ message: 'Email déjà utilisé' }, { status: 409, statusText: 'Conflict' });
    expect(component.error()).toBe('Email déjà utilisé'); expect(component.success()).toBe(''); expect(component.saving()).toBe(false);
  });
  it('prevents double invitation submissions', () => {
    component.createUser(); component.createUser(); expect(http.match(`${environment.apiUrl}/auth/admin/invitations`)).toHaveLength(1);
  });
  it('generates and keeps an admin reset link visible after refreshing the request list', () => {
    const resetRequest = { idRequest: 7, userId: 33, username: user.username, email: user.email, status: 'pending' as const, createdAt: '2026-11-05T12:00:00Z', expiresAt: null };
    component.loadPasswordResetRequests();
    http.expectOne(`${environment.apiUrl}/auth/reset-requests`).flush([resetRequest]);
    component.generatePasswordResetLink(resetRequest);
    http.expectOne({ method: 'POST', url: `${environment.apiUrl}/auth/reset-requests/7/link` }).flush({ resetUrl: 'http://localhost:4200/reset-password?token=opaque', expiresAt: '2026-11-05T12:30:00Z' });
    http.expectOne(`${environment.apiUrl}/auth/reset-requests`).flush([]);
    expect(component.generatedResetLink()?.resetUrl).toContain('/reset-password?token=');
  });
});
