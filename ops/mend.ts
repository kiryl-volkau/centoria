// node ops/mend.ts <world> <file>   puts the mended module in that file in the place of the one it names, for everybody who has it already
// The file holds { id, module, says?, learns? }. Only the running server of that world reads it, checks it and says in its log what came of it.
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { NAME, worldDir } from '../server/config.ts';

const [name, file] = process.argv.slice(2).filter((x) => x !== '--'), end = (s: string): never => { console.error(s); process.exit(1); };
if (!process.env.CENTORIA_DATA && (!name || !NAME.test(name))) end('Name the world, for example: node ops/mend.ts valley mended.json'); const from = process.env.CENTORIA_DATA ? file ?? name : file; if (!from || !existsSync(from)) end('Name the file with the mended module.');
const dir = process.env.CENTORIA_DATA ? resolve(process.env.CENTORIA_DATA) : worldDir(name!), pid = existsSync(join(dir, 'server.pid')) ? Number(readFileSync(join(dir, 'server.pid'), 'utf8')) : 0, up = (n: number): boolean => { try { process.kill(n, 0); return true; } catch { return false; } };
if (!(pid > 1 && up(pid))) end('That world is not open. Only its running server can do this.'); const x = JSON.parse(readFileSync(from!, 'utf8')) as { id?: string; module?: unknown }; if (!x.id || !x.module) end('The file needs an id and a module.');
const to = join(dir, 'mend-module.json'), next = to + '.new'; writeFileSync(next, JSON.stringify({ ...x, askedWall: Date.now() }) + '\n', { mode: 0o600 }); renameSync(next, to); console.log('Asked for. The log of that world says within a few seconds what came of it.');
