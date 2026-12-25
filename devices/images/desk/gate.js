// The only way from the desk to the local services. It learns from the kernel which local user opened a
// connection, so a program can only ever act as the person it runs for.
import { createServer, request } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { HEADER, foreignOrigin, peerUid, sign } from '../common/identity.js';

const DROP = ['connection', 'keep-alive', 'proxy-connection', 'proxy-authorization', 'te', 'trailer', 'transfer-encoding', 'upgrade', 'expect'];
const HIDE = ['date', 'server', 'x-powered-by', 'last-modified', 'alt-svc'];
const DOCS = '/opt/docs';
const PUSH_LIMIT = 64 * 1024 * 1024;
const REPOSITORIES_KB = 256 * 1024;
// Copies are asked for on a page of the hall and carried out here, where the person's files are.
const COPY = /^\/(apps\/[a-z0-9-]{1,32}|code\/[\w.-]+\/[\w.-]+)\/copy$/;
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8' };

export function escape(s) { return String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';'); }

/** After a form is sent the answer may lead to another local address. */
export const FORMS = "form-action 'self' http://hall.local http://desk.local http://*.apps.local";

export function say(res, status, body, type = 'text/plain; charset=utf-8') {
  res.sendDate = false;
  res.writeHead(status, { 'content-type': type, 'x-frame-options': 'DENY', 'content-security-policy': "default-src 'self' 'unsafe-inline'; frame-ancestors 'none'; " + FORMS, 'cache-control': 'no-store' });
  res.end(body);
}

