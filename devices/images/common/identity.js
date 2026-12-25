// Who is asking. Two mechanisms:
// 1. On loopback the kernel says which local user owns the other end of a connection.
// 2. Between containers a short signed statement carries the result. Only the trusted services hold the key.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';

export const HEADER = 'x-gate-id';
const FRESH_MS = 60_000;

const mac = (key, body, method, host, path) => createHmac('sha256', key).update([body, method, host, path].join('\n')).digest();

/** who: { p: principal id, l: login, op } for a seated person, { s: service } for a service, { v: true } for a preview. */
export function sign(key, who, method, host, path) {
  const body = Buffer.from(JSON.stringify({ ...who, t: Date.now() })).toString('base64url');
  return body + '.' + mac(key, body, method, host, path).toString('base64url');
}

export function verify(key, value, method, host, path) {
  if (!key || typeof value !== 'string') return null;
  const [body, sum] = value.split('.');
  if (!body || !sum) return null;
  const want = mac(key, body, method, host, path);
  const got = Buffer.from(sum, 'base64url');
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  const who = JSON.parse(Buffer.from(body, 'base64url').toString());
  return Math.abs(Date.now() - who.t) < FRESH_MS ? who : null;
}

const hex4 = (ip) => ip.split('.').reverse().map((n) => Number(n).toString(16).padStart(2, '0')).join('').toUpperCase();
const port = (n) => n.toString(16).padStart(4, '0').toUpperCase();

/** User id that owns the client end of an accepted loopback connection, or null. */
export function peerUid(socket) {
  if (socket.peerUid !== undefined) return socket.peerUid;
  let uid = null;
  const remote = (socket.remoteAddress ?? '').replace('::ffff:', '');
  const local = (socket.localAddress ?? '').replace('::ffff:', '');
  if (remote.startsWith('127.') && local.startsWith('127.')) {
    const mapped = '0000000000000000FFFF0000';
    const a = hex4(remote) + ':' + port(socket.remotePort);
    const b = hex4(local) + ':' + port(socket.localPort);
    for (const [file, prefix] of [['/proc/net/tcp', ''], ['/proc/net/tcp6', mapped]]) {
      let table = '';
      try { table = readFileSync(file, 'latin1'); } catch { continue; }
      for (const line of table.split('\n')) {
        const f = line.trim().split(/\s+/);
        // Only an established socket still reports its real owner. Closed ones report user 0.
        if (f[1] === prefix + a && f[2] === prefix + b && f[3] === '01') { uid = Number(f[7]); break; }
      }
      if (uid !== null) break;
    }
  }
  socket.peerUid = uid;
  return uid;
}

/** A browser always names the page that sent a changing request. Refuse those that come from another address. */
export function foreignOrigin(req, host) {
  if (req.method === 'GET' || req.method === 'HEAD') return false;
  const origin = req.headers.origin;
  return origin !== undefined && origin !== 'http://' + host;
}
