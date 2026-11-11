import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface OpponentModel {
  idOpp: number;
  name: string;
}

@Injectable({ providedIn: 'root' })
export class OpponentsService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/opponents`;

  getOpponents(): Observable<OpponentModel[]> {
    return this.http.get<OpponentModel[]>(this.apiUrl);
  }
}