// Front of the published applications. Every request passes here, so uses are counted where they happen.
import { DatabaseSync } from 'node:sqlite';
import { createServer, request } from 'node:http';
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { faultOf, Refusal, serveControl } from '../common/control.js';
import { HEADER, peerUid, sign, verify } from '../common/identity.js';
import { createRunner, SLOTS } from './runner.js';

const RELEASE_LIMIT = 33 * 1024 * 1024;
const BODY_LIMIT = 16 * 1024 * 1024;
mkdirSync('/data/private', { recursive: true, mode: 0o700 });
chmodSync('/data', 0o711);
const CONFIG = '/data/private/config.json';
let config = existsSync(CONFIG) ? JSON.parse(readFileSync(CONFIG, 'utf8')) : {};
const db = new DatabaseSync('/data/private/state.db');
db.exec(`PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL;
  CREATE TABLE IF NOT EXISTS outbox (n INTEGER PRIMARY KEY, id TEXT NOT NULL, body TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS uses (app TEXT, who TEXT, kind TEXT, at INTEGER, PRIMARY KEY (app, who, kind)) WITHOUT ROWID;`);

// Receipts wait here until the hall has them in its log.
const put = db.prepare('INSERT INTO outbox (id, body) VALUES (?, ?)');
let flushing = null;
function event(body) { put.run(randomUUID(), JSON.stringify({ ...body, at: Date.now() })); flush(); }
function flush() {
  flushing ??= (async () => {
    await null; // with nothing to send the work would otherwise end before it is remembered, and never start again
    try {
      while (config.key) {
        const row = db.prepare('SELECT * FROM outbox ORDER BY n LIMIT 1').get();
        if (!row) break;
        const sent = await new Promise((resolve) => {
          const text = JSON.stringify({ id: row.id, ...JSON.parse(row.body) });
          const r = request({ host: 'hall', port: 80, method: 'POST', path: '/-/event', timeout: 5000, headers: { host: 'hall.local', 'content-length': Buffer.byteLength(text), [HEADER]: sign(config.key, { s: 'apps' }, 'POST', 'hall.local', '/-/event') } }, (res) => { res.resume(); res.on('end', () => resolve(res.statusCode === 200)); });
          r.on('timeout', () => r.destroy());
          r.on('error', () => resolve(false));
          r.end(text);
        });
        if (!sent) break;
        db.prepare('DELETE FROM outbox WHERE n = ?').run(row.n);
      }
    } finally { flushing = null; }
  })();
  return flushing;
}
setInterval(flush, 5000);

const runner = createRunner({ db, config: () => config, event });

const GAP = { visit: 30 * 60_000, dependency: 60 * 60_000, use: 60_000, save: 60_000 };
function count(live, kind, by, op, via) {
  const who = via ?? by;
  const at = Date.now();
  const last = db.prepare('SELECT at FROM uses WHERE app = ? AND who = ? AND kind = ?').get(live.app, who, kind)?.at ?? 0;
  if (at - last < GAP[kind]) return;
  db.prepare('INSERT INTO uses VALUES (?, ?, ?, ?) ON CONFLICT DO UPDATE SET at = excluded.at').run(live.app, who, kind, at);
  event({ kind: 'app_use', by, op, app: live.app, release: live.release, owner: live.owner, use: kind, self: by === live.owner });
}

/** A sentence of this service. The gate at the desk shows it as a page and never lets a program set this mark. */
const say = (res, status, text) => { res.sendDate = false; res.writeHead(status, { 'content-type': 'text/plain; charset=utf-8', 'x-gate-note': '1' }); res.end(text); };
const json = (res, value) => { res.sendDate = false; res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(value)); };

function body(req, limit) {
  return new Promise((resolve, reject) => {
    const parts = [];
    let size = 0;
    req.on('data', (d) => { size += d.length; if (size > limit) { reject(new Refusal('exhausted', 'That is too much at once.')); req.destroy(); } else parts.push(d); });
    req.on('end', () => resolve(Buffer.concat(parts)));
    req.on('error', reject);
  });
}

