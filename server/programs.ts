// Small programs behind the powers of the visitor: what the fixed effects of powers.ts cannot do. Each was written for one wish and
// checked here before it was kept. It runs in sandbox.ts, sees and does only what program-calls.ts offers, and stays with its power.
import { DAY, type Id, type Vec3 } from '../shared/units.ts';
import type { Power, PowerProgram, ProgramFact } from '../shared/visitor.ts';
import type { EventRecord, Person, Program } from './state.ts';
import type { World } from './world.ts';
import { expire, restore } from './changed.ts';
import { part } from './parts.ts';
import { CALLS, EVENTS, MOST, charmed, host } from './program-calls.ts';
import { run, warm } from './sandbox.ts';
import type { Job } from './sandbox-worker.ts';
import { lightOf, ownerOf as outside } from './divine-switch.ts';
import { GRANTS } from './laid.ts';
import { dist2, hash } from './util.ts';

/** Off in a world that does not name it. While it is off no program is asked for, kept or run, and no world is changed when it is opened. */
export const PROGRAMS = part('programs', 'CENTORIA_PROGRAMS');
/** Runs that may fail one after the other before a program is stopped for good. */
const STRIKES = 5;
/** These end what was only meant to last a while, so they come to pass whatever becomes of the power. */
const ENDINGS = new Set(['#fade', '#restore', '#fall']);

/** Programs kept before there were several people from outside belong to the first of them. */
const FIRST = 'pp_visitor', ownerOf = (p: Program): Id => p.owner ?? FIRST;
export interface Went { fault?: string; result: string; facts: ProgramFact[]; why: string[]; log: string[] }
/** Whose run is under way. A program hears neither its own deeds nor the words of any other. */
let busy: Id | undefined;
/** One run from beginning to end. The world stands still meanwhile. What was done before a fault stays done. */
export function go(w: World, prog: Program, me: Person | undefined, start: Job['start']): Went {
  const today = Math.floor(w.now / DAY); if (prog.day !== today) { prog.day = today; prog.runs = 0; } w.store.touch('program', prog.id);
  if ((prog.runs = (prog.runs ?? 0) + 1) > MOST.runs) { const why = 'It ran more than ' + MOST.runs + ' times in one day and rests until the next.'; if (prog.runs === MOST.runs + 1) failed(w, prog, why); return { fault: why, result: '', facts: [], why: [], log: [] }; }
  const outer = busy; busy = prog.id; const h = host(w, prog, me, start.kind !== 'on'); let out: ReturnType<typeof run>;
  try { out = run({ code: prog.code, now: w.now, seed: hash(w.seed, prog.id, w.now, prog.runs), year: w.year, state: prog.state ?? '{}', calls: Object.keys(CALLS), start }, h.answer); } catch (e) { out = { fault: 'The world could not do that: ' + (e instanceof Error ? e.message : 'unknown') + '.', log: [] }; }
  busy = outer; h.ends(); const more = { facts: h.facts, why: h.why, log: out.log }; if ('fault' in out) { failed(w, prog, out.fault); return { fault: out.fault, result: '', ...more }; }
  if (prog.grant) GRANTS.did?.(w, prog, { facts: h.facts, why: h.why, log: out.log }); prog.state = out.state; delete prog.strikes; return { result: out.result, ...more };
}
function failed(w: World, prog: Program, why: string): void {
  prog.faults = [...prog.faults, { t: w.now, why }].slice(-10); prog.strikes = (prog.strikes ?? 0) + 1; w.store.emit({ kind: 'power.failed', filter: 'operator', text: 'The program of the power ' + prog.name + ' failed: ' + why });
  if (prog.strikes >= STRIKES) { rest(w, prog); prog.hooks = []; delete prog.on; w.store.emit({ kind: 'power.failed', filter: 'operator', text: 'The program of the power ' + prog.name + ' failed ' + STRIKES + ' times in a row. What it was still waiting for will not happen' }); }
}
const own = (w: World, id: Id) => [...w.store.t.timer.values()].filter((t) => t.kind === 'program' && t.data.program === id);
export const rest = (w: World, prog: Program): void => { for (const t of own(w, prog.id)) if (!ENDINGS.has(t.data.handler as string)) w.store.cancel(t.id); };
/** Gone for good once nothing it began is left to come. */
const spent = (w: World, prog: Program): void => { if (prog.left && !prog.hooks.length && !own(w, prog.id).length) w.store.drop('program', prog.id); };