/** who(uid) returns {p, l, op} for the seated person, {v, app} for a preview, or null. pages serves desk.local. */
export function openGate({ secrets, who, pages, bench }) {
  const target = (host) => (host === 'hall.local' ? 'hall' : host === 'code.local' ? 'code' : host === 'apps.local' || /^[a-z0-9-]+\.apps\.local$/.test(host) ? 'apps' : null);

  function place(req) {
    // Both plain requests and requests made through a proxy setting arrive here.
    const full = /^http:\/\//i.test(req.url) ? req.url : 'http://' + (req.headers.host ?? '') + req.url;
    try { const u = new URL(full); return u.port ? null : { host: u.hostname, path: u.pathname + u.search, url: u }; } catch { return null; }
  }

  function headersFor(req, host, path, me, service) {
    const { code } = secrets();
    const h = {};
    for (const [k, v] of Object.entries(req.headers)) {
      if (DROP.includes(k) || k === HEADER || k.startsWith('x-forwarded') || k.startsWith('x-person') || k === 'x-real-ip' || k === 'forwarded' || k === code) continue;
      h[k] = v;
    }
    h.host = host;
    if (service === 'code') { if (me.l) h[code] = me.l; } else h[HEADER] = sign(secrets().key, me, req.method, host, path);
    return h;
  }

  /** The code host has no quota of its own. A person whose repositories are full can still remove some there. */
  function full(me) {
    return new Promise((resolve) => {
      const r = request({ host: 'code', port: 80, path: '/api/v1/user/repos?limit=50', timeout: 5000, headers: { host: 'code.local', [secrets().code]: me.l } }, (res) => {
        const parts = [];
        res.on('data', (d) => parts.push(d));
        res.on('end', () => { try { resolve(JSON.parse(Buffer.concat(parts).toString('utf8')).filter((x) => x.owner?.login === me.l).reduce((n, x) => n + (x.size ?? 0), 0) > REPOSITORIES_KB); } catch { resolve(false); } });
      });
      r.on('timeout', () => r.destroy());
      r.on('error', () => resolve(false));
      r.end();
    });
  }

  function documents(res, path) {
    let file = join(DOCS, normalize('/' + decodeURIComponent(path.split('?')[0])));
    try { if (statSync(file).isDirectory()) { if (!path.endsWith('/')) { res.writeHead(302, { location: path + '/' }); res.end(); return; } file = join(file, 'index.html'); } statSync(file); }
    catch { pages.problem(res, 404, 'This page does not exist.'); return; }
    res.sendDate = false;
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'content-security-policy': "default-src 'self' 'unsafe-inline'; frame-ancestors 'none'" });
    createReadStream(file).on('error', () => res.destroy()).pipe(res);
  }

  const server = createServer(async (req, res) => {
    try {
      const at = place(req);
      const me = who(peerUid(req.socket));
      if (!at) { pages.problem(res, 404, 'This page does not exist.'); return; }
      if (!me || !secrets().key) { say(res, 403, 'Nobody is seated.'); return; }
      if (foreignOrigin(req, at.host)) { say(res, 403, 'Refused.'); return; }
      if (me.v && (at.host !== me.app + '.apps.local' || (req.method !== 'GET' && req.method !== 'HEAD'))) { say(res, 403, 'Refused.'); return; }
      if (at.host === 'docs.local') { documents(res, at.path); return; }
      if (at.host === 'desk.local' || (at.host === 'hall.local' && req.method === 'POST' && COPY.test(at.url.pathname))) { await pages.handle(req, res, at.url); return; }
      if (at.host === 'bench.local') { await bench(req, res, at.url); return; }
      const service = target(at.host);
      if (!service) { pages.problem(res, 404, 'There is nothing at that address.'); return; }
      if (service === 'apps' && at.path.startsWith('/-/')) { pages.problem(res, 404, 'This page does not exist.'); return; }
      if (service === 'code' && /^\/(api\/v1\/version|api\/swagger|admin|user\/logout)(\/|$|\?)/.test(at.path)) { pages.problem(res, 404, 'This page does not exist.'); return; }
      const push = service === 'code' && at.url.pathname.endsWith('/git-receive-pack') && req.method === 'POST';
      if (push && (await full(me))) { say(res, 507, 'Your repositories are full.'); return; }
      const up = request({ host: service, port: 80, method: req.method, path: at.path, headers: headersFor(req, at.host, at.path, me, service) }, (back) => {
        const h = { ...back.headers };
        for (const k of [...DROP, ...HIDE]) delete h[k];
        res.sendDate = false;
        // A sentence of the service itself, not a page of a published program.
        if (h['x-gate-note'] && (req.headers.accept ?? '').includes('text/html')) { const parts = []; back.on('data', (d) => parts.push(d)); back.on('end', () => pages.problem(res, back.statusCode ?? 502, Buffer.concat(parts).toString('utf8'))); return; }
        delete h['x-gate-note'];
        res.writeHead(back.statusCode ?? 502, h);
        back.pipe(res);
      });
      up.setTimeout(60_000, () => up.destroy(new Error('late')));
      up.on('error', () => { if (!res.headersSent) pages.problem(res, 502, 'The service does not answer.'); else res.destroy(); });
      res.on('close', () => up.destroy());
      let sent = 0;
      if (push) req.on('data', (d) => { sent += d.length; if (sent > PUSH_LIMIT) { up.destroy(); req.destroy(); } });
      req.pipe(up);
    } catch (e) { console.error('gate', e); if (!res.headersSent) say(res, 500, 'The request failed.'); else res.destroy(); }
  });

  server.on('upgrade', (req, socket, head) => {
    const at = place(req);
    const me = who(peerUid(socket));
    const origin = req.headers.origin;
    if (!at || !me || me.v || target(at.host) !== 'apps' || at.host === 'apps.local' || (origin !== undefined && origin !== 'http://' + at.host)) { socket.destroy(); return; }
    const up = request({ host: 'apps', port: 80, method: 'GET', path: at.path, headers: { ...headersFor(req, at.host, at.path, me, 'apps'), connection: 'Upgrade', upgrade: req.headers.upgrade } });
    up.on('upgrade', (back, link, first) => {
      socket.write('HTTP/1.1 101 Switching Protocols\r\n' + Object.entries(back.headers).filter(([k]) => !HIDE.includes(k)).map(([k, v]) => `${k}: ${v}\r\n`).join('') + '\r\n');
      if (first.length) socket.write(first);
      if (head.length) link.write(head);
      link.on('error', () => socket.destroy());
      socket.on('error', () => link.destroy());
      link.pipe(socket).pipe(link);
    });
    up.on('response', () => socket.destroy());
    up.on('error', () => socket.destroy());
    up.end();
  });
  server.on('connect', (_req, socket) => socket.destroy());
  server.listen(80, '127.0.0.1');
  return server;
}
