import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MatchsService } from './matchs.service.js';
import { MatchsController } from './matchs.controller.js';
import { PublicMatchesController } from './public-matches.controller.js';
import { Matchs } from '../entities/Matchs.js';
import { Opponents } from '../entities/Opponents.js';
import { Stadium } from '../entities/Stadium.js';
import { AuthModule } from '../auth/auth.module.js';
import { UsersModule } from '../users/users.module.js';
import { SaisonsModule } from '../saisons/saisons.module.js';

@Module({
  imports: [
    TypeOrmModule.forFeature(
      [
        Matchs, 
        Opponents, 
        Stadium
      ]
    ), 
    AuthModule, 
    UsersModule, 
    SaisonsModule
  ],
  controllers: [MatchsController, PublicMatchesController],
  providers: [MatchsService],
  exports: [MatchsService],
})
export class MatchsModule {}
