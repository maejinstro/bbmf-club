import { Component, EventEmitter, Input, OnChanges, OnDestroy, Output, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { MatchSheetsService } from '../../core/services/match-sheets.service';
import { MatchModel } from '../models/match/match.model';
import { AvailabilityStatus, MatchSheet, MatchSheetPlayer, PlayerStatistics } from '../models/match/match-sheet.model';

@Component({
  selector: 'app-match-sheet',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './match-sheet.component.html',
  styleUrl: './match-sheet.component.css',
})
export class MatchSheetComponent implements OnChanges, OnDestroy {
  @Input({ required: true }) match!: MatchModel;
  @Output() savingChange = new EventEmitter<boolean>();
  private readonly service = inject(MatchSheetsService);
  private readonly auth = inject(AuthService);
  private readonly fb = inject(FormBuilder);
  private readRequest?: Subscription;
  private writeRequest?: Subscription;
  private deadlineTimer?: ReturnType<typeof setInterval>;
  readonly sheet = signal<MatchSheet | null>(null);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly success = signal<string | null>(null);
  readonly editor = signal<MatchSheetPlayer | null>(null);
  readonly pendingAvailabilityChange = signal<{ player: MatchSheetPlayer; status: Exclude<AvailabilityStatus, 'pending'> } | null>(null);
  readonly availabilityComment = signal('');
  readonly now = signal(Date.now());
  readonly labels: Record<AvailabilityStatus, string> = {
    pending: 'En attente', available: 'Présent', absent: 'Absent', injured: 'Blessé', suspended: 'Suspendu',
  };
  readonly numericFields = [
    { key: 'playtime', label: 'Minutes jouées', max: 90 },
    { key: 'playerGoals', label: 'Buts', max: 2147483647 },
    { key: 'playerAssists', label: 'Passes décisives', max: 2147483647 },
    { key: 'cYellow', label: 'Cartons jaunes', max: 2 },
    { key: 'cRed', label: 'Cartons rouges', max: 1 },
  ];
  private count(max: number) {
    return this.fb.nonNullable.control(0, [Validators.required, Validators.min(0), Validators.max(max), Validators.pattern(/^[0-9]+$/)]);
  }
  readonly form = this.fb.group({
    playtime: this.count(90), playerGoals: this.count(2147483647), playerAssists: this.count(2147483647),
    cYellow: this.count(2), cRed: this.count(1), injury: this.fb.nonNullable.control(false),
    playerNote: this.fb.control<number | null>(null, [Validators.min(0), Validators.max(5), Validators.pattern(/^\d+(\.\d{1,2})?$/)]),
    mvpRank: this.fb.control<number | null>(null, [Validators.min(1), Validators.max(3), Validators.pattern(/^[1-3]$/)]),
  });

  playerLabel(player: MatchSheetPlayer): string {
    return [player.firstName, player.lastName].filter(Boolean).join(' ') || player.username || `Joueur #${player.idUser}`;
  }

  ngOnChanges(): void {
    this.editor.set(null);
    this.success.set(null);
    this.sheet.set(null);
    this.reload();
    if (!this.deadlineTimer) this.deadlineTimer = setInterval(() => this.now.set(Date.now()), 1000);
  }

  ngOnDestroy(): void {
    this.readRequest?.unsubscribe();
    this.writeRequest?.unsubscribe();
    clearInterval(this.deadlineTimer);
  }

  management(): boolean {
    return this.auth.hasAnyRole(['admin', 'coach', 'coach_player', 'staff']);
  }

  canEdit(player: MatchSheetPlayer): boolean {
    return player.canEditAvailability && (this.management() || this.now() < Date.parse(this.sheet()!.selfDeadline));
  }

  deadlineLabel(): string {
    const deadline = this.sheet()?.selfDeadline;
    return deadline ? new Intl.DateTimeFormat('fr-BE', { timeZone: 'Europe/Brussels', dateStyle: 'short', timeStyle: 'short' }).format(new Date(deadline)) : '';
  }

  reload(): void {
    if (this.saving()) return;
    this.readRequest?.unsubscribe();
    this.loading.set(true);
    this.error.set(null);
    this.readRequest = this.service.get(this.match.idMatch).subscribe({
      next: sheet => { this.sheet.set(sheet); this.loading.set(false); this.now.set(Date.now()); },
      error: (error: HttpErrorResponse) => { this.sheet.set(null); this.loading.set(false); this.showError(error); },
    });
  }

  private setSaving(value: boolean): void {
    this.saving.set(value);
    this.savingChange.emit(value);
  }

  private showError(error: HttpErrorResponse): void {
    const message: unknown = error.error?.message;
    this.error.set(Array.isArray(message) ? message.join(' ') : typeof message === 'string' ? message :
      error.status === 0 ? 'Serveur injoignable. Réessayez.' : 'Enregistrement impossible. Rechargez la feuille.');
  }

  updateAvailability(player: MatchSheetPlayer, status: Exclude<AvailabilityStatus, 'pending'>): void {
    if (this.saving() || !this.canEdit(player)) return;
    if (this.management() && player.status !== 'pending' && player.status !== status) {
      this.pendingAvailabilityChange.set({ player, status });
      this.availabilityComment.set('');
      return;
    }
    this.saveAvailability(player, status);
  }

  confirmAvailabilityChange(): void {
    const pending = this.pendingAvailabilityChange();
    const comment = this.availabilityComment().trim();
    if (!pending || !comment || this.saving()) return;
    this.saveAvailability(pending.player, pending.status, comment);
  }

  private saveAvailability(player: MatchSheetPlayer, status: Exclude<AvailabilityStatus, 'pending'>, comment?: string): void {
    this.error.set(null);
    this.success.set(null);
    this.setSaving(true);
    this.writeRequest = this.service.updateAvailability(this.match.idMatch, player.idUser, status, this.management(), comment).subscribe({
      next: () => { this.setSaving(false); this.pendingAvailabilityChange.set(null); this.availabilityComment.set(''); this.success.set('Présence enregistrée.'); this.reload(); },
      error: (error: HttpErrorResponse) => { this.setSaving(false); this.showError(error); },
    });
  }

  editStatistics(player: MatchSheetPlayer): void {
    if (this.saving() || !player.canEditStatistics || !player.statistics) return;
    this.form.reset(player.statistics);
    this.editor.set(player);
    this.error.set(null);
    this.success.set(null);
  }

  saveStatistics(): void {
    const player = this.editor();
    if (!player || this.saving() || !player.canEditStatistics) return;
    this.form.markAllAsTouched();
    if (this.form.invalid) { this.error.set('Vérifiez les valeurs et les limites indiquées.'); return; }
    const statistics: PlayerStatistics = this.form.getRawValue();
    if (statistics.playtime === 0 && (statistics.playerGoals || statistics.playerAssists || statistics.cYellow || statistics.cRed ||
      statistics.injury || statistics.playerNote !== null || statistics.mvpRank !== null)) {
      this.error.set('Sans temps de jeu : compteurs à zéro, aucune blessure, note ou rang MVP.'); return;
    }
    if (statistics.mvpRank !== null && statistics.playerNote === null) {
      this.error.set('Un rang MVP exige une note.'); return;
    }
    this.error.set(null);
    this.success.set(null);
    this.setSaving(true);
    this.writeRequest = this.service.updateStatistics(this.match.idMatch, player.idUser, statistics).subscribe({
      next: () => { this.setSaving(false); this.editor.set(null); this.success.set('Statistiques enregistrées.'); this.reload(); },
      error: (error: HttpErrorResponse) => { this.setSaving(false); this.showError(error); },
    });
  }
}
