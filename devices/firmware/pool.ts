// Parent side of the controller processes. Batches wakes, enforces the hard fuse and restarts a stuck process.
import { fork } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { createHash } from 'node:crypto';
import { realpathSync } from 'node:fs';
import { dirname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FIRMWARE_LIMITS } from '../../shared/devices.ts';
import type { FirmwareJob, FirmwareResult } from '../../shared/devices.ts';
import type { FromWorker, ToWorker, WireJob } from './wire.ts';

const WORKERS = 2;
const HEAP_MB = 160;
const CHUNK = 64;
/** A healthy process reports at least every wallMs plus its flush interval. Silence for this long means it hangs. */
const FUSE_MS = 1500;
const READY_MS = 15_000;
const KNOWN_SOURCES = 256;

export const fingerprintOf = (source: string): string => createHash('sha256').update(source, 'utf8').digest('hex');

interface Waiting { job: FirmwareJob; check: boolean; alone: boolean; done(r: FirmwareResult): void }

interface Unit {
  child?: ChildProcess;
  ready: boolean;
  known: Map<string, string>;
  sent: Map<number, Waiting>;
  queue: Waiting[];
  fuse?: NodeJS.Timeout;
  failures: number;
}

export interface FirmwarePool {
  check(source: string): Promise<{ ok: true; fingerprint: string } | { ok: false; fault: string }>;
  wake(job: FirmwareJob): Promise<FirmwareResult>;
  state(): { state: 'running' | 'stopped' | 'unavailable'; detail?: string };
  stop(): void;
}

