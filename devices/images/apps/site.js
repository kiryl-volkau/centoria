// Serves releases that are only pages. No program of the author runs for them, so they need no place among the running
// programs. What visitors save through shared.js is kept here, one small store per application.
import { readFileSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';
import { Refusal, faultOf } from '../common/control.js';

const TYPES = { '.html': 'text/html; charset=utf-8', '.htm': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.woff2': 'font/woff2' };
const VALUE = 256 * 1024;
const STORE = 8 * 1024 * 1024;
const NAMES = 500;

// Runs in the visitor's page. The calls answer at once, so a page needs no waiting and no callbacks.
const HELPER = `(() => {
  const ask = (method, name, body) => {
    const r = new XMLHttpRequest();
    r.open(method, '/shared/' + encodeURIComponent(String(name)), false);
    r.send(body === undefined ? null : JSON.stringify(body));
    const v = r.status === 200 ? JSON.parse(r.responseText) : { fault: r.responseText || 'the program is not running' };
    if (v.fault) throw new Error('shared: ' + v.fault);
    return v.value;
  };
  const keep = (value) => { if (value === undefined) throw new Error('shared: there is no value to save'); return value; };
  Object.defineProperty(window, 'shared', { value: Object.freeze({
    me: ME,
    get: (name) => ask('GET', name),
    set: (name, value) => ask('PUT', name, keep(value)),
    list: (name) => { const v = ask('GET', name); return Array.isArray(v) ? v : v === null ? [] : [v]; },
    add: (name, value) => ask('POST', name, keep(value)),
    remove: (name, place) => ask('DELETE', name + (place === undefined ? '' : '/' + place)),
  }) });
})();
`;
const STYLE = '<style>body{font:17px/1.5 sans-serif;max-width:44rem;margin:1.5rem auto;padding:0 1rem;color:#222;background:#fdfcf8}input,textarea,button,select{font:inherit;padding:.3rem .5rem;margin:.2rem 0}</style>';

/** Completes a page: the frame it was written without, and the helper before any script of its own. */
export function complete(text, name) {
  const helper = /<script[^>]*src=["']?\/?shared\.js/i.test(text) ? '' : '<script src="/shared.js"></script>';
  if (!/<(!doctype|html|head|body)[\s>]/i.test(text)) return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${name}</title>${/<style|<link/i.test(text) ? '' : STYLE}${helper}</head><body>${text}</body></html>`;
  const head = /<head[^>]*>/i.exec(text) ?? /<html[^>]*>/i.exec(text) ?? /<!doctype[^>]*>/i.exec(text);
  const at = head ? head.index + head[0].length : 0;
  return text.slice(0, at) + (/<meta[^>]*charset/i.test(text) ? '' : '<meta charset="utf-8">') + helper + text.slice(at);
}

/** Scripts written inside a page, for a look at their syntax before the page is published. */
export function scriptsOf(text) {
  const all = [];
  for (const m of text.replace(/<!--[\s\S]*?-->/g, (x) => x.replace(/[^\n]/g, ' ')).matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const type = /type\s*=\s*["']?([^"'\s>]+)/i.exec(m[1])?.[1]?.toLowerCase() ?? '';
    const src = /src\s*=\s*["']?([^"'\s>]+)/i.exec(m[1])?.[1];
    if (type && type !== 'module' && !type.includes('javascript')) continue;
    all.push({ src, module: type === 'module', code: src ? '' : m[2], line: text.slice(0, m.index).split('\n').length });
  }
  return all;
}

export function createSite(db) {
  db.exec('CREATE TABLE IF NOT EXISTS shared (app TEXT NOT NULL, name TEXT NOT NULL, value TEXT NOT NULL, PRIMARY KEY (app, name)) WITHOUT ROWID;');
  const getOne = db.prepare('SELECT value FROM shared WHERE app = ? AND name = ?');
  const putOne = db.prepare('INSERT INTO shared VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET value = excluded.value');
  const dropOne = db.prepare('DELETE FROM shared WHERE app = ? AND name = ?');
  const sizeOf = db.prepare('SELECT COUNT(*) AS n, COALESCE(SUM(LENGTH(CAST(value AS BLOB)) + LENGTH(name)), 0) AS bytes FROM shared WHERE app = ?');

  /** Returns the value after the change. A list is the only thing that "add" and a numbered "remove" work on. */
  function change(app, method, path, body) {
    const cut = method === 'DELETE' ? /^(.*)\/(\d{1,6})$/.exec(path) : null;
    const name = cut ? cut[1] : path;
    if (!name || name.length > 100) throw new Refusal('invalid', 'the name must have 1 to 100 letters');
    const old = getOne.get(app, name)?.value;
    const now = old === undefined ? null : JSON.parse(old);
    if (method === 'GET' || method === 'HEAD') return now;
    if (method === 'DELETE') {
      if (!cut) { dropOne.run(app, name); return null; }
      if (Array.isArray(now)) { now.splice(Number(cut[2]), 1); putOne.run(app, name, JSON.stringify(now)); }
      return now;
    }
    let value;
    try { value = JSON.parse(body.toString('utf8')); } catch { throw new Refusal('invalid', 'the value cannot be read'); }
    if (method === 'POST') { if (now !== null && !Array.isArray(now)) throw new Refusal('invalid', `"${name}" is not a list`); value = [...(now ?? []), value]; } else if (method !== 'PUT') throw new Refusal('invalid', 'unknown request');
    const text = JSON.stringify(value);
    const have = sizeOf.get(app);
    if (Buffer.byteLength(text) > VALUE) throw new Refusal('exhausted', `"${name}" is full. One name holds at most 256 KB`);
    if (have.bytes - Buffer.byteLength(old ?? '') + Buffer.byteLength(text) > STORE || (old === undefined && have.n >= NAMES)) throw new Refusal('exhausted', 'the storage of this program is full');
    putOne.run(app, name, text);
    return value;
  }

  function file(live, path) {
    const root = realpathSync(live.dir);
    let at = join(root, normalize('/' + path));
    if (statSync(at).isDirectory()) at = join(at, readdirSync(at).includes('index.html') ? 'index.html' : 'index.htm');
    at = realpathSync(at);
    if (!at.startsWith(root + sep)) throw new Error('outside');
    return at;
  }

  return {
    /** Answers one request. Returns 'visit', 'save' or null for the count of uses. */
    serve(live, me, method, path, body, res) {
      const send = (status, type, data) => { res.sendDate = false; res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' }); res.end(method === 'HEAD' ? undefined : data); };
      let plain;
      try { plain = decodeURIComponent(path.split('?')[0]); } catch { send(400, 'text/plain', ''); return null; }
      if (plain.startsWith('/shared/')) {
        try { send(200, 'application/json', JSON.stringify({ value: change(live.app, method, plain.slice(8), body) })); return ['GET', 'HEAD'].includes(method) ? null : 'save'; }
        catch (e) { if (!(e instanceof Refusal)) console.error('shared', e.message); send(200, 'application/json', JSON.stringify({ fault: faultOf(e).message })); return null; }
      }
      if (method !== 'GET' && method !== 'HEAD') { send(405, 'text/plain; charset=utf-8', 'This page has no program that takes requests.'); return null; }
      if (plain === '/shared.js') { send(200, TYPES['.js'], HELPER.replace('ME', () => JSON.stringify(me ?? null))); return null; }
      try {
        const at = file(live, plain);
        const type = TYPES[extname(at).toLowerCase()] ?? 'application/octet-stream';
        const data = readFileSync(at);
        const html = type.startsWith('text/html');
        send(200, type, html ? complete(data.toString('utf8'), live.app) : data);
        return html && method === 'GET' ? 'visit' : null;
      } catch { send(404, 'text/plain; charset=utf-8', 'There is no such file in this program.'); return null; }
    },
    clear(app) { db.prepare('DELETE FROM shared WHERE app = ?').run(app); },
  };
}
