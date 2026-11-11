import assert from 'node:assert/strict';
import { localFixtures } from './local-fixtures.mjs';
const d=localFixtures();
assert.equal(Object.values(d).reduce((n,rows)=>n+rows.length,0),426);
assert.equal(d.saisons.filter(s=>s.is_current).length,1);
for(const m of d.matchs){
  const sheets=d.match_sheets.filter(s=>s.id_match===m.id_match);
  assert.equal(sheets.length,17);
  assert.equal(new Set(sheets.map(s=>s.id_user)).size,17);
  assert(d.saisons.some(s=>s.id_saison===m.id_saison));
  assert(d.opponents.some(o=>o.id_opp===m.id_opp));
  if(m.match_status==='played')assert.equal(sheets.reduce((s,r)=>s+r.player_goals,0),m.score_club);
  else {assert.equal(m.score_club,null);assert.equal(m.score_opp,null);}
  for(const s of sheets){assert(d.users.some(u=>u.id_user===s.id_user));if(s.playtime===0){assert.equal(s.player_note,null);assert.equal(s.player_goals,0);assert.equal(s.player_assists,0);}else assert.equal(s.availability_status,'available');}
}
for(const st of d.standing){
  const matches=d.matchs.filter(m=>m.id_saison===st.id_saison&&m.match_status==='played');
  const gf=matches.reduce((n,m)=>n+m.score_club,0),ga=matches.reduce((n,m)=>n+m.score_opp,0);
  assert.equal(matches.length,st.match_played);assert.equal(gf,st.goal_scored);assert.equal(ga,st.goal_conceded);assert.equal(gf-ga,st.goal_diff);
  assert.equal(matches.reduce((n,m)=>n+(m.score_club>m.score_opp?3:m.score_club===m.score_opp?1:0),0),st.points);
}
for(const table of ['membership','affiliations'])assert.equal(new Set(d[table].map(r=>`${r.id_user}/${r.id_saison}`)).size,34);
for(const a of d.training_attendance){assert(d.trainings.some(t=>t.id_training===a.id_training));assert(d.users.some(u=>u.id_user===a.id_user));}
console.log('Fixtures : volumes, relations, unicités, scores et agrégats vérifiés.');
