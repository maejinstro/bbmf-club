import { Controller, Get, Query, UseGuards, Req, UnauthorizedException } from '@nestjs/common';
import { DashboardService } from './dashboard.service.js';
import { SaisonsService } from '../saisons/saisons.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { Request } from 'express';

@UseGuards(JwtAuthGuard)
@Controller('dashboard')
export class DashboardController {
  constructor(
    private readonly dashboardService: DashboardService,
    private readonly saisonsService: SaisonsService,
  ) {}

  @Get('team')
  async getTeamStats(@Query('seasonId') seasonIdRaw: string, @Req() req: Request) {
    const userRole = req.user?.role;
    const season = await this.saisonsService.verifySeasonAccess(seasonIdRaw, userRole);
    return this.dashboardService.getTeamStats(season.idSaison);
  }

  @Get('me')
  async getMyStats(@Query('seasonId') seasonIdRaw: string, @Req() req: Request) {
    const userRole = req.user?.role;
    const season = await this.saisonsService.verifySeasonAccess(seasonIdRaw, userRole);

    // l'identifiant provient de l'utilisateur authentifié.
    const userId = req.user?.idUser;

    if (!userId || typeof userId !== 'number' || !Number.isSafeInteger(userId) || userId <= 0) {
      throw new UnauthorizedException("Identifiant utilisateur invalide dans le token d'authentification.");
    }

    return this.dashboardService.getPlayerStats(userId, season.idSaison);
  }
}