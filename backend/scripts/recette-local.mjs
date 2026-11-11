// Real HTTP/PostgreSQL acceptance checks. Run from backend/ on the demo base.
// Tokens and demo credentials stay in memory and are never written to the report.
import { readFileSync,writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import dotenv from 'dotenv';
const env=dotenv.parse(readFileSync('.env'));
if(env.DB_DATABASE!=='club_local_20261109')throw new Error('Recette réservée à la base fictive club_local_20261109.');
const credentials=readFileSync('../local/comptes-demo.txt','utf8');
const password=credentials.match(/Mot de passe commun\s*:\s*(\S+)/)?.[1];
if(!password)throw new Error('Fichier local des comptes absent ou invalide.');
const base='http://127.0.0.1:3100';
const results=[];const created={};const sessions=[];
const tag=`RECETTE-${Date.now()}`;
async function request(session,method,path,body,expected){
  const headers={'Content-Type':'application/json',Origin:'http://localhost:4400'};
  if(session?.token)headers.Authorization=`Bearer ${session.token}`;
  if(session?.cookie)headers.Cookie=session.cookie;
  const response=await fetch(base+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
  const text=await response.text();let data;try{data=JSON.parse(text);}catch{data=text;}
  assert.equal(response.status,expected,`${method} ${path}: attendu ${expected}, reçu ${response.status}`);
  results.push({method,path,status:response.status});
  const cookie=response.headers.getSetCookie().find(c=>c.startsWith('club_refresh='))?.split(';')[0];
  return {data,cookie};
}
try {
  await request(null,'GET','/users',undefined,401);
  for(const role of ['admin','coach','staff','coach_player','player']){
    const username=role==='player'?'joueur01':role;
    const login=await request(null,'POST','/auth/login',{username,password},200);
    assert.equal(login.data.user.role,role);
    assert(login.data.accessToken&&login.cookie);
    sessions.push({role,username,id:login.data.user.idUser,token:login.data.accessToken,cookie:login.cookie});
  }
  const admin=sessions[0],player=sessions[4];
  for(const s of sessions){
    await request(s,'GET','/auth/me',undefined,200);
    const seasons=(await request(s,'GET','/saisons',undefined,200)).data;
    assert.equal(seasons.length,s.role==='player'?1:2);
    await request(s,'GET','/saisons/2',undefined,s.role==='player'?403:200);
    await request(s,'GET','/users',undefined,s.role==='player'?403:200);
    await request(s,'GET',`/users/${s.id}`,undefined,200);
    await request(s,'GET','/users/1',undefined,s.role==='admin'?200:403);
    await request(s,'GET','/dashboard/team?seasonId=2147483648',undefined,400);
    const profile=(await request(s,'GET',`/users/${s.id}`,undefined,200)).data;
    await request(s,'PATCH',`/users/${s.id}`,{firstName:profile.firstName},200);
    const financial=(await request(s,'GET','/club/administration?seasonId=1',undefined,200)).data;
    assert(s.role==='admin'||financial.every(row=>row.id_user===s.id));
    if(s.role!=='admin'){
      await request(s,'PUT','/club/membership',{userId:player.id,seasonId:1,amount:150,status:'unpaid'},403);
      await request(s,'POST','/auth/admin/invitations',{email:`refused-${s.role}@example.test`,username:`refused-${s.role}`},403);
    }
  }
  const stats=(await request(admin,'GET','/dashboard/team?seasonId=1',undefined,200)).data;
  assert.equal(stats.matchesPlayed,4);assert.equal(stats.points,7);assert.equal(stats.goalsFor,7);assert.equal(stats.goalsAgainst,7);
  const opponent=(await request(admin,'POST','/club/opponents',{name:`${tag} adversaire`},201)).data;
  const stadium=(await request(admin,'POST','/club/stadiums',{name:`${tag} salle`,street:'Rue fictive',town:'Démo',parking:false},201)).data;
  created.opponent=opponent.id_opp;created.stadium=stadium.id_stadium;
  const future=new Date(Date.now()+7*86400000).toISOString().slice(0,19);
  const matchBody={dateM:future,idSaison:1,idOpp:created.opponent,idStadium:created.stadium,homeAway:'home',matchStatus:'scheduled'};
  await request(player,'POST','/matchs',matchBody,403);
  const match=(await request(admin,'POST','/matchs',matchBody,201)).data;created.match=match.idMatch;
  await request(player,'PUT',`/match-sheets/match/${created.match}/my-availability`,{status:'available'},200);
  await request(player,'PATCH',`/matchs/${created.match}`,{matchStatus:'played',scoreClub:0,scoreOpp:0},403);
  // A drawn QA match leaves points/goals changed; preserve it as planned instead.
  await request(admin,'PATCH',`/matchs/${created.match}`,{matchStatus:'postponed'},200);
  const training=(await request(admin,'POST','/club/trainings',{name:`${tag} séance`,date:future,seasonId:1,status:'scheduled'},201)).data;
  created.training=training.id_training;
  await request(player,'PUT',`/club/trainings/${created.training}/attendance/${player.id}`,{status:'available'},200);
  await request(player,'PUT',`/club/trainings/${created.training}/attendance/${player.id}`,{status:'present'},403);
  await request(sessions[1],'PUT',`/club/trainings/${created.training}/attendance/${player.id}`,{status:'present'},200);
  const attendance=(await request(admin,'GET',`/club/trainings/${created.training}/attendance`,undefined,200)).data;
  assert.equal(attendance.find(r=>r.id_user===player.id).user_training_status,'present');
  // Read-back of writes uses the existing fixture values, avoiding financial changes.
  await request(admin,'PUT','/club/membership',{userId:player.id,seasonId:1,amount:150,status:'paid',paymentDate:'2026-09-01'},200);
  const members=(await request(player,'GET','/club/administration?seasonId=1',undefined,200)).data;
  assert.equal(members[0].payment_status,'paid');
  const oldToken=admin.token,oldCookie=admin.cookie;
  const refresh=await request(admin,'POST','/auth/refresh',{},200);
  admin.token=refresh.data.accessToken;admin.cookie=refresh.cookie;
  await request({...admin,token:oldToken},'GET','/auth/me',undefined,200);
  await request({...admin,cookie:oldCookie},'POST','/auth/refresh',{},401);
  await request(admin,'POST','/auth/logout',{},200);
  await request(admin,'GET','/auth/me',undefined,401);
  await request(admin,'POST','/auth/refresh',{},401);
  writeFileSync('../local/recette-api.json',JSON.stringify({passed:true,executedAt:new Date().toISOString(),checks:results.length,results,created},null,2));
  console.log(`${results.length} contrôles HTTP réels réussis. Rapport : local/recette-api.json.`);
  console.log('Les lignes préfixées RECETTE restent dans la base fictive ; aucune donnée existante supprimée.');
}catch(error){
  writeFileSync('../local/recette-api.json',JSON.stringify({passed:false,executedAt:new Date().toISOString(),checks:results.length,results,created,error:error.message},null,2));
  console.error(`Recette non validée après ${results.length} contrôles : ${error.message}${error.cause?.code?' ('+error.cause.code+')':''}`);process.exitCode=1;
}finally{
  for(const s of sessions)if(s.cookie)try{await fetch(base+'/auth/logout',{method:'POST',headers:{Cookie:s.cookie,Origin:'http://localhost:4400'},signal:AbortSignal.timeout(3000)});}catch{}
}
