import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { cert, initializeApp, type App } from 'firebase-admin/app';
import { getMessaging } from 'firebase-admin/messaging';
import { sign } from 'node:crypto';
import { connect } from 'node:http2';

export type PushResult = 'sent' | 'invalid' | 'retry' | 'failed';
export type PushMessage = { platform: 'android' | 'ios'; token: string; eventId: string; matchId: number; seasonId: number; userId: number; kind: string };

@Injectable()
export class PushSender {
  private firebase?: App;
  private appleJwt?: { value: string; expires: number };
  constructor(private readonly config: ConfigService) {}
  available(platform: string): boolean {
    if (this.config.get('PUSH_NOTIFICATIONS_ENABLED') !== 'true') return false;
    return platform === 'android' ? !!this.config.get('FCM_SERVICE_ACCOUNT_JSON') :
      platform === 'ios' && ['APNS_KEY_ID','APNS_TEAM_ID','APNS_PRIVATE_KEY','APNS_ENVIRONMENT'].every(k=>!!this.config.get(k));
  }
  async send(message: PushMessage): Promise<PushResult> {
    if (!this.available(message.platform)) return 'retry';
    const data = { eventId: String(message.eventId), matchId: String(message.matchId), seasonId: String(message.seasonId), userId: String(message.userId) };
    // No player names, locations, attendance or medical data on the lock screen.
    const title = 'BBMF Club';
    const body = message.kind === 'reminder' ? 'Rappel de match : consultez votre espace club.' : 'Une information de match est disponible dans votre espace club.';
    if (message.platform === 'android') {
      try {
        if (!this.firebase) {
          const account = JSON.parse(this.config.getOrThrow<string>('FCM_SERVICE_ACCOUNT_JSON'));
          this.firebase = initializeApp({ credential: cert(account), httpAgent: undefined }, 'club-push');
        }
        await getMessaging(this.firebase).send({ token: message.token, notification: { title, body }, data,
          android: { ttl: 3600000, notification: { channelId: 'club-matchs', tag: `club-${message.eventId}` } } });
        return 'sent';
      } catch (error: any) {
        return error?.code === 'messaging/registration-token-not-registered' || error?.code === 'messaging/invalid-registration-token'
          ? 'invalid' : error?.code === 'messaging/invalid-argument' ? 'failed' : 'retry';
      }
    }
    try {
      if (!this.appleJwt || this.appleJwt.expires < Date.now()) {
        const encode = (v: object) => Buffer.from(JSON.stringify(v)).toString('base64url');
        const input = `${encode({alg:'ES256',kid:this.config.getOrThrow('APNS_KEY_ID')})}.${encode({iss:this.config.getOrThrow('APNS_TEAM_ID'),iat:Math.floor(Date.now()/1000)})}`;
        const signature = sign('sha256', Buffer.from(input), { key:this.config.getOrThrow<string>('APNS_PRIVATE_KEY').replace(/\\n/g,'\n'),dsaEncoding:'ieee-p1363' }).toString('base64url');
        this.appleJwt = {value:`${input}.${signature}`,expires:Date.now()+50*60000};
      }
      const environment = this.config.get('APNS_ENVIRONMENT');
      if (!['sandbox','production'].includes(environment)) return 'failed';
      const jwt = this.appleJwt.value;
      return await new Promise<PushResult>(resolve => {
        const session = connect(environment === 'sandbox' ? 'https://api.sandbox.push.apple.com' : 'https://api.push.apple.com');
        let done = false;
        const finish = (result: PushResult) => { if(done)return; done=true; session.destroy(); resolve(result); };
        session.setTimeout(10000,()=>finish('retry'));
        session.on('error',()=>finish('retry'));
        const req = session.request({ ':method':'POST', ':path':`/3/device/${message.token}`, authorization:`bearer ${jwt}`,
          'apns-topic':'be.bbmf.club','apns-push-type':'alert','apns-priority':'10',
          'apns-expiration':String(Math.floor(Date.now()/1000)+3600),'apns-collapse-id':`club-${message.eventId}` });
        let status = 0, response = '';
        req.on('response', headers=>{status=Number(headers[':status']);});
        req.setEncoding('utf8');
        req.on('data',chunk=>{ if(response.length<4096)response+=chunk; });
        req.on('error',()=>finish('retry'));
        req.on('end',()=>{
          let reason=''; try{reason=JSON.parse(response).reason;}catch{}
          finish(status===200?'sent':['Unregistered','BadDeviceToken','DeviceTokenNotForTopic'].includes(reason)?'invalid':status===429||status>=500||status===403?'retry':'failed');
        });
        req.end(JSON.stringify({aps:{alert:{title,body},sound:'default'},...data}));
      });
    } catch { return 'retry'; }
  }
}
