// Private control socket of one container. The host reaches it through bridge.js over stdio.
import { createServer } from 'node:net';
import { chmodSync, mkdirSync, rmSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

export const SOCKET = '/run/ctl/ctl.sock';
const MAX_LINE = 48 * 1024 * 1024;

export class Refusal extends Error {
  constructor(code, message, extra) { super(message); this.code = code; Object.assign(this, extra); }
}

export const faultOf = (e) => (e instanceof Refusal ? { code: e.code, message: e.message, ...(e.retryable ? { retryable: true } : {}) } : { code: 'internal', message: 'The operation failed.' });

export function lines(socket, onLine) {
  let parts = [];
  let size = 0;
  socket.on('data', (chunk) => {
    let from = 0;
    for (;;) {
      const at = chunk.indexOf(10, from);
      if (at === -1) break;
      parts.push(chunk.subarray(from, at));
      const line = Buffer.concat(parts).toString('utf8');
      parts = []; size = 0; from = at + 1;
      if (line) onLine(line);
    }
    if (from < chunk.length) { parts.push(chunk.subarray(from)); size += chunk.length - from; }
    if (size > MAX_LINE) socket.destroy();
  });
}

/** handlers: name to async function(args). Returns emit for events and ask for questions to the host. */
export function serveControl(handlers) {
  const clients = new Set();
  const asked = new Map();
  mkdirSync('/run/ctl', { recursive: true, mode: 0o700 });
  rmSync(SOCKET, { force: true });
  const server = createServer((socket) => {
    clients.add(socket);
    const send = (m) => { if (!socket.destroyed) socket.write(JSON.stringify(m) + '\n'); };
    socket.on('error', () => {});
    socket.on('close', () => { clients.delete(socket); });
    lines(socket, async (line) => {
      let m;
      try { m = JSON.parse(line); } catch { return; }
      if (m.answer) { const a = asked.get(m.answer); asked.delete(m.answer); a?.(m.value); return; }
      const h = Object.hasOwn(handlers, m.call) ? handlers[m.call] : undefined;
      if (!h) { send({ id: m.id, ok: false, fault: { code: 'invalid', message: 'Unknown call.' } }); return; }
      try { send({ id: m.id, ok: true, value: (await h(m.args ?? {})) ?? null }); }
      catch (e) {
        if (!(e instanceof Refusal)) console.error(m.call, e);
        send({ id: m.id, ok: false, fault: faultOf(e) });
      }
    });
  });
  const old = process.umask(0o177);
  server.listen(SOCKET, () => chmodSync(SOCKET, 0o600));
  process.umask(old);
  const emit = (event, data) => { const l = JSON.stringify({ event, data }) + '\n'; for (const c of clients) c.write(l); };
  const ask = (event, data, ms) => new Promise((resolve) => {
    if (!clients.size) { resolve(undefined); return; }
    const id = randomUUID();
    const t = setTimeout(() => { asked.delete(id); resolve(undefined); }, ms);
    asked.set(id, (v) => { clearTimeout(t); resolve(v); });
    // Only the most recent connection is the live host.
    [...clients].at(-1).write(JSON.stringify({ event, ask: id, data }) + '\n');
  });
  return { emit, ask, connected: () => clients.size > 0 };
}
