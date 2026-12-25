// Puts a wish in plain words into a power. The cloud reads it once the operator has set that up, otherwise a model on this computer.
import { z } from 'zod';
import type { LocalStatus, Minds } from '../shared/mind.ts';
import type { Weight } from '../shared/wits.ts';
import type { PowerDraft, PowerEffect, PowerProgram } from '../shared/visitor.ts';
import { LOCAL_URL } from '../minds/provider/ollama.ts';
import { Effect, FAMILIES, MODELS, PLAIN, RANGE, SKIES, TIERS, draftId } from './powers.ts';
import { clamp, newId } from './util.ts';
import { spawn } from 'node:child_process';
import { setPriority } from 'node:os';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Program } from './state.ts';
import type { Asked, Rehearsed } from './rehearsal.ts';
import type { World } from './world.ts';
import { CALLS } from './program-calls.ts';
import { guide } from './guide.ts';
import { PROGRAMS, drafted, programOf, shownProgram } from './programs.ts';
import { run } from './sandbox.ts';
import { designOf } from './plans.ts';

const KINDS = [...PLAIN, 'speed', 'strength', 'size', 'leap', 'gift', 'make', 'unmake', 'lift', 'push', 'heal', 'mend', 'wake', 'sleep', 'grow', 'light', 'douse', 'weather', 'voice', 'bestow', 'raise'] as const;
/** One loose shape for every kind. A small model fills it far more surely than a choice of twenty. */
const Loose = z.object({ kind: z.enum(KINDS), by: z.number().optional(), far: z.number().optional(), family: z.enum(FAMILIES).optional(), tier: z.enum(TIERS).optional(), model: z.enum(MODELS).optional(), name: z.string().max(80).optional(), count: z.number().optional(), force: z.number().optional(), radius: z.number().optional(), sky: z.enum(SKIES).optional(), hours: z.number().optional() });
const Answer = z.object({ name: z.string().max(80), does: z.array(Loose).max(6), missing: z.array(z.string().max(200)).max(8) });
const SYSTEM = [
  'You turn a wish for a magic power into JSON. The wish is Russian or English. Use only the kinds below. Several may be combined, at most six.',
  'fly: the wisher flies. unseen: nobody sees the wisher. unhurt: the wisher cannot be hurt. untiring: the wisher never tires. through_walls: the wisher walks through walls. on_water: the wisher walks on water. glow: light comes from the body of the wisher.',
  'speed, strength, size: by = factor, below 1 means slower, weaker, smaller. leap: teleport or jump to the place aimed at, far = metres.',
  'gift: act on what is aimed at with a family (air = a gust of wind, heat = heat or fire, cold = cold or frost, bond = strengthen joints, echo = give back heard sounds) and a tier (bronze weak, silver, gold strong, legendary huge).',
  'make: a new thing appears. model = the kind of thing, only if it really is that thing, name = short English name with its article, count. unmake: the thing aimed at vanishes. lift: the thing or person aimed at floats before the wisher. push: throws what is aimed at, force = newton seconds, 300 throws a person, 2000 is a great blow, negative pulls towards the wisher.',
  'heal: closes wounds of living people, mend: broken or worn things, wake: ends the ordinary sleep of living people, sleep: puts people to sleep, grow: plants and crops, light: lamps and hearths are lit, douse: fires are put out. Each has radius = metres.',
  'weather: changes the sky over the whole island, sky = clear, rain, snow, storm, fog or still, hours = how long. Rain, snow, storm, fog, wind dying down and sunshine are always weather, never gift. voice: words heard by everybody within radius metres. bestow: gives the person aimed at a lasting gift with family and tier. raise: a finished building rises from the ground, name = castle, small castle, tower, wall, hall, chapel, stable, smithy, cell, well, mill, bridge or road, nothing else.',
  'No kind brings back the dead, makes or calls or wakes people, animals, monsters or spirits, reads or changes thoughts and feelings, moves time, or turns one thing into another. Such parts always go to missing.',
  'name: a short name for the power, in Russian for a Russian wish, in English for an English one.',
  'missing: every part of the wish that no kind above can do, copied in the words of the wish. Never replace such a part with something similar. If nothing fits, does is empty. If everything fits, missing is empty.',
  'Example. Wish: "летать и читать чужие мысли" Answer: {"name":"Полёт","does":[{"kind":"fly"}],"missing":["читать чужие мысли"]}',
  'Example. Wish: "throw a ball of fire" Answer: {"name":"Ball of fire","does":[{"kind":"gift","family":"heat","tier":"gold"}],"missing":[]}',
  'Example. Wish: "вызвать дождь на сутки и лечить людей" Answer: {"name":"Целебный дождь","does":[{"kind":"weather","sky":"rain","hours":24},{"kind":"heal","radius":10}],"missing":[]}',
  'Example. Wish: "призвать дракона" Answer: {"name":"Дракон","does":[],"missing":["призвать дракона"]}',
  'Example. Wish: "walk on water and raise the dead" Answer: {"name":"Water walker","does":[{"kind":"on_water"}],"missing":["raise the dead"]}',
].join('\n');

