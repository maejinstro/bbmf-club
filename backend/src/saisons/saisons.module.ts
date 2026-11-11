import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Saisons } from '../entities/Saisons.js';
import { SaisonsService } from './saisons.service.js';
import { SaisonsController } from './saisons.controller.js';
import { UsersModule } from '../users/users.module.js';

@Module({
  imports: [TypeOrmModule.forFeature([Saisons]), UsersModule],
  controllers: [SaisonsController],
  providers: [SaisonsService],
  exports: [SaisonsService, TypeOrmModule],
})
export class SaisonsModule {}