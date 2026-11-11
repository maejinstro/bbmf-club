import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { Saison } from '../../features/models/saison/saison.model';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class SaisonsService {
  private apiUrl = `${environment.apiUrl}/saisons`;

  constructor(private http: HttpClient) {}

  getSaisons(): Observable<Saison[]> {
    return this.http.get<(Omit<Saison, 'nomSaison'> & { year: string })[]>(this.apiUrl).pipe(
      map(saisons => saisons.map(saison => ({ ...saison, nomSaison: saison.year })))
    );
  }

  getSaisonById(id: number): Observable<Saison> {
    return this.http.get<Omit<Saison, 'nomSaison'> & { year: string }>(`${this.apiUrl}/${id}`).pipe(
      map(saison => ({ ...saison, nomSaison: saison.year }))
    );
  }
}