/** Who asks and for which address. Another application is recognized by its local user, everybody else by a signed statement. */
function asker(req) {
  const full = /^http:\/\//i.test(req.url) ? req.url : 'http://' + (req.headers.host ?? '') + req.url;
  let u;
  try { u = new URL(full); } catch { return null; }
  const at = { host: u.hostname, path: u.pathname + u.search, query: u.searchParams, name: u.pathname };
  const uid = peerUid(req.socket);
  if (uid !== null) { const app = runner.byUid(uid); return app ? { ...at, via: app } : null; }
  const me = verify(config.key, req.headers[HEADER], req.method, at.host, at.path);
  return me ? { ...at, me } : null;
}

const HOP = ['connection', 'keep-alive', 'proxy-connection', 'te', 'trailer', 'transfer-encoding', 'upgrade', 'expect'];
function headersFor(req, at, live) {
  const h = {};
  for (const [k, v] of Object.entries(req.headers)) if (!HOP.includes(k) && k !== HEADER && !k.startsWith('x-person') && k !== 'x-gate') h[k] = v;
  h.host = at.host;
  h['x-gate'] = live.key;
  if (at.me?.l) h['x-person'] = at.me.l;
  if (at.via) h['x-app'] = at.via.app; else delete h['x-app'];
  return h;
}

async function manage(req, res, at) {
  if (!at.me || at.me.v) { say(res, 404, 'This page does not exist.'); return; }
  try {
    const name = at.query.get('name') ?? '';
    if (at.name === '/-/list') { json(res, at.me.s ? { slots: SLOTS, apps: runner.list() } : { apps: runner.list().map(({ name, owner, maintainers, state }) => ({ name, owner, maintainers, state })) }); return; }
    if (req.method === 'GET' && /^[a-z0-9-]{2,32}$/.test(name)) {
      if (at.name === '/-/tree') { json(res, runner.tree(name)); return; }
      if (at.name === '/-/file') { json(res, runner.file(name, at.query.get('path') ?? '')); return; }
      if (at.name === '/-/files') { const r = await runner.pack(name); res.sendDate = false; res.writeHead(200, { 'content-type': 'application/octet-stream', 'x-release': r.release }); res.end(r.bytes); return; }
    }
    if (req.method !== 'POST' || !at.me.p || !/^[a-z][a-z0-9-]{0,30}[a-z0-9]$/.test(name)) throw new Refusal('invalid', 'A name has 2 to 32 plain letters, digits or dashes.');
    let done;
    if (at.name === '/-/release') done = await runner.build(at.me, name, at.query.get('source') ?? undefined, await body(req, RELEASE_LIMIT));
    else if (at.name === '/-/stop') done = await runner.stop(at.me, name);
    else if (at.name === '/-/start') done = await runner.start(at.me, name, at.query.get('release') ?? undefined);
    else if (at.name === '/-/clear') done = runner.clear(at.me, name);
    else throw new Refusal('not_found', 'This page does not exist.');
    await flush();
    json(res, done);
  } catch (e) { if (!(e instanceof Refusal)) console.error('manage', e); await flush(); json(res, { fault: faultOf(e) }); }
}

