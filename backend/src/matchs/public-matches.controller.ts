import { Controller, Get } from '@nestjs/common';
import { MatchsService } from './matchs.service.js';

@Controller('public/matches')
export class PublicMatchesController {
  constructor(private readonly matchsService: MatchsService) {}

  @Get()
  findAll() {
    return this.matchsService.findPublicMatches();
  }
}
