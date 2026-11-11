import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { AuthService } from '../../core/services/auth.service';
import { environment } from '../../../environments/environment';
import type { PlayerProfile, UpdatePlayerDto } from '../models/user/user.model';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.css',
})
export class ProfileComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly success = signal('');
  profile = { firstName: '', lastName: '', birthdate: '', phone: '', position: '' };

  ngOnInit(): void {
    const userId = this.auth.currentUser()?.idUser;
    if (!userId) {
      this.loading.set(false);
      this.error.set('Session utilisateur introuvable. Reconnectez-vous.');
      return;
    }
    this.http.get<PlayerProfile>(`${environment.apiUrl}/users/${userId}`).subscribe({
      next: user => {
        this.profile = {
          firstName: user.firstName ?? '',
          lastName: user.lastName ?? '',
          birthdate: user.birthdate?.slice(0, 10) ?? '',
          phone: user.phone ?? '',
          position: user.position ?? '',
        };
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Impossible de charger votre fiche pour le moment.');
        this.loading.set(false);
      },
    });
  }

  save(): void {
    const userId = this.auth.currentUser()?.idUser;
    if (!userId || this.saving()) return;
    const payload: UpdatePlayerDto = {
      firstName: this.profile.firstName.trim() || null,
      lastName: this.profile.lastName.trim() || null,
      birthdate: this.profile.birthdate || null,
      phone: this.profile.phone.trim() || null,
      position: this.profile.position || null,
    };
    this.saving.set(true);
    this.error.set('');
    this.success.set('');
    this.http.patch(`${environment.apiUrl}/users/${userId}`, payload).subscribe({
      next: () => {
        this.saving.set(false);
        this.success.set('Votre fiche a été enregistrée. Vous pourrez la modifier plus tard.');
      },
      error: () => {
        this.saving.set(false);
        this.error.set('La fiche n’a pas pu être enregistrée. Réessayez.');
      },
    });
  }
}
