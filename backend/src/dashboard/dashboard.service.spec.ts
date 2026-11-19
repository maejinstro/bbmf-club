import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Matchs } from '../entities/Matchs.js';
import { MatchSheets } from '../entities/MatchSheets.js';
import { DashboardService } from './dashboard.service.js';

describe('DashbordService', () => {
  let service: DashboardService;
  const getMany = vi.fn();

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DashboardService,
        { provide: getRepositoryToken(Matchs), useValue: {
          createQueryBuilder: () => ({
            leftJoinAndSelect() { return this; },
            where() { return this; },
            orderBy() { return this; },
            getMany,
          }),
        } },
        { provide: getRepositoryToken(MatchSheets), useValue: {} },
      ],
    }).compile();

    service = module.get<DashboardService>(DashboardService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('counts cup results separately from league totals and preserves legacy matches', async () => {
    const match = { dateM: new Date('2026-11-16'), matchStatus: 'played' };
    getMany.mockResolvedValue([
      { ...match, idMatch: 1, scoreClub: 3, scoreOpp: 2 },
      { ...match, idMatch: 2, competition: 'cup', scoreClub: 7, scoreOpp: 9 },
      { ...match, idMatch: 3, competition: 'cup', matchStatus: 'scheduled', scoreClub: null, scoreOpp: null },
    ]);
    expect(await service.getTeamStats(1)).toMatchObject({
      matchesPlayed: 1, cupMatchesPlayed: 1, wins: 1, losses: 0,
      points: 3, goalsFor: 3, goalsAgainst: 2,
      lastMatches: [{ id: 1 }, { id: 2 }],
    });
  });
});
