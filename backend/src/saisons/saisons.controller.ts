import { Controller, Get, Post, Patch, Body, Param, UseGuards, Req, ParseIntPipe } from '@nestjs/common';
import type { Request } from 'express';
import { SaisonsService } from './saisons.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { CreateSaisonDto } from './dto/create-saison.dto.js';
import { UpdateSaisonDto } from './dto/update-saison.dto.js';

@UseGuards(JwtAuthGuard)
@Controller('saisons')
export class SaisonsController {
  constructor(private readonly saisonsService: SaisonsService) {}

  @Post()
  async create(
    @Body() createSaisonDto: CreateSaisonDto,
    @Req() req: Request,
  ) {
    const userRole = req.user?.['role'] as string | undefined;
    return await this.saisonsService.create(createSaisonDto, userRole);
  }

  @Get()
  async findAll(@Req() req: Request) {
    const userRole = req.user?.['role'] as string | undefined;
    return await this.saisonsService.findAllSaisons(userRole);
  }

  @Get(':id')
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: Request,
  ) {
    const userRole = req.user?.['role'] as string | undefined;
    return await this.saisonsService.verifySeasonAccess(id, userRole);
  }

  @Patch(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateSaisonDto: UpdateSaisonDto,
    @Req() req: Request,
  ) {
    const userRole = req.user?.['role'] as string | undefined;
    return await this.saisonsService.update(id, updateSaisonDto, userRole);
  }
}