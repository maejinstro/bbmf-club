// TLS endpoint for the isolated iOS simulator. No remote forwarding.
import https from 'node:https';
import http from 'node:http';
import { readFileSync, existsSync, writeFileSync } from 'node:fs';
import { timingSafeEqual } from 'node:crypto';

const root = new URL('../../local/ios-tls/', import.meta.url);
const server = https.createServer({
  key: readFileSync(new URL('localhost.key', root)),
  cert: readFileSync(new URL('localhost.crt', root)),
}, (req, res) => {
  // XCTest control belongs only to this loopback test proxy, never the app API.
  if (req.url === '/__iosqa/network' && req.method === 'POST') {
    const tokenFile = new URL('../../local/ios-xctest/control-token', import.meta.url);
    const expected = existsSync(tokenFile) ? readFileSync(tokenFile) : Buffer.alloc(0);
    const received = Buffer.from(String(req.headers['x-ios-qa-token'] ?? ''));
    if (!expected.length || expected.length !== received.length || !timingSafeEqual(expected, received)) {
      res.writeHead(403).end(); return;
    }
    let body = '';
    req.on('data', chunk => { body += chunk; if (body.length > 1024) req.destroy(); });
    req.on('end', () => {
      let mode;
      try { mode = JSON.parse(body).mode; } catch { res.writeHead(400).end(); return; }
      if (!['online', 'offline', 'stalled'].includes(mode)) { res.writeHead(400).end(); return; }
      writeFileSync(new URL('../../local/ios-network.json', import.meta.url), JSON.stringify({mode}));
      res.writeHead(200, {'Content-Type':'application/json'}).end('{"ok":true}');
    });
    return;
  }
  // Local-only faults, without changing the host network or disabling TLS.
  const faultFile = new URL('../../local/ios-network.json', import.meta.url);
  let mode = 'online';
  if (existsSync(faultFile)) {
    try { mode = JSON.parse(readFileSync(faultFile, 'utf8')).mode; }
    catch { req.socket.destroy(); return; }
  }
  const authPath = req.url?.split('?')[0];
  const traceAuth = /^\/api\/v1\/auth\/(?:login|refresh|logout)$/.test(authPath ?? '');
  if (traceAuth) console.log(JSON.stringify({at:new Date().toISOString(),path:authPath,mode,
    hasRefreshCookie:/(?:^|;\s*)club_refresh=/.test(req.headers.cookie ?? '')}));
  if (mode === 'offline') { req.socket.destroy(); return; }
  if (mode === 'stalled') { req.socket.setTimeout(30000, () => req.socket.destroy()); return; }
  if (!req.url?.startsWith('/api/v1/')) {
    res.writeHead(404).end();
    return;
  }
  const upstream = http.request({
    hostname: '127.0.0.1', port: 3100,
    path: req.url.slice('/api/v1'.length), method: req.method,
    headers: { ...req.headers, host: '127.0.0.1:3100' },
    timeout: 15000,
  }, response => {
    if (traceAuth) console.log(JSON.stringify({at:new Date().toISOString(),path:authPath,status:response.statusCode}));
    const headers = { ...response.headers };
    if (headers['set-cookie']) {
      headers['set-cookie'] = headers['set-cookie'].map(cookie =>
        cookie.replace(/Path=\/auth(?=;|$)/i, 'Path=/api/v1/auth'));
    }
    res.writeHead(response.statusCode ?? 502, headers);
    response.pipe(res);
  });
  upstream.on('timeout', () => upstream.destroy(new Error('Local API timeout')));
  upstream.on('error', () => {
    if (!res.headersSent) res.writeHead(502, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ message: 'API locale indisponible.' }));
  });
  req.on('aborted', () => upstream.destroy());
  req.pipe(upstream);
});
server.listen(9443, '127.0.0.1', () => console.log('API iOS locale : https://127.0.0.1:9443/api/v1'));
