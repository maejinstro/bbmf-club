import { createRequire } from 'node:module';
const require=createRequire(new URL('./backend/package.json',import.meta.url));
const {Client}=require('pg'); const dotenv=require('dotenv');dotenv.config({path:'backend/.env'});
const c=new Client({host:process.env.DB_HOST,port:Number(process.env.DB_PORT),user:process.env.CLUB_DB_ADMIN_USER||process.env.DB_USERNAME,password:process.env.CLUB_DB_ADMIN_PASSWORD||process.env.DB_PASSWORD,database:'postgres'});
try {
  await c.connect();
  const owner=process.env.DB_USERNAME.replaceAll('"','""');
  const exists=await c.query('SELECT 1 FROM pg_database WHERE datname=$1',['club_local_20261109']);
  if(exists.rowCount)console.log('Base cible déjà présente; aucune suppression.');
  else {await c.query(`CREATE DATABASE club_local_20261109 OWNER "${owner}"`);console.log('Nouvelle base créée.');}
}catch(e){console.error('Création impossible :',e.code||'CONNECTION_ERROR');process.exitCode=1;}finally{await c.end();}
