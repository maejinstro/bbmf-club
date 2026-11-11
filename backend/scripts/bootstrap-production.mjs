import { AppDataSource } from '../dist/database/data-source.js';
import * as bcrypt from 'bcrypt';

const email = process.env.INITIAL_ADMIN_EMAIL?.trim().toLowerCase();
const username = process.env.INITIAL_ADMIN_USERNAME?.trim();
const password = process.env.INITIAL_ADMIN_PASSWORD;
const seasonYear = process.env.INITIAL_SEASON?.trim() || '2026-2027';
if(!/^\d{4}-\d{4}$/.test(seasonYear))throw new Error('INITIAL_SEASON doit respecter AAAA-AAAA.');
if(process.env.NODE_ENV==='production'&&password&&/REMPLACER|CHANGE_ME/i.test(password))throw new Error('Configurer un vrai mot de passe initial avant le déploiement.');

const runner = AppDataSource.createQueryRunner();
try {
  await AppDataSource.initialize();
  await runner.connect();
  await runner.startTransaction();
  await runner.query('SELECT pg_advisory_xact_lock(716204, 4)');

  const currentSeasons = await runner.query('SELECT id_saison, year_ FROM saisons WHERE is_current = true FOR UPDATE');
  if (currentSeasons.length > 1) throw new Error('Plusieurs saisons sont marquées courantes.');

  const seasons = await runner.query('SELECT id_saison, is_current FROM saisons WHERE year_ = $1 FOR UPDATE', [seasonYear]);
  if (seasons.length === 0) {
    if(currentSeasons.length>0)throw new Error('Une autre saison est déjà courante ; vérifier INITIAL_SEASON.');
    await runner.query('INSERT INTO saisons(year_, is_current) VALUES($1, true)', [seasonYear]);
  } else if (seasons[0].is_current !== true) {
    if (currentSeasons.length > 0) throw new Error('Une autre saison est déjà courante; vérifier la saison à publier.');
    await runner.query('UPDATE saisons SET is_current = true WHERE id_saison = $1', [seasons[0].id_saison]);
  }

  const existingAdmin = await runner.query("SELECT id_user FROM users WHERE role = 'admin' LIMIT 1 FOR UPDATE");
  if (existingAdmin.length === 0) {
    if (!email || !username || !password) {
      throw new Error('INITIAL_ADMIN_EMAIL, INITIAL_ADMIN_USERNAME et INITIAL_ADMIN_PASSWORD sont requis au premier démarrage.');
    }
    if (Buffer.byteLength(password, 'utf8') < 12 || Buffer.byteLength(password, 'utf8') > 72) {
      throw new Error('Le mot de passe temporaire administrateur doit contenir de 12 à 72 octets.');
    }
    const existingAccount = await runner.query(
      'SELECT id_user FROM users WHERE lower(email) = lower($1) OR lower(username) = lower($2) LIMIT 1 FOR UPDATE',
      [email, username],
    );
    if (existingAccount.length > 0) throw new Error('Le courriel ou l’identifiant administrateur appartient déjà à un autre compte.');

    const passwordHash = await bcrypt.hash(password, 12);
    await runner.query(
      `INSERT INTO users(email, password_hash, username, role, must_change_password, password_changed_at)
       VALUES($1, $2, $3, 'admin', true, NULL)`,
      [email, passwordHash, username],
    );
  }

  await runner.commitTransaction();
  console.log(JSON.stringify({ bootstrap: true, adminCreated: existingAdmin.length === 0, season: seasonYear }));
} catch (error) {
  if (runner.isTransactionActive) await runner.rollbackTransaction();
  console.error(error instanceof Error ? error.message : 'Initialisation de production échouée.');
  process.exitCode = 1;
} finally {
  if (!runner.isReleased) await runner.release();
  if (AppDataSource.isInitialized) await AppDataSource.destroy();
}
