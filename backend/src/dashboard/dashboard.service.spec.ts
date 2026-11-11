import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Matchs } from '../entities/Matchs.js';
import { MatchSheets } from '../entities/MatchSheets.js';
import { DashboardService } from './dashboard.service.js';

describe('DashbordService', () => {
  let service: DashboardService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DashboardService,
        { provide: getRepositoryToken(Matchs), useValue: {} },
        { provide: getRepositoryToken(MatchSheets), useValue: {} },
      ],
    }).compile();

    service = module.get<DashboardService>(DashboardService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
