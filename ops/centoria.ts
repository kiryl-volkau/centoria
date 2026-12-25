// pnpm start [world] | stop | status | worlds | world <name> [board] | voice <minutes>. One local server in the background, one open world at a time.
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { closeSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { join, resolve } from 'node:path';
import { DOLLARS_PER_MINUTE } from '../minds/live/limits.ts';
import { BASE, NAME, ROOT, currentWorld, readConfig, worldDir } from '../server/config.ts';

const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms)), own = !!process.env.CENTORIA_DATA;
const alive = (pidPath: string, what: string): number | undefined => {
  if (!existsSync(pidPath)) return undefined; const pid = Number(readFileSync(pidPath, 'utf8')); if (!Number.isInteger(pid) || pid < 2) return undefined;
  // The pid file counts only while that process is really the program that wrote it.
  try { return execFileSync('ps', ['-p', String(pid), '-o', 'command='], { encoding: 'utf8' }).includes(what) ? pid : undefined; } catch { return undefined; }
};
const running = (dir: string): number | undefined => alive(join(dir, 'server.pid'), 'server/main.ts');
const worlds = (): string[] => ['first', ...(existsSync(join(BASE, 'worlds')) ? readdirSync(join(BASE, 'worlds'), { withFileTypes: true }).filter((d) => d.isDirectory() && NAME.test(d.name)).map((d) => d.name) : [])];
/** The world whose server is up, if any. */
const opened = (): string | undefined => worlds().find((n) => running(worldDir(n)));
const answers = (port: number): Promise<{ needsSetup: boolean } | undefined> => fetch(`http://localhost:${port}/api/session`).then((r) => (r.ok ? (r.json() as Promise<{ needsSetup: boolean }>) : undefined), () => undefined);
const free = (port: number): Promise<boolean> => new Promise((ok) => { const s = createServer(); s.once('error', () => ok(false)); s.listen(port, '127.0.0.1', () => s.close(() => ok(true))); });
const newest = (dir: string): number => readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && !f.parentPath.includes('/dist')).reduce((n, f) => Math.max(n, statSync(join(f.parentPath, f.name)).mtimeMs), 0);

