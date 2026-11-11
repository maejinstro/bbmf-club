import { Controller, Get, UseGuards } from '@nestjs/common';
import { OpponentsService } from './opponents.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';

@UseGuards(JwtAuthGuard)
@Controller('opponents')
export class OpponentsController {
  constructor(private readonly opponentsService: OpponentsService) {}

  @Get()
  async findAll() {
    return await this.opponentsService.findAll();
  }
}