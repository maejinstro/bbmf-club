import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { ForbiddenException, BadRequestException } from '@nestjs/common';
import { ClubController } from './club.controller.js';
import { SaisonsService } from '../saisons/saisons.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { Request } from 'express';

describe('Club permissions and validation',()=>{
  let controller:ClubController;
  let db:any;
  const req=(role:string,idUser=5)=>({user:{role,idUser}} as Request);
  beforeEach(async()=>{
    db={query:vi.fn().mockResolvedValue([]),transaction:vi.fn()};
    const module=await Test.createTestingModule({controllers:[ClubController],providers:[{provide:DataSource,useValue:db},{provide:SaisonsService,useValue:{verifySeasonAccess:vi.fn().mockResolvedValue({idSaison:1})}}]}).overrideGuard(JwtAuthGuard).useValue({canActivate:()=>true}).compile();
    controller=module.get(ClubController);
  });
  it('limits the player financial view to their identity',async()=>{
    await controller.administration('1',req('player',9));
    expect(db.query.mock.calls[0][1]).toEqual([1,9]);
  });
  it('also hides other members finances from staff',async()=>{
    await controller.administration('1',req('coach',2));
    expect(db.query.mock.calls[0][1]).toEqual([1,2]);
  });
  it('allows the administrator to list all members',async()=>{
    await controller.administration('1',req('admin'));
    expect(db.query.mock.calls[0][1]).toEqual([1,null]);
  });
  it.each(['player','coach','staff','coach_player'])('rejects %s payment writes',async role=>{
    await expect(controller.membership({userId:5,seasonId:1,amount:150,status:'paid',paymentDate:'2026-09-01'},req(role))).rejects.toBeInstanceOf(ForbiddenException);
    expect(db.query).not.toHaveBeenCalled();
  });
  it('rejects player training creation',async()=>{
    await expect(controller.createTraining({name:'Séance',date:'2026-12-01T19:00:00',seasonId:1,status:'scheduled'},req('player'))).rejects.toBeInstanceOf(ForbiddenException);
  });
  it('rejects calendar rollover dates',async()=>{
    await expect(controller.createTraining({name:'Séance',date:'2026-02-30T19:00:00',seasonId:1,status:'scheduled'},req('coach'))).rejects.toBeInstanceOf(BadRequestException);
  });
  it('rejects a player recording another attendance',async()=>{
    await expect(controller.saveAttendance(1,6,{status:'available'},req('player',5))).rejects.toBeInstanceOf(ForbiddenException);
  });
  it('rejects a player certifying their own physical presence',async()=>{
    await expect(controller.saveAttendance(1,5,{status:'present'},req('player',5))).rejects.toBeInstanceOf(ForbiddenException);
  });
  it('rejects oversized identifiers before querying PostgreSQL',async()=>{
    await expect(controller.attendance(2147483648,req('player'))).rejects.toBeInstanceOf(BadRequestException);
    expect(db.query).not.toHaveBeenCalled();
  });
});