const OLLAMA = 'http://127.0.0.1:11434', ollamaPid = join(BASE, 'ollama.pid');
/** Local minds need the model service. One that already runs is used as it is, otherwise one is started for this machine only. */
async function models(): Promise<void> {
  const up = (): Promise<boolean> => fetch(OLLAMA + '/api/version', { signal: AbortSignal.timeout(1500) }).then((r) => r.ok, () => false); if (await up()) return;
  if (spawnSync('which', ['ollama'], { stdio: 'ignore' }).status !== 0) { console.log('Ollama is not installed. People live by habit until a mind is available.'); return; }
  mkdirSync(BASE, { recursive: true, mode: 0o700 }); const out = openSync(join(BASE, 'ollama.log'), 'a', 0o600);
  const child = spawn('ollama', ['serve'], { detached: true, stdio: ['ignore', out, out], env: { ...process.env, OLLAMA_HOST: '127.0.0.1:11434', OLLAMA_NUM_PARALLEL: '3', OLLAMA_MAX_LOADED_MODELS: '2', OLLAMA_KEEP_ALIVE: '30m', OLLAMA_FLASH_ATTENTION: '1' } }); closeSync(out); child.once('error', () => {}); child.unref();
  if (child.pid) writeFileSync(ollamaPid, String(child.pid), { mode: 0o600 }); for (let i = 0; i < 40; i++) { if (await up()) { console.log('Local models are ready.'); return; } await wait(250); } console.log('Ollama does not answer yet. See ' + join(BASE, 'ollama.log'));
}
function say(port: number, authDir: string, s: { needsSetup: boolean }): void {
  console.log(`Centoria is open at http://localhost:${port}`);
  if (s.needsSetup) console.log(`First visit: choose a username and password there. It asks for a one-time setup code, kept in\n  ${join(authDir, 'setup-code.txt')}`);
}
async function start(name?: string): Promise<number> {
  if (name && !own) { if (!worlds().includes(name)) { console.error(`There is no world called ${name}. Known: ${worlds().join(', ')}.`); return 1; } process.env.CENTORIA_WORLD = name; }
  const config = readConfig(), pid = running(config.dataDir), other = own ? undefined : opened();
  if (pid) { const s = await answers(config.port); if (s) { console.log('Already running.'); say(config.port, config.authDir, s); return 0; } console.error('The server process exists but does not answer. See ' + join(config.dataDir, 'server.log')); return 1; }
  if (other && other !== config.key) { if (!name) { console.error(`The world ${other} is open. Close it with pnpm stop, or name the world to open.`); return 1; } console.log(`Closing ${other}.`); const r = await stop(); if (r) return r; }
  if (!(await free(config.port))) { console.error(`Port ${config.port} is used by another program. Change "port" in ${join(config.dataDir, 'config.json')}.`); return 1; }
  const built = join(ROOT, 'client/dist/index.html');
  if (!existsSync(built) || statSync(built).mtimeMs < Math.max(newest(join(ROOT, 'client')), newest(join(ROOT, 'shared')))) { console.log('Building the page.'); const b = spawnSync(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'build', '--config', 'client/vite.config.ts', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' }); if (b.status !== 0) return 1; }
  if (config.computers && spawnSync('docker', ['info'], { stdio: 'ignore', timeout: 15_000 }).status !== 0) console.log('Docker does not answer. The world opens without its computers.');
  await models();
  const out = openSync(join(config.dataDir, 'server.out.log'), 'a', 0o600), child = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', join(ROOT, 'server/main.ts')], { cwd: ROOT, detached: true, stdio: ['ignore', out, out], env: process.env });
  let ended = false; child.once('exit', () => { ended = true; }); child.unref();
  for (let i = 0; i < 480 && !ended; i++) { const s = await answers(config.port); if (s) { if (!own) writeFileSync(join(BASE, 'current'), config.key + '\n', { mode: 0o600 }); console.log(config.resume ? 'The world goes on if away mode is on. Otherwise it waits, paused.' : 'The world is paused.'); say(config.port, config.authDir, s); return 0; } await wait(250); }
  console.error('The server did not open. See ' + join(config.dataDir, 'server.out.log') + ' and server.log'); return 1;
}
async function stop(): Promise<number> {
  const dir = own ? readConfig().dataDir : worldDir(opened() ?? currentWorld()), pid = running(dir); if (!pid) { console.log('Not running.'); return 0; } process.kill(pid, 'SIGTERM');
  for (let i = 0; i < 280; i++) { if (!running(dir)) { console.log('Stopped. The world is saved.'); const m = own ? undefined : alive(ollamaPid, 'ollama'); if (m) { process.kill(m, 'SIGTERM'); rmSync(ollamaPid, { force: true }); } return 0; } await wait(250); }
  console.error('Still closing. See ' + join(dir, 'server.log')); return 1;
}
async function status(): Promise<number> {
  const name = own ? undefined : opened(); if (name) process.env.CENTORIA_WORLD = name; const config = readConfig(), s = running(config.dataDir) ? await answers(config.port) : undefined;
  if (s) { if (name) console.log('World: ' + name); say(config.port, config.authDir, s); } else console.log('Not running.'); return 0;
}
async function list(): Promise<number> { const now = currentWorld(), up = opened(); for (const n of worlds()) console.log(`${n === now ? '*' : ' '} ${n}${n === up ? '  open' : ''}`); return 0; }
/** Prepare a further world beside the others. Nothing is founded until it is opened for the first time. */
async function world(name?: string, board?: string): Promise<number> {
  if (!name || !NAME.test(name) || name === 'first') { console.error('Give it a short name in small letters, for example: pnpm world valley'); return 1; } const dir = worldDir(name); if (existsSync(join(dir, 'world.sqlite'))) { console.error('A world with that name exists already.'); return 1; }
  if (board && !existsSync(resolve(ROOT, board))) { console.error('That board file does not exist.'); return 1; } mkdirSync(dir, { recursive: true, mode: 0o700 });
  writeFileSync(join(dir, 'config.json'), JSON.stringify({ port: 8300, ...(board ? { board } : {}), larger: false, computers: true, resume: true }, null, 2) + '\n', { mode: 0o600 }); console.log(`Ready. Open it with: pnpm start ${name}`); return 0;
}
/** A key is typed without showing it and never passed on a command line, where other programs could read it. */
const hidden = (ask: string): Promise<string> => new Promise((ok) => {
  const i = process.stdin; process.stdout.write(ask); let s = ''; i.setRawMode(true); i.setEncoding('utf8'); i.resume();
  const over = (): void => { i.off('data', on); i.setRawMode(false); i.pause(); process.stdout.write('\n'); };
  const on = (d: string): void => { for (const c of d) { const n = c.charCodeAt(0); if (n === 3) { over(); process.exit(130); } if (n === 13 || n === 10) { over(); ok(s.trim()); return; } if (n === 127) s = s.slice(0, -1); else if (n >= 32) s += c; } }; i.on('data', on);
});
/** The live voice costs money by the minute, so it exists only with a key and a number of minutes from the operator. */
async function voice(what?: string): Promise<number> {
  const dir = readConfig().authDir, path = join(dir, 'voice.json'), read = <T>(name: string): Partial<T> | undefined => { try { return JSON.parse(readFileSync(join(dir, name), 'utf8')) as Partial<T>; } catch { return undefined; } };
  const had = read<{ key: string; minutes: number; setWall: number }>('voice.json'), old = read<{ setWall: number; seconds: number }>('voice-used.json'), used = old && old.setWall === had?.setWall ? (old.seconds ?? 0) / 60 : 0, dollars = (n: number): string => '$' + (n * DOLLARS_PER_MINUTE).toFixed(2);
  if (what === 'off') { rmSync(path, { force: true }); console.log('The live voice is off and its key is removed. Talking uses this computer alone.'); return 0; }
  if (what === undefined && had?.key && had.minutes) { console.log(`The live voice is on: ${Math.max(0, had.minutes - used).toFixed(1)} of ${had.minutes} minutes are left, about ${dollars(used)} spent.\nAllow new minutes: pnpm voice 60. Turn it off: pnpm voice off`); return 0; }
  const minutes = Number(what ?? 60); if (!Number.isFinite(minutes) || minutes <= 0 || minutes > 10_000) { console.log('Use: pnpm voice <minutes>, or pnpm voice off.'); return 1; }
  console.log(`GPT-Live hears you and speaks for the residents. OpenAI bills an API key for it, about ${dollars(1)} a minute, so ${minutes} minutes cost at most about ${dollars(minutes)}. A ChatGPT plan does not include it.`);
  if (!process.stdin.isTTY) { console.error('Run this in a terminal, it asks for the key.'); return 1; }
  if (!had?.key) console.log('A key is made at https://platform.openai.com/api-keys and its account needs credit.');
  const key = (await hidden(had?.key ? 'OpenAI API key (Enter keeps the present one): ' : 'OpenAI API key (not shown): ')) || had?.key; if (!key || !/^[\x21-\x7e]{8,500}$/.test(key)) { console.error('That is no key. Nothing was saved.'); return 1; }
  rmSync(path, { force: true }); writeFileSync(path, JSON.stringify({ key, minutes, setWall: Date.now() }) + '\n', { mode: 0o600 }); console.log(`Saved on this computer. A running world uses it at once. After ${minutes} minutes in all it stops by itself.`); return 0;
}
const [command = 'start', ...rest] = process.argv.slice(2).filter((x) => x !== '--'), run = ({ start: () => start(rest[0]), stop, status, worlds: list, world: () => world(rest[0], rest[1]), voice: () => voice(rest[0]) } as Record<string, () => Promise<number>>)[command];
if (!run) { console.error('Use start, stop, status, worlds, world or voice.'); process.exitCode = 1; } else process.exit(await run());
