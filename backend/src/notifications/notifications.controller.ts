import { Body, Controller, Get, Post, Put, Query, Req, UseGuards } from '@nestjs/common';
import { IsBoolean, IsIn, IsString, MaxLength, MinLength } from 'class-validator';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { NotificationsService } from './notifications.service.js';

export class PushSettingsDto {
  @IsBoolean() enabled: boolean;
  @IsBoolean() changes: boolean;
  @IsBoolean() reminders: boolean;
}
export class PushDeviceDto {
  @IsIn(['android','ios']) platform: 'android'|'ios';
  @IsString() @MinLength(20) @MaxLength(4096) token: string;
}
@Controller('notifications')
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}
  @Get('settings') settings(@Req() req:Request,@Query('platform') platform='web') { return this.notifications.settings(req.user!.idUser,platform); }
  @Put('settings') setSettings(@Req() req:Request,@Body() dto:PushSettingsDto) { return this.notifications.setSettings(req.user!.idUser,dto); }
  @Post('devices') register(@Req() req:Request,@Body() dto:PushDeviceDto) {
    return this.notifications.register(req.user!.idUser,req.user!.sessionId!,dto.platform,dto.token);
  }
  @Post('devices/disable') unregister(@Req() req:Request) { return this.notifications.unregister(req.user!.idUser,req.user!.sessionId!); }
}
