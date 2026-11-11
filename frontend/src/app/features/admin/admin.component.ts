import { Component, inject, OnInit, DestroyRef, ElementRef, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin, finalize, Observable } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { environment } from '../../../environments/environment';
import { PlayerProfile } from '../models/user/user.model';
import { UserRole } from '../models/auth/auth.model';
import { roleLabel, userDisplayName } from '../../core/utils/display';

interface AdminSeason { idSaison: number; year: string; isCurrent: boolean; }
interface PasswordResetRequest { idRequest: number; userId: number; username: string; email: string; status: 'pending'; createdAt: string; expiresAt: string | null; }
interface GeneratedResetLink { resetUrl: string; expiresAt: string; }

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin.component.html',
  styleUrls: ['./admin.component.css']
})
export class AdminComponent implements OnInit {
  readonly authService = inject(AuthService);
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);
  private readonly element: ElementRef<HTMLElement> = inject(ElementRef);
  readonly roleLabel = roleLabel;
  readonly userDisplayName = userDisplayName;
  readonly roles: UserRole[] = ['player', 'coach', 'staff', 'coach_player', 'admin'];
  readonly users = signal<PlayerProfile[]>([]);
  readonly seasons = signal<AdminSeason[]>([]);
  readonly passwordResetRequests = signal<PasswordResetRequest[]>([]);
  readonly generatedResetLink = signal<GeneratedResetLink | null>(null);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly success = signal('');
  search = '';
  selectedId: number | null = null;
  profile = { username: '', email: '', firstName: '', lastName: '', birthdate: '', phone: '', position: '' };
  selectedRole: UserRole = 'player';
  newUser = { username: '', email: '', firstName: '', lastName: '' };
  seasonId: number | null = null;
  seasonYear = '';
  pendingAction: { text: string; run: () => void } | null = null;

  ngOnInit(): void { this.load(); }
  filteredUsers(): PlayerProfile[] {
    const query = this.search.trim().toLocaleLowerCase('fr');
    return this.users().filter(user => `${userDisplayName(user)} ${user.username} ${user.email}`.toLocaleLowerCase('fr').includes(query));
  }
  load(): void {
    this.loading.set(true);
    forkJoin({ users: this.http.get<PlayerProfile[]>(`${environment.apiUrl}/users`), seasons: this.http.get<AdminSeason[]>(`${environment.apiUrl}/saisons`) })
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.loading.set(false))).subscribe({
        next: ({ users, seasons }) => { this.users.set(users); this.seasons.set(seasons.sort((a, b) => b.year.localeCompare(a.year))); },
        error: error => this.showError(error)
      });
  }
  edit(user: PlayerProfile): void {
    this.selectedId = user.idUser; this.selectedRole = user.role;
    this.profile = { username: user.username, email: user.email, firstName: user.firstName ?? '', lastName: user.lastName ?? '', birthdate: user.birthdate?.slice(0, 10) ?? '', phone: user.phone ?? '', position: user.position ?? '' };
    this.error.set(''); this.success.set(''); this.pendingAction = null;
  }
  saveProfile(): void {
    if (this.selectedId === null) return;
    const body = { ...this.profile, firstName: this.profile.firstName.trim() || null, lastName: this.profile.lastName.trim() || null, birthdate: this.profile.birthdate || null, phone: this.profile.phone.trim() || null, position: this.profile.position || null };
    this.mutate(this.http.patch(`${environment.apiUrl}/users/${this.selectedId}`, body), 'Fiche mise à jour.', this.selectedId === this.authService.currentUser()?.idUser);
  }
  createUser(): void {
    const invitation = { ...this.newUser, firstName: this.newUser.firstName.trim() || undefined, lastName: this.newUser.lastName.trim() || undefined };
    this.mutate(this.http.post(`${environment.apiUrl}/auth/admin/invitations`, invitation), 'Compte créé. Si l’envoi de courriels est configuré, le joueur recevra un lien ; sinon, la demande restera à traiter par un administrateur.', false, () => { this.newUser = { username: '', email: '', firstName: '', lastName: '' }; });
  }
  askRoleChange(): void {
    const id = this.selectedId, role = this.selectedRole;
    const user = this.users().find(user => user.idUser === id);
    if (!user || user.role === role) return;
    this.pendingAction = { text: `Attribuer le rôle « ${roleLabel(role)} » à ${userDisplayName(user)} ?`, run: () => this.mutate(this.http.patch(`${environment.apiUrl}/users/${id}/role`, { role }), 'Rôle mis à jour.', id === this.authService.currentUser()?.idUser) };
    this.focusConfirmation();
  }
  editSeason(season: AdminSeason): void { this.seasonId = season.idSaison; this.seasonYear = season.year; }
  resetSeason(): void { this.seasonId = null; this.seasonYear = ''; }
  saveSeason(): void {
    const body = { year: this.seasonYear.trim() };
    const request = this.seasonId === null ? this.http.post(`${environment.apiUrl}/saisons`, body) : this.http.patch(`${environment.apiUrl}/saisons/${this.seasonId}`, body);
    this.mutate(request, 'Saison enregistrée.', false, () => this.resetSeason());
  }
  loadPasswordResetRequests(preserveLink = false): void {
    this.error.set('');
    if (!preserveLink) this.generatedResetLink.set(null);
    this.http.get<PasswordResetRequest[]>(`${environment.apiUrl}/auth/reset-requests`)
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: requests => this.passwordResetRequests.set(requests),
        error: error => this.showError(error),
      });
  }
  generatePasswordResetLink(request: PasswordResetRequest): void {
    if (this.saving()) return;
    this.saving.set(true); this.error.set(''); this.success.set('');
    this.http.post<GeneratedResetLink>(`${environment.apiUrl}/auth/reset-requests/${request.idRequest}/link`, {})
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.saving.set(false))).subscribe({
        next: link => { this.generatedResetLink.set(link); this.success.set(`Lien de secours généré pour ${request.username}. Il expire dans 30 minutes et ne peut servir qu’une fois.`); this.loadPasswordResetRequests(true); },
        error: error => this.showError(error),
      });
  }
  async copyResetLink(): Promise<void> {
    const link = this.generatedResetLink()?.resetUrl;
    if (!link) return;
    try { await navigator.clipboard.writeText(link); this.success.set('Lien copié. Transmettez-le uniquement à la personne concernée.'); }
    catch { this.error.set('Copie automatique indisponible. Sélectionnez le lien affiché pour le copier.'); }
  }
  askCurrentSeason(season: AdminSeason): void {
    this.pendingAction = { text: `Définir ${season.year} comme saison courante ? Les joueurs auront accès à cette saison.`, run: () => this.mutate(this.http.patch(`${environment.apiUrl}/saisons/${season.idSaison}`, { isCurrent: true }), 'Saison courante mise à jour.') };
    this.focusConfirmation();
  }
  private focusConfirmation(): void {
    setTimeout(() => this.element.nativeElement.querySelector<HTMLElement>('.confirmation')?.focus(), 0);
  }
  confirm(): void { const action = this.pendingAction; this.pendingAction = null; action?.run(); }
  private mutate(request: Observable<unknown>, message: string, refreshSelf = false, after?: () => void): void {
    if (this.saving()) return;
    this.saving.set(true); this.error.set(''); this.success.set('');
    request.pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.saving.set(false))).subscribe({
      next: () => {
        after?.(); this.success.set(message);
        if (refreshSelf) {
          this.authService.fetchUserProfile().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
            next: user => { if (user.role !== 'admin') this.authService.logout(); else this.load(); }, error: () => this.authService.logout()
          });
        } else this.load();
      }, error: error => this.showError(error)
    });
  }
  private showError(error: HttpErrorResponse): void {
    const message = error.error?.message;
    this.error.set(error.status === 0 ? 'Serveur injoignable. Réessayez.' : error.status === 403 ? 'Action interdite. Vos droits ont peut-être changé.' : error.status >= 500 ? 'Erreur du serveur. Réessayez.' : Array.isArray(message) ? message.join(' ') : message || 'Action impossible. Réessayez.');
  }
}
