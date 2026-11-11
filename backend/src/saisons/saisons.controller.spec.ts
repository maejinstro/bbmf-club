import { Test, TestingModule } from '@nestjs/testing';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { SaisonsController } from './saisons.controller.js';
import { SaisonsService } from './saisons.service.js';

describe('SaisonsController', () => {
  let controller: SaisonsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SaisonsController],
      providers: [{ provide: SaisonsService, useValue: {} }],
    }).overrideGuard(JwtAuthGuard).useValue({ canActivate: () => true }).compile();

    controller = module.get<SaisonsController>(SaisonsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
