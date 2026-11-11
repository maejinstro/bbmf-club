// Sole source of demo data for the seed, inventory and PDF. No credentials here.
export function localFixtures() {
  const names=['Alex Martin','Camille Bernard','Robin Laurent','Charlie Dubois','Noa Lambert','Sacha Simon','Eden Michel','Lou Thomas','Sam Robert','Luca Richard','Malo Petit','Elie Moreau','Nino David','Remy Leroy','Yann Roux','Max Fontaine','Theo Chevalier','Leo Francois','Tom Legrand','Jules Garnier'];
  const users=names.map((name,i)=>{
    const role=['admin','coach','staff','coach_player'][i]??'player';
    const username=i<4?role:`joueur${String(i-3).padStart(2,'0')}`;
    return {id_user:i+1,email:`${username}@club.example.test`,username,last_name:name.split(' ')[1],first_name:name.split(' ')[0],birthdate:`199${i%10}-0${i%9+1}-15`,phone:`DEMO-${String(i+1).padStart(3,'0')}`,position_:['Gardien','Défenseur','Milieu','Attaquant'][i%4],role,must_change_password:false};
  });
  const players=users.filter(u=>['player','coach_player'].includes(u.role));
  const data={users,saisons:[{id_saison:1,year_:'2026-2027',is_current:true},{id_saison:2,year_:'2025-2026',is_current:false}],mainclub:[{id_club:1,name:'BMF Bruxelles - Démonstration',registration_number:'DEMO-529',email_club:'contact@club.example.test',head_office:'Adresse fictive, Bruxelles',president_name:'Alex Martin',vice_president_name:'Camille Bernard',main_color_hex:'#dd0031',second_color_hex:'#ffffff'}],opponents:['FC Horizon','Union des Pins','Sporting Atlas','Racing Aurore','Étoile du Parc','Olympique Rivage'].map((name,i)=>({id_opp:i+1,name:name+' (fictif)'})),stadium:[1,2,3].map(i=>({id_stadium:i,name:`Salle Démo ${i}`,street:`Rue fictive ${i}`,town:'Bruxelles (démonstration)',parking:i%2===1})),matchs:[],match_sheets:[],trainings:[],training_attendance:[],membership:[],affiliations:[],standing:[]};
  const fixtures=[['2026-09-12T20:00:00',2,1,1],['2026-09-25T21:00:00',1,1,1],['2026-10-10T20:00:00',0,3,1],['2026-10-23T21:00:00',4,2,1],['2026-11-20T20:00:00',null,null,1],['2026-12-04T21:00:00',null,null,1],['2027-01-15T20:00:00',null,null,1],['2027-02-05T21:00:00',null,null,1],['2025-10-10T20:00:00',3,1,2],['2026-03-20T21:00:00',1,2,2]];
  fixtures.forEach(([date,gf,ga,s],i)=>{
    const played=gf!==null;
    data.matchs.push({id_match:i+1,date_m:date,score_club:gf,score_opp:ga,match_status:played?'played':'scheduled',home_away:i%2?'away':'home',id_saison:s,id_opp:i%6+1,id_stadium:i%3+1});
    players.forEach((u,j)=>{const minutes=played&&j<10?40:0;data.match_sheets.push({id_user:u.id_user,id_match:i+1,player_note:minutes?(j%4===0?null:3+(j%5)*.25):null,player_goals:played&&j===0?gf:0,player_assists:played&&j===1?gf:0,playtime:minutes,availability_status:played?(minutes?'available':'absent'):(j%3===0?'absent':'available'),c_yellow:played&&j===4?1:0,c_red:0,injury:false,mvp_rank:null});});
  });
  for(let i=0;i<8;i++){
    const past=i<4;const date=past?`2026-10-${String(5+i*5).padStart(2,'0')}T19:00:00`:`2026-12-${String(1+(i-4)*7).padStart(2,'0')}T19:00:00`;
    data.trainings.push({id_training:i+1,name:`Séance ${i+1} - ${i%2?'Tactique':'Technique'}`,date_:date,training_status:past?'completed':'scheduled',id_saison:1});
    players.forEach((u,j)=>data.training_attendance.push({id_user:u.id_user,id_training:i+1,user_training_status:j%5===0?'absent':past?'present':'available'}));
  }
  for(let s=1;s<=2;s++)players.forEach((u,j)=>{
    const paid=s===2||j%3!==0;
    data.membership.push({id_membership:data.membership.length+1,id_user:u.id_user,id_saison:s,amount:150,status:paid?'paid':'unpaid',payment_date:paid?(s===1?'2026-09-01':'2025-09-01'):null});
    data.affiliations.push({id_affiliation:data.affiliations.length+1,id_user:u.id_user,id_saison:s,affiliation_number:`DEMO-${s}-${String(j+1).padStart(3,'0')}`,status:j%7===0?'inactive':'active',affiliation_date:s===1?'2026-09-01':'2025-09-01'});
  });
  data.standing=[{id_standing:1,id_club:1,id_saison:1,match_played:4,win:2,draw:1,lose:1,points:7,goal_scored:7,goal_conceded:7,goal_diff:0,ranking_position:null},{id_standing:2,id_club:1,id_saison:2,match_played:2,win:1,draw:0,lose:1,points:3,goal_scored:4,goal_conceded:3,goal_diff:1,ranking_position:null}];
  return data;
}
