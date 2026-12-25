// Makes one wish on the owner's shelf whole, as the button at the desk does, without anybody at the desk. Whoever can write into the
// directory of this world asks for it with a file, see ops/fuller.ts. There is no way to it over the network.
// What comes of it lies on the shelf beside the old one. Nobody is given it, nobody who has the old one changes, and the desk stays as it is.
// Every request goes to the mind the operator approved and through the same guard as all others, and it ends when its own bound is reached.
import { appendFileSync, chmodSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { z } from 'zod';
import type { MindProfile, Minds, ReadSeen } from '../shared/mind.ts';
import { careOf, costOf, kindOf, mindsFor, type Weight } from '../shared/wits.ts';
import type { Id } from '../shared/units.ts';
import { atWork, deskHears, inventedOf } from './grant-ask.ts';
import { granting, inventionOf } from './grant.ts';
import { MODULES } from './modules-switch.ts';
import { designed, inRussian, tryModule, writeModule, type Heard } from './module-write.ts';
import type { Sim } from './sim.ts';

const OWNER: Id = 'pp_visitor', MINUTE = 60_000;
/** In plain thoughts: the most one wish may use, what has to be left of the five hours for that, and under what it is not worth beginning. */
export const FULLER = { most: 1500, wants: 4000, least: 300 } as const;
/** An answer with all the thinking before it, in tokens, until one was seen. The provider takes no bound for it, so this is a guess. */
const WRITES = [1500, 3500, 8000] as const, /** What the parts after the design, and the mends after the rules, still need. Only what is over goes to a stronger mind. */ KEEPS = [700, 400] as const, /** The next answer may be longer than any so far. */ LONGER = 1.25, /** The days on a copy take longer while the machine is crowded, and what was written is worth another try. */ DAYS_MS = 300_000, TRIES = 3, REST = 30_000, /** One answer, and the whole work. */ ANSWER = 9 * MINUTE, LONGEST = 100 * MINUTE, /** A request that nobody took up in time was meant for another moment. */ STALE = 10 * MINUTE;
export const REQUEST = 'make-fuller.json', RECORDS = 'fuller';
export const Request = z.union([z.strictObject({ id: z.string().regex(/^gv_\w{4,40}$/), askedWall: z.number(), most: z.number().int().min(FULLER.least).max(FULLER.most).optional() }), z.strictObject({ stop: z.literal(true), askedWall: z.number() })]);
/** How much one wish may use, with so much left of the five hours. */
export const mostOf = (left: number, asked: number = FULLER.most): number => Math.min(asked, FULLER.most, left >= FULLER.wants ? FULLER.most : Math.floor((left * FULLER.most) / FULLER.wants));

/** The file goes away before anything else happens, so that a fall or a new start never asks twice. */
function taken(path: string): z.infer<typeof Request> | string {
  const s = lstatSync(path), sound = s.isFile() && s.size < 2000 && s.uid === process.getuid?.() && !(s.mode & 0o022), text = sound ? readFileSync(path, 'utf8') : ''; rmSync(path, { force: true });
  if (!sound) return 'It has to be a small file of the operator that nobody else can write.'; let x: unknown; try { x = JSON.parse(text); } catch { return 'It is not JSON.'; } const r = Request.safeParse(x); if (!r.success) return 'It is not a request.'; return Math.abs(Date.now() - r.data.askedWall) > STALE ? 'It is too old.' : r.data;
}

/** What was answered before a work on the same wish was cut short, by question, and what it had used. An end that a second try would only repeat gives nothing. */
export function before(places: string, id: Id): { said: Map<string, string>; used: number; /** The longest answer of each mind, in tokens. */ wrote: Map<string, number> } {
  const said = new Map<string, string>(); const wrote = new Map<string, number>(); let used = 0; if (!existsSync(places)) return { said, used, wrote };
  for (const f of readdirSync(places).filter((x) => x.endsWith('-' + id + '.jsonl')).sort().reverse()) {
    const l = readFileSync(join(places, f), 'utf8').split('\n').flatMap((s): Record<string, unknown>[] => { try { return [JSON.parse(s) as Record<string, unknown>]; } catch { return []; } }), end = l.find((x) => x['is'] === 'end'); if (end && end['open'] !== true) break;
    const system: string[] = [], asked = new Map<unknown, string>(); for (const x of l) { if (x['is'] === 'asked') { if (typeof x['system'] === 'string') system[Number(x['systemIs'])] = x['system']; asked.set(x['n'], keyOf(system[Number(x['systemIs'])] ?? '', String(x['user']))); } else if (x['is'] === 'answered') { used += Number(x['cost']) || 0; const by = x['model'] + ' ' + x['effort']; wrote.set(by, Math.max(wrote.get(by) ?? 0, Number((x['usage'] as { outputTokens?: number } | undefined)?.outputTokens) || 0)); const k = asked.get(x['n']); if (k && x['outcome'] === 'completed' && typeof x['said'] === 'string' && !said.has(k)) said.set(k, x['said']); } }
  }
  return { said, used, wrote };
}
const keyOf = (system: string, user: string): string => createHash('sha256').update(JSON.stringify([system, user])).digest('hex');

export function fullerAt(sim: Sim, dir: string, log: (line: string) => void, read: Minds['read'] = sim.minds.read, live: typeof tryModule = tryModule): { stop(why: string): void; close(): void } {
  const path = join(dir, REQUEST); let now: { stop: AbortController; why?: string } | undefined;
  const stop = (why: string): void => { if (!now || now.stop.signal.aborted) return; now.why = why; now.stop.abort(); };
  const left = (): number => Math.max(0, sim.w.store.meta.limits.decisionsPer5h - sim.last5h());
  async function make(id: Id, asked: number | undefined): Promise<string> {
    const { w } = sim, old = inventionOf(w, id); if (!MODULES.on || !granting()) return 'refused: this world has no modules.'; if (!old || old.owner !== OWNER) return 'refused: that wish is not on the shelf.'; if (atWork(OWNER)) return 'refused: the owner is at the desk.';
    const c = sim.cloud(); if (!c.on || c.held) return 'refused: the approved mind cannot be asked now' + (c.held ? ' (' + c.held.why + ')' : '') + '.'; const places = join(dir, RECORDS), had = before(places, id), most = Math.min(mostOf(left(), asked), Math.floor(FULLER.most - had.used)); if (mostOf(left(), asked) < FULLER.least) return 'refused: only ' + Math.floor(left()) + ' plain thoughts are left of the five hours.'; if (most <= 0) return 'refused: this wish has used up its bound of ' + FULLER.most + ' plain thoughts.';
    const mine = (now = { stop: new AbortController() } as NonNullable<typeof now>), from = Date.now(), signal = AbortSignal.any([mine.stop.signal, AbortSignal.timeout(LONGEST)]), ru = inRussian(old.wish), record = join(places, new Date(from).toISOString().replace(/[:.]/g, '-') + '-' + id + '.jsonl');
    mkdirSync(places, { recursive: true, mode: 0o700 }); chmodSync(places, 0o700); const note = (x: Record<string, unknown>): void => { try { appendFileSync(record, JSON.stringify({ s: Math.round((Date.now() - from) / 1000), ...x }) + '\n', { mode: 0o600 }); } catch { stop('its record cannot be written'); } };
    let used = 0, n = 0, deep = 0, whole: Heard | undefined; const told = new Set<string>();
    note({ is: 'begin', id, wish: old.wish, most, left: Math.floor(left()), ...(had.said.size ? { before: { answers: had.said.size, used: Math.round(had.used) } } : {}) }); log('making the wish ' + id + ' fuller, for at most ' + most + ' plain thoughts' + (had.said.size ? ', going on from ' + had.said.size + ' answers of before' : '') + ', kept in ' + join(RECORDS, record.slice(places.length + 1)));
    const wrotes = new Map<string, number>(had.wrote), ask = async (system: string, user: string, schema: z.ZodType, long: boolean, weight: Weight = 'light'): Promise<string | null> => {
      const old = had.said.get(keyOf(system, user)); if (old !== undefined && !signal.aborted) { note({ is: 'known', user: user.slice(0, 80), said: old.length }); return old; }
      const st = sim.minds.provider.status(), reads = (system.length + user.length) / 3.2, whose = (p: MindProfile): string => p.model + ' ' + p.effort, costs = (p: MindProfile): number => costOf(kindOf(p), { inputTokens: reads, outputTokens: Math.max(WRITES[careOf(p.effort)], (wrotes.get(whose(p)) ?? 0) * LONGER) });
      const minds = mindsFor(weight, st), keeps = weight === 'deep' ? KEEPS[deep++ ? 1 : 0] : 0, plain = st.roles?.strong, profile = minds.find((p) => used + costs(p) + keeps <= most) ?? minds.at(-1) ?? plain; if (!profile) return null; const likely = costs(profile);
      if (!signal.aborted && used + likely > most) stop('its bound of ' + most + ' plain thoughts would be passed'); if (!signal.aborted && sim.cloud().held) stop('the allowance is needed elsewhere'); if (signal.aborted) throw new Error('ended');
      // The standing words of a part are kept once. After that its number is enough.
      const known = told.has(system); told.add(system); note({ is: 'asked', n: ++n, ...(known ? {} : { system }), systemIs: [...told].indexOf(system), user, likely: Math.round(likely), weight, mind: whose(profile) }); let seen: ReadSeen | undefined;
      const said = await read({ system, user, schema: z.toJSONSchema(schema) as Record<string, unknown>, ...(long ? { long } : {}), ms: ANSWER, profile, seen: (r) => { seen = r; } }, signal).catch((e: unknown) => { note({ is: 'threw', why: (e instanceof Error ? e.message : 'unknown').slice(0, 200) }); return null; });
      // One that broke off without a word about what it used is counted as if it had used what was expected.
      const cost = seen?.usage ? costOf(kindOf({ model: seen.model }), seen.usage) : seen && (seen.outcome === 'waiting' || seen.outcome === 'held') ? 0 : likely; used += cost; if (seen?.usage) wrotes.set(whose(seen as unknown as MindProfile), Math.max(wrotes.get(whose(seen as unknown as MindProfile)) ?? 0, seen.usage.outputTokens));
      note({ is: 'answered', n, ...seen, cost: Math.round(cost), used: Math.round(used), said }); return said;
    };
    // A trial that broke off says nothing about the module. It is written down first and tried again.
    const days: typeof tryModule = async (x, mod, name, s) => { note({ is: 'trying', mod }); for (let i = 1; ; i++) { const t = await live(x, mod, name, s, { ms: DAYS_MS }); if (!t.broken || s?.aborted || i >= TRIES) return t; note({ is: 'broken', told: t.told }); await new Promise((f) => setTimeout(f, REST)); if (s?.aborted) return t; } };
    const lay = (plan: Parameters<typeof inventedOf>[3], r: Parameters<typeof inventedOf>[4]): string => { const v = inventedOf(w, OWNER, old.wish, plan, r, Date.now() - from); v.name = (v.name.slice(0, 48) + (ru ? ', полнее' : ', fuller')).slice(0, 60); w.store.put('strange', v); w.store.commit(); note({ is: 'laid', id: v.id, name: v.name }); return 'laid on the shelf as ' + v.id; };
    let out: string;
    try {
      const was = old.mod ? JSON.stringify({ ...old.mod, forms: [] }) : old.code; let plan = await designed(ask, old.wish, { old: was });
      // Nobody is there to answer. A question is left to the mind that asked it.
      if ('lines' in plan && plan.ask) { note({ is: 'question', ask: plan.ask }); if (plan.lines.length < 12) plan = await designed(ask, old.wish, { old: was, asked: { ask: plan.ask, answer: '' } }); }
      if ('lines' in plan) { const { ask: _a, ...rest } = plan; plan = rest; } note({ is: 'design', design: plan });
      if ('unavailable' in plan) out = 'nothing came of it: ' + plan.unavailable; else if ('small' in plan) out = 'nothing came of it: it was taken for a small wish.';
      else { const d = plan; let r: Awaited<ReturnType<typeof writeModule>>; try { r = await writeModule(w, ask, d, old.wish, signal, (s) => note({ is: 'step', ...s }), days, (x) => { note({ is: 'checked', ...x }); if (x.of === 'whole' && x.mod && x.trial) whole = x.faults.length ? undefined : x; }); } catch (e) { if (!signal.aborted) throw e; r = { unavailable: 'ended' }; }
        if ('mod' in r && !signal.aborted) out = lay(d, r); else if (whole?.mod && whole.trial && !mine.stop.signal.aborted) out = lay(d, { mod: whole.mod, trial: whole.trial, changed: whole.changed });
        // It held in its trial and only a last touch was missing when the bound was reached. It was paid for.
        else if (whole?.mod && whole.trial && mine.why?.startsWith('its bound')) out = lay(d, { mod: whole.mod, trial: whole.trial, changed: whole.changed }) + ', without the last mend, for ' + mine.why; else out = signal.aborted ? '' : 'nothing came of it: ' + ('unavailable' in r ? r.unavailable : 'ended'); }
    } catch (e) { out = signal.aborted ? '' : 'broke off: ' + (e instanceof Error ? e.message : 'unknown').slice(0, 200); }
    if (!out) out = 'ended: ' + (mine.why ?? 'it took too long') + '.'; note({ is: 'end', out, open: !/^laid|could not be written|failed each time|taken for a small|could not be used/.test(out), requests: n, used: Math.round(used), left: Math.floor(left()) }); return out + ' It took ' + n + ' requests, about ' + Math.round(used) + ' plain thoughts and ' + Math.round((Date.now() - from) / MINUTE) + ' minutes. ' + Math.floor(left()) + ' are left of the five hours.';
  }
  const hears = (me: Id): void => { if (me === OWNER) stop('the owner began something at the desk'); }; deskHears.add(hears);
  // What lay there before this opening belongs to another time.
  if (existsSync(path)) { rmSync(path, { force: true }); log('a request to make a wish fuller from before this start was left out'); }
  const timer = setInterval(() => {
    let r: z.infer<typeof Request> | string; try { if (!existsSync(path)) return; r = taken(path); } catch { return; }
    if (typeof r === 'string') { log('a request to make a wish fuller was left out. ' + r); return; } if ('stop' in r) { if (now) stop('the operator ended it'); else log('nothing is being made fuller now'); return; } if (now) { log('a request to make a wish fuller was left out. One is being made already.'); return; }
    const { id } = r; void make(id, r.most).then((out) => log('the wish ' + id + ': ' + out), (e: unknown) => log('the wish ' + id + ' broke off: ' + (e instanceof Error ? e.message : 'unknown').slice(0, 200))).finally(() => { now = undefined; });
  }, 3000); timer.unref();
  return { stop, close: () => { clearInterval(timer); deskHears.delete(hears); stop('the world is being closed'); } };
}
