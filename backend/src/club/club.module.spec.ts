import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { ClubModule } from './club.module.js';
import { ClubController } from './club.controller.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';

// Load the real module/guard graph. Only the database is replaced; unlike the
// controller tests, the guard is not overridden, so missing imports fail here.
@Global()
@Module({providers:[{provide:DataSource,useValue:{options:{type:'postgres'},entityMetadatas:[],getRepository:()=>({})}}],exports:[DataSource]})
class TestDatabaseModule {}

describe('ClubModule dependency wiring',()=>{
  beforeEach(()=>vi.stubEnv('JWT_SECRET','test-secret-'.repeat(5)));
  afterEach(()=>vi.unstubAllEnvs());
  it('constructs its controller and authentication guard without a database connection',async()=>{
    const module=await Test.createTestingModule({imports:[
      ConfigModule.forRoot({isGlobal:true,ignoreEnvFile:true,load:[()=>({JWT_SECRET:'test-secret-'.repeat(5)})]}),
      TestDatabaseModule,ClubModule,
    ]}).compile();
    try {
      expect(module.get(ClubController)).toBeDefined();
      expect(module.get(JwtAuthGuard)).toBeDefined();
    } finally {await module.close();}
  });
});
