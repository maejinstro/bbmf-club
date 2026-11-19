import { ActivatedRoute, Router } from '@angular/router';
import { matchDateLabel, locationLabel, resultLabel, statusLabel } from '../../core/utils/display';
import { MatchSheetComponent } from './match-sheet.component';
import { Component, inject, OnInit, OnDestroy, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Subject, Subscription, takeUntil } from 'rxjs';
import { MatchsService } from '../../core/services/matchs.service';
import { SaisonsService } from '../../core/services/saisons.service';
import { OpponentsService, OpponentModel } from '../../core/services/opponents.service';
import { StadiumsService, StadiumModel } from '../../core/services/stadiums.service';
import { AuthService } from '../../core/services/auth.service';
import { MatchModel } from '../models/match/match.model';
import { Saison } from '../models/saison/saison.model';

@Component({
  selector: 'app-matchs',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, MatchSheetComponent],
  templateUrl: './matchs.component.html',
  styleUrl: './matchs.component.css'
})
export class MatchsComponent implements OnInit, OnDestroy {
  readonly matchDateLabel = matchDateLabel;
  readonly locationLabel = locationLabel;
  readonly resultLabel = resultLabel;
  readonly statusLabel = statusLabel;
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private matchsService = inject(MatchsService);
  private saisonsService = inject(SaisonsService);
  private opponentsService = inject(OpponentsService);
  private stadiumsService = inject(StadiumsService);
  public authService = inject(AuthService);
  private fb = inject(FormBuilder);

  private destroy$ = new Subject<void>();
  private matchesRequestSub?: Subscription;
  private detailRequestSub?: Subscription;
  private pendingPushMatchId: number | null = null;

  matches = signal<MatchModel[]>([]);
  saisons = signal<Saison[]>([]);
  opponents = signal<OpponentModel[]>([]);
  stadiums = signal<StadiumModel[]>([]);

  selectedSeasonId = signal<number>(1);
  selectedStatus = signal<string>('');
  
  isLoading = signal<boolean>(false);
  isLoadingDetail = signal<boolean>(false);
  isSaving = signal<boolean>(false);
  errorMessage = signal<string | null>(null);
  successMessage = signal<string | null>(null);

  selectedMatch = signal<MatchModel | null>(null);
  isEditing = signal<boolean>(false);
  isCreating = signal<boolean>(false);

  // Validation stricte des entiers pour les scores (refus des décimaux)
  private integerPattern = /^[0-9]+$/;

  matchForm = this.fb.group({
    dateM: ['', [Validators.required]],
    idSaison: [{ value: 1, disabled: true }, [Validators.required]],
    idOpp: [null as number | null, [Validators.required, Validators.min(1), Validators.max(2147483647)]],
    idStadium: [null as number | null, [Validators.required, Validators.min(1), Validators.max(2147483647)]],
    competition: this.fb.nonNullable.control<'league' | 'cup'>('league'),
    homeAway: ['home', [Validators.required]],
    matchStatus: ['scheduled', [Validators.required]],
    scoreClub: [null as number | null, [Validators.min(0), Validators.max(2147483647), Validators.pattern(this.integerPattern)]],
    scoreOpp: [null as number | null, [Validators.min(0), Validators.max(2147483647), Validators.pattern(this.integerPattern)]]
  });

  ngOnInit(): void {
    this.loadSaisons();
    this.loadDropdowns();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.matchesRequestSub?.unsubscribe();
    this.detailRequestSub?.unsubscribe();
  }

  canWrite(): boolean {
    const role = this.authService.currentUser()?.role;
    return !!role && ['admin', 'coach', 'staff', 'coach_player'].includes(role);
  }

  loadSaisons(): void {
    this.saisonsService.getSaisons().pipe(takeUntil(this.destroy$)).subscribe({
      next: (data) => {
        this.saisons.set(data);
        const current = data.find(s => s.isCurrent) || data[0];
        if (current) {
          this.route.queryParamMap.pipe(takeUntil(this.destroy$)).subscribe(params => {
            const matchId = Number(params.get('matchId'));
            this.pendingPushMatchId = Number.isSafeInteger(matchId) && matchId > 0 && matchId <= 2147483647 ? matchId : null;
            if (this.pendingPushMatchId) this.selectedStatus.set('');
            const requested = Number(params.get('seasonId'));
            this.applySeason(this.canWrite() && data.some(s => s.idSaison === requested) ? requested : current.idSaison);
          });
        }
      },
      error: () => this.errorMessage.set("Impossible de charger les saisons.")
    });
  }