// ---------------------------------------------------------------- use
export interface Aimed { person?: Person; id?: Id; pos: Vec3 }
/** Somebody dead is meant by whoever points at the body or at the grave. */
export function deadAt(w: World, pos: Vec3): Person | undefined { let best: Person | undefined, d = 3.5; for (const q of w.dead()) { const g = q.laid ? [...w.store.t.structure.values()].find((s) => s.holds === q.id)?.pos : w.at(q), n = g ? dist2(g, pos) : 99; if (n < d) { d = n; best = q; } } return best; }
/** Whether a program is switched on just now. */
export const switched = (w: World, x: Power): boolean => !!x.program && !!w.store.t.program.get(x.program.id)?.on;
/** The visitor uses it. [came of it, what to tell them]. */
export function carry(w: World, me: Person, x: Power, a: Aimed | undefined, text: string, on?: boolean): [boolean, string] {
  const prog = w.store.t.program.get(x.program?.id ?? ''); if (!prog || ownerOf(prog) !== outside(me.id)) return [false, 'You have no such power.'];
  if (prog.toggles && (on ?? !prog.on) === !!prog.on) return [true, ''];
  if (prog.toggles && prog.on) { const r = go(w, prog, me, { kind: 'stop', data: '{}' }); rest(w, prog); prog.hooks = []; delete prog.on; return r.fault ? [false, FAILED] : [true, r.result]; }
  const dead = a && !a.person && !w.thing(a.id) ? deadAt(w, a.pos) : undefined, id = dead?.id ?? a?.person?.id ?? a?.id, answer = (call: string, args: unknown[]): unknown => host(w, prog, me).answer(call, args), aimed = id ? answer('get', [id]) : null;
  const r = go(w, prog, me, { kind: 'use', data: JSON.stringify({ said: text, aimed, at: a ? { x: a.pos[0], z: a.pos[2] } : null, me: answer('get', [me.id]) }) }); prog.uses++; prog.usedT = w.now; if (prog.toggles && !r.fault) prog.on = true;
  if (r.fault) return [r.facts.length > 0, r.facts.length ? '' : FAILED]; return r.facts.length ? [true, r.result] : [false, r.result || r.why[0] || 'Nothing came of it.'];
}
/** Gives a program to somebody who lives here. It is theirs until takeAway, also after their death, so that what they began still comes to pass. */
export function giveTo(w: World, p: Person, program: Omit<Program, 'owner' | 'madeT' | 'uses' | 'hooks' | 'faults'>): Program { const prog: Program = { ...program, owner: p.id, madeT: w.now, uses: 0, hooks: [], faults: [] }; w.store.put('program', prog); return prog; }
/** What it did stays. What was still to come does not happen. */
export function takeAway(w: World, id: Id): void { const p = w.store.t.program.get(id); if (!p) return; for (const x of p.before ?? []) takeAway(w, x); rest(w, p); w.store.drop('program', id); }
export const programsOf = (w: World, p: Person): Program[] => [...w.store.t.program.values()].filter((x) => x.owner === p.id);
/** Somebody uses a program of their own. Words that a program returns are never told to anybody who lives here: say what facts and why hold, in the words of the engine. */
export function useOwn(w: World, p: Person, prog: Program, a?: Aimed, text = ''): Went {
  const none = (why: string): Went => ({ result: '', facts: [], why: [why], log: [] }); if (!PROGRAMS.on) return none('It does not work.'); if (prog.owner !== p.id || !w.conscious(p) || p.asleep) return none('They are in no state to do that.'); if (p.body.energy < (prog.tires ?? 0)) return none('They are too tired for it.');
  const dead = a && !a.person && !w.thing(a.id) ? deadAt(w, a.pos) : undefined, id = dead?.id ?? a?.person?.id ?? a?.id, view = (x: Id): unknown => host(w, prog, p).answer('get', [x]);
  const r = go(w, prog, p, { kind: 'use', data: JSON.stringify({ said: text, aimed: id ? view(id) : null, at: a ? { x: a.pos[0], z: a.pos[2] } : null, me: view(p.id) }) }); prog.uses++; prog.usedT = w.now;
  if (r.facts.length && prog.tires) { p.body.energy = Math.max(0, p.body.energy - prog.tires); w.touch(p); w.need(p); } return r;
}
const FAILED = 'The program of this power failed. Look at it on its page.';

