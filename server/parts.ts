// Larger parts of the engine that a world is founded with, by name. A new world lists them in its config.json, "parts": ["great_works", "rite"].
// They are kept with the world, and a world without them lives as before. This file must not import anything of the engine but config.ts.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { dataDir, readConfig } from './config.ts';

/** Parts that found nothing, so that a world with a history can be given them by "later" in its config.json. Taking them away again leaves what was made. */
const LATER = new Set(['own_plans', 'money', 'memory', 'delve', 'music', 'looks', 'strange', 'modules', 'animals']);
const later = (): string[] => { const l = readConfig().later, no = l.find((n) => !LATER.has(n)); if (no) throw new Error('The part ' + no + ' cannot be added to a world with a history.'); return l; };
/** What the world that is about to be opened has. Looked up before any other file of the engine is read, because some of them build their lists of deeds and crafts at once. */
function own(): string[] {
  const file = join(dataDir(), 'world.sqlite'); if (!existsSync(join(dataDir(), 'config.json')) && !existsSync(file)) return [];
  if (!existsSync(file)) return [...readConfig().parts, ...later()];
  const db = new DatabaseSync(file, { readOnly: true });
  try { const row = db.prepare("select json_extract(v, '$.parts') as p from meta where k = 'world'").get() as { p: string | null } | undefined; return row ? [...(JSON.parse(row.p ?? '[]') as string[]), ...later()] : readConfig().parts; }
  catch (e) { if (/no such table/.test(String(e))) return readConfig().parts; throw e; } finally { db.close(); }
}
/** What a part leans on. Without it the part is named and still does nothing, which nobody would notice. */
const NEEDS: Record<string, string[]> = { rite: ['programs'], strange: ['programs', 'rite'], money: ['rank'], delve: ['deeps'], deeps: ['land'] };
export const idle = (names: Iterable<string>): string[] => { const all = new Set(names); return [...all].flatMap((n) => (NEEDS[n] ?? []).filter((x) => !all.has(x)).map((x) => 'The part ' + n + ' does nothing without ' + x + '.')); };
const OWN = new Set(own()), SWITCHES = new Map<string, { on: boolean }>();
/** The switch of one part. The environment variable is for trials only. */
export function part(name: string, variable?: string): { on: boolean } {
  if (SWITCHES.has(name)) throw new Error('Two parts are called ' + name + '.');
  const s = { on: OWN.has(name) || !!variable && process.env[variable] === '1' }; SWITCHES.set(name, s); return s;
}
/** Make sure that everything a world names is known and on. A name nobody knows is a slip in the settings and stops the founding. */
export function switchOn(names: readonly string[] | undefined): string[] {
  for (const n of names ?? []) { const s = SWITCHES.get(n); if (!s) throw new Error('There is no part called ' + n + '. Known are ' + [...SWITCHES.keys()].join(', ') + '.'); s.on = true; }
  return [...(names ?? [])];
}
export const knownParts = (): string[] => [...SWITCHES.keys()];
