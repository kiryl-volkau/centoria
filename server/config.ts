// Local settings. Everything here stays on this machine, outside version control.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { basename, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));
const Config = z.strictObject({
  port: z.number().int().min(1024).max(65535).default(8300),
  /** Explicit path to a private world definition. Without it the public board is used. Read once, at founding. */
  board: z.string().optional(),
  /** Add the board's optional larger population at founding. */
  larger: z.boolean().default(false),
  /** Parts of the engine a new world is founded with, by name, see parts.ts. Read once, at founding, and kept with the world. */
  parts: z.array(z.string()).default([]),
  /** Parts that found nothing and can be added to a world with a history, by name, see LATER in parts.ts. Read at every start. */
  later: z.array(z.string()).default([]),
  /** Any words. A world with the part "land" makes its whole land from them, and the same words give the same land. Without them they are drawn. Read once, at founding. */
  seed: z.string().min(1).max(60).optional(),
  /** A new endless land gets a realm of people with a queen, a castle and a past of their own on one of its open homes. Needs the part called rank. Read once, at founding. */
  realm: z.boolean().default(false),
  /** Start the island computers with the world when Docker is available. */
  computers: z.boolean().default(true),
  /** Go on living as soon as the world is opened, if away mode is on. Without it every opening is paused. */
  resume: z.boolean().default(false),
  /** The pace a world opens with when it goes on by itself. A visitor who enters always brings it back to normal pace. */
  pace: z.enum(['human', 'day', 'week', 'max']).default('human'),
  /** Away mode of a newly founded world. Afterwards the System panel decides. */
  away: z.boolean().default(false),
  /** How many in a hundred of a new world are born with each kind of mind, the commonest first, and how many think hastily, with care and thoroughly. Read once, at founding, if "wits" is among the parts. */
  wits: z.strictObject({ shares: z.array(z.number().min(0).max(100)).length(4), care: z.array(z.number().min(0).max(100)).length(3) }).partial().optional(),
  /** Other people may come in person, by a door of their own on another port. A world founded with the part "players" has it for this computer alone, on: false shuts it, and on: true opens it in an older world. ops/door.ts writes this and says what it means. */
  players: z.strictObject({
    on: z.boolean().optional(), /** Without it the one after the port of the world. */ port: z.number().int().min(1024).max(65535).optional(),
    /** Where players find it, as they type it. Without it only this computer does. */ address: z.url({ protocol: /^https$/ }).optional(),
    /** Another network address to listen on. It needs a certificate, for a browser gives no microphone to a page without one. */ bind: z.string().max(60).default('127.0.0.1'), cert: z.string().optional(), key: z.string().optional(),
  }).refine((d) => d.bind === '127.0.0.1' || !!d.cert && !!d.key && !!d.address, 'Players may only come over the network with a certificate, its key and an https address.').optional(),
});
export type Config = z.infer<typeof Config> & { dataDir: string; /** Where the one login is kept. Shared by all worlds of this checkout. */ authDir: string; key: string; /** Names the containers of this world. */ project: string };
/** What the set-up of the cloud in one step begins with. Nobody can see a plan's own limit in advance, so these only spread the use. */
const CLOUD = { decisionsPer5h: 300, decisionsPerRun: 5000, tokensPerRun: 50_000_000, concurrentDecisions: 4 };
export type CloudLimits = typeof CLOUD;
/** The limits that step would set. What the operator has already chosen stays. */
export const cloudLimits = (l: CloudLimits): CloudLimits => ({ decisionsPer5h: l.decisionsPer5h || CLOUD.decisionsPer5h, decisionsPerRun: l.decisionsPerRun || CLOUD.decisionsPerRun, tokensPerRun: l.tokensPerRun || CLOUD.tokensPerRun, concurrentDecisions: l.decisionsPer5h || l.decisionsPerRun || l.tokensPerRun ? l.concurrentDecisions : CLOUD.concurrentDecisions });
export const BASE = join(ROOT, 'data'), NAME = /^[a-z][a-z0-9-]{1,23}$/;
/** The first world lies in the data directory itself, every later one in its own directory below it. */
export const worldDir = (name: string): string => (name === 'first' ? BASE : join(BASE, 'worlds', name));
export function currentWorld(): string { const named = process.env.CENTORIA_WORLD; if (named) { if (!NAME.test(named)) throw new Error('That is not a name of a world.'); return named; } try { const s = readFileSync(join(BASE, 'current'), 'utf8').trim(); return NAME.test(s) ? s : 'first'; } catch { return 'first'; } }
export function dataDir(): string { const d = process.env.CENTORIA_DATA; return d ? resolve(d) : worldDir(currentWorld()); }
export function readConfig(): Config {
  const dir = dataDir(), path = join(dir, 'config.json');
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  if (!existsSync(path)) writeFileSync(path, JSON.stringify(Config.parse({}), null, 2) + '\n', { mode: 0o600 });
  const c = Config.parse(JSON.parse(readFileSync(path, 'utf8')));
  const own = !!process.env.CENTORIA_DATA, key = own ? basename(dir).toLowerCase().replace(/[^a-z0-9-]/g, '') || 'other' : currentWorld();
  return { ...c, authDir: own ? dir : BASE, key, project: own ? 'centoria-' + createHash('sha256').update(dir).digest('hex').slice(0, 8) : key === 'first' ? 'centoria' : 'centoria-' + key, ...(c.board ? { board: isAbsolute(c.board) ? c.board : join(ROOT, c.board) } : {}), dataDir: dir };
}
