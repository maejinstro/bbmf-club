import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { UsersModule } from '../users/users.module.js';
import { JwtModule } from '@nestjs/jwt';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { JwtStrategy } from './jwt.strategy.js';
import { ConfigService } from '@nestjs/config';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthRefreshSession } from '../entities/AuthRefreshSession.js';
import { PasswordResetRequest } from '../entities/PasswordResetRequest.js';
import { MailerService } from './mailer.service.js';

@Module({
  imports: [ 
    UsersModule, 
    TypeOrmModule.forFeature([AuthRefreshSession, PasswordResetRequest]),
    PassportModule,
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_SECRET'),
        signOptions: { expiresIn: '1h' },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    MailerService,
    JwtStrategy, 
    JwtAuthGuard],
  exports: [JwtAuthGuard],
})
export class AuthModule {}