/** Fill in what was left open and hold every number to its bounds. */
function settle(x: z.infer<typeof Loose>): PowerEffect | undefined {
  const n = (v: number | undefined, or: number, [a, b]: readonly [number, number]): number => clamp(Number.isFinite(v) ? v! : or, a, b), full = ((): object | undefined => {
    switch (x.kind) {
      case 'speed': case 'strength': case 'size': return { kind: x.kind, by: n(x.by, x.kind === 'size' ? 2 : 4, RANGE[x.kind]) }; case 'leap': return { kind: 'leap', far: n(x.far, 60, RANGE.far) };
      case 'gift': return x.family && { kind: 'gift', family: x.family, tier: x.tier ?? 'gold' }; case 'bestow': return x.family && x.family !== 'cold' ? { kind: 'bestow', family: x.family, tier: x.tier ?? 'silver' } : undefined;
      case 'make': return x.model && { kind: 'make', model: x.model, ...(x.name?.trim() ? { name: x.name.trim().slice(0, 60) } : {}), count: Math.round(n(x.count, 1, RANGE.count)) }; case 'push': return { kind: 'push', force: n(x.force, 300, RANGE.force) };
      case 'heal': case 'mend': case 'wake': case 'sleep': return { kind: x.kind, radius: n(x.radius, 8, RANGE.heal) }; case 'grow': return { kind: 'grow', radius: n(x.radius, 15, RANGE.grow) }; case 'light': case 'douse': return { kind: x.kind, radius: n(x.radius, 20, RANGE.light) };
      case 'raise': { const what = designOf(x.name ?? ''); return what && { kind: 'raise', what }; }
      case 'weather': return x.sky && { kind: 'weather', sky: x.sky, hours: n(x.hours, 3, RANGE.hours) }; case 'voice': return { kind: 'voice', radius: n(x.radius, 200, RANGE.voice) }; default: return { kind: x.kind };
    }
  })(), r = Effect.safeParse(full); return r.success ? r.data : undefined;
}

type Read = Minds['read'];
function understood(text: string, wish: string): PowerDraft {
  const a = Answer.parse(JSON.parse(text)), does: PowerEffect[] = [], missing = new Set(a.missing.map((x) => x.trim()).filter(Boolean));
  for (const x of a.does) { const e = settle(x); if (e && !does.some((d) => JSON.stringify(d) === JSON.stringify(e))) does.push(e); } if (!does.length && !missing.size) missing.add(wish);
  return { power: { id: draftId(), name: a.name.trim().slice(0, 60) || wish.slice(0, 60), does }, missing: [...missing] };
}
/** One answer from the cloud, or from the largest model on this computer. */
export type Ask = (system: string, user: string, schema: z.ZodType, long: boolean, /** How much hangs on the answer, see shared/wits.ts. */ weight?: Weight) => Promise<string | null>;
export function asker(model: string | undefined, signal: AbortSignal, cloud?: Read): Ask {
  return async (system, user, schema, long, weight) => {
    if (cloud) return cloud({ system, user, schema: z.toJSONSchema(schema), ...(long ? { long } : {}), ...(weight ? { weight } : {}) }, signal);
    const r = await fetch(LOCAL_URL + '/api/chat', { method: 'POST', redirect: 'error', signal, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model, stream: false, think: false, keep_alive: '4h', format: z.toJSONSchema(schema), options: { num_ctx: long ? 16_384 : 8192, num_predict: long ? 3000 : 700, temperature: progress.attempt > 1 ? 0.6 : 0.1 }, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }) });
    return r.ok ? z.object({ message: z.object({ content: z.string() }) }).parse(await r.json()).message.content : null;
  };
}
/** of is the program that is to be written anew for a changed wish, who the person in the world it is for. */
export async function draft(text: string, local: LocalStatus, signal: AbortSignal, cloud?: Read, w?: World, of?: string, who = 'pp_visitor'): Promise<PowerDraft | { unavailable: string }> {
  // The list is ordered by size, the largest first.
  const model = local.state === 'ready' ? local.models.find((m) => local.enabled.includes(m.model))?.model : undefined; if (!model && !cloud) return { unavailable: 'No local model is ready to read the wish. ' + local.detail };
  const wish = text.trim().replace(/\s+/g, ' '), ask = asker(model, signal, cloud), old = PROGRAMS.on && w ? programOf(w, of, who) : undefined; let writing = false;
  try {
    let first: PowerDraft | undefined; if (!old) { const said = await ask(SYSTEM, 'Wish: ' + JSON.stringify(wish), Answer, false); if (said === null) return { unavailable: cloud ? 'The cloud did not read the wish. Try again a little later.' : 'The local model did not take the wish.' }; first = understood(said, wish); }
    if (!PROGRAMS.on || !w || first && !first.missing.length) return first!; writing = true; return await written(w, wish, ask, first, old, who);
  } catch (e) { return { unavailable: signal.aborted ? writing ? 'Writing the program took too long.' : 'The local model took too long over the wish.' : e instanceof SyntaxError || e instanceof z.ZodError ? 'The local model gave no usable answer. Put the wish in other words.' : 'The local model does not answer.' }; }
}

