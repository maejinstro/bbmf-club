import { describe,it,expect,vi,beforeEach } from 'vitest';
import { ConfigService } from '@nestjs/config';
import { PushSender, type PushMessage } from './push-sender.service.js';

const mocks=vi.hoisted(()=>({send:vi.fn(),initialize:vi.fn(()=>({})),cert:vi.fn(()=>({}))}));
vi.mock('firebase-admin/app',()=>({cert:mocks.cert,initializeApp:mocks.initialize}));
vi.mock('firebase-admin/messaging',()=>({getMessaging:()=>({send:mocks.send})}));

const message:PushMessage={platform:'android',token:'synthetic-device-token',eventId:'12',matchId:4,seasonId:1,userId:9,kind:'reminder'};
describe('Push provider boundary',()=>{
  beforeEach(()=>vi.clearAllMocks());
  const sender=(values={})=>new PushSender(new ConfigService(values));
  it('does not call a provider when disabled',async()=>{
    const service=sender();expect(service.available('android')).toBe(false);
    expect(await service.send(message)).toBe('retry');expect(mocks.send).not.toHaveBeenCalled();
  });
  it('uses a generic payload and stable event tag',async()=>{
    mocks.send.mockResolvedValue('provider-id');
    const service=sender({PUSH_NOTIFICATIONS_ENABLED:'true',FCM_SERVICE_ACCOUNT_JSON:'{}'});
    expect(await service.send(message)).toBe('sent');
    expect(mocks.send).toHaveBeenCalledWith(expect.objectContaining({
      token:message.token,data:{eventId:'12',matchId:'4',seasonId:'1',userId:'9'},
      android:expect.objectContaining({notification:{channelId:'club-matchs',tag:'club-12'}}),
    }));
    const payload=mocks.send.mock.calls[0][0];
    expect(payload.notification.body).not.toContain('synthetic');
    expect(payload.notification.title).toBe('BBMF Club');
  });
  it.each([
    ['messaging/registration-token-not-registered','invalid'],
    ['messaging/invalid-registration-token','invalid'],
    ['messaging/invalid-argument','failed'],
    ['messaging/server-unavailable','retry'],
  ])('classifies %s without exposing provider errors',async(code,result)=>{
    mocks.send.mockRejectedValue({code,message:'private provider response'});
    expect(await sender({PUSH_NOTIFICATIONS_ENABLED:'true',FCM_SERVICE_ACCOUNT_JSON:'{}'}).send(message)).toBe(result);
  });
  it('requires explicit Apple credentials and environment',()=>{
    expect(sender({PUSH_NOTIFICATIONS_ENABLED:'true',FCM_SERVICE_ACCOUNT_JSON:'{}'}).available('ios')).toBe(false);
    expect(sender({PUSH_NOTIFICATIONS_ENABLED:'true',APNS_KEY_ID:'key',APNS_TEAM_ID:'team',APNS_PRIVATE_KEY:'key'}).available('ios')).toBe(false);
  });
});