  loadDropdowns(): void {
    this.opponentsService.getOpponents().pipe(takeUntil(this.destroy$)).subscribe({
      next: (data) => this.opponents.set(data),
      error: () => this.errorMessage.set("Impossible de charger la liste des adversaires.")
    });
    this.stadiumsService.getStadiums().pipe(takeUntil(this.destroy$)).subscribe({
      next: (data) => this.stadiums.set(data),
      error: () => this.errorMessage.set("Impossible de charger la liste des stades.")
    });
  }

  loadMatches(seasonId: number, status?: string): void {
    // Annuler la précédente requête de liste en cours
    if (this.matchesRequestSub) {
      this.matchesRequestSub.unsubscribe();
    }

    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.matchesRequestSub = this.matchsService.getMatchs(seasonId, status).pipe(takeUntil(this.destroy$)).subscribe({
      next: (data) => {
        this.matches.set(data);
        this.isLoading.set(false);
          const target = data.find(match => match.idMatch === this.pendingPushMatchId);
          this.pendingPushMatchId = null;
          if (target) this.selectMatch(target);
      },
      error: (err) => {
        // Ignorer les erreurs d'annulation intentionnelle
        if (err.name !== 'AbortError') {
          this.isLoading.set(false);
          this.errorMessage.set(err.error?.message || "Erreur lors du chargement des matchs.");
        }
      }
    });
  }

  onSeasonChange(event: any): void {
    if (this.isSaving() || !this.canWrite()) return;
    const sId = Number(event.target.value);
    if (!this.saisons().some(s => s.idSaison === sId)) return;
    this.router.navigate([], { relativeTo: this.route, queryParams: { seasonId: sId }, queryParamsHandling: 'merge' });
  }

  private applySeason(sId: number): void {
    
    // Vider le détail sélectionné, annuler les requêtes et changer de contexte
    this.selectedMatch.set(null);
    this.isCreating.set(false);
    this.isEditing.set(false);
    this.selectedSeasonId.set(sId);
    
    if (this.matchesRequestSub) {
      this.matchesRequestSub.unsubscribe();
    }
    if (this.detailRequestSub) {
      this.detailRequestSub.unsubscribe();
    }
    this.isLoadingDetail.set(false);

    this.loadMatches(sId, this.selectedStatus());
  }

  onStatusChange(event: any): void {
    if (this.isSaving()) return;
    this.detailRequestSub?.unsubscribe();
    this.isLoadingDetail.set(false);
    this.selectedMatch.set(null);
    this.isCreating.set(false);
    this.isEditing.set(false);
    const status = event.target.value;
    this.selectedStatus.set(status);
    this.loadMatches(this.selectedSeasonId(), status);
  }

  selectMatch(match: MatchModel): void {
    if (this.isSaving()) return;

    // Annuler la précédente requête de détail en cours
    if (this.detailRequestSub) {
      this.detailRequestSub.unsubscribe();
    }

    this.selectedMatch.set(null);
    this.isEditing.set(false);
    this.isCreating.set(false);
    this.errorMessage.set(null);
    this.isLoadingDetail.set(true);
    this.detailRequestSub = this.matchsService.getMatchDetail(match.idMatch).pipe(takeUntil(this.destroy$)).subscribe({
      next: (detail) => {
        this.isLoadingDetail.set(false);
        this.selectedMatch.set(detail);
        this.isEditing.set(false);
        this.isCreating.set(false);
      },
      error: (err) => {
        this.isLoadingDetail.set(false);
        if (err.name !== 'AbortError') {
          this.errorMessage.set(err.error?.message || "Impossible de charger le détail du match.");
        }
      }
    });
  }

  startCreating(): void {
    if (this.isSaving() || !this.canWrite() || this.saisons().length === 0) return;
    this.detailRequestSub?.unsubscribe();
    this.isLoadingDetail.set(false);
    this.isCreating.set(true);
    this.isEditing.set(false);
    this.selectedMatch.set(null);
    this.matchForm.get('idSaison')?.enable();
    this.matchForm.patchValue({
      dateM: '',
      idSaison: this.selectedSeasonId(),
      idOpp: null,
      idStadium: null,
      competition: 'league',
      homeAway: 'home',
      matchStatus: 'scheduled',
      scoreClub: null,
      scoreOpp: null
    });
    this.matchForm.get('idSaison')?.disable();
  }

