import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { Client } = require('pg');
const { parse } = require('dotenv');
const root = fileURLToPath(new URL('../../', import.meta.url));
const options = Object.fromEntries(process.argv.slice(2).map(arg => {
  const i = arg.indexOf('=');
  if (i < 3 || !arg.startsWith('--')) throw new Error('Arguments attendus : --nom=valeur');
  return [arg.slice(2, i), arg.slice(i + 1)];
}));
const archive = resolve(root, options.archive || 'tmp/bbmf-render-validation.dump');
const database = options.database || 'club_render_restore_validation';
if (database !== 'club_render_restore_validation') throw new Error('Ce controle est reserve a club_render_restore_validation.');
const reportPath = resolve(root, 'local/validation-restauration-render.json');
const env = parse(readFileSync(resolve(root, 'backend/.env')));
const pgBin = options['pg-bin'] || (process.platform === 'win32' ? 'C:/Program Files/PostgreSQL/18/bin' : '');
const executable = name => pgBin ? resolve(pgBin, name + (process.platform === 'win32' ? '.exe' : '')) : name;
const client = new Client({ host: env.DB_HOST, port: Number(env.DB_PORT || 5432),
  user: env.DB_USERNAME, password: env.DB_PASSWORD, database, connectionTimeoutMillis: 5000 });
const digest = value => createHash('sha256').update(value).digest('hex');
const report = { passed: false, checkedAt: new Date().toISOString(), database,
  comparisonVersion: 3, rowSerialization: 'pg_dump COPY',
  reference: 'archive', archiveSha256: digest(readFileSync(archive)), schemaEqual: null,
  tables: [], sequences: [], limits: ['Comparaison avec le snapshot archive, pas avec Render vivant.',
    'Proprietaires et ACL exclus comme dans la restauration ; sequences a controler sans ecriture concurrente.'] };

function run(name, args) {
  const result = spawnSync(executable(name), args, { encoding: 'utf8', maxBuffer: 128 * 1024 * 1024,
    env: { ...process.env, PGPASSWORD: env.DB_PASSWORD || '', PGCONNECT_TIMEOUT: '5', PGCLIENTENCODING: 'UTF8', PGTZ: 'UTC' },
    windowsHide: true });
  if (result.error || result.status !== 0) throw new Error(`${name}: execution impossible (code ${result.error?.code || result.status}).`);
  return result.stdout.replace(/\r\n/g, '\n');
}
const connectionArgs = ['--no-password', '-h', env.DB_HOST || 'localhost', '-p', String(env.DB_PORT || 5432),
  '-U', env.DB_USERNAME || 'postgres', '-d', database];
const quote = s => '"' + s.replaceAll('"', '""') + '"';
function identifier(s) {
  if (/^[a-zA-Z_][a-zA-Z0-9_$]*$/.test(s)) return s;
  if (/^"(?:[^"]|"")+"$/.test(s)) return s.slice(1, -1).replaceAll('""', '"');
  throw new Error('Identifiant archive non pris en charge.');
}
function identifiers(s) {
  const tokens = s.match(/"(?:[^"]|"")*"|[a-zA-Z_][a-zA-Z0-9_$]*/g) || [];
  if (tokens.join(', ') !== s) throw new Error('Liste de colonnes archive non prise en charge.');
  return tokens.map(identifier);
}
const normalizeSchema = s => s.split('\n').filter(l => l.trim() && !l.startsWith('--') &&
  !/^\\(?:un)?restrict\b/.test(l)).join('\n');
