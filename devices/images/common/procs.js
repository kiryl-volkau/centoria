// Processes and files of one local user.
import { spawn } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';

/** pid list with the owner of each process. */
export function processes() {
  const all = [];
  for (const name of readdirSync('/proc')) {
    if (!/^\d+$/.test(name)) continue;
    try { all.push({ pid: Number(name), uid: statSync('/proc/' + name).uid }); } catch { /* it ended */ }
  }
  return all;
}

export function usage(pid) {
  try {
    const stat = readFileSync(`/proc/${pid}/stat`, 'latin1');
    const f = stat.slice(stat.lastIndexOf(')') + 2).split(' ');
    const m = readFileSync(`/proc/${pid}/statm`, 'latin1').split(' ');
    return { ticks: Number(f[11]) + Number(f[12]), bytes: Math.max(0, Number(m[1]) - Number(m[2])) * 4096, zombie: f[0] === 'Z' };
  } catch { return { ticks: 0, bytes: 0, zombie: true }; }
}

export function signalAll(uid, signal) {
  let n = 0;
  for (const p of processes()) if (p.uid === uid && !usage(p.pid).zombie) { try { process.kill(p.pid, signal); n++; } catch { /* it ended */ } }
  return n;
}

/** Repeats until nothing is left, because a program can start others while being stopped. */
export async function killAll(uid) {
  for (let i = 0; i < 40; i++) {
    if (signalAll(uid, 'SIGKILL') === 0) return true;
    await new Promise((r) => setTimeout(r, 25));
  }
  return false;
}

export const LIMIT_ARGS = (nproc, fsizeMb, nofile) => [`--nproc=${nproc}`, `--fsize=${fsizeMb * 1024 * 1024}`, `--nofile=${nofile}`, '--core=0', '--'];

/** Runs a command as a local user and collects bounded output. */
export function runAs(uid, command, args, { cwd = '/', env = {}, input, limit = 1024 * 1024, timeout = 10_000 } = {}) {
  return new Promise((resolve) => {
    const child = spawn('prlimit', [...LIMIT_ARGS(800, 512, 1024), command, ...args], {
      cwd, uid, gid: uid, env: { PATH: '/usr/local/bin:/usr/bin:/bin', LANG: 'C.UTF-8', ...env }, stdio: ['pipe', 'pipe', 'pipe'], detached: true,
    });
    const out = [];
    let size = 0;
    let err = '';
    let over = false;
    let late = false;
    const kill = () => { try { process.kill(-child.pid, 'SIGKILL'); } catch { /* it ended */ } };
    const t = setTimeout(() => { late = true; kill(); }, timeout);
    child.stdout.on('data', (d) => { size += d.length; if (size > limit) { over = true; kill(); } else out.push(d); });
    child.stderr.on('data', (d) => { if (err.length < 4000) err += d.toString(); });
    child.stdin.on('error', () => {});
    child.on('error', () => { clearTimeout(t); resolve({ code: 127, out: Buffer.alloc(0), err: 'not started', over, late }); });
    child.on('close', (code) => { clearTimeout(t); resolve({ code: code ?? 1, out: Buffer.concat(out), err, over, late }); });
    child.stdin.end(input);
  });
}
