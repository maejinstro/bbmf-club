import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { MatchsService } from '../../core/services/matchs.service';
import { OpponentsService } from '../../core/services/opponents.service';
import { SaisonsService } from '../../core/services/saisons.service';
import { StadiumsService } from '../../core/services/stadiums.service';
import { MatchsComponent } from './matchs.component';

describe('Sélection de saison sur Matchs', () => {
  async function start(role: string) {
    const requestedSeason = of(convertToParamMap({ seasonId: '1' }));
    const getMatchs = vi.fn(() => of([]));
    const navigate = vi.fn();
    TestBed.configureTestingModule({
      imports: [MatchsComponent],
      providers: [
        { provide: ActivatedRoute, useValue: { queryParamMap: requestedSeason } },
        { provide: Router, useValue: { navigate } },
        { provide: AuthService, useValue: { currentUser: () => ({ role }) } },
        { provide: MatchsService, useValue: { getMatchs } },
        { provide: SaisonsService, useValue: { getSaisons: () => of([
          { idSaison: 1, nomSaison: '2025-2026', isCurrent: false },
          { idSaison: 2, nomSaison: '2026-2027', isCurrent: true },
        ]) } },
        { provide: OpponentsService, useValue: { getOpponents: () => of([]) } },
        { provide: StadiumsService, useValue: { getStadiums: () => of([]) } },
      ],
    });
    const fixture = TestBed.createComponent(MatchsComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
    return {
      season: page.querySelector<HTMLSelectElement>('#matchSeason')!,
      status: page.querySelector<HTMLSelectElement>('#matchStatus')!,
      getMatchs,
      navigate,
    };
  }

  it('garde le joueur sur la saison courante et laisse le filtre de statut actif', async () => {
    const { season, status, getMatchs, navigate } = await start('player');
    expect(season.disabled).toBe(true);
    expect(getMatchs).toHaveBeenLastCalledWith(2, '');
    season.value = '1';
    season.dispatchEvent(new Event('change'));
    expect(navigate).not.toHaveBeenCalled();

    expect(status.disabled).toBe(false);
    status.value = 'played';
    status.dispatchEvent(new Event('change'));
    expect(getMatchs).toHaveBeenLastCalledWith(2, 'played');
  });

  it('conserve la saison demandée et le sélecteur pour l’encadrement', async () => {
    const { season, getMatchs, navigate } = await start('coach');
    expect(season.disabled).toBe(false);
    expect(getMatchs).toHaveBeenLastCalledWith(1, '');
    season.value = '2';
    season.dispatchEvent(new Event('change'));
    expect(navigate).toHaveBeenCalledWith([], expect.objectContaining({
      queryParams: { seasonId: 2 },
    }));
  });
});
