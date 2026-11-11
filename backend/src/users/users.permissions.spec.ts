import { UsersController } from './users.controller.js';
import { ForbiddenException } from '@nestjs/common';

describe('Member profile permissions',()=>{
  it.each(['admin','coach','staff','coach_player','player'])('allows %s to update their own optional profile',async role=>{
    const service:any={findOne:vi.fn().mockResolvedValue({idUser:5,role}),update:vi.fn().mockResolvedValue({})};
    const controller=new UsersController(service);
    await controller.update(5,{firstName:'Test'},{user:{idUser:5,role}} as any);
    expect(service.update).toHaveBeenCalledWith(5,{firstName:'Test'});
  });
  it('does not allow a player to edit another player',async()=>{
    const controller=new UsersController({findOne:async()=>({idUser:6,role:'player'})} as any);
    await expect(controller.update(6,{firstName:'Test'},{user:{idUser:5,role:'player'}} as any)).rejects.toBeInstanceOf(ForbiddenException);
  });
  it('does not allow staff to edit an administrator',async()=>{
    const controller=new UsersController({findOne:async()=>({idUser:6,role:'admin'})} as any);
    await expect(controller.update(6,{firstName:'Test'},{user:{idUser:5,role:'staff'}} as any)).rejects.toBeInstanceOf(ForbiddenException);
  });
  it('does not allow staff to change their administrative fields',async()=>{
    const controller=new UsersController({findOne:async()=>({idUser:5,role:'staff'})} as any);
    await expect(controller.update(5,{email:'other@example.test'},{user:{idUser:5,role:'staff'}} as any)).rejects.toBeInstanceOf(ForbiddenException);
  });
});
