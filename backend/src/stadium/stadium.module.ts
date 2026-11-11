import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Stadium } from '../entities/Stadium.js';
import { StadiumService } from './stadium.service.js';
import { StadiumController } from './stadium.controller.js';
import { UsersModule } from '../users/users.module.js';

@Module({
  imports: [TypeOrmModule.forFeature([Stadium]), UsersModule],
  controllers: [StadiumController],
  providers: [StadiumService],
  exports: [StadiumService, TypeOrmModule],
})
export class StadiumModule {}