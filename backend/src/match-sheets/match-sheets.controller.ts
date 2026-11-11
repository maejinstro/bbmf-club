import { Controller, Get, Put, Body, Param, ParseIntPipe, Req, UseGuards, UnauthorizedException,} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { MatchSheetsService } from './match-sheets.service.js';
import { UpdateMyAvailabilityDto } from './dto/update-my-availability.dto.js';
import type { Request } from 'express';
import type { AuthenticatedUser } from '../auth/types.js';
import { UpdatePlayerAvailabilityDto } from './dto/update-player-availability.dto.js';
import { UpdatePlayerStatisticsDto } from './dto/update-player-statistics.dto.js';

@UseGuards(JwtAuthGuard)
@Controller('match-sheets')
export class MatchSheetsController {
  constructor(private readonly matchSheetsService: MatchSheetsService) {}

  @Get('match/:matchId')
  async findByMatch(
    @Param('matchId', ParseIntPipe) matchId: number,
    @Req() req: Request,
  ) {
    const user = req.user as AuthenticatedUser | undefined;
    if (!user) {
      throw new UnauthorizedException('Utilisateur non authentifié.');
    }

    const { idUser, role } = user;

    return await this.matchSheetsService.findByMatch(matchId, idUser, role);
  }

  @Put('match/:matchId/my-availability')
  async updateMyAvailability(
    @Param('matchId', ParseIntPipe) matchId: number,
    @Body() dto: UpdateMyAvailabilityDto,
    @Req() req: Request,
  ) {
    const user = req.user as AuthenticatedUser | undefined;
    if (!user) {
      throw new UnauthorizedException('Utilisateur non authentifié.');
    }

    const { idUser, role } = user;

    return await this.matchSheetsService.updateMyAvailability(
      matchId,
      dto,
      idUser,
      role,
    );
  }

  @Put('match/:matchId/players/:playerId/availability')
  async updatePlayerAvailability(
    @Param('matchId', ParseIntPipe) matchId: number,
    @Param('playerId', ParseIntPipe) playerId: number,
    @Body() dto: UpdatePlayerAvailabilityDto,
    @Req() req: Request,
  ) {
    if (!req.user) throw new UnauthorizedException('Utilisateur non authentifié.');
    return this.matchSheetsService.updatePlayerAvailability(matchId, playerId, dto, req.user.role, req.user.idUser);
  }

  @Put('match/:matchId/players/:playerId/statistics')
  async updatePlayerStatistics(
    @Param('matchId', ParseIntPipe) matchId: number,
    @Param('playerId', ParseIntPipe) playerId: number,
    @Body() dto: UpdatePlayerStatisticsDto,
    @Req() req: Request,
  ) {
    if (!req.user) throw new UnauthorizedException('Utilisateur non authentifié.');
    return this.matchSheetsService.updatePlayerStatistics(matchId, playerId, dto, req.user.role);
  }
}
