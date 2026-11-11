import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-change-password',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './change-password.component.html',
  styleUrls: ['./change-password.component.css'],
})
export class ChangePasswordComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly busy = signal(false);
  readonly error = signal('');

  readonly form = this.fb.nonNullable.group({
    newPassword: ['', [Validators.required, Validators.minLength(12), Validators.maxLength(72)]],
    confirmation: ['', [Validators.required, Validators.minLength(12), Validators.maxLength(72)]],
  });

  submit(): void {
    if (this.form.invalid || this.busy()) return;
    const { newPassword, confirmation } = this.form.getRawValue();
    if (newPassword !== confirmation) {
      this.error.set('Les deux mots de passe ne correspondent pas.');
      return;
    }
    this.busy.set(true);
    this.error.set('');
    this.auth.changeInitialPassword(newPassword, confirmation).subscribe({
      next: () => { this.busy.set(false); void this.router.navigate(['/dashboard']); },
      error: (err: { error?: { message?: string | string[] } }) => {
        this.busy.set(false);
        const message = err.error?.message;
        this.error.set(Array.isArray(message) ? message.join(' ') : message || 'Impossible de modifier le mot de passe.');
      },
    });
  }
}