export function createFirmwarePool(log: (line: string) => void, changed: () => void): FirmwarePool {
  const units: Unit[] = Array.from({ length: WORKERS }, () => ({ ready: false, known: new Map(), sent: new Map(), queue: [], failures: 0 }));
  let n = 0;
  let pumping = false;
  let problem: string | undefined;

  const failed = (w: Waiting, fault: string): void => w.done({ device: w.job.device, ok: false, memory: w.job.memory, outputs: {}, log: [], fault });

  function launch(u: Unit): void {
    const script = fileURLToPath(new URL('./worker.ts', import.meta.url));
    // The only readable paths are the worker, the shared limits and the installed packages.
    const root = realpathSync(join(dirname(script), '..', '..'));
    const packages = realpathSync(fileURLToPath(import.meta.resolve('quickjs-emscripten'))).split(sep + 'node_modules' + sep)[0] + sep + 'node_modules';
    const reads = [join(root, 'devices', 'firmware'), join(root, 'shared'), join(root, 'package.json'), join(root, 'node_modules'), packages];
    const child = fork(script, [], {
      env: { TZ: 'UTC', NODE_NO_WARNINGS: '1' },
      execArgv: [`--max-old-space-size=${HEAP_MB}`, '--permission', ...reads.map((p) => `--allow-fs-read=${p}`)],
      stdio: ['ignore', 'ignore', 'pipe', 'ipc'],
      serialization: 'advanced',
    });
    u.child = child;
    u.ready = false;
    u.known.clear();
    let said = '';
    child.stderr?.on('data', (d: Buffer) => { if (said.length < 2000) said += d.toString(); });
    u.fuse = setTimeout(() => child.kill('SIGKILL'), READY_MS);
    child.on('message', (raw) => {
      if (u.child !== child) return;
      const m = raw as FromWorker;
      if (m.ready) { u.ready = true; u.failures = 0; if (problem) { problem = undefined; } changed(); }
      for (const d of m.done) {
        const w = u.sent.get(d.n);
        if (!w) continue;
        u.sent.delete(d.n);
        w.done(d.result);
      }
      arm(u);
      if (u.sent.size === 0) feed(u);
    });
    const gone = (why: string): void => {
      if (u.child !== child) return;
      u.child = undefined;
      const wasReady = u.ready;
      u.ready = false;
      clearTimeout(u.fuse);
      const lost = [...u.sent.values()];
      u.sent.clear();
      if (!wasReady) {
        u.failures++;
        log(`controllers: process did not start (${why}) ${said.split('\n').find((l) => l.includes('Error')) ?? ''}`.trim());
        if (u.failures >= 3) {
          problem = 'the controller process cannot start';
          for (const w of [...lost, ...u.queue.splice(0)]) failed(w, 'controllers are unavailable');
          changed();
          return;
        }
      }
      // A job that was alone when the process died is the culprit. Otherwise run each lost job alone to find it.
      for (const w of lost.reverse()) {
        if (w.alone) { log(`controllers: stopped a program that hung (${w.job.fingerprint.slice(0, 12)})`); failed(w, 'the controller hung and was stopped'); }
        else { w.alone = true; u.queue.unshift(w); }
      }
      if (u.queue.length) launch(u);
    };
    child.on('error', (e) => gone(e.message));
    child.on('exit', (code, signal) => gone(signal ?? String(code)));
  }

  function arm(u: Unit): void {
    clearTimeout(u.fuse);
    u.fuse = undefined;
    const child = u.child;
    if (u.sent.size && child) u.fuse = setTimeout(() => child.kill('SIGKILL'), FUSE_MS);
  }

  function feed(u: Unit): void {
    if (!u.queue.length || u.sent.size) return;
    if (!u.child) { launch(u); return; }
    if (!u.ready) return;
    const take = u.queue[0]!.alone ? u.queue.splice(0, 1) : u.queue.splice(0, Math.max(1, Math.min(CHUNK, u.queue.findIndex((w) => w.alone) === -1 ? CHUNK : u.queue.findIndex((w) => w.alone))));
    const out: ToWorker = { jobs: [] };
    if (u.known.size > KNOWN_SOURCES) { u.known.clear(); out.forget = true; }
    for (const w of take) {
      const { source, ...rest } = w.job;
      const wire: WireJob = { ...rest, n: ++n };
      if (w.check) wire.check = true;
      const had = u.known.get(w.job.fingerprint);
      if (had !== source) {
        if (fingerprintOf(source) !== w.job.fingerprint) { failed(w, 'the program does not match its fingerprint'); continue; }
        u.known.set(w.job.fingerprint, source);
        wire.source = source;
      }
      u.sent.set(wire.n, w);
      out.jobs.push(wire);
    }
    if (!out.jobs.length) { if (out.forget) u.child.send(out); feed(u); return; }
    u.child.send(out);
    arm(u);
  }

  function push(job: FirmwareJob, check: boolean): Promise<FirmwareResult> {
    return new Promise((done) => {
      const u = units.reduce((a, b) => (b.queue.length + b.sent.size < a.queue.length + a.sent.size ? b : a));
      if (u.failures >= 3) u.failures = 2; // one more try per request after a failed start
      u.queue.push({ job, check, alone: false, done });
      if (pumping) return;
      pumping = true;
      setImmediate(() => { pumping = false; for (const x of units) feed(x); });
    });
  }

  return {
    async check(source) {
      if (typeof source !== 'string' || !source.trim()) return { ok: false, fault: 'the program is empty' };
      if (Buffer.byteLength(source) > FIRMWARE_LIMITS.sourceBytes) return { ok: false, fault: 'the program is too large' };
      const fingerprint = fingerprintOf(source);
      const r = await push({ device: 'check', fingerprint, source, memory: '', time: 0, reason: 'install', inputs: {} }, true);
      return r.ok ? { ok: true, fingerprint } : { ok: false, fault: r.fault ?? 'the program could not be read' };
    },
    wake: (job) => push(job, false),
    state: () => (problem ? { state: 'unavailable', detail: problem } : { state: 'running' }),
    stop() {
      for (const u of units) {
        const child = u.child;
        u.child = undefined;
        clearTimeout(u.fuse);
        for (const w of [...u.sent.values(), ...u.queue.splice(0)]) failed(w, 'controllers are stopped');
        u.sent.clear();
        u.ready = false;
        child?.kill('SIGKILL');
      }
    },
  };
}
