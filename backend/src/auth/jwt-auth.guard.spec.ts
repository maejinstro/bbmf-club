import { describe, expect, it, vi } from 'vitest';
import { ForbiddenException } from '@nestjs/common';
import { JwtAuthGuard } from './jwt-auth.guard.js';

describe('JwtAuthGuard initial-password gate', () => {
  function createGuard(mustChangePassword: boolean) {
    const jwtService = { verifyAsync: vi.fn().mockResolvedValue({ sub: 42, sid:1 }) };
    const usersService = { findOne: vi.fn().mockResolvedValue({ idUser: 42, role: 'player', mustChangePassword }),isSessionActive:vi.fn().mockResolvedValue(true) };
    const guard = new JwtAuthGuard(jwtService as never, usersService as never);
    const request = { headers: { authorization: 'Bearer signed-test-token' }, method: 'GET', path: '/auth/me' };
    const context = { switchToHttp: () => ({ getRequest: () => request }) };
    return { guard, request, context, jwtService,usersService };
  }

  it('blocks protected routes until the temporary password is changed', async () => {
    const { guard, context } = createGuard(true);
    await expect(guard.canActivate(context as never)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('allows only the initial-password endpoint through the gate', async () => {
    const { guard, request, context } = createGuard(true);
    request.method = 'POST';
    request.path = '/auth/change-initial-password';
    await expect(guard.canActivate(context as never)).resolves.toBe(true);
  });

  it('keeps ordinary protected routes available after the change', async () => {
    const { guard, context } = createGuard(false);
    await expect(guard.canActivate(context as never)).resolves.toBe(true);
  });
  it('rejects an access token issued before a password reset',async()=>{
    const {guard,context,usersService}=createGuard(false);
    usersService.findOne.mockResolvedValue({idUser:42,role:'player',mustChangePassword:false,passwordChangedAt:new Date('2026-11-09T12:00:00Z')} as any);
    await expect(guard.canActivate(context as never)).rejects.toThrow('Session invalidée');
  });
  it('rejects the access token immediately after logout revokes the session',async()=>{
    const {guard,context,usersService}=createGuard(false);
    usersService.isSessionActive.mockResolvedValue(false);
    await expect(guard.canActivate(context as never)).rejects.toThrow('révoquée');
  });
  it('uses the current database role instead of the token role',async()=>{
    const {guard,context,request,jwtService}=createGuard(false);
    jwtService.verifyAsync.mockResolvedValue({sub:42,sid:1,role:'admin'} as any);
    await guard.canActivate(context as never);
    expect((request as any).user.role).toBe('player');
  });
});
