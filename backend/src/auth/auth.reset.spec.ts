import { AuthService } from './auth.service.js';
import { PasswordResetRequest } from '../entities/PasswordResetRequest.js';
import { createHash } from 'node:crypto';
describe('One-time reset links',()=>{
  function setup(){
    const row:any={userId:5,status:'link_generated',tokenHash:createHash('sha256').update('temporary-link').digest('hex'),expiresAt:new Date(Date.now()+60000)};
    const user:any={idUser:5,passwordHash:'old',mustChangePassword:true,passwordChangedAt:null};
    const builder:any={update:()=>builder,set:()=>builder,where:()=>builder,andWhere:()=>builder,execute:vi.fn(async()=>{row.status='completed';row.tokenHash=null;})};
    const reset:any={findOne:vi.fn(async({where}:any)=>where.tokenHash===row.tokenHash&&where.status===row.status?row:null),createQueryBuilder:()=>builder};
    const users:any={findOne:async()=>user,save:vi.fn(async(v:any)=>v)};
    const manager:any={getRepository:(entity:any)=>entity===PasswordResetRequest?reset:users,update:vi.fn()};
    const repo:any={manager:{transaction:async(fn:any)=>fn(manager)}};
    return {row,user,manager,auth:new AuthService({} as any,{} as any,{} as any,repo,{} as any)};
  }
  it('consumes a valid link and revokes existing sessions',async()=>{
    const {auth,row,user,manager}=setup();await auth.resetPassword('temporary-link','a sufficiently long test phrase');
    expect(row.status).toBe('completed');expect(user.mustChangePassword).toBe(false);expect(user.passwordChangedAt).toBeInstanceOf(Date);expect(manager.update).toHaveBeenCalled();
    await expect(auth.resetPassword('temporary-link','another long test phrase')).rejects.toThrow('invalide ou expiré');
  });
  it('rejects an expired link',async()=>{const{auth,row}=setup();row.expiresAt=new Date(0);await expect(auth.resetPassword('temporary-link','a sufficiently long test phrase')).rejects.toThrow();});
  it('rejects passwords exceeding the bcrypt byte limit without consuming the link',async()=>{const{auth,row}=setup();await expect(auth.resetPassword('temporary-link','é'.repeat(40))).rejects.toThrow('72 octets');expect(row.status).toBe('link_generated');});
});

// Link inspection must not consume a token or disclose account details.
describe('Password link inspection', () => {
  it('accepts only a currently valid generated link', async () => {
    const row: any = { expiresAt: new Date(Date.now() + 60000) };
    const repo: any = { findOne: vi.fn(async () => row) };
    const auth = new AuthService({} as any, {} as any, {} as any, repo, {} as any);
    expect(await auth.isPasswordLinkValid('test-link')).toBe(true);
    row.expiresAt = new Date(0);
    expect(await auth.isPasswordLinkValid('test-link')).toBe(false);
    repo.findOne.mockResolvedValue(null);
    expect(await auth.isPasswordLinkValid('test-link')).toBe(false);
    expect(repo.findOne).toHaveBeenCalledWith({ where: { tokenHash: createHash('sha256').update('test-link').digest('hex'), status: 'link_generated' } });
  });
});