const server = createServer((req, res) => {
  const at = asker(req);
  if (!at) { say(res, 403, 'This request was refused.'); return; }
  if (at.host === 'apps.local') { if (at.name.startsWith('/-/')) manage(req, res, at); else { res.writeHead(302, { location: 'http://hall.local/apps' }); res.end(); } return; }
  const name = /^([a-z0-9-]+)\.apps\.local$/.exec(at.host)?.[1];
  const live = name && runner.live(name);
  if (!live) { say(res, name ? 503 : 404, name ? 'This program is not running. The page `apps` lists the ones that are.' : 'This page does not exist.'); return; }
  if (live.pages) {
    body(req, 1024 * 1024).then((data) => {
      const did = runner.serve(live, at.me?.l, req.method, at.path, data, res);
      if (at.via) { if (did && at.via.app !== name) count(live, 'dependency', at.via.owner, undefined, 'app:' + at.via.app); return; }
      if (did === 'save' && at.me.p) count(live, 'save', at.me.p, at.me.op);
      // A page can load another one in the background. Only what is shown counts as a visit.
      if (did === 'visit' && at.me.p && ((req.headers.accept ?? '').includes('text/html') || !/Mozilla/.test(req.headers['user-agent'] ?? ''))) count(live, 'visit', at.me.p, at.me.op);
    }).catch((e) => { if (!(e instanceof Refusal)) console.error('page', e); res.destroy(); });
    return;
  }
  const changing = !['GET', 'HEAD', 'OPTIONS'].includes(req.method);
  const mark = changing && at.me?.p ? runner.dataMark(name) : 0;
  let size = 0;
  const up = request({ host: '127.0.0.1', port: live.port, method: req.method, path: at.path, headers: headersFor(req, at, live) }, (back) => {
    const h = { ...back.headers };
    for (const k of [...HOP, 'x-gate-note']) delete h[k];
    // Applications share the parent address. None may set state for the others or for the services.
    if (h['set-cookie']) h['set-cookie'] = [h['set-cookie']].flat().map((c) => c.replace(/;\s*domain=[^;]*/gi, ''));
    res.sendDate = false;
    res.writeHead(back.statusCode ?? 502, h);
    back.pipe(res);
    if (back.statusCode >= 400) return;
    if (at.via) { if (at.via.app !== name) count(live, 'dependency', at.via.owner, undefined, 'app:' + at.via.app); return; }
    if (!at.me.p) return; // a preview for the operator is never a use
    if (changing) back.on('end', () => setTimeout(() => count(live, runner.dataMark(name) !== mark ? 'save' : 'use', at.me.p, at.me.op), 150));
    // Pictures, scripts and background requests of a page are not separate visits.
    else if (req.method === 'GET' && ((req.headers.accept ?? '').includes('text/html') || !/Mozilla/.test(req.headers['user-agent'] ?? ''))) count(live, 'visit', at.me.p, at.me.op);
  });
  up.setTimeout(60_000, () => up.destroy());
  up.on('error', () => { if (!res.headersSent) say(res, 502, 'This program does not answer.'); else res.destroy(); });
  res.on('close', () => up.destroy());
  req.on('data', (d) => { size += d.length; if (size > BODY_LIMIT) { req.destroy(); up.destroy(); } });
  req.pipe(up);
});
server.on('upgrade', (req, socket, head) => {
  const at = asker(req);
  const live = at && runner.live(/^([a-z0-9-]+)\.apps\.local$/.exec(at.host)?.[1] ?? '');
  if (!live || live.pages || at.me?.v) { socket.destroy(); return; }
  const up = request({ host: '127.0.0.1', port: live.port, method: 'GET', path: at.path, headers: { ...headersFor(req, at, live), connection: 'Upgrade', upgrade: req.headers.upgrade } });
  up.on('upgrade', (back, link, first) => {
    socket.write('HTTP/1.1 101 Switching Protocols\r\n' + Object.entries(back.headers).map(([k, v]) => `${k}: ${v}\r\n`).join('') + '\r\n');
    if (first.length) socket.write(first);
    if (head.length) link.write(head);
    link.on('error', () => socket.destroy());
    socket.on('error', () => link.destroy());
    link.pipe(socket).pipe(link);
    if (at.me?.p) count(live, 'use', at.me.p, at.me.op);
  });
  up.on('response', () => socket.destroy());
  up.on('error', () => socket.destroy());
  up.end();
});
server.on('connect', (_req, socket) => socket.destroy());
server.listen(80, '0.0.0.0');

serveControl({
  configure(next) {
    config = { key: next.key, uidBase: next.uidBase, people: next.people };
    writeFileSync(CONFIG + '.new', JSON.stringify(config), { mode: 0o600 });
    renameSync(CONFIG + '.new', CONFIG);
    runner.resume();
    flush();
  },
  flush: () => flush(),
  health: () => ({ storage: runner.used(), ready: !!config.key, running: runner.list().filter((a) => a.state === 'running').length, waiting: db.prepare('SELECT COUNT(*) AS n FROM outbox').get().n }),
});
runner.resume();
process.on('unhandledRejection', (e) => console.error('unhandled', e));
process.on('SIGTERM', () => process.exit(0));
