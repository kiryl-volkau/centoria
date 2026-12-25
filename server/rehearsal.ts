// Tries a program out on a copy of the world, in a process of its own, so that the real one neither stops nor changes.
// Started by wish.ts with the place of the world and the program on standard input. Answers with one line of JSON.
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Id, Vec3 } from '../shared/units.ts';
import type { ProgramFact } from '../shared/visitor.ts';
import type { Person, Program, Timer } from './state.ts';
// First of all, for the modules of the world only load in the order in which the server takes them.
import './sim.ts';
// Not used here, but a world may name this part, and one nobody knows stops the trial.
import './players.ts';
import { createLanguageEngine } from '../minds/languages.ts';
import { Store } from './state.ts';
import { Terrain } from './terrain.ts';
import { Space } from './space.ts';
import { Weather } from './weather.ts';
import { World } from './world.ts';
import { Physics } from './physics.ts';
import { knownParts, switchOn } from './parts.ts';
import { PROGRAMS, awaited, deadAt, go, overhear, tellOf } from './programs.ts';
import { host, nameIn } from './program-calls.ts';
import { lookOf, newPerson } from './found.ts';
import { die } from './life.ts';
import { inventionOf, lay, unlay, type Invention } from './grant.ts';
import { GRANTS } from './laid.ts';
import { PATIENCE } from './sandbox.ts';
import { stir } from './soul.ts';
import { DAY } from '../shared/units.ts';
import { dist2, hash } from './util.ts';

export interface Rehearsed { faults: string[]; trial: ProgramFact[]; /** What the owner would have read. */ replies: string[]; log: string[]; why: string[]; /** The trial failed and not the program. */ broken?: boolean; /** Nothing is wrong with it that shows, but it did nothing. */ idle?: boolean; /** What the program itself noted as come about, with log("~word"). */ marks?: string[]; /** One for each of many. */ all?: Rehearsed[] }
/** as: who uses it, a visitor or somebody who lives there. parts: the marks after which nothing more has to be tried. many: several on one copy, for copying the world takes longest. */
export interface Asked { path: string; program: Program; as?: 'resident'; parts?: string[]; many?: { program: Program; parts?: string[]; laid?: Asked['laid'] }[]; /** It is laid on people who live there. can and aim are as in an invention. */ laid?: { can?: string; aim?: Invention['aim'] } }
/** Runs of one trial after the first, and how far ahead it looks. */
const PLAYED = 40, AHEAD = 20;
// Nothing waits for this process, so a busy computer does not make a program look slow.
Object.assign(PATIENCE, { wall: 6000, answers: 20_000 });

