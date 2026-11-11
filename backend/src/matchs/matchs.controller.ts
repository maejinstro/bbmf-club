import { Controller, Get, Post, Patch, Body, Param, UseGuards, Query, Req, ParseIntPipe, ForbiddenException } from '@nestjs/common';
import { MatchsService } from './matchs.service.js';
import { SaisonsService } from '../saisons/saisons.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { CreateMatchDto } from './dto/create-match.dto.js';
import { UpdateMatchDto } from './dto/update-match.dto.js';
import type { Request } from 'express';

@UseGuards(JwtAuthGuard)
@Controller('matchs')
export class MatchsController {
  constructor(
    private readonly matchsService: MatchsService,
    private readonly saisonsService: SaisonsService,
  ) {}

  @Get()
  async findAll(
    @Query('seasonId') seasonIdStr: string,
    @Req() req: Request,
    @Query('status') status?: string,
  ) {
    const userRole = req.user?.['role'] as string | undefined;

    const season = await this.saisonsService.verifySeasonAccess(Number(seasonIdStr), userRole);

    return await this.matchsService.findAll(season.idSaison, status);
  }

  @Post()
  async create(
    @Body() createMatchDto: CreateMatchDto,
    @Req() req: Request,
  ) {
    const userRole = req.user?.['role'] as string | undefined;

    if (!userRole) {
      throw new ForbiddenException("Rôle utilisateur non spécifié.");
    }

    return await this.matchsService.create(createMatchDto, userRole);
  }

  @Get(':id')
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: Request,
  ) {
    const userRole = req.user?.['role'] as string | undefined;

    if (!userRole) {
      throw new ForbiddenException("Rôle utilisateur non spécifié.");
    }

    return await this.matchsService.findOne(id, userRole);
  }

  @Patch(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateMatchDto: UpdateMatchDto,
    @Req() req: Request,
  ) {
    const userRole = req.user?.['role'] as string | undefined;

    if (!userRole) {
      throw new ForbiddenException("Rôle utilisateur non spécifié.");
    }
    
    return await this.matchsService.update(id, updateMatchDto, userRole);
  }
}