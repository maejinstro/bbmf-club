import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatchsService } from '../../core/services/matchs.service';
import { PublicMatchModel } from '../models/match/match.model';
import { statusLabel } from '../../core/utils/display';

@Component({
  selector: 'app-public-matches',
  standalone: true,
  imports: [DatePipe, RouterLink],
  templateUrl: './public-matches.component.html',
  styleUrl: './public-matches.component.css',
})
export class PublicMatchesComponent {
  readonly statusLabel = statusLabel;
  private readonly matchsService = inject(MatchsService);
  readonly matches = signal<PublicMatchModel[]>([]);
  readonly loading = signal(true);
  readonly errorMessage = signal('');

  constructor() {
    this.matchsService.getPublicMatches().subscribe({
      next: (matches) => {
        this.matches.set(matches);
        this.loading.set(false);
      },
      error: () => {
        this.errorMessage.set('Le calendrier est momentanément indisponible.');
        this.loading.set(false);
      },
    });
  }
}
