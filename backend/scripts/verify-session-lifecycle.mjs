// Real HTTP checks, reserved for the local fixture database. No credentials in reports.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash, randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import pg from 'pg';
import dotenv from 'dotenv';
import assert from 'node:assert/strict';

const root = fileURLToPath(new URL('../../', import.meta.url));
const env = dotenv.parse(readFileSync(resolve(root, 'backend/.env')));
if (env.DB_DATABASE !== 'club_local_20261109' || !['localhost', '127.0.0.1', '::1'].includes(env.DB_HOST)) {
  throw new Error('Controle reserve a la base fictive locale.');
}
const password = readFileSync(resolve(root, 'local/comptes-demo.txt'), 'utf8').match(/Mot de passe commun\s*:\s*(\S+)/)?.[1];
if (!password) throw new Error('Identifiants fictifs indisponibles.');
const client = new pg.Client({ host: env.DB_HOST, port: Number(env.DB_PORT || 5432), user: env.DB_USERNAME,
  password: env.DB_PASSWORD, database: env.DB_DATABASE, connectionTimeoutMillis: 5000 });
const report = { passed: false, checkedAt: new Date().toISOString(), checks: [],
  limits: ['Expiration simulee sur les seules sessions creees par ce test ; pas une attente reelle de sept jours ni un essai sur telephone.'] };
const created = [];
async function request(path, session, expected, body) {
  const headers = { Origin: 'http://localhost:4400', 'Content-Type': 'application/json' };
  if (session?.token) headers.Authorization = `Bearer ${session.token}`;
  if (session?.cookie) headers.Cookie = session.cookie;
  const response = await fetch(`http://127.0.0.1:3100${path}`, { headers, method: body === undefined ? 'GET' : 'POST',
    body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(10000) });
  assert.equal(response.status, expected, `${path}: HTTP ${response.status}, attendu ${expected}`);
  return response;
}
async function login(username = 'joueur01', loginPassword = password) {
  const response = await request('/auth/login', null, 200, { username, password: loginPassword });
  const data = await response.json();
  const cookieHeader = response.headers.getSetCookie().find(c => c.startsWith('club_refresh='));
  assert(cookieHeader && /httponly/i.test(cookieHeader) && /samesite=lax/i.test(cookieHeader));
  const cookie = cookieHeader.split(';')[0];
  const hash = createHash('sha256').update(decodeURIComponent(cookie.slice(cookie.indexOf('=') + 1))).digest('hex');
  const result = await client.query('SELECT id_session, expires_at FROM auth_refresh_sessions WHERE token_hash=$1 AND user_id=$2', [hash, data.user.idUser]);
  assert.equal(result.rows.length, 1);
  const row = result.rows[0];
  created.push(row.id_session);
  assert(Math.abs(row.expires_at.getTime() - Date.now() - 7 * 86400000) < 30000);
  return { token: data.accessToken, cookie, id: row.id_session };
}
try {
  await client.connect();
  const expired = await login();
  await request('/auth/me', expired, 200);
  report.checks.push('Session nouvelle active, cookie HttpOnly/SameSite et duree sept jours');
  await client.query("UPDATE auth_refresh_sessions SET expires_at=now()-interval '1 second' WHERE id_session=$1", [expired.id]);
  await request('/auth/me', expired, 401);
  await request('/auth/refresh', expired, 401, {});
  report.checks.push('Session expiree : acces et refresh refuses');
  const revoked = await login();
  await request('/auth/me', revoked, 200);
  await client.query('UPDATE auth_refresh_sessions SET revoked_at=now() WHERE id_session=$1', [revoked.id]);
  await request('/auth/me', revoked, 401);
  await request('/auth/refresh', revoked, 401, {});
  report.checks.push('Session revoquee : acces et refresh refuses');
  const logout = await login();
  await request('/auth/logout', logout, 200, {});
  await request('/auth/me', logout, 401);
  await request('/auth/refresh', logout, 401, {});
  report.checks.push('Deconnexion : acces et refresh refuses');
  // No external delivery: this exercises the administrative fallback only.
  assert(!env.ZEPTOMAIL_API_KEY || !env.EMAIL_FROM, 'Ce test exige le courriel externe desactive.');
  const admin = await login('admin');
  const username = `qa_session_${Date.now()}`;
  const email = `${username}@example.test`;
  await request('/auth/admin/invitations', admin, 201, { username, email });
  const pending = await (await request('/auth/reset-requests', admin, 200)).json();
  const activation = pending.find(row => row.username === username);
  assert(activation);
  const getLink = async id => {
    const result = await (await request(`/auth/reset-requests/${id}/link`, admin, 201, {})).json();
    return new URL(result.resetUrl).searchParams.get('token');
  };
  const token = await getLink(activation.idRequest);
  assert.equal((await (await request('/auth/password-link-status', null, 200, { token })).json()).valid, true);
  const firstPassword = randomBytes(24).toString('base64url');
  await request('/auth/reset-password', null, 200, { token, newPassword: firstPassword });
  await request('/auth/reset-password', null, 401, { token, newPassword: firstPassword });
  const activated = await login(username, firstPassword);
  await request('/auth/me', activated, 200);
  report.checks.push('Invitation, activation, connexion et refus du lien reutilise');
  await request('/auth/forgot-password', null, 202, { email });
  const resets = await (await request('/auth/reset-requests', admin, 200)).json();
  const reset = resets.find(row => row.username === username);
  assert(reset);
  const resetToken = await getLink(reset.idRequest);
  const secondPassword = randomBytes(24).toString('base64url');
  await request('/auth/reset-password', null, 200, { token: resetToken, newPassword: secondPassword });
  await request('/auth/login', null, 401, { username, password: firstPassword });
  await request('/auth/me', activated, 401);
  await request('/auth/refresh', activated, 401, {});
  await request('/auth/reset-password', null, 401, { token: resetToken, newPassword: secondPassword });
  const resetSession = await login(username, secondPassword);
  await request('/auth/me', resetSession, 200);
  report.checks.push('Reset, ancien mot de passe et anciennes sessions refuses, nouveau login valide');
  report.fixtureAccount = username;
  report.passed = true;
} catch (error) {
  report.error = error.code || (error instanceof assert.AssertionError ? error.message : 'Controle local impossible.');
  process.exitCode = 1;
} finally {
  if (created.length) {
    try { await client.query('UPDATE auth_refresh_sessions SET revoked_at=COALESCE(revoked_at,now()) WHERE id_session=ANY($1::int[])', [created]); }
    catch { report.cleanupFailed = true; process.exitCode = 1; report.passed = false; }
  }
  await client.end();
  mkdirSync(resolve(root, 'local'), { recursive: true });
  writeFileSync(resolve(root, 'local/validation-sessions.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report));
}