const multisetHash = lines => digest(JSON.stringify([...lines].sort()));
function copiesFrom(data) {
  if (/^INSERT INTO |^SELECT pg_catalog.lo_|^COPY (?!public\.)/m.test(data)) throw new Error('Format de donnees hors perimetre.');
  const copies = [...data.matchAll(/^COPY public\.("(?:[^"]|"")+"|[a-zA-Z_][a-zA-Z0-9_$]*) \((.+)\) FROM stdin;\n([\s\S]*?)^\\\.\n/gm)];
  if (!copies.length || (data.match(/^COPY /gm) || []).length !== copies.length) throw new Error('COPY incomplet.');
  return copies;
}

let referenceCreated = false;
const referenceDatabase = options['reference-database'] || `club_restore_reference_${Date.now()}`;
if (!/^club_restore_reference_[a-z0-9_]+$/.test(referenceDatabase)) throw new Error('Base de reference hors perimetre.');
const referenceArgs = [...connectionArgs.slice(0, -1), referenceDatabase];
try {
  const archivedSchema = run('pg_restore', ['--schema-only', '--no-owner', '--no-acl', '--file=-', archive]);
  const data = run('pg_restore', ['--data-only', '--no-owner', '--no-acl', '--file=-', archive]);
  if (/^INSERT INTO |^SELECT pg_catalog.lo_|^COPY (?!public\.)/m.test(data)) throw new Error('Archive hors perimetre COPY public ; comparaison refusee.');
  await client.connect();
  let canonicalSchema = archivedSchema;
  let canonicalData = data;
  if (options.canonical === 'true') {
  if (!options['reference-database']) {
    await client.query(`CREATE DATABASE ${quote(referenceDatabase)} TEMPLATE template0`);
    referenceCreated = true;
  } else {
    const check = new Client({ host: env.DB_HOST, port: Number(env.DB_PORT || 5432), user: env.DB_USERNAME, password: env.DB_PASSWORD, database: referenceDatabase });
    try {
      await check.connect();
      const objects = await check.query("SELECT count(*)::int AS n FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname NOT IN ('pg_catalog','information_schema') AND n.nspname NOT LIKE 'pg_toast%'");
      if (objects.rows[0].n !== 0) throw new Error('La base de reference doit etre vide.');
    } finally { await check.end(); }
  }
  run('pg_restore', [...referenceArgs, '--exit-on-error', '--no-owner', '--no-acl', archive]);
  canonicalSchema = run('pg_dump', [...referenceArgs, '--schema-only', '--no-owner', '--no-acl']);
  canonicalData = run('pg_dump', [...referenceArgs, '--data-only', '--no-owner', '--no-acl']);
  }
  const copies = copiesFrom(canonicalData);
  report.referenceSerialization = options.canonical === 'true' ? 'isolated archive restore on same server, UTC' : 'archive COPY compared with UTC dump';
  const sequences = [...data.matchAll(/^SELECT pg_catalog\.setval\('public\.([^']+)', (\d+), (true|false)\);$/gm)];
  report.archiveSummary = { tables: copies.length, rows: copies.reduce((n, m) =>
    n + (m[3] ? m[3].slice(0, -1).split('\n').length : 0), 0), sequences: sequences.length };
  await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  const snapshot = (await client.query('SELECT pg_export_snapshot() AS id')).rows[0].id;
  if (!/^[0-9A-F-]+$/i.test(snapshot)) throw new Error('Snapshot invalide.');
  const restoredSchema = run('pg_dump', [...connectionArgs, '--schema-only', '--no-owner', '--no-acl', `--snapshot=${snapshot}`]);
  report.schemaEqual = normalizeSchema(canonicalSchema) === normalizeSchema(restoredSchema);
  if (!report.schemaEqual) {
    // Private diagnostic files: no row data; keep them out of Git and deliverables.
    mkdirSync(resolve(root, 'local'), { recursive: true });
    writeFileSync(resolve(root, 'local/schema-archive.sql'), normalizeSchema(canonicalSchema));
    writeFileSync(resolve(root, 'local/schema-restaure.sql'), normalizeSchema(restoredSchema));
    report.schemaDiagnostics = ['local/schema-archive.sql', 'local/schema-restaure.sql'];
  }
  // pg_dump uses stable PostgreSQL dump settings (including timezone and type
  // formatting). A plain psql COPY can differ despite identical stored values.
  const restoredData = run('pg_dump', [...connectionArgs, '--data-only', '--no-owner', '--no-acl', `--snapshot=${snapshot}`]);
  const restoredCopies = copiesFrom(restoredData);
  const restoredByTable = new Map(restoredCopies.map(m => [identifier(m[1]), m]));
  const actualTables = (await client.query("SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename")).rows.map(r => r.tablename);
  const archivedTables = [];
  for (const match of copies) {
    const table = identifier(match[1]);
    archivedTables.push(table);
    const columns = identifiers(match[2]);
    const original = match[3] ? match[3].slice(0, -1).split('\n') : [];
    const restored = restoredByTable.get(table);
    const rows = restored?.[3] ? restored[3].slice(0, -1).split('\n') : [];
    const columnsEqual = !!restored && JSON.stringify(columns) === JSON.stringify(identifiers(restored[2]));
    const equal = columnsEqual && original.length === rows.length && multisetHash(original) === multisetHash(rows);
    const differingColumns = columnsEqual && !equal ? columns.filter((_, i) =>
      multisetHash(original.map(line => line.split('\t')[i])) !== multisetHash(rows.map(line => line.split('\t')[i]))) : [];
    report.tables.push({ table, archiveRows: original.length, restoredRows: rows.length,
      columnsEqual, equal, ...(!equal ? { differingColumns } : {}) });
  }
  report.tableInventoryEqual = JSON.stringify(archivedTables.sort()) === JSON.stringify(actualTables.sort());
  const actualSequences = (await client.query("SELECT sequencename FROM pg_sequences WHERE schemaname='public' ORDER BY sequencename")).rows.map(r => r.sequencename);
  const archivedSequences = [];
  for (const match of sequences) {
    const sequence = identifier(match[1]);
    archivedSequences.push(sequence);
    const row = (await client.query(`SELECT last_value::text, is_called FROM public.${quote(sequence)}`)).rows[0];
    report.sequences.push({ sequence, equal: row.last_value === match[2] && row.is_called === (match[3] === 'true') });
  }
  report.sequenceInventoryEqual = JSON.stringify(archivedSequences.sort()) === JSON.stringify(actualSequences.sort());
  report.passed = report.schemaEqual && report.tableInventoryEqual && report.sequenceInventoryEqual &&
    report.tables.length > 0 && report.tables.every(t => t.equal) && report.sequences.every(s => s.equal);
} catch (error) {
  // Never print connection options, SQL data, hashes of rows, or driver error details.
  report.error = error.code || (/^(pg_dump|pg_restore|psql):/.test(error.message) ? error.message : 'Controle impossible ; verifier acces et perimetre archive.');
} finally {
  await client.query('ROLLBACK').catch(() => {});
  if (referenceCreated) {
    try { await client.query(`DROP DATABASE ${quote(referenceDatabase)}`); }
    catch { report.cleanupRequired = referenceDatabase; }
  }
  await client.end().catch(() => {});
  mkdirSync(dirname(reportPath), { recursive: true });
  writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify({ passed: report.passed, schemaEqual: report.schemaEqual,
    archiveSummary: report.archiveSummary,
    tables: report.tables.length, sequences: report.sequences.length, error: report.error,
    report: 'local/validation-restauration-render.json' }));
  if (!report.passed) process.exitCode = 1;
}
