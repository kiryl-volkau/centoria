import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writePrivate } from './store.ts';

// Speech on macOS is reached through two small Swift programs kept beside this package as source.
// They are compiled into the private state directory on first use, so no binary is ever published.

const COMPILER = '/usr/bin/swiftc';
const env = (): NodeJS.ProcessEnv => ({ PATH: '/usr/bin:/bin:/usr/sbin:/sbin', HOME: process.env['HOME'] ?? '', LANG: 'en_US.UTF-8' });

export function run(command: string, args: string[], timeoutMs: number, maxBytes = 1_000_000): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      stdio: ['ignore', 'pipe', 'ignore'],
      shell: false,
      env: env(),
    });
    const chunks: Buffer[] = [];
    let size = 0;
    const timer = setTimeout(() => child.kill('SIGKILL'), timeoutMs);
    child.stdout.on('data', (c: Buffer) => {
      size += c.length;
      if (size > maxBytes) child.kill('SIGKILL');
      else chunks.push(c);
    });
    child.on('error', (e) => { clearTimeout(timer); reject(e); });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0) resolve(Buffer.concat(chunks).toString('utf8'));
      else reject(new Error('The local speech command failed'));
    });
  });
}


export class NoCompiler extends Error {}

/** The path of the ready program. Compiles only when the source changed. */
export async function compiled(source: URL, stateDir: string, name: string): Promise<string> {
  if (process.platform !== 'darwin' || !existsSync(COMPILER)) throw new NoCompiler('No Swift compiler');
  // Without the command line tools the compiler's name is only a stub that opens an installer.
  if (!(await run('/usr/bin/xcode-select', ['-p'], 5_000).catch(() => '')).trim()) throw new NoCompiler('No command line tools');
  const from = fileURLToPath(source);
  const dir = join(stateDir, 'native');
  const program = join(dir, name);
  const mark = createHash('sha256').update(await readFile(from)).digest('hex');
  if (existsSync(program) && (await readFile(`${program}.sha256`, 'utf8').catch(() => '')) === mark) return program;
  await mkdir(dir, { recursive: true, mode: 0o700 });
  const fresh = `${program}.${randomBytes(4).toString('hex')}`;
  try {
    await run(COMPILER, ['-parse-as-library', '-O', from, '-o', fresh], 180_000);
    await rename(fresh, program);
  } finally { await rm(fresh, { force: true }); }
  await writePrivate(`${program}.sha256`, mark);
  return program;
}

export interface Talker { ask(request: Record<string, unknown>, timeoutMs: number): Promise<boolean>; close(): void }

/** One long-lived program that answers lines of JSON. It is started again after a failure. */
export function talker(program: string): Talker {
  let child: ChildProcessWithoutNullStreams | undefined;
  let count = 0;
  const asked = new Map<string, (ok: boolean) => void>();
  function start(): ChildProcessWithoutNullStreams {
    const mine = spawn(program, [], { shell: false, env: env() });
    let pending = '';
    const gone = (): void => {
      if (child !== mine) return;
      child = undefined;
      for (const settle of [...asked.values()]) settle(false);
    };
    mine.stdout.on('data', (c: Buffer) => {
      pending += c.toString('utf8');
      for (let end = pending.indexOf('\n'); end >= 0; end = pending.indexOf('\n')) {
        const line = pending.slice(0, end);
        pending = pending.slice(end + 1);
        try { const a = JSON.parse(line) as { id?: string; ok?: boolean }; asked.get(a.id ?? '')?.(a.ok === true); } catch { /* not an answer */ }
      }
    });
    mine.stderr.resume();
    mine.stdin.on('error', gone);
    mine.on('error', gone);
    mine.on('close', gone);
    // It must not keep the server alive by itself.
    mine.unref();
    return mine;
  }
  return {
    ask(request, timeoutMs) {
      const id = String(++count);
      return new Promise((resolve) => {
        const timer = setTimeout(() => { child?.kill('SIGKILL'); settle(false); }, timeoutMs);
        const settle = (ok: boolean): void => { clearTimeout(timer); asked.delete(id); resolve(ok); };
        asked.set(id, settle);
        child ??= start();
        child.stdin.write(`${JSON.stringify({ ...request, id })}\n`);
      });
    },
    close() { child?.stdin.end(); child?.kill(); },
  };
}
