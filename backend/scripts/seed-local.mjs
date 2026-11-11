import { writeFileSync,mkdirSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import bcrypt from 'bcrypt';
import { AppDataSource as db } from '../dist/database/data-source.js';
import { localFixtures } from './local-fixtures.mjs';
if(process.env.DB_DATABASE!=='club_local_20261109')throw new Error('Base de démonstration attendue.');
await db.initialize();
try {
  const data=localFixtures();
  for(const table of Object.keys(data)) {
    const [{count}]=await db.query(`SELECT COUNT(*)::int AS count FROM "${table}"`);
    if(count)throw new Error(`Table ${table} non vide : aucune donnée ne sera remplacée.`);
  }
  const password=`ClubLocal-${randomBytes(8).toString('hex')}!`;
  const hash=await bcrypt.hash(password,12);
  mkdirSync('../local',{recursive:true});
  writeFileSync('../local/comptes-demo.txt',`Comptes strictement locaux et fictifs.\nMot de passe commun : ${password}\n\nadmin\ncoach\nstaff\ncoach_player\njoueur01 à joueur16\n\nInterface : http://localhost:4400\nAPI : http://localhost:3100\n`);
  await db.transaction(async manager=>{
    for(const [table,rows] of Object.entries(data))for(const row of rows){
      const record=table==='users'?{...row,password_hash:hash}:row;
      const columns=Object.keys(record);
      await manager.query(`INSERT INTO "${table}" (${columns.map(c=>`"${c}"`).join(',')}) VALUES (${columns.map((_,i)=>`$${i+1}`).join(',')})`,Object.values(record));
    }
    for(const [table,col] of Object.entries({users:'id_user',saisons:'id_saison',mainclub:'id_club',opponents:'id_opp',stadium:'id_stadium',matchs:'id_match',trainings:'id_training',membership:'id_membership',affiliations:'id_affiliation',standing:'id_standing'}))
      await manager.query(`SELECT setval(pg_get_serial_sequence('${table}','${col}'),(SELECT MAX("${col}") FROM "${table}"))`);
  });
  console.log('Données fictives insérées en transaction. Identifiants dans local/comptes-demo.txt.');
} finally {await db.destroy();}
