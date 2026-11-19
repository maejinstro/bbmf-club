import { Component, inject, OnInit, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';

interface Saison { idSaison: number; year: string; isCurrent: boolean; }

@Component({
  selector: 'app-saisons',
  standalone: true,
  imports: [FormsModule],
  template: `
    <main class="saisons-page">
      <h1>Saisons</h1>
      <p>Gérer les saisons et choisir celle que les joueurs peuvent consulter.</p>
      @if (error()) { <p role="alert">{{ error() }}</p> }
      @if (success()) { <p role="status">{{ success() }}</p> }
      <button type="button" (click)="load()" [disabled]="busy()">Actualiser</button>
      <ul>
        @for (season of seasons(); track season.idSaison) {
          <li>
            {{ season.year }} @if (season.isCurrent) { (courante) }
            <button type="button" (click)="edit(season)" [disabled]="busy()">Renommer</button>
            @if (!season.isCurrent) { <button type="button" (click)="setCurrent(season)" [disabled]="busy()">Définir courante</button> }
          </li>
        }
      </ul>
      <form #seasonForm="ngForm" (ngSubmit)="save()">
        <label for="year">{{ selectedId === null ? 'Nouvelle saison' : 'Renommer la saison' }}</label>
        <input id="year" name="year" [(ngModel)]="year" required pattern="[0-9]{4}-[0-9]{4}" maxlength="9" placeholder="2027-2028">
        <button type="submit" [disabled]="busy() || seasonForm.invalid">Enregistrer</button>
        <button type="button" (click)="reset()" [disabled]="busy()">Annuler</button>
      </form>
    </main>
  `,
  styles: [`
    .saisons-page { max-width: 50rem; margin: 2rem auto; padding: 1rem; }
    li { margin: .75rem 0; display: flex; gap: .75rem; align-items: center; flex-wrap: wrap; }
    form { display: flex; gap: .75rem; align-items: end; flex-wrap: wrap; margin-top: 2rem; }
    label { display: block; width: 100%; }
    input { min-height: 2.5rem; }
  `]
})
export class SaisonsComponent implements OnInit {
  private readonly http = inject(HttpClient);
  readonly seasons = signal<Saison[]>([]);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly success = signal('');
  selectedId: number | null = null;
  year = '';

  ngOnInit(): void { this.load(); }
  load(): void {
    this.busy.set(true);
    this.http.get<Saison[]>(`${environment.apiUrl}/saisons`).subscribe({
      next: seasons => { this.seasons.set(seasons.sort((a, b) => b.year.localeCompare(a.year))); this.busy.set(false); },
      error: error => this.fail(error),
    });
  }
  edit(season: Saison): void { this.selectedId = season.idSaison; this.year = season.year; }
  reset(): void { this.selectedId = null; this.year = ''; }
  save(): void {
    if (this.busy()) return;
    const body = { year: this.year.trim() };
    const request = this.selectedId === null
      ? this.http.post(`${environment.apiUrl}/saisons`, body)
      : this.http.patch(`${environment.apiUrl}/saisons/${this.selectedId}`, body);
    this.busy.set(true); this.error.set('');
    request.subscribe({
      next: () => { this.busy.set(false); this.success.set('Saison enregistrée.'); this.reset(); this.load(); },
      error: error => this.fail(error),
    });
  }
  setCurrent(season: Saison): void {
    if (this.busy() || !confirm(`Définir ${season.year} comme saison courante ?`)) return;
    this.busy.set(true); this.error.set('');
    this.http.patch(`${environment.apiUrl}/saisons/${season.idSaison}`, { isCurrent: true }).subscribe({
      next: () => { this.busy.set(false); this.success.set('Saison courante mise à jour.'); this.load(); },
      error: error => this.fail(error),
    });
  }
  private fail(error: HttpErrorResponse): void {
    this.busy.set(false);
    const message = error.error?.message;
    this.error.set(Array.isArray(message) ? message.join(' ') : typeof message === 'string' ? message : 'Action impossible. Réessayez.');
  }
}
