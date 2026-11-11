import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-password-reset',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './password-reset.component.html',
  styleUrls: ['./password-reset.component.css'],
})
export class PasswordResetComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  readonly token = this.route.snapshot.queryParamMap.get('token') ?? '';
  readonly activation = this.route.snapshot.queryParamMap.get('purpose') === 'activation';
  readonly linkState = signal<'checking' | 'valid' | 'invalid' | 'error'>('checking');
  readonly completed = signal(false);
  readonly busy = signal(false);
  readonly message = signal('');
  readonly error = signal('');

  readonly requestForm = this.fb.group({ email: ['', [Validators.required, Validators.email, Validators.maxLength(255)]] });
  readonly resetForm = this.fb.group({
    password: ['', [Validators.required, Validators.minLength(12), Validators.maxLength(72)]],
    confirmation: ['', [Validators.required]],
  });

  ngOnInit(): void { if (this.token) this.checkLink(); }

  checkLink(): void {
    this.linkState.set('checking'); this.error.set('');
    this.http.post<{ valid: boolean }>(`${environment.apiUrl}/auth/password-link-status`, { token: this.token }).subscribe({
      next: result => this.linkState.set(result.valid ? 'valid' : 'invalid'),
      error: err => { this.linkState.set(err.status === 400 ? 'invalid' : 'error'); this.error.set(err.status === 429 ? 'Trop de tentatives. Réessayez dans 15 minutes.' : 'Vérification impossible. Réessayez.'); },
    });
  }

  requestReset(): void {
    if (this.requestForm.invalid || this.busy()) return;
    this.busy.set(true); this.message.set(''); this.error.set('');
    this.http.post(`${environment.apiUrl}/auth/forgot-password`, this.requestForm.getRawValue()).subscribe({
      next: () => { this.message.set('Si le compte existe, la demande a été prise en charge. Si vous ne recevez pas de lien, contactez l’encadrement.'); this.busy.set(false); },
      error: () => { this.error.set('La demande n’a pas pu être envoyée. Réessayez.'); this.busy.set(false); },
    });
  }

  resetPassword(): void {
    if (this.resetForm.invalid || !this.token || this.busy() || this.completed() || this.linkState() !== 'valid') return;
    const { password, confirmation } = this.resetForm.getRawValue();
    if (password !== confirmation) { this.error.set('Les mots de passe ne correspondent pas.'); return; }
    if (new TextEncoder().encode(password ?? '').length > 72) { this.error.set('Le mot de passe dépasse 72 octets.'); return; }
    this.busy.set(true); this.message.set(''); this.error.set('');
    this.http.post(`${environment.apiUrl}/auth/reset-password`, { token: this.token, newPassword: this.resetForm.controls.password.value }).subscribe({
      next: () => { this.completed.set(true); this.resetForm.reset(); this.message.set('Mot de passe modifié. Vous pouvez vous connecter.'); this.busy.set(false); },
      error: (err) => { if (err.status === 401) this.linkState.set('invalid'); this.error.set(err.status === 401 ? 'Ce lien est invalide ou expiré. Demandez une nouvelle réinitialisation.' : 'Enregistrement impossible. Réessayez.'); this.busy.set(false); },
    });
  }
}

