// node ops/realm.ts <world> [island]. Puts the people of server/realm.ts on an island of a world where nobody lives.
// Only while that world is closed. The world as it was is kept beside it as world.before-realm.sqlite.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
// These two come first, as in the server: the parts of the engine know one another and have to be loaded in that order.
import '../server/found.ts';
import '../server/sim.ts';
import { createLanguageEngine } from '../minds/language/engine.ts';
import { worldDir } from '../server/config.ts';
import { switchOn } from '../server/parts.ts';
import { Physics } from '../server/physics.ts';
import { arrange } from '../server/rank.ts';
import { settleRealm } from '../server/realm.ts';
import { Space } from '../server/space.ts';
import { Store } from '../server/state.ts';
import { Terrain } from '../server/terrain.ts';
import { hash } from '../server/util.ts';
import { Weather } from '../server/weather.ts';
import { World } from '../server/world.ts';

const [name, island] = process.argv.slice(2).filter((x) => x !== '--'), end = (s: string): never => { console.error(s); process.exit(1); };
const dir = process.env.CENTORIA_DATA ?? (name ? worldDir(name) : end('Name the world, for example: node ops/realm.ts valley')), path = join(dir, 'world.sqlite'), before = join(dir, 'world.before-realm.sqlite');
if (!existsSync(path)) end('There is no world in ' + dir); if (existsSync(before)) end('A copy from an earlier time lies there: ' + before + '. Move it away first.');
const pid = existsSync(join(dir, 'server.pid')) ? Number(readFileSync(join(dir, 'server.pid'), 'utf8')) : 0, up = (n: number): boolean => { try { process.kill(n, 0); return true; } catch { return false; } };
if (pid > 1 && up(pid)) end('That world is open. Close it first with pnpm stop.');
const db = new DatabaseSync(path); db.exec("VACUUM INTO '" + before.replaceAll("'", "''") + "'"); db.close();
const store = new Store(dir); store.load(); const m = store.meta; switchOn(m.parts); const terrain = new Terrain(hash(m.board.seed, 'terrain'), m.geo.lands, new Map(Object.entries(m.dug))); for (const p of m.geo.pads) terrain.addPad(p); for (const p of m.geo.paths) terrain.addPath(p);
const w = new World(store, terrain, new Space(store, terrain), new Weather(m.board.seed, m.calendar), createLanguageEngine(store)); w.physics = await Physics.create(store, terrain); arrange();
const r = settleRealm(w, island); if ('error' in r) end(r.error + ' Nothing was changed.');
else { store.commit(); console.log(`${r.people.length} people live on ${r.site.label} now${r.castle ? ', with a castle' : ', without a castle: there was no level ground for one'}. This world holds at most ${m.limits.maxPopulation} people, and ${m.population} live in it, so there is room for ${m.limits.maxPopulation - m.population} more. When it is full no children are born: the System panel changes the limit. The world as it was: ${before}`); process.exit(0); }