// ---------------------------------------------------------------- a program for the wish
const Written = z.object({ name: z.string().max(80), code: z.string().max(20_000), says: z.array(z.string().max(400)).max(8), cannot: z.array(z.string().max(300)).max(8) });
/** How often what was written goes back to be mended. */
const MENDS = 4;
/** What the page shows while somebody waits. */
export const progress: { stage: 'idle' | 'writing' | 'trying' | 'mending'; attempt: number } = { stage: 'idle', attempt: 0 };
/** Try it on a copy of the world, in a process that may take its time and is ended when it takes too much. */
export function rehearse(w: World, program: Program, signal?: AbortSignal, o: Omit<Asked, 'path' | 'program'> & { /** Nobody waits for it, so it leaves the processor to the rest. */ quiet?: boolean } = {}): Promise<Rehearsed> {
  const none = (why: string, broken = true): Rehearsed => ({ faults: [why], trial: [], replies: [], log: [], why: [], ...(broken ? { broken } : {}) }); w.store.commit();
  return new Promise((done) => {
    const child = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', '--max-old-space-size=2048', fileURLToPath(new URL('./rehearsal.ts', import.meta.url))], { env: { /* Only so that it has the same parts, see parts.ts. */ CENTORIA_DATA: dirname(w.store.path) }, stdio: ['pipe', 'pipe', 'pipe'] }); let said = '', wrong = ''; const { quiet, ...how } = o; if (quiet && child.pid) try { setPriority(child.pid, 19); } catch { /* It may be gone already. */ }
    const end = (r: Rehearsed): void => { clearTimeout(timer); signal?.removeEventListener('abort', stop); done(r); }, stop = (): void => { child.kill('SIGKILL'); end(none('The trial was ended.')); }, timer = setTimeout(() => { child.kill('SIGKILL'); end(none('The trial took more than a minute.', false)); }, /* Longer only for checks on a busy computer. */ Number(process.env.CENTORIA_TRIAL_MS) || 60_000); signal?.addEventListener('abort', stop);
    child.stdout.on('data', (d: Buffer) => { if (said.length < 200_000) said += d.toString(); }); child.stderr.on('data', (d: Buffer) => { wrong = (wrong + d.toString()).slice(-4000); }); child.on('error', () => end(none('The trial could not begin.'))); child.on('close', () => { try { end(JSON.parse(said.trim().split('\n').at(-1)!) as Rehearsed); } catch { end(none('The trial ended without a result. ' + (wrong.split('\n').find((l) => /Error\b/.test(l)) ?? '').trim().slice(0, 200))); } });
    child.stdin.on('error', () => {}); child.stdin.end(JSON.stringify({ path: w.store.path, program, ...how } satisfies Asked));
  });
}
const FIXED = new Set<string>([...PLAIN, 'speed', 'strength', 'size']);
async function written(w: World, wish: string, ask: Ask, first: PowerDraft | undefined, old: Program | undefined, who: string): Promise<PowerDraft | { unavailable: string }> {
  // What lasts on the visitor's own body stays with the fixed effects, which do it better than any program could.
  const does = (first?.power.does ?? []).filter((e) => FIXED.has(e.kind)), begin = 'Wish: ' + JSON.stringify(wish) + (does.length ? '\nThese parts are already done without you, leave them out and do not name them in cannot: ' + does.map((e) => e.kind).join(', ') + '.' : '') + (old ? '\nThis is the changed wish. Before it was ' + JSON.stringify(old.wish) + ' and the program was:\n' + old.code : '');
  /** The page says it plainly, the record of whoever runs the world keeps what exactly went wrong. */
  const none = (why: string, unavailable: string): { unavailable: string } => { w.store.emit({ kind: 'power.failed', filter: 'operator', text: 'No program came of a wish: ' + why.replace(/\s+/g, ' ').slice(0, 240) }); return { unavailable }; };
  let user = begin, last: { program: Program; seen: Rehearsed } | undefined, faults: string[] = [], idle = 0;
  try {
    for (let i = 0; i <= MENDS; i++) {
      progress.stage = i ? 'mending' : 'writing'; progress.attempt = i + 1; const said = await ask(guide(), user, Written, true); if (said === null) return { unavailable: 'The mind that writes programs did not answer. Try again a little later.' };
      let a: z.infer<typeof Written>; try { a = Written.parse(JSON.parse(said)); } catch { faults = ['The answer was not the JSON that was asked for.']; user = begin + '\nYour last answer could not be read as JSON with name, code, says and cannot. Answer again, shorter.'; continue; }
      const clean = (l: string[]): string[] => [...new Set(l.map((x) => x.trim()).filter(Boolean))].slice(0, 6), program: Program = { id: newId('pg'), name: a.name.trim().slice(0, 60) || wish.slice(0, 60), wish, owner: who, code: a.code.trim(), says: clean(a.says), cannot: clean(a.cannot), madeT: w.now, uses: 0, hooks: [], faults: [] };
      if (!program.code) return { power: { id: draftId(), name: program.name, does }, missing: program.cannot.length ? program.cannot : [wish] };
      const read = inspected(program); if ('fault' in read) faults = [read.fault]; else { if (read.asks) program.asks = read.asks; if (read.stop) program.toggles = true; if (read.secret) program.secret = true; progress.stage = 'trying'; const seen = await rehearse(w, program); faults = seen.faults; if (seen.broken) return none(faults[0] ?? 'the trial broke off', 'The program was written, but it could not be tried out just now. Try again a little later.'); /* It may wait for something this world does not have today. The page then says that its case did not come up. */ if (seen.idle && ++idle > 1) faults = []; if (!faults.length) { program.trial = seen.trial; last = { program, seen }; break; } if (seen.log.length) faults = [...faults, 'log: ' + seen.log.join(' | ')]; }
      user = begin + '\nYou wrote this program:\n' + program.code + '\nIt was tried on a copy of the world and failed:\n' + faults.slice(0, 6).join('\n') + '\nMend it and answer with the whole JSON again.';
    }
    if (!last) return none(faults[0] ?? 'unknown', 'A program was written for the wish several times and failed each time when it was tried out. Put the wish in other words, or ask for less at once.');
    const { program } = last; drafted(program, old?.id); return { power: shownProgram(w, { id: draftId(), name: program.name, does, program: { id: program.id } as PowerProgram }, who), missing: program.cannot };
  } finally { progress.stage = 'idle'; progress.attempt = 0; }
}
/** Whether it can be read at all, and what it says about itself. */
export function inspected(p: Program, /** Laid on somebody: it may work by itself. */ laid = false): { asks: string; stop: boolean; secret: boolean } | { fault: string } {
  const r = run({ code: p.code, now: 0, seed: 1, year: 1, state: '{}', calls: Object.keys(CALLS), start: { kind: 'read', data: '{}' } }, () => null); if ('fault' in r) return { fault: r.fault };
  const has = JSON.parse(r.result) as { use: boolean; stop: boolean; secret: boolean; asks: string }; return has.use || laid && /\bgiven\s*(?:\(|:)/.test(p.code) ? { asks: has.asks.trim(), stop: has.stop, secret: has.secret }  : { fault: laid ? 'There is neither a handler given nor a function use. code has to hold the whole program: const on = { given({ id }) { ... } } for what works by itself, function use for what the bearer does when they decide to.' : 'There is no function use. code has to hold the whole program: function use, const on with every handler that is waited for, and asks when words are needed.' };
}