import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import type { PlayerProfile } from '../../features/models/user/user.model';
import type { UpdatePlayerDto } from '../../features/models/user/user.model';

@Injectable({
  providedIn: 'root'
})
export class JoueursService {
  private apiUrl = `${environment.apiUrl}/users`;

  constructor(private http: HttpClient) {}

  /**
   * Récupère la liste des joueurs (filtre côté client si le rôle admin renvoie l'ensemble des utilisateurs)
   */
  getPlayers(): Observable<PlayerProfile[]> {
    return this.http.get<PlayerProfile[]>(this.apiUrl).pipe(
      map((users) => users.filter((user) => ['player','coach_player'].includes(user.role)))
    );
  }

  /**
   * Consulte la fiche individuelle d'un joueur par son identifiant
   */
  getPlayerById(id: number): Observable<PlayerProfile> {
    return this.http.get<PlayerProfile>(`${this.apiUrl}/${id}`);
  }

  /**
   * Modifie les informations autorisées d'un joueur via PATCH
   */
  updatePlayer(id: number, data: UpdatePlayerDto): Observable<PlayerProfile> {
    return this.http.patch<PlayerProfile>(`${this.apiUrl}/${id}`, data);
  }
}
