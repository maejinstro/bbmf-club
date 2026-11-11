import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Opponents } from '../entities/Opponents.js';
import { OpponentsService } from './opponents.service.js';
import { OpponentsController } from './opponents.controller.js';
import { UsersModule } from '../users/users.module.js';

@Module({
  imports: [TypeOrmModule.forFeature([Opponents]), UsersModule],
  controllers: [OpponentsController],
  providers: [OpponentsService],
  exports: [OpponentsService, TypeOrmModule],
})
export class OpponentsModule {}