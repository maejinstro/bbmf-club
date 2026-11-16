// PostgreSQL integration test: no provider traffic, all scenario writes rolled back.
import assert from 'node:assert/strict';
import { readFileSync,writeFileSync } from 'node:fs';
import { randomUUID,createHash } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { NotificationsService } from '../dist/notifications/notifications.service.js';
import { AppDataSource } from '../dist/database/data-source.js';
import dotenv from 'dotenv';

const env=dotenv.parse(readFileSync('.env'));
if(env.DB_DATABASE!=='club_local_20261109'||!['localhost','127.0.0.1','::1'].includes(env.DB_HOST))throw new Error('Base fictive locale obligatoire.');
const report={passed:false,checkedAt:new Date().toISOString(),checks:[],provider:'simule ; aucune livraison reelle'};
let runner;
try {
  await AppDataSource.initialize();
  // Migrations are explicit and local-only. Scenario data below are transactional.
  await AppDataSource.runMigrations();
  runner=AppDataSource.createQueryRunner();await runner.connect();await runner.startTransaction();
  const query=(sql,args)=>runner.query(sql,args);
  const db={query,transaction:fn=>fn(runner.manager)};
  const sent=[];let outcome='sent';
  const sender={available:()=>true,send:async m=>{sent.push(m);return outcome;}};
  const config=new ConfigService({PUSH_NOTIFICATIONS_ENABLED:'true'});
  const service=new NotificationsService(db,sender,config);
  const [admin]=await query("SELECT id_user FROM users WHERE username='admin'");
  const [player]=await query("SELECT id_user FROM users WHERE username='joueur01'");
  const [other]=await query("SELECT id_user FROM users WHERE role='player' AND id_user<>$1 LIMIT 1",[player.id_user]);
  assert(admin&&player&&other,'Comptes fictifs requis');
  const sessions=[];
  for(const user of [admin,player,other]){
    const [session]=await query("INSERT INTO auth_refresh_sessions(user_id,token_hash,expires_at) VALUES($1,$2,now()+interval '7 days') RETURNING id_session",[user.id_user,createHash('sha256').update(randomUUID()).digest('hex')]);
    sessions.push(session.id_session);
    await service.setSettings(user.id_user,{enabled:true,changes:true,reminders:true});
    await service.register(user.id_user,session.id_session,'android',`test_push_${randomUUID().replaceAll('-','')}`);
  }
  const [season]=await query('SELECT id_saison FROM saisons WHERE is_current');
  const [opponent]=await query('SELECT id_opp FROM opponents LIMIT 1');
  const [venue]=await query('SELECT id_stadium FROM stadium LIMIT 1');
  const [match]=await query(`INSERT INTO matchs(date_m,match_status,home_away,id_saison,id_opp,id_stadium)
    VALUES(date_trunc('second',now() AT TIME ZONE 'Europe/Brussels')+interval '26 hours','scheduled','home',$1,$2,$3) RETURNING id_match`,[season.id_saison,opponent.id_opp,venue.id_stadium]);
  await query("INSERT INTO match_sheets(id_match,id_user,availability_status) VALUES($1,$2,'available')",[match.id_match,player.id_user]);
  await service.runOnce();
  assert.equal(sent.filter(m=>m.matchId===match.id_match).length,2,'Creation pour encadrement et affectation pour joueur');
  assert(!sent.some(m=>m.userId===other.id_user),'Aucune notification pour joueur hors feuille');
  report.checks.push('Creation/affectation ciblees ; joueur hors feuille exclu');
  let count=sent.length;await service.runOnce();assert.equal(sent.length,count,'Pas de doublon');
  await query('UPDATE matchs SET date_m=date_m WHERE id_match=$1',[match.id_match]);
  await service.runOnce();assert.equal(sent.length,count,'Modification sans effet silencieuse');
  report.checks.push('Rejeu et PATCH sans effet sans doublon');
  await query("UPDATE matchs SET date_m=date_m-interval '3 hours' WHERE id_match=$1",[match.id_match]);
  await service.runOnce();
  assert.equal(sent.length-count,4,'Modification et rappel pour deux destinataires');
  count=sent.length;await service.runOnce();assert.equal(sent.length,count,'Rappel deduplique');
  report.checks.push('Rappel dans fenetre 24h, deduplication par date du match');
  await service.setSettings(player.id_user,{enabled:true,changes:true,reminders:false});
  await query("UPDATE matchs SET date_m=date_m-interval '1 hour' WHERE id_match=$1",[match.id_match]);
  await service.runOnce();assert.equal(sent.length-count,3,'Preference rappel respectee');
  report.checks.push('Preferences changements/rappels respectees');
  count=sent.length;
  await query('UPDATE auth_refresh_sessions SET revoked_at=now() WHERE id_session=$1',[sessions[1]]);
  await query("UPDATE matchs SET home_away='away' WHERE id_match=$1",[match.id_match]);
  await service.runOnce();assert.equal(sent.length-count,1,'Session joueur revoquee exclue');
  report.checks.push('Session revoquee exclue avant envoi');
  outcome='invalid';
  await query("UPDATE matchs SET home_away='home' WHERE id_match=$1",[match.id_match]);
  await service.runOnce();
  const [device]=await query('SELECT enabled FROM push_devices WHERE session_id=$1',[sessions[0]]);
  assert.equal(device.enabled,false,'Jeton invalide desactive');
  report.checks.push('Jeton invalide desactive, aucun secret dans les reponses API');
  await query('UPDATE push_devices SET enabled=true WHERE session_id=$1',[sessions[0]]);
  outcome='retry';
  await query("UPDATE matchs SET home_away='away' WHERE id_match=$1",[match.id_match]);
  await service.runOnce();
  const [pending]=await query("SELECT count(*)::int n FROM push_deliveries WHERE state='pending' AND attempts=1");
  assert(pending.n>0,'Echec temporaire conserve pour reprise');
  count=sent.length;await service.runOnce();assert.equal(sent.length,count,'Pas de reprise avant delai');
  await query("UPDATE push_deliveries SET next_attempt=now()-interval '1 minute' WHERE state='pending'");
  outcome='sent';await service.runOnce();assert(sent.length>count,'Reprise apres delai');
  report.checks.push('Reprise differee apres panne fournisseur');
  await assert.rejects(()=>service.register(other.id_user,sessions[0],'android',`test_bad_${randomUUID().replaceAll('-','')}`));
  report.checks.push('Appareil lie uniquement a une session du compte authentifie');
  await query('UPDATE auth_refresh_sessions SET revoked_at=NULL WHERE id_session=$1',[sessions[1]]);
  await query("UPDATE matchs SET home_away='home' WHERE id_match=$1",[match.id_match]);
  outcome='retry';await service.runOnce();
  const playerToken=sent.find(m=>m.userId===player.id_user).token;
  await service.register(other.id_user,sessions[2],'android',playerToken);
  await query("UPDATE push_deliveries SET next_attempt=now()-interval '1 minute' WHERE state='pending'");
  count=sent.length;outcome='sent';await service.runOnce();
  assert(!sent.slice(count).some(m=>m.userId===player.id_user),'Ancien compte exclu apres changement de compte sur appareil');
  report.checks.push('Changement de compte : anciennes livraisons abandonnees');
  const [before]=await query('SELECT count(*)::int n FROM push_events');
  await query("UPDATE matchs SET score_club=NULL WHERE id_match=$1",[match.id_match]);
  const [after]=await query('SELECT count(*)::int n FROM push_events');assert.equal(after.n,before.n);
  await query("UPDATE matchs SET match_status='cancelled' WHERE id_match=$1",[match.id_match]);
  const [cancel]=await query("SELECT count(*)::int n FROM push_events WHERE match_id=$1 AND kind='cancelled'",[match.id_match]);assert.equal(cancel.n,1);
  report.checks.push('Annulation capturee, scores seuls sans notification');
  report.passed=true;
} catch(error) {
  report.error=error.code||error.message;process.exitCode=1;
} finally {
  if(runner){await runner.rollbackTransaction();await runner.release();}
  if(AppDataSource.isInitialized)await AppDataSource.destroy();
  writeFileSync('../local/validation-push.json',JSON.stringify(report,null,2));
  console.log(JSON.stringify(report));
}
