// Local-only backup. No Docker, no remote connection, no deletion or retention purge.
import { readFileSync, mkdirSync, writeFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const root = fileURLToPath(new URL('../../', import.meta.url));
const env = dotenv.parse(readFileSync(resolve(root, 'backend/.env')));
if (!['localhost', '127.0.0.1', '::1'].includes(env.DB_HOST) || env.DB_DATABASE !== 'club_local_20261109') {
  throw new Error('Sauvegarde reservee a la base fictive locale ; aucune connexion distante.');
}
const pgBin = process.platform === 'win32' ? 'C:/Program Files/PostgreSQL/18/bin' : '';
const run = (tool, args) => {
  const result = spawnSync(pgBin ? resolve(pgBin, `${tool}.exe`) : tool, args, {
    encoding: 'utf8', windowsHide: true, maxBuffer: 16 * 1024 * 1024,
    env: { ...process.env, PGPASSWORD: env.DB_PASSWORD, PGCONNECT_TIMEOUT: '5', PGTZ: 'UTC' },
  });
  if (result.error || result.status !== 0) throw new Error(`${tool}: echec (${result.error?.code || result.status}).`);
  return result.stdout;
};
mkdirSync(resolve(root, 'backups'), { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const archive = resolve(root, `backups/club_local_${stamp}.dump`);
run('pg_dump', ['--no-password', '-h', env.DB_HOST, '-p', String(env.DB_PORT || 5432), '-U', env.DB_USERNAME,
  '-d', env.DB_DATABASE, '--format=custom', '--no-owner', '--no-acl', `--file=${archive}`]);
const toc = run('pg_restore', ['--list', archive]);
if (!/TABLE DATA/.test(toc)) throw new Error('Archive sans donnees de table.');
const report = { createdAt: new Date().toISOString(), archive: archive.slice(root.length), bytes: statSync(archive).size,
  sha256: createHash('sha256').update(readFileSync(archive)).digest('hex'), readable: true, restoreTested: false,
  limits: 'Archive lisible et empreinte calculee ; une restauration independante et une copie hors poste restent necessaires.' };
writeFileSync(`${archive}.json`, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report));