  startEditing(match: MatchModel): void {
    if (this.isSaving() || this.isLoadingDetail() || !this.canWrite()) return;
    this.isEditing.set(true);
    this.isCreating.set(false);
    
    this.matchForm.get('idSaison')?.enable();
    this.matchForm.patchValue({
      dateM: match.date ? match.date.substring(0, 19) : '',
      idSaison: match.seasonId,
      idOpp: match.opponentId,
      idStadium: match.stadiumId,
      competition: match.competition ?? 'league',
      homeAway: match.location,
      matchStatus: match.status,
      scoreClub: match.scoreClub,
      scoreOpp: match.scoreOpp
    });
    this.matchForm.get('idSaison')?.disable();
  }

  cancelForm(): void {
    if (this.isSaving()) return;
    this.isCreating.set(false);
    this.isEditing.set(false);
  }

  saveMatch(): void {
    if (this.isSaving() || this.isLoadingDetail() || !this.canWrite()) return;
    if (!this.isCreating() && !(this.isEditing() && this.selectedMatch())) return;

    const val = this.matchForm.getRawValue();
    const status = val.matchStatus;
    const scoreClub = val.scoreClub;
    const scoreOpp = val.scoreOpp;

    // Validation des règles de cohérence des scores et statuts
    if (['scheduled', 'postponed', 'cancelled'].includes(status!) && (scoreClub !== null && scoreClub !== undefined || scoreOpp !== null && scoreOpp !== undefined)) {
      this.errorMessage.set(`Le statut '${status}' ne doit pas avoir de scores renseignés.`);
      return;
    }
    if (status === 'played' && (scoreClub === null || scoreClub === undefined || scoreOpp === null || scoreOpp === undefined)) {
      this.errorMessage.set("Le statut 'played' exige que les deux scores soient renseignés.");
      return;
    }
    if (status === 'in_progress') {
      const hasClub = scoreClub !== null && scoreClub !== undefined;
      const hasOpp = scoreOpp !== null && scoreOpp !== undefined;
      if (hasClub !== hasOpp) {
        this.errorMessage.set("Le statut 'in_progress' exige soit deux scores renseignés, soit aucun score.");
        return;
      }
    }

    if (this.matchForm.invalid) return;

    this.isSaving.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);

    const formattedDate = val.dateM && val.dateM.length === 16 ? `${val.dateM}:00` : val.dateM!;

    // Utiliser la saison du match chargé lors de la modification, ou la saison sélectionnée pour la création
    const targetSeasonId = this.isEditing() && this.selectedMatch() 
      ? this.selectedMatch()!.seasonId 
      : this.selectedSeasonId();

    const payload = {
      dateM: formattedDate,
      idSaison: Number(targetSeasonId),
      idOpp: Number(val.idOpp),
      idStadium: Number(val.idStadium),
      competition: val.competition,
      homeAway: val.homeAway!,
      matchStatus: val.matchStatus!,
      scoreClub: scoreClub !== null && scoreClub !== undefined ? Number(scoreClub) : null,
      scoreOpp: scoreOpp !== null && scoreOpp !== undefined ? Number(scoreOpp) : null,
    };

    if (this.isCreating()) {
      this.matchsService.createMatch(payload).pipe(takeUntil(this.destroy$)).subscribe({
        next: () => {
          this.isSaving.set(false);
          this.isCreating.set(false);
          this.successMessage.set("Match créé avec succès.");
          this.loadMatches(this.selectedSeasonId(), this.selectedStatus());
        },
        error: (err) => {
          this.isSaving.set(false);
          this.errorMessage.set(err.error?.message || "Erreur lors de la création du match.");
        }
      });
    } else if (this.isEditing() && this.selectedMatch()) {
      const id = this.selectedMatch()!.idMatch;
      this.matchsService.updateMatch(id, payload).pipe(takeUntil(this.destroy$)).subscribe({
        next: (updated) => {
          this.isSaving.set(false);
          this.isEditing.set(false);
          this.selectedMatch.set(updated);
          this.successMessage.set("Match mis à jour avec succès.");
          this.loadMatches(this.selectedSeasonId(), this.selectedStatus());
        },
        error: (err) => {
          this.isSaving.set(false);
          this.errorMessage.set(err.error?.message || "Erreur lors de la modification du match.");
        }
      });
    }
  }
}
