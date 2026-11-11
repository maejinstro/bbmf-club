import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { SaisonsModule } from '../saisons/saisons.module.js';
import { UsersModule } from '../users/users.module.js';
import { ClubController } from './club.controller.js';

@Module({ imports: [AuthModule, UsersModule, SaisonsModule], controllers: [ClubController] })
export class ClubModule {}
