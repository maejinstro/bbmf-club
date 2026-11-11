import { readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import dotenv from './backend/node_modules/dotenv/dist/index.cjs';
const original=dotenv.parse(readFileSync('../CLUB_Dev_2026-11-05/backend/.env'));
const env={ DB_HOST:original.DB_HOST||'localhost', DB_PORT:original.DB_PORT||'5432', DB_USERNAME:original.DB_USERNAME||original.DB_USER, DB_PASSWORD:original.DB_PASSWORD, DB_DATABASE:'club_local_20261109', JWT_SECRET:randomBytes(48).toString('hex'), NODE_ENV:'development', PORT:'3100', CORS_ORIGINS:'http://localhost:4200,http://127.0.0.1:4200,http://localhost:4400,http://127.0.0.1:4400', FRONTEND_URL:'http://localhost:4200' };
if(!env.DB_USERNAME || !env.DB_PASSWORD) throw new Error('Configuration PostgreSQL incomplète');
writeFileSync('backend/.env',Object.entries(env).map(([k,v])=>`${k}=${JSON.stringify(v)}`).join('\n')+'\n');
console.log('Configuration locale isolée écrite; aucun secret affiché.');