async function open(path: string, dir: string): Promise<World> {
  const from = new DatabaseSync(path, { readOnly: true }); from.prepare('VACUUM INTO ?').run(join(dir, 'world.sqlite')); from.close();
  const store = new Store(dir); store.load(); const m = store.meta, terrain = new Terrain(hash(m.board.seed, 'terrain'), m.geo.lands, new Map(Object.entries(m.dug))); for (const p of m.geo.pads) terrain.addPad(p); for (const p of m.geo.paths) terrain.addPath(p);
  const w = new World(store, terrain, new Space(store, terrain), new Weather(m.board.seed, m.calendar), createLanguageEngine(store)); w.physics = await Physics.create(store, terrain); w.space.rebuild();
  // A part that is not known here must not stop every wish. ops/trialcheck.ts finds such a gap before a world does.
  switchOn((m.parts ?? []).filter((n) => knownParts().includes(n))); PROGRAMS.on = true;
  for (const t of [...store.t.timer.values()]) store.cancel(t.id); while (store.timers.size) store.timers.pop(); for (const x of [...store.t.program.values()]) store.drop('program', x.id); store.onLife = (e) => overhear(w, e); return w;
}
function rehearse(w: World, { program, as, parts }: Omit<Asked, 'path' | 'many'>): Rehearsed {
  const { store } = w, m = store.meta, marks = new Set<string>(), were = new Set(store.t.person.keys());
  const out: Rehearsed = { faults: [], trial: [], replies: [], log: [], why: [] }, russian = /\p{Script=Cyrillic}/u.test(program.wish), spoken = (p: Person | undefined): string => (p ? nameIn(w, p, russian) : '');
  const crowd = (q: Person): number => w.humans().filter((x) => dist2(w.at(x), w.at(q)) < 20).length, folk = w.humans().filter((q) => w.age(q) >= 18 && !q.inside).sort((a, b) => crowd(b) - crowd(a)), one = folk[0] ?? w.humans()[0]; if (!one) return { ...out, faults: ['There is nobody in this world to try it on.'] };
  let me = w.living().find((p) => p.visitor); if (!me) { me = newPerson(w.seed, { id: 'pp_visitor', name: 'a visitor', named: false, island: one.island, bornT: w.now - 34 * w.year, bears: true, look: lookOf(w.seed, 'pp_visitor', true), tongue: 'visitor', pos: w.at(one), calendar: m.calendar }); me.visitor = true; store.put('person', me); }
  // Somebody who lives there can be charmed, turned and grow older, which a visitor cannot.
  if (as) { me = folk.find((q) => q !== one && !q.visitor && !q.being && !q.asleep && w.age(q) >= 20 && w.age(q) < 60 && !q.carriedBy && !q.other) ?? folk.find((q) => !q.visitor); if (!me) return { ...out, broken: true, faults: ['There is nobody in this world to try it as.'] }; const i = folk.indexOf(me); if (folk.length > 3) folk.splice(i, 1); Object.assign(me.body, { vitality: 100, energy: 100 }); me.asleep = false; }
  const self = me;
  const stand = (at: Vec3): void => { const s = w.space.stand(at[0] + 2, at[2] + 1, 6); if (s) { self.motion = undefined; self.pos = [s[0], w.space.ground(...s), s[1]]; const land = w.space.islandOf(...s); if (land) self.island = land; self.inside = undefined; } };
  // A young world may have no dead and no creature yet. The copy gets one of each, or a wish about them would look like a fault.
  let departed: string[] = [];
  if (![...w.dead()].some((q) => (q.diedT! - q.bornT) / w.year >= 18)) { const q = folk.filter((x) => !x.visitor && x !== one).at(-1); if (q && folk.length > 2) { departed = [q.name, nameIn(w, q, true), nameIn(w, q, false)].filter(Boolean); die(w, q, 'a fall'); folk.splice(folk.indexOf(q), 1); } }
  if (/\bcreatures\s*\(/.test(program.code) && !w.living().some((q) => q.being?.form)) host(w, { ...structuredClone(program), id: program.id + '_c', owner: me.id }, me).answer('call', ['creature', { x: w.at(one)[0] + 6, z: w.at(one)[2] }, { body: 'gaunt', way: 'wanders' }]);
  const last = [...w.dead()].filter((q) => (q.diedT! - q.bornT) / w.year >= 18).sort((a, b) => b.diedT! - a.diedT!), alive = (as && /\bhand\(/.test(program.code) ? folk.find((q) => q !== one && q.boon && q.boon.goneT === undefined) : undefined) ?? folk.find((q) => q !== one) ?? one, thing = [...w.around(w.at(one), 40)].find((t) => !t.fixed && !t.inside && !t.attached), bones = last.map((q) => ({ q, at: q.laid ? [...store.t.structure.values()].find((s) => s.holds === q.id)?.pos : w.at(q) })).find((x) => x.at && deadAt(w, x.at)?.id === x.q.id);
  // Whatever the owner may point at or type, one after the other.
  const tries: { said: string; id?: Id; at: Vec3 }[] = [{ said: spoken(last[0]), at: w.at(one) }, { said: spoken(alive), id: alive.id, at: w.at(alive) }, ...(bones ? [{ said: '', id: bones.q.id, at: bones.at! }] : []), ...(thing ? [{ said: 'abc', id: thing.id, at: w.posOfThing(thing) }] : []), { said: '', at: w.at(me) }];
  // Something that heals, feeds or carries home shows nothing on people who lack nothing. On the copy those close by lack something, and later one of them sleeps.
  const want = (i: number): void => { const near = w.humans().filter((q) => q !== self && !q.visitor && w.age(q) >= 13).sort((a, b) => dist2(w.at(a), w.at(self)) - dist2(w.at(b), w.at(self))).slice(0, 5); for (const [k, q] of [self, ...near, ...(i % 2 ? [] : [alive])].entries()) { Object.assign(q.body, { vitality: Math.min(q.body.vitality, 88), food: Math.min(q.body.food, 45), water: Math.min(q.body.water, 45), energy: Math.min(q.body.energy, 60), warmth: Math.min(q.body.warmth, 70) }); if (k) q.asleep = i >= tries.length && k < 3; } if (i % 2) { const k = w.humans().find((q) => q.id !== self.id && !q.visitor && w.age(q) >= 13 && (q.parents.includes(self.id) || self.parents.includes(q.id) || self.partners.includes(q.id))); if (!k) { const q = near[1]; if (q && !self.partners.includes(q.id) && w.age(q) >= 18 && !q.partners.length) { self.partners.push(q.id); made = q.id; } } } };
  let made: string | undefined; let best = -1; const t0 = w.now;
  // What works only by day or only at night gets a second chance at the other time.
  const dark = (): boolean => !!(host(w, { ...structuredClone(program), id: program.id + '_t', owner: me.id }, me).answer('time', []) as { night?: boolean }).night;
  for (const [i, x] of [...tries, ...tries].entries()) {
    if (parts?.length && parts.every((k) => marks.has(k))) break; if (as && (!self.alive || self.being)) break; if (i === tries.length) { if (best > 0 && !parts) break; m.t = Math.max(m.t, t0); const was = dark(); for (let h = 0; h < 24 && dark() === was; h++) m.t += DAY / 24; }
    const prog: Program = { ...structuredClone(program), id: program.id + '_' + i, owner: me.id, hooks: [], faults: [], uses: 0 }; store.put('program', prog); const began = w.now, facts: ProgramFact[] = [], fault = (): boolean => { for (const f of prog.faults.splice(0)) { const s = f.why; if (!out.faults.includes(s)) out.faults.push(s); } return !!out.faults.length; };
    // Everything the program does passes by here, also what comes later.
    const heard = (r: { facts: ProgramFact[]; log: string[]; why: string[] }): void => { for (const f of r.facts) { const afterMs = w.now - began, had = facts.find((q) => q.deed === f.deed && q.ms === f.ms && (q.afterMs ?? 0) === afterMs && f.deed !== 'after'); if (had) had.n = (had.n ?? 1) + 1; else facts.push({ ...f, ...(afterMs ? { afterMs } : {}) }); } out.log.push(...r.log.slice(0, 6)); for (const l of r.log) if (l.startsWith('~')) marks.add(l.slice(1)); for (const y of r.why) if (!out.why.includes(y)) out.why.push(y); };
    const play = (most: number): void => { let n = 0; const often = new Map<string, number>(); for (; n < most; n++) { const next = [...store.t.timer.values()].filter((t) => t.kind === 'program' && t.data.program === prog.id && (often.get(String(t.data.key)) ?? 0) < 3).sort((a, b) => a.t - b.t || a.seq - b.seq)[0]; if (!next || next.t - began > AHEAD * w.year || out.faults.length) return; store.drop('timer', next.id); m.t = Math.max(m.t, next.t); often.set(String(next.data.key), (often.get(String(next.data.key)) ?? 0) + 1); fire(next); } };
    const fire = (t: Timer): void => { const d = t.data as { handler: string; data?: unknown; every?: number }; if (d.handler.startsWith('#')) { awaited(w, t.data); if (d.handler === '#turn' || d.handler === '#alter') facts.push({ deed: d.handler === '#turn' ? 'turn' : 'alter', afterMs: w.now - began }); return; } if (d.every) store.after(d.every, 'program', t.data, 5); heard(go(w, prog, me, { kind: 'on', name: d.handler, data: JSON.stringify(d.data ?? {}) })); fault(); };
    stand(x.at); if (as) want(i);
    const r = go(w, prog, me, { kind: 'use', data: JSON.stringify({ said: x.said, aimed: x.id ? host(w, prog, me).answer('get', [x.id]) : null, at: { x: x.at[0], z: x.at[2] }, me: host(w, prog, me).answer('get', [me.id]) }) }); heard(r); if (r.result && !out.replies.includes(r.result)) out.replies.push(r.result); if (fault()) break;
    play(PLAYED);
    // Whatever it listens for happens once.
    for (const k of [...prog.hooks]) { const who = w.person(k.who) ?? w.humans().find((q) => w.age(q) >= 18 && q !== one), a = who?.alive ? who : one, b = w.humans().find((q) => q !== a)!, at = w.at(a); if (k.event === 'died') { if (!a.visitor && !a.being) die(w, a, 'a fall'); } else store.emit({ kind: ({ born: 'person.born', hurt: 'person.hurt', struck: 'fight.struck', killed: 'person.killed', said: 'speech.said', returned: 'person.returned', turned: 'monster.turned', built: 'structure.raised', altered: 'nature.whole', bitten: 'nature.bit', cured: 'nature.cured', took: 'thing.taken', got: 'thing.given', ate: 'food.eaten', read: 'text.read', rang: 'bell.rung', arrived: 'place.reached', aged: 'person.aged', broke: 'quarrel.broken', entered: '', slept: '', woke: '' } as Record<string, string>)[k.event]!, filter: 'people', text: a.name + ' said: ' + program.wish, people: ['struck', 'killed', 'born', 'bitten'].includes(k.event) ? [b.id, a.id] : [a.id], pos: at }); play(12); if (fault()) break; }
    if (out.faults.length) break; if (prog.toggles) { heard(go(w, prog, me, { kind: 'stop', data: '{}' })); if (fault()) break; }
    const n = new Set(facts.filter((f) => !['after', 'every', 'when'].includes(f.deed)).map((f) => f.deed)).size; if (n > best) { best = n; out.trial = facts.slice(0, 24); } store.drop('program', prog.id); m.t = Math.max(m.t, t0); for (const t of [...store.t.timer.values()]) if (t.kind === 'program') store.cancel(t.id);
  }
  // Whoever waits for something rare may see nothing of it here. That is no fault.
  if (!out.faults.length && best <= 0 && !out.trial.some((f) => f.deed === 'when')) { out.idle = true; out.faults.push('It did nothing in any of the ' + tries.length + ' trials.' + (out.why.length ? ' ' + out.why.slice(0, 3).join(' ') : '') + ' In the trials said was ' + tries.map((t) => JSON.stringify(t.said)).join(', ') + ' and aimed was a living person, a dead person, a thing or null.'); }
  // The one who died for the trial alone is alive in the world, so the page does not name them.
  for (const f of out.trial) if (departed.some((n) => f.what?.includes(n))) f.what = russian ? 'умерший' : 'somebody dead';
  if (made) self.partners = self.partners.filter((x) => x !== made); out.log = out.log.slice(0, 12); if (marks.size) out.marks = [...marks]; if (as) for (const id of [...store.t.person.keys()]) if (!were.has(id)) store.drop('person', id); return out;
}
/** Lays it on two people and a child as God would, lets time pass, lets happen what it listens for, lets them use it, and takes it back. */
function rehearseLaid(w: World, { program, laid }: Asked): Rehearsed {
  const { store } = w, m = store.meta, out: Rehearsed = { faults: [], trial: [], replies: [], log: [], why: [] }, crowd = (q: Person): number => w.humans().filter((x) => dist2(w.at(x), w.at(q)) < 20).length, busy_ = (f: ProgramFact): boolean => !['after', 'every', 'when'].includes(f.deed);
  const folk = w.humans().filter((q) => !q.visitor && w.age(q) >= 18 && w.age(q) < 60 && !q.carriedBy && !q.other && !q.being && !(q.granted?.length)).sort((a, b) => crowd(b) - crowd(a)), child = w.humans().find((q) => !q.visitor && w.age(q) >= 5 && w.age(q) < 12); if (folk.length < 3) return { ...out, broken: true, faults: ['There are too few people in this world to try it on.'] };
  const v: Invention = { id: 'gv_trial', is: 'wish', t: w.now, owner: program.owner ?? 'pp_visitor', wish: program.wish, name: program.name, says: [], cannot: [], code: program.code, trial: [], learns: [], ...laid, rules: [], worn: {}, ever: 0, spread: 0 }; store.put('strange', v);
  let facts: ProgramFact[] = [], began = w.now, best = -1; const seen = new Map<string, Program>(), did = GRANTS.did, mine = (): Program[] => { for (const p of store.t.program.values()) if (p.grant === v.id) seen.set(p.id, p); return [...seen.values()]; };
  GRANTS.did = (w_, prog, r) => { did?.(w_, prog, r); const afterMs = w.now - began; for (const f of r.facts) { const had = facts.find((q) => q.deed === f.deed && q.what === f.what && q.ms === f.ms && f.deed !== 'after'); if (had) had.n = (had.n ?? 1) + 1; else facts.push({ ...f, ...(afterMs ? { afterMs } : {}) }); } out.log.push(...r.log.slice(0, 6)); for (const y of r.why) if (!out.why.includes(y)) out.why.push(y); };
  const fault = (): boolean => { for (const p of mine()) for (const f of p.faults.splice(0)) if (!out.faults.includes(f.why) && !/ times in one day /.test(f.why)) out.faults.push(f.why); return !!out.faults.length; };
  const play = (most: number, per: number): void => { const often = new Map<string, number>(); for (let n = 0; n < most; n++) { mine(); const next = [...store.t.timer.values()].filter((t) => t.kind === 'program' && seen.has(String(t.data.program)) && (often.get(t.data.program + ' ' + t.data.key) ?? 0) < per).sort((a, b) => a.t - b.t || a.seq - b.seq)[0]; if (!next || next.t - began > AHEAD * w.year) return; store.drop('timer', next.id); m.t = Math.max(m.t, next.t); const k = next.data.program + ' ' + next.data.key; often.set(k, (often.get(k) ?? 0) + 1); awaited(w, next.data); if (fault()) return; } };
  const dead = [...w.dead()][0], put = (p: Person): string | undefined => lay(w, v, p, { how: 'silent', tells: 'nothing' });
  for (const [i, p] of folk.slice(0, 2).entries()) {
    facts = []; began = w.now; Object.assign(p.body, { vitality: 90, energy: 100, food: 60, water: 60, stress: 20 }); p.asleep = false;
    // One of the two stands under the open sky, for much happens only there.
    if (i) for (let k = 0; k < 90; k++) { const c = w.at(p), s = w.space.stand(c[0] + Math.cos(k) * (4 + k / 2), c[2] + Math.sin(k) * (4 + k / 2), 4); if (!s || w.space.sheltered(...s)) continue; p.motion = undefined; p.inside = undefined; p.pos = [s[0], w.space.ground(...s), s[1]]; break; }
    // And that one is hurt and sad, for a wish may wait for just this.
    if (i) { p.body.vitality = 55; stir(w, p, -0.7, 'somebody dear to you is gone'); }
    const no = put(p); if (no) { out.faults.push(no); break; } if (fault()) break; const prog = store.t.program.get(v.worn[p.id]?.prog ?? ''); if (!prog) break; if (i) p.asleep = true; play(PLAYED, 3); if (out.faults.length) break;
    if (laid?.can) { p.asleep = false; const q = folk[2]!, thing = [...w.around(w.at(p), 40)].find((t) => !t.fixed && !t.inside && !t.attached), view = (id: string): unknown => host(w, prog, p).answer('get', [id]); for (const x of [{ said: q.name, id: q.id, at: w.at(q) }, ...(dead && laid.aim !== 'person' ? [{ said: '', id: dead.id, at: w.at(dead) }] : []), ...(thing && laid.aim !== 'person' ? [{ said: 'abc', id: thing.id, at: w.posOfThing(thing) }] : []), { said: '', id: undefined, at: w.at(p) }]) { if (!p.alive || !store.t.program.has(prog.id)) break; go(w, prog, p, { kind: 'use', data: JSON.stringify({ said: x.said, aimed: x.id ? view(x.id) : null, at: { x: x.at[0], z: x.at[2] }, me: view(p.id) }) }); if (fault()) break; play(12, 2); m.t += DAY / 8; } if (out.faults.length) break; }
    // Whatever it listens for happens once, death last of all.
    for (const k of [...prog.hooks].sort((a, b) => Number(a.event === 'died') - Number(b.event === 'died'))) { const who = w.person(k.who) ?? folk[3] ?? p, q = folk.find((x) => x !== who)!, near = w.thing(w.held(p)[0]?.id) ?? [...store.t.thing.values()][0]; if (k.event === 'died') { if (who.alive && !who.being && !who.visitor) die(w, who, 'a fall'); } else { if (k.event === 'slept') who.asleep = true; if (k.event === 'woke') who.asleep = false; tellOf(w, { kind: k.event === 'said' ? 'speech.said' : '', text: who.name + ' said: ' + program.wish, pos: w.at(who), ...(near ? { things: [near.id] } : {}) }, k.event as Parameters<typeof tellOf>[2], who.id, q.id); } play(12, 2); if (fault()) break; }
    // What comes with the moon or once in many days needs more patience.
    if (!facts.some(busy_)) { p.asleep = !!i; play(150, 60); } if (out.faults.length) break; const n = new Set(facts.filter(busy_).map((f) => f.deed)).size; if (n > best) { best = n; out.trial = facts.slice(0, 24); } for (const id of Object.keys(v.worn)) unlay(w, v, id); if (fault()) break;
  }
  if (!out.faults.length && child) { const no = put(child); if (no) out.faults.push(no); else { play(12, 2); fault(); unlay(w, v, child.id); fault(); } }
  if (!out.faults.length && best <= 0 && !out.trial.some((f) => f.deed === 'when')) { out.idle = true; out.faults.push('It did nothing in the trials.' + (out.why.length ? ' ' + out.why.slice(0, 3).join(' ') : '')); } out.log = out.log.slice(0, 12);
  // Nothing of it is left for the next one on the same copy.
  GRANTS.did = did!; for (const id of Object.keys(v.worn)) unlay(w, v, id); for (const t of [...store.t.timer.values()]) if (t.kind === 'program' && seen.has(String(t.data.program))) store.drop('timer', t.id); for (const id of seen.keys()) store.drop('program', id); store.drop('strange', v.id); return out;
}
/** For ops/trialcheck.ts: every part that a trial knows. */
if (process.argv.includes('--parts')) { process.stdout.write(JSON.stringify(knownParts()) + '\n'); process.exit(0); }
const dir = mkdtempSync(join(tmpdir(), 'centoria-trial-')); let said: Rehearsed;
try { const a = JSON.parse(readFileSync(0, 'utf8')) as Asked, w = await open(a.path, dir); if (!a.many) said = a.laid ? rehearseLaid(w, a) : rehearse(w, a); else { const all: Rehearsed[] = [], began = Date.now(); for (const x of a.many) { if (Date.now() - began > (Number(process.env.CENTORIA_TRIAL_MS) || 35_000)) break; try { all.push(x.laid ? rehearseLaid(w, { path: a.path, program: x.program, laid: x.laid }) : rehearse(w, { ...x, ...(a.as ? { as: a.as } : {}) })); } catch (e) { all.push({ faults: [String(e instanceof Error ? e.message : e)], trial: [], replies: [], log: [], why: [] }); } } said = { faults: [], trial: [], replies: [], log: [], why: [], all }; } } catch (e) { said = { faults: ['The trial itself failed: ' + (e instanceof Error ? e.message : 'unknown')], trial: [], replies: [], log: [], why: [], broken: true }; }
rmSync(dir, { recursive: true, force: true }); process.stdout.write('\n' + JSON.stringify(said) + '\n', () => process.exit(0));