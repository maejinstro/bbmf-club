import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { AvailabilityStatus, MatchSheet, PlayerStatistics } from '../../features/models/match/match-sheet.model';

@Injectable({ providedIn: 'root' })
export class MatchSheetsService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/match-sheets/match`;

  get(matchId: number) {
    return this.http.get<MatchSheet>(`${this.url}/${matchId}`);
  }

  updateAvailability(matchId: number, playerId: number, status: Exclude<AvailabilityStatus, 'pending'>, management: boolean, comment?: string) {
    const route = management ? `players/${playerId}/availability` : 'my-availability';
    return this.http.put(`${this.url}/${matchId}/${route}`, comment === undefined ? { status } : { status, comment });
  }

  updateStatistics(matchId: number, playerId: number, statistics: PlayerStatistics) {
    return this.http.put(`${this.url}/${matchId}/players/${playerId}/statistics`, statistics);
  }
}
