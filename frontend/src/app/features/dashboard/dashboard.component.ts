import { matchDateLabel, locationLabel, resultLabel, roleLabel, validSeasonId } from '../../core/utils/display';
import { Component, inject, OnInit, OnDestroy, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { Saison } from '../models/saison/saison.model';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { DashboardService } from '../../core/services/dashboard.service';
import { TeamDashboard, PlayerDashboard } from '../models/dashboard/dashboard.model';
import { SaisonsService } from '../../core/services/saisons.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.css']
})
export class DashboardComponent implements OnInit, OnDestroy {
  public authService = inject(AuthService);
  private dashboardService = inject(DashboardService);
  private saisonsService = inject(SaisonsService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  readonly matchDateLabel = matchDateLabel;
  readonly locationLabel = locationLabel;
  readonly resultLabel = resultLabel;
  readonly roleLabel = roleLabel;
  seasonLabel(): string { return this.saisons().find(s => s.idSaison === this.selectedSeasonId())?.nomSaison ?? 'Saison non renseignée'; }

  public selectedSeasonId = signal<number>(1);
  public saisons = signal<Saison[]>([]);
  private allowedRoles = ['admin', 'coach', 'coach_player', 'staff'];

  public teamData = signal<TeamDashboard | null>(null);
  public playerData = signal<PlayerDashboard | null>(null);

  public isLoadingTeam = signal<boolean>(true);
  public isLoadingPlayer = signal<boolean>(true);
  public teamError = signal<string | null>(null);
  public playerError = signal<string | null>(null);

  public canChangeSeason(): boolean {
    const userRole = this.authService.currentUser()?.role;
    return !!userRole && this.allowedRoles.includes(userRole);
  }

  private subscriptions = new Subscription();
  private dashboardRequests = new Subscription();

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
    this.dashboardRequests.unsubscribe();
  }

  ngOnInit(): void {
    this.subscriptions.add(this.saisonsService.getSaisons().subscribe({
      next: (data) => {
        this.saisons.set(data);
        this.subscriptions.add(this.route.queryParams.subscribe((params) => {
          const seasonId = params['seasonId'] === undefined
            ? data.find(saison => saison.isCurrent)?.idSaison
            : validSeasonId(params['seasonId']);

          if (!seasonId || seasonId > 2147483647) {
            this.dashboardRequests.unsubscribe();
            this.teamData.set(null);
            this.playerData.set(null);
            this.selectedSeasonId.set(0);
            this.isLoadingTeam.set(false);
            this.isLoadingPlayer.set(false);
            this.teamError.set('Identifiant de saison invalide ou hors bornes.');
            this.playerError.set('Identifiant de saison invalide ou hors bornes.');
            return;
          }
          this.selectedSeasonId.set(seasonId);
          this.loadDashboardData(seasonId);
        }));
      },
      error: (err: HttpErrorResponse) => {
        this.isLoadingTeam.set(false);
        this.isLoadingPlayer.set(false);
        const msg = err.status === 0
          ? 'Erreur réseau : impossible de contacter le serveur.'
          : 'Erreur lors de la récupération des saisons.';
        this.teamError.set(msg);
        this.playerError.set(msg);
      }
    }));
  }

  public onSeasonChange(newSeasonId: number | string): void {
    const seasonNum = Number(newSeasonId);
    if (!Number.isSafeInteger(seasonNum) || seasonNum <= 0 || seasonNum > 2147483647) {
      this.teamError.set('L\'identifiant de saison spécifié est invalide.');
      return;
    }

    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { seasonId: seasonNum },
      queryParamsHandling: 'merge'
    });
  }

  loadDashboardData(seasonId: number): void {
    this.dashboardRequests.unsubscribe();
    this.dashboardRequests = new Subscription();
    this.isLoadingTeam.set(true);
    this.isLoadingPlayer.set(true);
    this.teamError.set(null);
    this.playerError.set(null);

    this.dashboardRequests.add(this.dashboardService.getTeamDashboard(seasonId).subscribe({
      next: (data) => {
        this.teamData.set(data);
        this.isLoadingTeam.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.isLoadingTeam.set(false);
        if (err.status === 401) {
          this.authService.logout?.();
          this.router.navigate(['/login']);
          return;
        }
        if (err.status === 400) {
          this.teamError.set(err.error?.message || 'Saisie invalide pour l\'équipe.');
          return;
        }
        if (err.status === 403) {
          this.teamData.set(null);
          this.teamError.set('Accès interdit : vous n\'êtes pas autorisé à consulter cette saison.');
          return;
        }
        if (err.status === 404) {
          this.teamData.set(null);
          this.teamError.set('Saison introuvable.');
          return;
        }
        if (err.status === 0) {
          this.teamError.set('Erreur réseau : serveur injoignable.');
          return;
        }
        this.teamError.set('Erreur serveur : impossible de récupérer les données de l\'équipe.');
      }
    }));

    this.dashboardRequests.add(this.dashboardService.getMyDashboard(seasonId).subscribe({
      next: (data) => {
        this.playerData.set(data);
        this.isLoadingPlayer.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.isLoadingPlayer.set(false);
        if (err.status === 401) {
          this.authService.logout?.();
          this.router.navigate(['/login']);
          return;
        }
        if (err.status === 400) {
          this.playerError.set(err.error?.message || 'Saisie invalide pour vos statistiques.');
          return;
        }
        if (err.status === 403) {
          this.playerData.set(null);
          this.playerError.set('Accès interdit : vous n\'êtes pas autorisé à consulter cette saison.');
          return;
        }
        if (err.status === 404) {
          this.playerData.set(null);
          this.playerError.set('Saison introuvable.');
          return;
        }
        if (err.status === 0) {
          this.playerError.set('Erreur réseau : serveur injoignable.');
          return;
        }
        this.playerError.set('Erreur serveur : impossible de récupérer vos statistiques.');
      }
    }));
  }
}
