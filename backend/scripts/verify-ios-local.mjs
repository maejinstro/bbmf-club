// Real TLS/native-origin checks against the isolated loopback proxy only.
import https from 'node:https';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import dotenv from 'dotenv';

const env = dotenv.parse(readFileSync('.env'));
assert.equal(env.DB_DATABASE, 'club_local_20261109');
assert(['localhost', '127.0.0.1', '::1'].includes(env.DB_HOST));
const ca = readFileSync('../local/ios-tls/localhost.crt');
const password = readFileSync('../local/comptes-demo.txt', 'utf8')
  .match(/Mot de passe commun\s*:\s*(\S+)/)?.[1];
assert(password);
const results = [];
function request(path, { method = 'GET', body, cookie, token, origin = 'capacitor://localhost' } = {}) {
  return new Promise((resolve, reject) => {
    const req = https.request({ hostname: '127.0.0.1', port: 9443,
      path: `/api/v1${path}`, method, ca, timeout: 10000,
      headers: { Origin: origin, 'Content-Type': 'application/json',
        ...(cookie ? { Cookie: cookie } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    }, res => {
      let text = '';
      res.setEncoding('utf8').on('data', chunk => text += chunk).on('end', () => {
        try { resolve({ status: res.statusCode, headers: res.headers, data: JSON.parse(text) }); }
        catch (error) { reject(error); }
      });
    });
    req.on('error', reject).on('timeout', () => req.destroy(new Error('Local request timeout')));
    req.end(body ? JSON.stringify(body) : undefined);
  });
}
for (const [username, role] of [['admin','admin'], ['coach','coach'], ['staff','staff'], ['coach_player','coach_player'], ['joueur01','player']]) {
  const login = await request('/auth/login', { method: 'POST', body: { username, password } });
  assert.equal(login.status, 200);
  assert.equal(login.data.user.role, role);
  const setCookie = login.headers['set-cookie'].find(value => value.startsWith('club_refresh='));
  assert.match(setCookie, /Path=\/api\/v1\/auth(?:;|$)/i);
  assert.match(setCookie, /HttpOnly/i);
  const cookie = setCookie.split(';')[0];
  try {
    assert.equal((await request('/auth/me', { token: login.data.accessToken })).status, 200);
    assert.equal((await request('/auth/refresh', { method: 'POST', cookie, body: {} })).status, 200);
  } finally {
    assert.equal((await request('/auth/logout', { method: 'POST', cookie, body: {} })).status, 200);
  }
  assert.equal((await request('/auth/refresh', { method: 'POST', cookie, body: {} })).status, 401);
  results.push({ role, passed: true });
}
assert.equal((await request('/auth/refresh', { method: 'POST', body: {}, origin: 'https://foreign.example' })).status, 403);
writeFileSync('../local/ios-tls-validation.json', JSON.stringify({ passed: true, checkedAt: new Date().toISOString(), roles: results,
  checks: ['TLS certificate and IP SAN verified', 'Native origin accepted', 'Foreign write rejected', 'Cookie path rewritten', 'Login/profile/refresh/logout'],
  limits: ['HTTP client validation; native cookie persistence must be tested separately.'] }, null, 2));
console.log('HTTPS local : cinq rôles, sessions, cookies et filtrage origine validés.');
