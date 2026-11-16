import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { UsersModule } from '../users/users.module.js';
import { NotificationsService } from './notifications.service.js';
import { NotificationsController } from './notifications.controller.js';
import { PushSender } from './push-sender.service.js';

@Module({imports:[AuthModule,UsersModule],providers:[PushSender,NotificationsService],controllers:[NotificationsController]})
export class NotificationsModule {}
