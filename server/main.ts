// Opens one world and serves it to this machine. It opens paused unless its Keeper chose to let it go on in their absence.
import { appendFileSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Devices, IslandSpec, ServiceState } from '../shared/devices.ts';
import { createMinds } from '../minds/index.ts';
import { createDevices, UI_WORDS } from '../devices/index.ts';
// The habits have to be loaded before what builds on them, so the running world comes first.
import { Sim } from './sim.ts';
import { Auth } from './auth.ts';
import { openDoor, ownersPage } from './door.ts';
import { doorOf, Players } from './players.ts';
import { PUBLIC_BOARD } from './board/public.ts';
import { readConfig, ROOT } from './config.ts';
import { principalOf } from './computers.ts';
import { found, type Board } from './found.ts';
import { serve } from './http.ts';
import { Keeper } from './keeper.ts';
import { fullerAt } from './make-fuller.ts';
import { mendsAt } from './mend-module.ts';
import { LAND, landBoard, landed, sameLand } from './land.ts';
import { settleRealm, wantsRealm } from './realm.ts';
import { idle, switchOn } from './parts.ts';
import { languageOf } from './perception.ts';
import { Physics } from './physics.ts';
import { Space } from './space.ts';
import { Store } from './state.ts';
import { Stream } from './stream.ts';
import { Terrain } from './terrain.ts';
import { hash } from './util.ts';
import { Weather } from './weather.ts';
import { World } from './world.ts';

const config = readConfig(), logPath = join(config.dataDir, 'server.log');
const log = (line: string): void => { const s = `${new Date().toISOString()} ${line}`; appendFileSync(logPath, s + '\n', { mode: 0o600 }); };
const pidPath = join(config.dataDir, 'server.pid');

const store = new Store(config.dataDir), fresh = !store.founded;
if (!fresh) store.load();
const minds = await createMinds({ stateDir: join(config.dataDir, 'minds'), voicePath: join(config.authDir, 'voice.json'), lexicon: store, log });
let terrain: Terrain;
if (fresh) {
  if (config.realm) wantsRealm(config);
  const board = config.board ? (JSON.parse(readFileSync(config.board, 'utf8')) as Board) : LAND.on ? landBoard(config.seed, config.realm) : PUBLIC_BOARD;
  if (config.larger && board.larger) board.people.push(...board.larger.people); const parts = switchOn(config.parts);
  terrain = found(store, board, config.board ? 'private' : 'public', minds.language); if (LAND.on && !config.board) landed(store, board);
  if (config.away) store.meta.away = true; if (parts.length) store.meta.parts = parts; store.commit(); log(`founded a new world from ${config.board ? 'the private board' : LAND.on ? 'the seed ' + board.seed : 'the public board'}`);
} else {
  const m = store.meta; sameLand(store); switchOn(m.parts ?? []); terrain = new Terrain(hash(m.board.seed, 'terrain'), m.geo.lands, new Map(Object.entries(m.dug)));
  for (const p of m.geo.pads) terrain.addPad(p); for (const p of m.geo.paths) terrain.addPath(p);
}
const world = new World(store, terrain, new Space(store, terrain), new Weather(store.meta.board.seed, store.meta.calendar), minds.language);
world.physics = await Physics.create(store, terrain);
if (fresh && config.realm) { const r = settleRealm(world); if ('error' in r) throw new Error(`${r.error} The world was founded without its realm. Found another one with another seed.`); store.commit(); log(`${r.people.length} people of a realm live at ${r.site.label}${r.castle ? ', with a castle' : ''}`); }

let statuses: ServiceState[] = [];
const devices: Devices = await createDevices({ stateDir: join(config.dataDir, 'devices'), images: 'centoria', project: config.project, log });
devices.onStatus((all) => { statuses = all; });
for (const s of idle([...(store.meta.parts ?? []), ...config.later])) log(s);
const sim = new Sim(world, minds, devices, log); sim.open();
const named = { key: config.key, name: store.meta.board.name }, keeper = new Keeper(sim, named), stream = new Stream(sim, keeper), auth = new Auth(config.authDir);

let busy: Promise<void> = Promise.resolve();
const services = (run: boolean): Promise<void> => (busy = busy.then(async () => {
  if (!run) { await devices.stop(); return; }
  const specs: IslandSpec[] = store.meta.sites.filter((s) => s.service).map((s) => { const lang = languageOf(world, s.id); return { key: s.id, desk: s.id + '.desk', words: Object.fromEntries(Object.entries(UI_WORDS).map(([k, v]) => [k, minds.language.render(lang, v)])), principals: [...world.humans()].filter((p) => p.island === s.id).map((p) => principalOf(p, (x) => minds.language.render(lang, x))) }; });
  store.commit(); await devices.start(specs); await sim.reconcile(); log('island computers: ' + statuses.map((s) => `${s.service} ${s.state}`).join(', '));
}).catch((e: unknown) => log('island computers: ' + (e instanceof Error ? e.message : String(e)))));

// Other people in person, only if the owner switched them on.
const door = doorOf(config), guests = door && new Players(config.dataDir); if (guests) stream.open(guests);
const kit = await serve({ auth, sim, keeper, stream, port: config.port, world: named, services, log, ...(guests ? { players: ownersPage(sim, stream, guests, door!) } : {}) });
if (guests) await openDoor({ kit, sim, stream, players: guests, config: door!, world: named.name, log });
writeFileSync(pidPath, String(process.pid), { mode: 0o600 });
sim.start(); if (config.resume && store.meta.away) { sim.pace = config.pace; sim.resume(); } log(`open${sim.running ? '' : ' and paused'} on 127.0.0.1:${config.port}`); void minds.local.refresh().catch(() => {});
if (config.computers) void services(true);
// A wish made whole at the word of whoever holds this directory, see ops/fuller.ts.
const fuller = fullerAt(sim, config.dataDir, log);
// A module put right in place for whoever has it, see ops/mend.ts.
const mends = mendsAt(sim, config.dataDir, log);

let closing = false;
const close = async (): Promise<void> => {
  if (closing) return; closing = true; const force = setTimeout(() => process.exit(1), 60_000); force.unref();
  try { fuller.close(); mends.close(); stream.closeAll(); sim.pause(); sim.close(); await busy; await devices.stop(); await minds.close(); log('closed cleanly'); } catch (e) { log('closing: ' + String(e)); }
  rmSync(pidPath, { force: true }); process.exit(0);
};
process.on('SIGTERM', () => void close()); process.on('SIGINT', () => void close());
process.on('uncaughtException', (e) => { log('uncaught: ' + (e.stack ?? e.message)); }); process.on('unhandledRejection', (e) => log('unhandled: ' + (e instanceof Error ? e.stack : String(e))));
void ROOT;