// ---------------------------------------------------------------- later
/** Something a program waited for has come. */
export function awaited(w: World, d: Record<string, unknown>): void {
  const { program, handler, data, every } = d as { program: Id; handler: string; data?: Record<string, unknown>; every?: number }; if (!PROGRAMS.on) { w.store.after(DAY, 'program', d, 5); return; }
  const who = w.person(data?.who as Id | undefined); if (handler === '#fade') { if (who?.charm?.untilT !== undefined && who.charm.untilT <= w.now) charmed(w, who, true); } else if (handler === '#restore') { if (who) restore(w, who); } else if (handler === '#fall') { if (who) expire(w, who); }
  const prog = w.store.t.program.get(program); if (!prog) return;
  const lit = w.person(lightOf(ownerOf(prog))), of = lit?.alive ? lit : w.person(ownerOf(prog)), me = of && (of.alive || !of.visitor) ? of : undefined;
  if (handler === '#turn' || handler === '#alter') { if (who?.alive) host(w, prog, me).answer(handler.slice(1), [who.id, ...(data!.shape === undefined ? [] : [data!.shape])]); }
  else if (handler === '#again') { const { call, args } = data as { call: string; args: unknown[] }; if (who?.alive) host(w, prog, me).answer(call, args); }
  else if (!ENDINGS.has(handler)) { if (every) w.store.after(every, 'program', d, 5); /* What comes again and again rests while its owner is dead, and goes on when they are called back. */ const own = w.store.t.person.get(ownerOf(prog) ?? ''); if (!every || !own || own.alive || own.visitor || (own.diedT ?? 0) < prog.madeT) go(w, prog, me, { kind: 'on', name: handler, data: JSON.stringify(data ?? {}) }); }
  spent(w, prog);
}
const HEARS: Record<string, [(typeof EVENTS)[number], number, number?]> = { 'person.died': ['died', 0], 'person.born': ['born', 1, 0], 'person.hurt': ['hurt', 0], 'fight.struck': ['struck', 1, 0], 'person.killed': ['killed', 1, 0], 'speech.said': ['said', 0], 'person.returned': ['returned', 0], 'monster.turned': ['turned', 0], 'nature.whole': ['altered', 0, 1], 'nature.bit': ['bitten', 1, 0], 'structure.raised': ['built', 0], 'nature.cured': ['cured', 0], 'thing.taken': ['took', 0], 'thing.given': ['got', 1, 0], 'food.eaten': ['ate', 0], 'text.read': ['read', 0], 'bell.rung': ['rang', 0], 'place.reached': ['arrived', 0], 'person.aged': ['aged', 0], 'quarrel.broken': ['broke', 0], 'contact.embraced': ['touched', 1, 0], 'contact.held': ['touched', 1, 0], 'contact.carried': ['touched', 1, 0], 'care.given': ['touched', 1, 0] };
/** Told of everything that enters the record. What a program does about it comes a moment later, never in the middle of the event. */
export function overhear(w: World, e: EventRecord): void {
  const h = HEARS[e.kind]; if (h) tellOf(w, e, h[0], e.people[h[1]], h[2] === undefined ? undefined : e.people[h[2]]);
}
/** The same for what happens without a line in the record, such as somebody falling asleep. */
export function tellOf(w: World, e: { kind: string; text: string; pos?: Vec3; things?: Id[] }, event: (typeof EVENTS)[number], who: Id | undefined, by?: Id): void {
  if (!PROGRAMS.on || !w.store.t.program.size || busy && event === 'said') return;
  for (const p of w.store.t.program.values()) if (p.id !== busy) for (const k of p.hooks) if (k.event === event && (!k.who || k.who === who) && own(w, p.id).length < MOST.waits) w.store.after(0, 'program', { program: p.id, key: k.id, handler: k.handler, data: { ...(k.data && typeof k.data === 'object' ? k.data : k.data === undefined ? {} : { data: k.data }), who, ...(by ? { by } : {}), ...(e.things?.[0] ? { thing: e.things[0] } : {}), ...(e.kind === 'speech.said' ? { words: e.text.replace(/^.*?(?:said|whispered|called out): /, '').slice(0, 400) } : {}), ...(e.pos ? { x: e.pos[0], z: e.pos[2] } : {}) } }, 5);
}
/** What was laid on people goes on when a world is opened again. */
export function settleCharms(w: World): void { if (!PROGRAMS.on) return; for (const p of w.living()) if (p.charm) charmed(w, p); if (w.store.t.program.size) warm(); }

