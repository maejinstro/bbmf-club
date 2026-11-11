import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MatchSheetsService } from './match-sheets.service.js';
import { MatchSheetsController } from './match-sheets.controller.js';
import { MatchSheets } from '../entities/MatchSheets.js';
import { Matchs } from '../entities/Matchs.js';
import { Users } from '../entities/Users.js';
import { AuthModule } from '../auth/auth.module.js';
import { UsersModule } from '../users/users.module.js';
import { SaisonsModule } from '../saisons/saisons.module.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([MatchSheets, Matchs, Users]),
    AuthModule,
    UsersModule,
    SaisonsModule,
  ],
  controllers: [MatchSheetsController],
  providers: [MatchSheetsService],
})
export class MatchSheetsModule {}