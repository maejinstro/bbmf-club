import { AuthService } from './auth.service.js';
import { createHash } from 'node:crypto';

describe('Auth session rotation',()=>{
  const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
  function setup(){
    const row:any={idSession:17,userId:5,tokenHash:hash('old-refresh'),expiresAt:new Date(Date.now()+60000),revokedAt:null};
    const manager:any={findOne:vi.fn(async(_entity:any,query:any)=>query.where.tokenHash===row.tokenHash?row:null),save:vi.fn(async(value:any)=>value)};
    const repo:any={manager:{transaction:async(fn:any)=>fn(manager)}};
    const users:any={findById:vi.fn().mockResolvedValue({idUser:5,username:'demo',role:'player',mustChangePassword:false,passwordChangedAt:null})};
    const jwt:any={signAsync:vi.fn().mockResolvedValue('signed-access')};
    return {row,manager,users,jwt,auth:new AuthService(users,jwt,repo,{} as any,{} as any)};
  }
  it('rotates the refresh secret while keeping a stable session for other tabs',async()=>{
    const {auth,row,jwt}=setup();const result=await auth.refresh('old-refresh');
    expect(result.refreshToken).not.toBe('old-refresh');expect(row.tokenHash).toBe(hash(result.refreshToken));
    expect(row.revokedAt).toBeNull();expect(jwt.signAsync).toHaveBeenCalledWith(expect.objectContaining({sid:17,pwdv:0}));
  });
  it('rejects reuse of the previous refresh token',async()=>{
    const {auth}=setup();await auth.refresh('old-refresh');
    await expect(auth.refresh('old-refresh')).rejects.toThrow('révoquée');
  });
  it('does not issue tokens for revoked sessions',async()=>{
    const {auth,row,jwt}=setup();row.revokedAt=new Date();
    await expect(auth.refresh('old-refresh')).rejects.toThrow();expect(jwt.signAsync).not.toHaveBeenCalled();
  });
  it('does not issue tokens for expired sessions',async()=>{
    const {auth,row}=setup();row.expiresAt=new Date(0);await expect(auth.refresh('old-refresh')).rejects.toThrow();
  });
});
