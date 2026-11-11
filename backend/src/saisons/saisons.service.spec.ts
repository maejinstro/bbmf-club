import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Saisons } from '../entities/Saisons.js';
import { SaisonsService } from './saisons.service.js';

describe('SaisonsService', () => {
  let service: SaisonsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SaisonsService,
        { provide: getRepositoryToken(Saisons), useValue: {} },
      ],
    }).compile();

    service = module.get<SaisonsService>(SaisonsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