// ---------------------------------------------------------------- with the power
/** Written and checked, and not yet kept. of is the program it was written to replace. */
const drafts = new Map<Id, { program: Program; of?: Id }>();
export function drafted(program: Program, of?: Id): void { drafts.set(program.id, { program, ...(of ? { of } : {}) }); for (const k of drafts.keys()) if (drafts.size > 24) drafts.delete(k); }
export const programOf = (w: World, id: Id | undefined, who: Id = FIRST): Program | undefined => { const p = id ? w.store.t.program.get(id) ?? drafts.get(id)?.program : undefined; return p && ownerOf(p) === who ? p : undefined; };
/** Called with the powers that somebody from outside keeps from now on. Returns them without what was never checked here or belongs to another. */
export function settlePrograms(w: World, powers: Power[], who: Id = FIRST): Power[] {
  if (!PROGRAMS.on) return powers; const out: Power[] = [], kept = new Set<Id>();
  for (const x of powers) {
    if (!x.program) { out.push(x); continue; } const { id } = x.program, d = drafts.get(id);
    if (!w.store.t.program.has(id) && d && ownerOf(d.program) === who) { w.store.put('program', { ...d.program, name: x.name }); drafts.delete(id); const old = d.of ? w.store.t.program.get(d.of) : undefined; if (old) { w.store.t.program.get(id)!.before = [...(old.before ?? []), old.id]; delete old.before; old.left = true; if (old.toggles) { rest(w, old); old.hooks = []; } w.store.touch('program', old.id); spent(w, old); } }
    const p = programOf(w, id, who); if (!p || !w.store.t.program.has(id)) { if (x.does.length) { const { program: _p, ...rest_ } = x; out.push(rest_); } continue; } p.name = x.name; w.store.touch('program', id); kept.add(id); out.push({ ...x, program: { id } as PowerProgram });
  }
  // What it has done stays. What was still to come does not happen.
  for (const p of [...w.store.t.program.values()]) if (!kept.has(p.id) && !p.left && ownerOf(p) === who) { for (const id of p.before ?? []) takeAway(w, id); rest(w, p); w.store.drop('program', p.id); w.store.emit({ kind: 'power.dropped', filter: 'operator', text: 'The Keeper gave up the power ' + p.name + '. What it was still waiting for will not happen' }); }
  return out;
}
/** What the page is told of a power with a program. */
export function shownProgram(w: World, x: Power, who: Id = FIRST): Power {
  const p = programOf(w, x.program?.id, who); if (!p) { const { program: _p, ...rest_ } = x; return rest_; }
  const of = drafts.get(p.id)?.of, was = of ? w.store.t.program.get(of) : undefined, before = [...(p.before ?? []), ...(was?.before ?? []), ...(was && !was.toggles ? [was.id] : [])].map((id) => w.store.t.program.get(id)).filter((x) => x !== undefined), still = (id: Id) => own(w, id).filter((t) => !ENDINGS.has(t.data.handler as string)), old = before.flatMap((x) => still(x.id));
  const l = [...still(p.id), ...old], hooks = before.reduce((n, x) => n + x.hooks.length, p.hooks.length), earlier = old.length + hooks - p.hooks.length, next = Math.min(...l.map((t) => t.t)), fault = p.faults.at(-1);
  return { ...x, program: { id: p.id, wish: p.wish, code: p.code, says: p.says, cannot: p.cannot, ...(p.asks ? { asks: p.asks } : {}), ...(p.toggles ? { toggles: true } : {}), ...(p.on ? { on: true } : {}), trial: p.trial ?? [], waiting: { count: l.length, ...(l.length ? { nextMs: Math.max(0, next - w.now) } : {}), hooks, ...(earlier ? { earlier } : {}) }, uses: p.uses, yearMs: w.year, ...(p.hides?.length ? { hides: p.hides } : {}), ...(p.secret ? { secret: true } : {}), ...(fault && p.strikes ? { fault: fault.why } : {}) } };
}