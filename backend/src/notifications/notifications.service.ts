import { BadRequestException, Injectable, Logger, OnModuleDestroy, OnModuleInit, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { createHash } from 'node:crypto';
import { PushSender } from './push-sender.service.js';

@Injectable()
export class NotificationsService implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;
  private running = false;
  private readonly logger = new Logger(NotificationsService.name);
  constructor(private readonly db: DataSource, private readonly sender: PushSender, private readonly config: ConfigService) {}

  onModuleInit() {
    if (this.config.get('PUSH_NOTIFICATIONS_ENABLED') === 'true') {
      this.timer = setInterval(()=>{ void this.runOnce().catch(()=>this.logger.error('Traitement push interrompu ; reprise au prochain passage.')); },60000);
      this.timer.unref();
    }
  }
  onModuleDestroy() { if(this.timer)clearInterval(this.timer); }

  async settings(userId: number, platform: string) {
    if (!['android','ios','web'].includes(platform)) throw new BadRequestException('Plateforme invalide.');
    const [row] = await this.db.query('SELECT enabled,changes,reminders FROM push_settings WHERE user_id=$1',[userId]);
    return { enabled:row?.enabled??false,changes:row?.changes??true,reminders:row?.reminders??true,available:this.sender.available(platform) };
  }
  async setSettings(userId: number, value: {enabled:boolean;changes:boolean;reminders:boolean}) {
    await this.db.query(`INSERT INTO push_settings(user_id,enabled,changes,reminders) VALUES($1,$2,$3,$4)
      ON CONFLICT(user_id) DO UPDATE SET enabled=$2,changes=$3,reminders=$4`,[userId,value.enabled,value.changes,value.reminders]);
    return { ...value };
  }
  async register(userId: number, sessionId: number, platform: 'android'|'ios', token: string) {
    if (!this.sender.available(platform)) throw new ServiceUnavailableException('Notifications indisponibles pour le moment.');
    if (!Number.isSafeInteger(sessionId) || sessionId < 1) throw new BadRequestException('Session invalide.');
    if (!(platform==='ios'?/^[a-f0-9]{64,200}$/i:/^[a-zA-Z0-9:_-]{20,4096}$/).test(token)) throw new BadRequestException('Jeton appareil invalide.');
    const hash=createHash('sha256').update(token).digest('hex');
    const rows = await this.db.query(`INSERT INTO push_devices(user_id,session_id,platform,token,token_hash)
      SELECT $1,$2,$3,$4,$5 WHERE EXISTS(SELECT 1 FROM auth_refresh_sessions WHERE id_session=$2 AND user_id=$1 AND revoked_at IS NULL AND expires_at>now())
      AND EXISTS(SELECT 1 FROM push_settings WHERE user_id=$1 AND enabled)
      ON CONFLICT(token_hash) DO UPDATE SET user_id=EXCLUDED.user_id, session_id=EXCLUDED.session_id,
        platform=EXCLUDED.platform,token=EXCLUDED.token,enabled=true,updated_at=now(),
        created_at=CASE WHEN push_devices.user_id=EXCLUDED.user_id AND push_devices.session_id=EXCLUDED.session_id THEN push_devices.created_at ELSE now() END
      RETURNING id`,[userId,sessionId,platform,token,hash]);
    if (!rows.length) throw new BadRequestException('Activation impossible pour cette session.');
    return { registered:true };
  }
  async unregister(userId: number, sessionId: number) {
    await this.db.query('UPDATE push_devices SET enabled=false,updated_at=now() WHERE user_id=$1 AND session_id=$2',[userId,sessionId]);
    return { registered:false };
  }

  async runOnce(): Promise<void> {
    if (this.running || this.config.get('PUSH_NOTIFICATIONS_ENABLED') !== 'true') return;
    this.running=true;
    try {
      await this.db.transaction(async manager=>{
        // Cross-process lock as well as the in-process guard. A crashed transaction
        // releases locks and leaves the queue pending. Provider acceptance is not delivery.
        const [lock]=await manager.query('SELECT pg_try_advisory_xact_lock(1794600000) AS acquired');
        if(!lock.acquired)return;
        await manager.query(`WITH due AS (
          INSERT INTO push_events(match_id,kind,match_date,dedupe_key)
          SELECT id_match,'reminder',date_m,'reminder:'||id_match||':'||date_m::text FROM matchs
          WHERE match_status='scheduled' AND date_m AT TIME ZONE 'Europe/Brussels'>now()
            AND date_m AT TIME ZONE 'Europe/Brussels'<=now()+interval '24 hours'
          ON CONFLICT DO NOTHING RETURNING id,match_id
        ) SELECT club_push_recipients(id,match_id) FROM due`);
        await manager.query(`INSERT INTO push_deliveries(event_id,device_id,user_id,session_id,token_hash)
          SELECT e.id,d.id,r.user_id,d.session_id,d.token_hash FROM push_events e
          JOIN push_recipients r ON r.event_id=e.id
          JOIN push_devices d ON d.user_id=r.user_id AND d.enabled AND d.created_at<=e.created_at
          JOIN push_settings p ON p.user_id=r.user_id AND p.enabled
          JOIN auth_refresh_sessions a ON a.id_session=d.session_id AND a.user_id=r.user_id AND a.revoked_at IS NULL AND a.expires_at>now()
          WHERE e.created_at>now()-interval '24 hours' AND CASE WHEN e.kind='reminder' THEN p.reminders ELSE p.changes END
          ON CONFLICT DO NOTHING`);
        await manager.query(`UPDATE push_deliveries q SET state='skipped' FROM push_events e
          WHERE q.event_id=e.id AND q.state='pending' AND e.created_at<=now()-interval '24 hours'`);
        const rows=await manager.query(`SELECT q.*,d.token,d.platform,d.enabled AS device_enabled,d.user_id AS device_user,
          d.session_id AS device_session,d.token_hash AS device_hash,p.enabled AS opted_in,p.changes,p.reminders,
          a.revoked_at,a.expires_at,u.must_change_password,u.role,e.kind,e.match_id,
          (m.date_m AT TIME ZONE 'Europe/Brussels'>now()) AS future,
          (m.date_m=e.match_date) AS same_date,m.match_status,m.id_saison,
          (u.role IN ('admin','coach','staff','coach_player') OR (u.role='player' AND s.is_current AND EXISTS(
            SELECT 1 FROM match_sheets ms WHERE ms.id_match=m.id_match AND ms.id_user=q.user_id))) AS eligible
          FROM push_deliveries q JOIN push_events e ON e.id=q.event_id JOIN push_devices d ON d.id=q.device_id
          JOIN users u ON u.id_user=q.user_id JOIN push_settings p ON p.user_id=q.user_id
          JOIN auth_refresh_sessions a ON a.id_session=q.session_id
          JOIN matchs m ON m.id_match=e.match_id JOIN saisons s ON s.id_saison=m.id_saison
          WHERE q.state='pending' AND q.next_attempt<=now() ORDER BY q.event_id,q.device_id
          LIMIT 10 FOR UPDATE OF q,d SKIP LOCKED`);
        for(const row of rows) {
          const valid=row.device_enabled && row.opted_in && row.device_user===row.user_id && row.device_session===row.session_id &&
            row.device_hash===row.token_hash && !row.revoked_at && new Date(row.expires_at)>new Date() && !row.must_change_password && row.eligible && row.future && row.same_date &&
            (row.kind==='reminder'?row.reminders:row.changes) &&
            (['played','in_progress'].includes(row.match_status)?false:row.kind==='reminder'?row.match_status==='scheduled':true);
          let state='skipped', attempts=row.attempts;
          if(valid) {
            // A platform without credentials stays pending instead of pretending success.
            if(!this.sender.available(row.platform))continue;
            const result=await this.sender.send({platform:row.platform,token:row.token,eventId:String(row.event_id),matchId:row.match_id,seasonId:row.id_saison,userId:row.user_id,kind:row.kind});
            attempts++;
            state=result==='sent'?'sent':result==='retry'&&attempts<6?'pending':'failed';
            if(result==='invalid') await manager.query('UPDATE push_devices SET enabled=false WHERE id=$1',[row.device_id]);
          }
          await manager.query(`UPDATE push_deliveries SET state=$3,attempts=$4,next_attempt=now()+($5 * interval '1 minute') WHERE event_id=$1 AND device_id=$2`,
            [row.event_id,row.device_id,state,attempts,Math.min(60,2**attempts)]);
        }
      });
    } finally { this.running=false; }
  }
}
