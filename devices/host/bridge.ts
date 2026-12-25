// One long-lived JSON lines conversation with a container, carried by "docker exec -i".
import { spawn } from 'node:child_process';
import type { ChildProcessWithoutNullStreams } from 'node:child_process';
import type { Fault } from '../../shared/units.ts';
import { dockerEnv } from './run.ts';

export class DeviceFault extends Error {
  readonly fault: Fault;
  constructor(fault: Fault) { super(fault.message); this.fault = fault; }
}
export const away = (): DeviceFault => new DeviceFault({ code: 'unavailable', message: 'The service does not answer.', retryable: true });

export interface BridgeOptions {
  container: string;
  /** Called on every new connection before other calls are let through. */
  greet(call: Bridge['call']): Promise<void>;
  onEvent(event: string, data: unknown): void;
  onAsk(event: string, data: unknown): Promise<unknown>;
  onState(connected: boolean): void;
}
export interface Bridge {
  call<T>(name: string, args?: unknown, timeout?: number): Promise<T>;
  readonly connected: boolean;
  /** Resolves when greeted, or after ms with the current state. */
  ready(ms: number): Promise<boolean>;
  close(): void;
}

interface Message { id?: number; ok?: boolean; value?: unknown; fault?: Fault; event?: string; ask?: string; data?: unknown }

export function openBridge(options: BridgeOptions): Bridge {
  let child: ChildProcessWithoutNullStreams | undefined;
  let connected = false;
  let closed = false;
  let next = 0;
  let wait = 500;
  let timer: NodeJS.Timeout | undefined;
  const open = new Map<number, { resolve(v: unknown): void; reject(e: Error): void; timer: NodeJS.Timeout }>();
  const waiting = new Set<() => void>();

  function send<T>(name: string, args: unknown, timeout: number): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const c = child;
      if (!c || c.exitCode !== null) { reject(away()); return; }
      const id = ++next;
      const t = setTimeout(() => { open.delete(id); reject(new DeviceFault({ code: 'timeout', message: 'The service took too long.', retryable: true })); }, timeout);
      open.set(id, { resolve: (v) => resolve(v as T), reject, timer: t });
      c.stdin.write(JSON.stringify({ id, call: name, args: args ?? {} }) + '\n');
    });
  }

  async function receive(line: string): Promise<void> {
    let m: Message;
    try { m = JSON.parse(line) as Message; } catch { return; }
    if (m.id !== undefined) {
      const o = open.get(m.id);
      if (!o) return;
      open.delete(m.id);
      clearTimeout(o.timer);
      if (m.ok) o.resolve(m.value); else o.reject(new DeviceFault(m.fault ?? { code: 'internal', message: 'The operation failed.' }));
    } else if (m.ask) {
      const value = await options.onAsk(m.event ?? '', m.data).catch(() => undefined);
      child?.stdin.write(JSON.stringify({ answer: m.ask, value }) + '\n');
    } else if (m.event) options.onEvent(m.event, m.data);
  }

  function connect(): void {
    if (closed) return;
    const c = spawn('docker', ['exec', '-i', options.container, 'node', '/opt/desk/common/bridge.js'], { env: dockerEnv(), stdio: ['pipe', 'pipe', 'pipe'] });
    child = c;
    let parts: Buffer[] = [];
    c.stdout.on('data', (chunk: Buffer) => {
      let from = 0;
      for (;;) {
        const at = chunk.indexOf(10, from);
        if (at === -1) break;
        parts.push(chunk.subarray(from, at));
        const line = Buffer.concat(parts).toString('utf8');
        parts = [];
        from = at + 1;
        if (line) void receive(line);
      }
      if (from < chunk.length) parts.push(chunk.subarray(from));
    });
    c.stderr.on('data', () => {});
    c.stdin.on('error', () => {});
    let over = false;
    const lost = (): void => {
      if (over) return;
      over = true;
      if (child === c) child = undefined;
      for (const [id, o] of open) { clearTimeout(o.timer); open.delete(id); o.reject(away()); }
      if (connected) { connected = false; options.onState(false); }
      if (!closed) { timer = setTimeout(connect, wait); wait = Math.min(15_000, wait * 2); }
    };
    c.on('error', lost);
    c.on('close', lost);
    options.greet((name, args, timeout) => send(name, args, timeout ?? 30_000)).then(() => {
      if (child !== c || closed) return;
      connected = true;
      wait = 500;
      options.onState(true);
      for (const w of waiting) w();
      waiting.clear();
    }, () => c.kill());
  }
  connect();

  return {
    call: (name, args, timeout) => (connected ? send(name, args, timeout ?? 30_000) : Promise.reject(away())),
    get connected() { return connected; },
    ready(ms) {
      if (connected) return Promise.resolve(true);
      return new Promise((resolve) => {
        const done = (): void => { clearTimeout(t); waiting.delete(done); resolve(connected); };
        const t = setTimeout(done, ms);
        waiting.add(done);
      });
    },
    close() { closed = true; clearTimeout(timer); child?.stdin.end(); child?.kill(); },
  };
}
