import { Controller, Get, UseGuards } from '@nestjs/common';
import { StadiumService } from './stadium.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';

@UseGuards(JwtAuthGuard)
@Controller('stadiums')
export class StadiumController {
  constructor(private readonly stadiumService: StadiumService) {}

  @Get()
  async findAll() {
    return await this.stadiumService.findAll();
  }
}