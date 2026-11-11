import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { mountFrontend } from './hosting.js';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

@Module({})
class HostingTestModule {}

it('serves Angular routes and assets while keeping API and missing assets as 404', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'club-hosting-'));
  writeFileSync(join(directory, 'index.html'), '<html>club-test</html>');
  writeFileSync(join(directory, 'config.js'), 'window.test=true;');
  const app = await NestFactory.create<NestExpressApplication>(HostingTestModule, { logger: false });
  try {
    app.setGlobalPrefix('api/v1');
    await mountFrontend(app, directory);
    await app.init();
    await request(app.getHttpServer()).get('/dashboard').set('Accept', 'text/html').expect(200).expect(/club-test/);
    await request(app.getHttpServer()).get('/reset-password?token=test').expect(200).expect(/club-test/);
    await request(app.getHttpServer()).get('/config.js').expect(200).expect(/window.test/);
    await request(app.getHttpServer()).get('/api/v1/missing').set('Accept', 'text/html').expect(404);
    await request(app.getHttpServer()).get('/missing.js').expect(404);
  } finally { await app.close(); rmSync(directory, { recursive: true }); }
});
