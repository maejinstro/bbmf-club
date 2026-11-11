import { NestFactory, Reflector } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { ValidationPipe, ClassSerializerInterceptor } from '@nestjs/common';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { rejectForeignWrites } from './config/runtime.js';

import type { NestExpressApplication } from '@nestjs/platform-express';
import { mountFrontend } from './config/hosting.js';

process.env.TZ = 'Europe/Brussels';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const hosted = process.env.SERVE_FRONTEND === 'true';
  const apiPrefix = hosted ? '/api/v1' : '';
  if (hosted) app.setGlobalPrefix('api/v1');
  const proxyHops = process.env.NODE_ENV === 'production'
    ? Number(process.env.TRUST_PROXY_HOPS ?? 0)
    : 0;
  if (Number.isInteger(proxyHops) && proxyHops >= 0) {
    app.getHttpAdapter().getInstance().set('trust proxy', proxyHops);
  }

  app.use(helmet({
    strictTransportSecurity: process.env.NODE_ENV === 'production',
    contentSecurityPolicy: { directives: { 'upgrade-insecure-requests': process.env.NODE_ENV === 'production' ? [] : null } },
  }));
  // Activation de CORS pour autoriser le frontend Angular
  const origins=(process.env.CORS_ORIGINS || 'http://localhost:4200').split(',').map(origin => origin.trim());
  app.use(rejectForeignWrites(origins));
  app.enableCors({
    origin: origins,
    methods: 'GET,HEAD,PUT,PATCH,POST,OPTIONS',
    credentials: true,
  });

  app.use(`${apiPrefix}/auth/login`, rateLimit({
    windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: 'draft-8', legacyHeaders: false,
    skipSuccessfulRequests: true,
    message: { statusCode: 429, message: 'Trop de tentatives. Réessayez dans 15 minutes.' },
  }));

  app.use(`${apiPrefix}/auth/forgot-password`, rateLimit({
    windowMs: 15 * 60 * 1000, limit: 5, standardHeaders: 'draft-8', legacyHeaders: false,
    message: { statusCode: 429, message: 'Trop de demandes. Réessayez dans 15 minutes.' },
  }));
  app.use(`${apiPrefix}/auth/password-link-status`, rateLimit({
    windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: 'draft-8', legacyHeaders: false,
    message: { statusCode: 429, message: 'Trop de tentatives. Réessayez dans 15 minutes.' },
  }));
  app.use(`${apiPrefix}/auth/reset-password`, rateLimit({
    windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: 'draft-8', legacyHeaders: false,
    message: { statusCode: 429, message: 'Trop de tentatives. Réessayez dans 15 minutes.' },
  }));

  app.useGlobalPipes(
    new ValidationPipe(
      {
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true
      }
    ),
  );

  app.useGlobalInterceptors(
    new ClassSerializerInterceptor(app.get(Reflector)),
  );

  // Configuration de Swagger
  const config = new DocumentBuilder()
    .setTitle('API Club Web App')
    .setDescription("Documentation de l'API pour le backend du club")
    .setVersion('1.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        name: 'JWT',
        description: 'Entrer le token JWT',
        in: 'header',
      },
      'JWT-auth',
    )
    .build();

  if(process.env.NODE_ENV !== 'production') {
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api', app, document);
  }
  app.enableShutdownHooks();

  if (hosted) await mountFrontend(app);

  await app.listen(Number(process.env.PORT) || 3000, process.env.HOST || '127.0.0.1');
}
await bootstrap();
