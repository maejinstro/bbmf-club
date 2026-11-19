import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Saisons } from '../entities/Saisons.js';
import { SaisonsService } from './saisons.service.js';
import { ForbiddenException } from '@nestjs/common';

describe('SaisonsService', () => {
  let service: SaisonsService;
  const save = vi.fn();
  const findOne = vi.fn();
  const manager = {
    query: vi.fn(),
    update: vi.fn(),
    create: vi.fn((_entity, values) => values),
    save,
    findOne,
  };
  const repository = {
    findOne,
    manager: { transaction: vi.fn(callback => callback(manager)) },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SaisonsService,
        { provide: getRepositoryToken(Saisons), useValue: repository },
      ],
    }).compile();

    service = module.get<SaisonsService>(SaisonsService);
  });

  afterEach(() => vi.clearAllMocks());

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it.each(['admin', 'coach', 'staff', 'coach_player'])(
    'allows %s to create and update a season', async role => {
      save.mockImplementation(async (_entity, season) => season);
      findOne.mockResolvedValue({ idSaison: 2, year: '2026-2027', isCurrent: false });

      await expect(service.create({ year: '2027-2028', isCurrent: false }, role)).resolves.toMatchObject({ year: '2027-2028' });
      await expect(service.update(2, { year: '2027-2028' }, role)).resolves.toMatchObject({ year: '2027-2028' });
      expect(manager.query).toHaveBeenCalledTimes(2);
    },
  );

  it.each(['player', undefined, 'unknown'])(
    'refuses season changes for %s', async role => {
      await expect(service.create({ year: '2027-2028' }, role)).rejects.toBeInstanceOf(ForbiddenException);
      await expect(service.update(2, { year: '2027-2028' }, role)).rejects.toBeInstanceOf(ForbiddenException);
      expect(repository.manager.transaction).not.toHaveBeenCalled();
    },
  );
});
