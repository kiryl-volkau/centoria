// node ops/fuller.ts <world>            the wishes on the shelf of its owner, and what became of the last work
// node ops/fuller.ts <world> <id> [most] has the running server make one of them whole, for at most so many plain thoughts of the allowance
// node ops/fuller.ts <world> stop        ends it
// It only writes a small file into the directory of that world. The server asks the mind its operator approved, within the limits set there.
import { existsSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { NAME, worldDir } from '../server/config.ts';

const REQUEST = 'make-fuller.json', RECORDS = 'fuller', MOST = 1500, LEAST = 300;
const [name, what, bound] = process.argv.slice(2).filter((x) => x !== '--'), end = (s: string): never => { console.error(s); process.exit(1); };
if (!process.env.CENTORIA_DATA && (!name || !NAME.test(name))) end('Name the world, for example: node ops/fuller.ts valley');
const dir = process.env.CENTORIA_DATA ? resolve(process.env.CENTORIA_DATA) : worldDir(name!), db = join(dir, 'world.sqlite'); if (!existsSync(db)) end('There is no world in ' + dir);
const pid = existsSync(join(dir, 'server.pid')) ? Number(readFileSync(join(dir, 'server.pid'), 'utf8')) : 0, up = (n: number): boolean => { try { process.kill(n, 0); return true; } catch { return false; } };
const put = (x: Record<string, unknown>): void => { const to = join(dir, REQUEST), next = to + '.new'; writeFileSync(next, JSON.stringify({ ...x, askedWall: Date.now() }) + '\n', { mode: 0o600 }); renameSync(next, to); };
const shelf = (): { id: string; name: string; wish: string; whole: number }[] => { const d = new DatabaseSync(db, { readOnly: true }); try { return d.prepare("select id, json_extract(v,'$.name') name, json_extract(v,'$.wish') wish, json_extract(v,'$.mod') is not null whole from entity where kind = 'strange' and json_extract(v,'$.is') = 'wish' and json_extract(v,'$.owner') = 'pp_visitor' and json_extract(v,'$.desk') is null order by id").all() as never; } finally { d.close(); } };
if (!what) {
  for (const x of shelf()) console.log(x.id + '  ' + (x.whole ? 'whole  ' : 'thin   ') + x.name + '  ' + x.wish.slice(0, 90));
  const all = existsSync(join(dir, RECORDS)) ? readdirSync(join(dir, RECORDS)).filter((f) => f.endsWith('.jsonl')).sort() : [], last = all.at(-1); if (last) { const path = join(dir, RECORDS, last), l = readFileSync(path, 'utf8').trim().split('\n').map((s) => { try { return JSON.parse(s) as Record<string, unknown>; } catch { return {}; } }), x = l.at(-1) ?? {}, used = l.findLast((y) => y['used'] !== undefined)?.['used'] ?? 0; console.log('\nLast work, ' + (x['is'] === 'end' ? 'over: ' + String(x['out']) : 'at: ' + [x['is'], x['stage'], x['part']].filter(Boolean).join(' ')) + ' Used: ' + String(used) + ' plain thoughts.\n' + path); }
} else {
  if (!(pid > 1 && up(pid))) end('That world is not open. Only its running server can do this.');
  if (what === 'stop') { put({ stop: true }); console.log('Asked for. The log of the world says when it has ended.'); }
  else {
    if (!shelf().some((x) => x.id === what)) end('That wish is not on the shelf. Without an id this shows what is.'); const most = bound === undefined ? MOST : Number(bound); if (!Number.isInteger(most) || most < LEAST || most > MOST) end('At most ' + MOST + ' plain thoughts, and not fewer than ' + LEAST + '.');
    put({ id: what, most }); console.log('Asked for. It uses up to ' + most + ' plain thoughts of the allowance of that world, less when little is left.\nSee how far it is: node ops/fuller.ts ' + (name ?? '') + '\nEnd it: node ops/fuller.ts ' + (name ?? '') + ' stop');
  }
}
