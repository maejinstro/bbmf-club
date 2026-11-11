import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface StadiumModel {
  idStadium: number;
  name: string;
  town: string;
}

@Injectable({ providedIn: 'root' })
export class StadiumsService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/stadiums`;

  getStadiums(): Observable<StadiumModel[]> {
    return this.http.get<StadiumModel[]>(this.apiUrl);
  }
}