import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { MatchModel, PublicMatchModel, CreateMatchPayload, UpdateMatchPayload } from '../../features/models/match/match.model';

@Injectable({
  providedIn: 'root'
})
export class MatchsService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/matchs`;

  getPublicMatches(): Observable<PublicMatchModel[]> {
    return this.http.get<PublicMatchModel[]>(`${environment.apiUrl}/public/matches`);
  }

  getMatchs(seasonId: number, status?: string): Observable<MatchModel[]> {
    let params = new HttpParams().set('seasonId', seasonId.toString());
    if (status && status.trim() !== '') {
      params = params.set('status', status);
    }
    return this.http.get<MatchModel[]>(this.apiUrl, { params });
  }

  getMatchDetail(id: number): Observable<MatchModel> {
    return this.http.get<MatchModel>(`${this.apiUrl}/${id}`);
  }

  createMatch(payload: CreateMatchPayload): Observable<MatchModel> {
    return this.http.post<MatchModel>(this.apiUrl, payload);
  }

  updateMatch(id: number, payload: UpdateMatchPayload): Observable<MatchModel> {
    return this.http.patch<MatchModel>(`${this.apiUrl}/${id}`, payload);
  }
}
