import { Module } from '@nestjs/common';
import { ClubModule } from './club/club.module.js';
import { databaseConnection, validateRuntime } from './config/runtime.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './auth/auth.module.js';
import { UsersModule } from './users/users.module.js';
import { OpponentsModule } from './opponents/opponents.module.js';
import { StadiumModule } from './stadium/stadium.module.js';
import { ConfigModule } from '@nestjs/config';

import { Affiliations } from './entities/Affiliations.js';
import { Mainclub } from './entities/Mainclub.js';
import { Matchs } from './entities/Matchs.js';
import { MatchSheets } from './entities/MatchSheets.js';
import { Membership } from './entities/Membership.js';
import { Opponents } from './entities/Opponents.js';
import { Saisons } from './entities/Saisons.js';
import { Stadium } from './entities/Stadium.js';
import { Standing } from './entities/Standing.js';
import { TrainingAttendance } from './entities/TrainingAttendance.js';
import { Trainings } from './entities/Trainings.js';
import { Users } from './entities/Users.js';
import { AuthRefreshSession } from './entities/AuthRefreshSession.js';
import { PasswordResetRequest } from './entities/PasswordResetRequest.js';
import { MatchsModule } from './matchs/matchs.module.js';
import { DashboardModule } from './dashboard/dashboard.module.js';
import { SaisonsModule } from './saisons/saisons.module.js';
import { MatchSheetsModule } from './match-sheets/match-sheets.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateRuntime,
    }),
    TypeOrmModule.forRoot({
      type: 'postgres',
      ...databaseConnection(process.env),
      synchronize: false,
      entities: [
        Affiliations,
        Mainclub,
        Matchs,
        MatchSheets,
        Membership,
        Opponents,
        Saisons,
        Stadium,
        Standing,
        TrainingAttendance,
        Trainings,
        Users,
        AuthRefreshSession,
        PasswordResetRequest,
      ],
    }),
    AuthModule,
    UsersModule,
    OpponentsModule,
    StadiumModule,
    MatchsModule,
    DashboardModule,
    SaisonsModule,
    MatchSheetsModule,
    ClubModule,
    NotificationsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
