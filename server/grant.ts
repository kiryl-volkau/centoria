// What God thinks up and gives: to one or to many, now or later, openly or so that nobody knows. Each invention is one program, and everybody
// who has it has a copy of their own, which wakes with given, may be used by them when it has use, and goes with taken.
// Whoever receives it feels and sees what it does. What they are told is up to the giver, what they make of it is up to them.
import { DAY, type Id, type Vec3 } from '../shared/units.ts';
import type { GrantBearer, GrantDesk, GrantDraft, GrantOrder, GrantRow, GrantView, GrantWhom } from '../shared/grant.ts';
import type { ProgramFact } from '../shared/visitor.ts';
import type { EventRecord, Person, Program } from './state.ts';
import type { World } from './world.ts';
import { bestow, boonsOf, withdraw, working, type Invented } from './boons.ts';
import { restore } from './changed.ts';
import { dreamt, landOf, tongueOf, utter } from './divine.ts';
import { DIVINE } from './divine-switch.ts';
import { GRANTS, SHAPES, settleLaid } from './laid.ts';
import { fullName } from './names.ts';
import { freed, natureOf } from './natures.ts';
import { raceOf } from './peoples.ts';
import { charmed, nameIn } from './program-calls.ts';
import { giveTo, go, takeAway, tellOf } from './programs.ts';
import { DEALS } from './verbs.ts';
import type { Design, Module, ModuleRow } from '../shared/module.ts';
import type { ThingModel } from '../shared/scene.ts';
import { semblanceKey } from '../shared/semblance.ts';
import { MODULES } from './modules-switch.ts';
import { TURNED, become, fellSo, inventionWith, shed } from './modules.ts';
import { RULES, beginQuest, endModule } from './module-acts.ts';
import { dist2, newId } from './util.ts';

/** One bearer. prog is missing while they are too young for it. */
interface Worn { t: number; prog?: Id; how?: GrantOrder['how']; tells?: GrantOrder['tells']; from?: Id; boon?: true; waitsFor?: number; /** Why it did nothing when it came. */ why?: string; deeds: GrantBearer['deeds'] }
/** done: whom it has reached or been refused by, so that nobody gets it twice from one order. */
export interface Rule { id: Id; order: GrantOrder; t: number; dueT?: number; n: number; done: Id[]; /** Who still waits for the right moment. */ open: Id[]; meant?: string }
export interface Invention { id: Id; is: 'wish'; t: number; owner: Id; wish: string; name: string; says: string[]; cannot: string[]; code: string; trial: ProgramFact[]; /** What the bearer may be told, in the words people think in. */ learns: string[]; /** What it costs whoever has it, in the same words. They know it only if God wants them to. */ costs?: string; /** What they can do when they decide to, after "you can". */ can?: string; aim?: Invented['aim']; rules: Rule[]; worn: Record<Id, Worn>; /** What it is when it is more than one program: from shared/module.ts, with the design it was written from. */ mod?: Module; design?: Design; /** How often each thing was done, how many were made what they are by it, and how many of them died. */ done?: Record<string, number>; turned?: number; died?: number; /** Things and beasts it brought into the world, and what is still dreamt of. */ made?: { make: string; id: Id }[]; /** Where grown people went, for whoever can read a trail. */ trod?: Record<Id, [t: number, x: number, z: number][]>; /** Whom an act has wounded after which the dead get up, for a day. */ bitten?: Record<Id, { t: number; cause: string; from: Id; hours: number; kind?: string }>; quests?: Record<Id, { thing: Id; at: Vec3; way: { say: string; at: Vec3 }[]; legs: number; dreamtT?: number; found?: number }>; ever: number; spread: number; ended?: true; /** Real time from the words to the end of the trial. */ tookMs?: number; /** Thought up and not yet given or kept. It is on no shelf. */ desk?: { of?: Id; meantFor?: GrantDraft['meant']; /** Only a design so far, and the owner has the word. */ waits?: true }; /** How it lived on a copy before it was given. */ tried?: { days: number; done: Record<string, number>; turned: number; died: number } }

/** Bodies that are not as they were need the part strange besides. Everything else does not. */
export const granting = (): boolean => DIVINE.on && working();
export const inventions = (w: World, owner?: Id): Invention[] => [...w.store.t.strange.values()].filter((x): x is Invention => x.is === 'wish' && !x.desk && (!owner || x.owner === owner));
export const inventionOf = (w: World, id: Id | undefined): Invention | undefined => { const x = id ? w.store.t.strange.get(id) : undefined; return x?.is === 'wish' && !x.desk ? x : undefined; };
const kept = (w: World, v: Invention): void => { w.store.touch('strange', v.id); };
/** No more than so many of a land, one in so many, get it from one another. Whoever it is given to by God does not count. */
const SHARE = 3, /** Years for which somebody it killed still counts among those who have it. */ GENERATION = 20;

// ------------------------------------------------------------ laid on and taken back
/** Returns why not. */
export function lay(w: World, v: Invention, p: Person, o: Pick<GrantOrder, 'how' | 'tells' | 'words'> & { from?: Person; /** They had it a moment ago. */ again?: boolean }): string | undefined {
  if (v.worn[p.id] && v.worn[p.id]!.waitsFor === undefined) return 'They have it already.'; if (p.visitor && v.can && !v.mod) return 'What is used by hand is made among their own powers.'; const able = !!v.can && !v.mod && !p.being && !p.visitor, young = (able || !!v.mod && !p.being && !p.visitor) && w.age(p) < 16, x: Worn = { t: w.now, how: o.how, tells: o.tells, deeds: v.worn[p.id]?.deeds ?? [], ...(o.from ? { from: o.from.id } : {}) }; let prog: Program;
  if (able && !young) {
    const made: Invented = { name: v.name, can: v.can!, sign: '', code: v.code, hides: v.costs && o.tells !== 'all' ? v.costs : '', ...(v.costs && o.tells === 'all' ? { bound: v.costs } : {}), tier: 0, aim: v.aim ?? 'person', /* What costs them something they only do when they decide to. */ when: o.how === 'effects' || o.tells === 'nothing' ? 'try' : v.costs ? 'never' : 'idle', tells: {}, source: 'wish' }, b = bestow(w, p, undefined, 'other', made, { way: 'wish', grant: v.id, ...(o.tells === 'nothing' || o.how === 'effects' ? { hidden: true } : {}) }); if (typeof b === 'string') return b;
    prog = w.store.t.program.get(b.prog)!; x.boon = true;
  } else prog = giveTo(w, p, { id: newId('pg'), name: v.name, wish: v.wish, code: v.code, says: v.says, cannot: [], grant: v.id });
  if (v.mod && !young) { const no = become(w, v as Invention & { mod: Module }, p, { way: o.from ? 'act' : 'given', ...(o.from ? { from: o.from } : {}) }); if (no) { takeAway(w, prog.id); return no; } if (!o.from) { const lost = beginQuest(w, v as Invention & { mod: Module }, p); if (lost) x.why = lost; } }
  prog.wish = v.wish; x.prog = prog.id; if (young) x.waitsFor = 16; v.worn[p.id] = x; if (!o.again) v.ever++; kept(w, v);
  if (!o.again) comes(w, v, p, o); if (handles(v, 'given')) { const r = go(w, prog, p, { kind: 'on', name: 'given', data: JSON.stringify({ id: p.id, from: o.from?.id ?? null }) }), why = r.fault ?? (r.facts.length ? undefined : r.why[0]); if (why) x.why = why; } return undefined;
}
export const handles = (v: { code: string }, name: string): boolean => new RegExp('\\b' + name + '\\s*(?:\\(|:)').test(v.code);
/** What can be seen of its coming, and what they are told of it. */
function comes(w: World, v: Invention, p: Person, o: Pick<GrantOrder, 'how' | 'tells' | 'words'> & { from?: Person }): void {
  if (!p.alive || p.being || p.visitor || o.from) return; const at = w.at(p), all = o.tells === 'all' ? [...v.learns, ...(v.costs ? [v.costs] : [])].join(' ') : o.tells === 'gift' ? v.learns.join(' ') : ''; w.store.emit({ kind: 'god.gave', filter: 'operator', text: 'God gave ' + p.name + ': ' + v.name, people: [p.id], pos: at });
  if (o.how === 'open') { w.effect({ kind: 'sign', sign: 'pillar', pos: at, durationMs: 6000 }); w.happen({ kind: 'power.worked', filter: 'people', text: 'Light fell on ' + p.name, people: [p.id], pos: at }, { sight: 90, interrupt: 'something_unfamiliar', salience: 0.95, cues: ['light', p.id], tell: (q, s) => (s && q.id !== p.id ? 'Light falls out of the sky on ' + w.nameFor(q, p) + ' and stays on them for a while.' : null) }); w.tell(p, 'Light falls on you out of the sky and stays for a while.'); w.remember(p, 'Light fell on me out of the sky.', { salience: 1, cues: ['light'] }); if (o.tells === 'words' && o.words) utter(w, v.owner, [p], o.words, undefined, true); }
  else if (o.tells === 'words' && o.words) { if (o.how === 'dream' || p.asleep) dreamt(w, p, { t: w.now, text: o.words, lang: tongueOf(w, o.words) }); else utter(w, v.owner, [p], o.words, undefined, true); }
  if (o.how === 'dream' && all) { w.remember(p, 'I dreamt of a light, and since then I know: ' + all, { salience: 0.95, cues: ['dream', 'light'] }); w.tell(p, 'You dreamt of a light, and you wake knowing this. ' + all); } else if (all && o.how !== 'effects') { w.tell(p, all); w.remember(p, all, { salience: 1 }); w.interrupt(p, 'always'); }
}
/** Everything of it goes. What it did to others stays. */
export function unlay(w: World, v: Invention, id: Id, /** It is put on anew at once. */ again = false): boolean {
  const x = v.worn[id], p = w.store.t.person.get(id), sick = p?.other && natureOf(w, p.other.id)?.key?.startsWith(v.id + ' '); if (!x && !sick) return false; const prog = x?.prog ? w.store.t.program.get(x.prog) : undefined;
  if (p && prog && handles(v, 'taken')) go(w, prog, p, { kind: 'on', name: 'taken', data: JSON.stringify({ id }) }); if (p && sick) freed(w, p); if (p && v.mod) shed(w, p, v.id);
  if (p) { if (prog) settleLaid(w, p, prog.id); if (p.nameless && prog) p.nameless = undefined; if (prog && p.guise?.by === prog.id) SHAPES.unwear?.(w, p, !p.alive); if (prog && p.charm?.by === prog.id) { p.charm = undefined; charmed(w, p, true); } if (prog && p.being?.was && x!.deeds.some((d) => d.deed === 'turn')) restore(w, p); const b = boonsOf(p).find((y) => y.prog === x?.prog); if (b) withdraw(w, p, again || !!b.hidden, b); else if (prog) takeAway(w, prog.id); w.touch(p); } else if (prog) takeAway(w, prog.id);
  if (x) { const worn = { ...v.worn }; delete worn[id]; v.worn = worn; } kept(w, v); return true;
}

// ------------------------------------------------------------ for whom and when
/** Those an order means who are there now. */
function meant(w: World, o: GrantWhom): Person[] {
  const l = w.humans(); switch (o.kind) {
    case 'some': return o.ids.flatMap((x) => w.store.t.person.get(x) ?? []); case 'household': { const p = w.person(o.id); return p ? l.filter((q) => q.id === p.id || !!p.home && q.home === p.home) : []; }
    case 'land': return l.filter((p) => p.island === o.id); case 'people': return l.filter((p) => raceOf(p) === o.id); case 'office': { const all = new Set([...w.store.t.group.values()].flatMap((g) => g.members.filter((m) => !m.untilT && m.office === o.id).map((m) => m.person))); return l.filter((p) => all.has(p.id) || p.trade === o.id); }
    case 'thing': { const h = w.thing(o.id)?.held?.person, p = w.person(h); return p ? [p] : []; } case 'enters': return l.filter((p) => p.inside === o.id || p.island === o.id && !w.store.t.structure.has(o.id)); case 'born': return [];
  }
}
const standing = (o: GrantWhom): boolean => o.kind === 'thing' || o.kind === 'enters' || o.kind === 'born';
const priestBy = (w: World, p: Person): Person | undefined => w.humans().find((q) => q.id !== p.id && q.trade === 'priest' && w.conscious(q) && dist2(w.at(q), w.at(p)) < 9 && w.canSee(p, w.at(q), 12));
/** Whether the moment has come. undefined while they still wait for it. */
function reach(w: World, v: Invention, r: Rule, p: Person): string | undefined {
  const { order: o } = r, done = (why?: string): string | undefined => { r.open = r.open.filter((x) => x !== p.id); r.done.push(p.id); if (r.done.length > 4000) r.done.shift(); if (!why) r.n++; kept(w, v); return why; };
  if (p.visitor && !p.alive || o.when.at === 'age' && w.age(p) < o.when.years || o.how === 'dream' && !p.asleep || o.how === 'priest' && !priestBy(w, p)) { if (!r.open.includes(p.id)) { r.open.push(p.id); kept(w, v); } return undefined; }
  if (p.visitor && p.id !== v.owner) { if (![...w.store.t.offer.values()].some((x) => x.to === p.id && x.state === 'open' && x.data.grant === v.id)) { const id = newId('of'); w.store.put('offer', { id, kind: 'other', from: p.id, to: p.id, t: w.now, text: ASKED + ': ' + v.name + '. ' + v.says.join(' ').slice(0, 300), data: { deal: 'grant', grant: v.id }, state: 'open' }); w.store.after(DAY, 'offer_lapses', { offer: id }); w.touch(p); } return done(named(p) + ': They are asked first. It comes to them only if they say yes.'); }
  const priest = o.how === 'priest' ? priestBy(w, p) : undefined, no = lay(w, v, p, { ...o, ...(o.how === 'priest' ? { how: 'silent' as const } : {}) }); if (no) return done(named(p) + ': ' + no);
  if (priest) { const x = v.worn[p.id]; if (x) x.how = 'priest'; const s = 'Light goes out of your hand into ' + w.nameFor(priest, p) + '. You did not call it.'; w.tell(priest, s); w.remember(priest, s, { salience: 1, cues: ['light', p.id] }); w.interrupt(priest, 'always'); w.tell(p, 'Light goes from the hand of ' + w.nameFor(p, priest) + ' into you.'); w.happen({ kind: 'power.worked', filter: 'people', text: 'Light went from ' + priest.name + ' to ' + p.name, people: [priest.id, p.id], pos: w.at(p) }, { sight: 30, salience: 0.9, interrupt: 'something_unfamiliar', tell: (q, s_) => (s_ && q.id !== p.id && q.id !== priest.id ? 'Light goes from the hand of ' + w.nameFor(q, priest) + ' into ' + w.nameFor(q, p) + '.' : null) }); }
  return done();
}
const ASKED = 'to let something new be laid on you', named = (p: Person): string => (p.being ? w_looks(p) : fullName(p)), w_looks = (p: Person): string => p.name || 'an animal';
/** Gives by an order. faults: who could not have it, and why. */
export function giveOut(w: World, v: Invention, order: GrantOrder): { n: number; waiting: number; faults: string[] } | string {
  if (!granting()) return 'Nothing of that kind happens in this world.'; if (v.ended) v.ended = undefined; const { when } = order, whom: GrantWhom = order.whom.kind === 'some' ? { kind: 'some', ids: order.whom.ids.map((x) => (x === 'me' ? v.owner : x)) } : order.whom; order = { ...order, whom }; const some = meant(w, whom);
  if (whom.kind === 'some' && !some.length) return 'Nobody like that is known here.'; if (whom.kind === 'office' && !some.length) return 'Nobody holds that office.'; if (whom.kind === 'thing' && !w.thing(whom.id)) return 'That thing is no longer there.';
  if (order.how === 'priest' && !w.humans().some((q) => q.trade === 'priest' && (standing(whom) || some.some((p) => p.island === q.island)))) return 'There is no priest where they live.'; if (order.tells === 'words' && !order.words?.trim()) return 'Say what they are to be told.';
  if (when.at === 'now' && whom.kind === 'some' && some.every((p) => !p.alive && !p.visitor) && !/\brevive\b/.test(v.code)) return 'They are dead. It can come to them when they return.';
  const r: Rule = { id: newId('gr'), order, t: w.now, n: 0, done: [], open: [], meant: words(w, whom), ...(when.at === 'after' ? { dueT: w.now + when.ms } : {}) }; v.rules = [...v.rules, r]; kept(w, v);
  const faults: string[] = []; if (when.at === 'now' || when.at === 'age') for (const p of some) { const no = reach(w, v, r, p); const why = no ?? (v.worn[p.id]?.why && named(p) + ': ' + v.worn[p.id]!.why); if (why) faults.push(why); } settleRule(w, v, r); w.store.commit(); return { n: r.n, waiting: r.open.length + Number(v.rules.includes(r) && !r.open.length), faults };
}
/** An order that can reach nobody any more is done with. */
function settleRule(w: World, v: Invention, r: Rule): void { r.open = r.open.filter((x) => { const p = w.store.t.person.get(x); return !!p?.alive || !!p?.visitor; }); const all = r.order.whom; if (all.kind === 'some' && all.ids.every((x) => r.done.includes(x))) { v.rules = v.rules.filter((x) => x !== r); kept(w, v); return; }
  if (standing(r.order.whom) || r.open.length || r.order.when.at === 'death' || r.order.when.at === 'return' || r.dueT !== undefined && r.dueT > w.now) return; v.rules = v.rules.filter((x) => x !== r); kept(w, v); }
/** What an order is for, by name. */
function words(w: World, o: GrantWhom): string { const place = (id: Id): string => w.store.t.structure.get(id)?.name ?? landOf(w, id)?.name ?? ''; switch (o.kind) { case 'some': return o.ids.map((x) => w.store.t.person.get(x)).filter((p): p is Person => !!p).slice(0, 4).map(named).join(', ') + (o.ids.length > 4 ? ' +' + (o.ids.length - 4) : ''); case 'household': return named(w.person(o.id)!); case 'thing': return w.thing(o.id)?.name ?? ''; case 'land': case 'enters': return place(o.id); case 'born': return o.id ? place(o.id) : ''; default: return o.id; } }

/** Every few seconds: whoever has fallen asleep, grown up, come in or stands beside a priest, and what has run out. */
const before = new WeakMap<World, Map<Id, { inside?: Id | undefined; asleep: boolean }>>();
export function watchGrants(w: World): void {
  if (!granting()) return; const all = inventions(w); if (!all.length) return;
  for (const v of all) {
    for (const r of [...v.rules]) { if (r.dueT !== undefined) { if (r.dueT > w.now) continue; r.dueT = undefined; for (const p of meant(w, r.order.whom)) if (p.alive && !r.done.includes(p.id)) reach(w, v, r, p); }
      for (const id of [...r.open]) { const p = w.store.t.person.get(id); if (p?.alive) reach(w, v, r, p); } if (r.order.whom.kind === 'enters' || r.order.whom.kind === 'thing') if (r.order.when.at === 'now') for (const p of meant(w, r.order.whom)) if (!r.done.includes(p.id)) reach(w, v, r, p); settleRule(w, v, r); }
    for (const [id, x] of Object.entries(v.worn)) { const p = w.store.t.person.get(id); if (!p) { unlay(w, v, id); continue; } if (p.spell) settleLaid(w, p); if (p.spell?.senses?.sleepless && p.body.energy < 70) p.body.energy = 80; if (x.waitsFor !== undefined && p.alive && w.age(p) >= x.waitsFor) { const { from, how = 'silent', tells = 'all' } = x; if (x.prog) takeAway(w, x.prog); settleLaid(w, p, x.prog); const worn = { ...v.worn }; delete worn[id]; v.worn = worn; lay(w, v, p, { how, tells: tells === 'words' ? 'nothing' : tells, ...(w.person(from) ? { from: w.person(from)! } : {}), again: true }); } }
  }
  // Sleep and doors leave no line in the record. Whoever listens for them is told here.
  if (![...w.store.t.program.values()].some((x) => x.hooks.some((k) => k.event === 'entered' || k.event === 'slept' || k.event === 'woke'))) return; const m = before.get(w), next = new Map<Id, { inside?: Id | undefined; asleep: boolean }>();
  for (const p of w.humans()) { const was = m?.get(p.id); next.set(p.id, { inside: p.inside, asleep: p.asleep }); if (!was) continue; const e = { kind: '', text: '', pos: w.at(p) }; if (p.inside && p.inside !== was.inside) tellOf(w, { ...e, things: [p.inside] }, 'entered', p.id); if (p.asleep !== was.asleep) tellOf(w, e, p.asleep ? 'slept' : 'woke', p.id); } before.set(w, next);
}
/** Told of everything that enters the record. */
export function grantedBy(w: World, e: EventRecord): void {
  if (!granting() || !WAITS.has(e.kind)) return; /* A birth names the mother first. */ const p = w.store.t.person.get(e.people[e.kind === 'person.born' ? 1 : 0] ?? ''); if (!p) return;
  // In death the borrowed body falls away.
  if (e.kind === 'person.died' && p.guise) { if (p.guise.as) fellSo(p); else SHAPES.unwear?.(w, p, true); }
  for (const v of inventions(w)) {
    if (e.kind === 'nature.whole') { const n = natureOf(w, p.other?.id), from = w.person(p.other?.from); if (n?.key?.startsWith(v.id + ' ') && !v.worn[p.id]) { v.spread++; lay(w, v, p, { how: 'effects', tells: 'nothing', ...(from ? { from } : {}) }); } continue; }
    if (e.kind === 'nature.cured') { const prog = w.store.t.program.get(v.worn[p.id]?.prog ?? ''); if (prog && !p.other && v.worn[p.id]!.deeds.some((d) => d.deed === 'alter')) unlay(w, v, p.id); continue; }
    if (e.kind === 'person.died' && v.worn[p.id] && !v.rules.some((r) => r.order.when.at === 'death') && !handles(v, 'died')) kept(w, v);
    for (const r of [...v.rules]) { const { whom, when } = r.order, mine = !r.done.includes(p.id);
      if (!mine) continue; if (when.at === 'death' ? e.kind === 'person.died' && (standing(whom) || among(w, whom, p)) : when.at === 'return' ? e.kind === 'person.returned' && (standing(whom) || among(w, whom, p)) : false) reach(w, v, r, p); else if (r.dueT !== undefined || when.at === 'death' || when.at === 'return') continue;
      else if (whom.kind === 'born' && e.kind === 'person.born' && (!whom.id || p.island === whom.id) || whom.kind === 'thing' && e.kind === 'thing.taken' && e.things[0] === whom.id || whom.kind === 'thing' && e.kind === 'thing.given' && w.thing(whom.id)?.held?.person === e.people[1]) { const q = e.kind === 'thing.given' ? w.person(e.people[1]) : p; if (q && !r.done.includes(q.id)) reach(w, v, r, q); } }
  }
}
const WAITS = new Set(['nature.whole', 'nature.cured', 'person.died', 'person.returned', 'person.born', 'thing.taken', 'thing.given']);
const among = (w: World, o: GrantWhom, p: Person): boolean => (o.kind === 'some' ? o.ids.includes(p.id) : o.kind === 'land' ? p.island === o.id : o.kind === 'people' ? raceOf(p) === o.id : o.kind === 'household' ? !!p.home && w.person(o.id)?.home === p.home : false);

// ------------------------------------------------------------ from one to another
GRANTS.spread = (w, prog, q) => {
  const v = inventionOf(w, prog.grant); if (!v) return undefined; if (v.ended) return 'It has been ended.'; const from = w.person(prog.owner); if (q.visitor) return 'A visitor is only changed by their own yes.'; if (v.worn[q.id]) return 'They have it already.';
  const folk = w.humans().filter((p) => p.island === q.island), gone = Object.entries(v.worn).filter(([id, x]) => { const p = x.from ? w.store.t.person.get(id) : undefined; return !!p && !p.alive && !p.being && p.island === q.island && (p.diedT ?? 0) > w.now - GENERATION * w.year; }).length, have = folk.filter((p) => v.worn[p.id]?.from).length + gone; if (v.mod?.bounds !== 'free' && !q.being && have >= Math.max(1, Math.floor((folk.length + gone) / SHARE))) return 'It does not take hold in any more people here.'; const no = lay(w, v, q, { how: 'effects', tells: 'nothing', ...(from ? { from } : {}) }); if (!no) v.spread++; return no;
};
RULES.pass = (w, v, q, from) => lay(w, v, q, { how: 'effects', tells: 'nothing', from });
/** The rules in code of an act run after what the engine did, for whoever has a copy of the program. */
TURNED.tell = (w, v, p, form, beast) => { const g = v.worn[p.id]?.prog, prog = g ? w.store.t.program.get(g) : undefined; if (prog && handles(v, 'turned')) go(w, prog, p, { kind: 'on', name: 'turned', data: JSON.stringify({ me: p.id, form, beast }) }); };
RULES.act = (w, v, p, act, target, at) => { const g = v.worn[p.id]?.prog, prog = g ? w.store.t.program.get(g) : undefined; if (!prog || !handles(v, act)) return undefined; const r = go(w, prog, p, { kind: 'on', name: act, data: JSON.stringify({ me: p.id, who: target ?? null, x: at[0], z: at[2] }) }); return r.fault ? undefined : r.facts.length ? undefined : r.why[0]; };
GRANTS.leave = (w, prog, q) => { const v = inventionOf(w, prog.grant); return !!v && q.id !== prog.owner && unlay(w, v, q.id); };
GRANTS.bearers = (w, prog) => { const v = inventionOf(w, prog.grant); return v ? Object.keys(v.worn).slice(0, 100) : prog.owner ? [prog.owner] : []; };
GRANTS.did = (w, prog, { facts }) => { const v = inventionOf(w, prog.grant), x = v && prog.owner ? v.worn[prog.owner] : undefined; if (!v || !x) return; const p = w.store.t.person.get(prog.owner!), own = p ? [p.name, nameIn(w, p, true), nameIn(w, p, false)] : []; for (const { what, ...g } of facts) { if (['after', 'every', 'when'].includes(g.deed)) continue; const f = { deed: g.deed, what: what && own.includes(what) ? undefined : what }; const had = x.deeds.find((d) => d.deed === f.deed && d.what === f.what); if (had) { had.n++; had.t = w.now; } else x.deeds = [...x.deeds, { deed: f.deed, ...(f.what ? { what: f.what } : {}), n: 1, t: w.now }].slice(-10); } kept(w, v); };
/** Somebody from outside said yes. Of their own body only what they agreed to is touched. */
DEALS.grant = { words: 'to let something new be laid on you', agreed: (w: World, o: { data: Record<string, unknown>; to: Id }) => { const v = inventionOf(w, o.data.grant as Id), p = w.person(o.to); return !v || !p ? 'It is over.' : lay(w, v, p, { how: 'silent', tells: 'nothing' }) ?? 'It has begun.'; } } as (typeof DEALS)[string];

// ------------------------------------------------------------ for the page
const drafts = new Map<Id, Invention & { of?: Id; meantFor?: GrantDraft['meant'] }>();
export function draftedGrant(v: Invention, of?: Id, meantFor?: GrantDraft['meant']): GrantDraft { drafts.set(v.id, { ...v, ...(of ? { of } : {}), ...(meantFor ? { meantFor } : {}) }); for (const k of drafts.keys()) if (drafts.size > 24) drafts.delete(k); return { ...draftRow(v), ...(meantFor ? { meant: meantFor } : {}), ...(of ? { of } : {}) }; }
/** What lies on the desk outlasts a restart: it was paid for. */
const lying = (w: World, owner: Id): Invention[] => [...w.store.t.strange.values()].filter((x): x is Invention => x.is === 'wish' && !!x.desk && !x.desk.waits && x.owner === owner);
/** A design that waits for its owner. It was paid for as well. */
export const waiting = (w: World, owner: Id): Invention | undefined => [...w.store.t.strange.values()].find((x): x is Invention => x.is === 'wish' && !!x.desk?.waits && x.owner === owner);
export function layDesign(w: World, owner: Id, d?: { text: string; design: Design; of?: Id }): void { const had = waiting(w, owner); if (had) w.store.drop('strange', had.id); if (d) w.store.put('strange', { id: newId('gv'), is: 'wish', t: w.now, owner, wish: d.text, name: d.design.name, says: [], cannot: [], code: '', trial: [], learns: [], rules: [], worn: {}, ever: 0, spread: 0, design: d.design, desk: { waits: true, ...(d.of ? { of: d.of } : {}) } }); w.store.commit(); }
export function layBy(w: World, owner: Id, id?: Id): void { for (const x of lying(w, owner)) w.store.drop('strange', x.id); const d = id ? drafts.get(id) : undefined; if (d) { const { of, meantFor, ...v } = d; w.store.put('strange', { ...v, desk: { ...(of ? { of } : {}), ...(meantFor ? { meantFor } : {}) } }); } w.store.commit(); }
export function lyingBy(w: World, owner: Id): GrantDraft | undefined { const x = lying(w, owner)[0]; if (!x) return undefined; const { desk, ...v } = x; return draftedGrant(v, desk!.of, desk!.meantFor); }
const draftRow = (v: Invention): GrantDraft => ({ id: v.id, name: v.name, wish: v.wish, says: v.says, cannot: v.cannot, code: v.code, trial: v.trial, ...(v.can ? { use: true } : {}), ...(v.costs ? { costs: true } : {}), ...(v.mod ? { mod: moduleRow(v as Invention & { mod: Module }) } : {}) });
const moduleRow = (v: Invention & { mod: Module }): ModuleRow => ({ id: v.id, name: v.name, design: v.design ?? { name: v.name, gist: v.wish, lines: [], nearest: [], harsh: 0, bounds: v.mod.bounds, risk: '' }, acts: v.mod.acts.map((a) => ({ id: a.id, name: a.name, hand: !!a.hand, uses: v.done?.[a.id] ?? 0 })), forms: v.mod.forms.map((f) => f.id), looks: v.mod.forms.map((f) => { const k = v.mod.makes.find((m) => m.is === 'thing' && (m.form === f.id || m.form + '_awake' === f.id)); const c = v.mod.kinds?.find((x) => x.form === f.id); return { name: f.id, ...(c ? { label: c.name } : {}), key: semblanceKey(f.semblance), ...(k ? { thing: k.base as ThingModel } : {}) }; }), bounds: v.mod.bounds, done: v.done ?? {}, turned: v.turned ?? 0, died: v.died ?? 0, ...(v.tried ? { days: v.tried.days, tried: { done: v.tried.done, turned: v.tried.turned, died: v.tried.died } } : {}) });
/** From the desk onto the shelf. One that was thought up anew takes the place of the earlier, for everybody who has it. */
export function keepGrant(w: World, owner: Id, id: Id): Invention | undefined {
  const had = inventionOf(w, id), d = drafts.get(id); if (had) return had.owner === owner ? had : undefined; if (!d || d.owner !== owner) return undefined; drafts.delete(id); const { of, meantFor: _m, ...v } = d, old = inventionOf(w, of);
  if (old && old.owner === owner) { const worn = Object.entries(old.worn); for (const [k] of worn) unlay(w, old, k, true); Object.assign(old, { mod: v.mod, design: v.design, wish: v.wish, name: v.name, says: v.says, cannot: v.cannot, code: v.code, trial: v.trial, learns: v.learns, costs: v.costs, can: v.can, aim: v.aim }); for (const [k, x] of worn) { const p = w.store.t.person.get(k); if (p?.alive) { lay(w, old, p, { how: x.how ?? 'silent', tells: x.tells ?? 'nothing', ...(w.person(x.from) ? { from: w.person(x.from)! } : {}), again: true }); if (old.worn[k]) { old.worn[k]!.t = x.t; old.worn[k]!.deeds = x.deeds; } } } kept(w, old); w.store.commit(); return old; }
  w.store.put('strange', v); w.store.commit(); return v;
}
/** Ended for all, also for whoever has it from others. It stays on the shelf. */
export function endGrant(w: World, v: Invention): number { v.rules = []; let n = 0; v.ended = true; if (v.mod) endModule(w, v as Invention & { mod: Module }); const all = new Set(Object.keys(v.worn)); for (const p of w.humans()) if (p.other && natureOf(w, p.other.id)?.key?.startsWith(v.id + ' ')) all.add(p.id); for (const id of all) if (unlay(w, v, id)) n++; kept(w, v); w.store.commit(); return n; }
export function grantView(w: World, owner: Id, desk: GrantDesk | undefined): GrantView {
  const took = inventions(w).sort((a, b) => b.t - a.t).flatMap((v) => v.tookMs ?? []).slice(0, 5), writing = { ...(desk ? { desk } : {}), ...(took.length ? { tookMs: Math.round(took.reduce((a, b) => a + b, 0) / took.length) } : {}) };
  const lands = new Map(w.store.meta.sites.map((s) => [s.id, s.label])), row = (v: Invention): GrantRow => ({ ...draftRow(v), t: v.t, ever: v.ever, spread: v.spread, ...(v.ended ? { ended: true } : {}), ...(Object.keys(v.worn).length > 60 ? { more: Object.keys(v.worn).length - 60 } : {}),
    bearers: Object.entries(v.worn).slice(0, 60).map(([id, x]): GrantBearer => { const p = w.store.t.person.get(id), q = w.person(x.from), g = x.prog ? w.store.t.program.get(x.prog) : undefined, b = p && boonsOf(p).find((y) => y.prog === x.prog), f = g?.strikes ? g.faults.at(-1)?.why : x.why; return { id, name: p ? named(p) : '', ...(p?.alive && w.aloft(p) > 1.5 ? { aloft: true } : {}), t: x.t, alive: !!p?.alive, ...(x.how ? { how: x.how } : {}), ...(q ? { from: { id: q.id, name: named(q) } } : {}), ...(x.waitsFor ? { waits: x.waitsFor } : {}), deeds: x.deeds.slice(-4), uses: b?.uses ?? 0, ...(f ? { fault: f } : {}) }; }),
    rules: v.rules.map((r) => ({ id: r.id, order: r.order, named: r.meant ?? '', n: r.n, ...(r.dueT ? { dueT: r.dueT } : {}), open: r.open.length })) });
  if (!granting()) return { on: false, why: 'This world was founded without it.', shelf: [], offices: [], peoples: [], things: [], places: [], animals: [], ...writing };
  const home = new Set(w.humans().map((p) => p.island)); return { on: true, ...(MODULES.on ? { modules: true as const } : {}), shelf: inventions(w, owner).sort((a, b) => b.t - a.t).map(row), offices: [...new Set([...[...w.store.t.group.values()].flatMap((g) => g.members.filter((m) => m.office && !m.untilT).map((m) => m.office!)), ...w.humans().flatMap((p) => (p.trade ? [p.trade] : []))])].sort(), peoples: [...new Set(w.humans().map((p) => raceOf(p)))],
    things: [...w.store.t.thing.values()].filter((t) => !t.gone && !t.attached && !t.fixed && (t.tale || t.inscription || HELD.test(t.model))).slice(0, 400).map((t) => ({ id: t.id, name: t.name, land: lands.get(w.space.islandOf(w.posOfThing(t)[0], w.posOfThing(t)[2]) ?? '') ?? '' })), places: [...w.store.meta.sites.filter((s) => home.has(s.id)).map((s) => ({ id: s.id, name: s.label, land: '' })), ...[...w.store.t.structure.values()].filter((s) => (s.built ?? 1) >= 1 && s.kind !== 'grave').slice(0, 400).map((s) => ({ id: s.id, name: s.name, land: lands.get(s.island) ?? '' }))], animals: w.beings().filter((p) => !p.being!.form && ['hen', 'goat', 'cat', 'dog'].includes(p.being!.kind)).slice(0, 200).map((p) => ({ id: p.id, name: w.looks(p), land: lands.get(p.island) ?? '' })), ...writing };
}
const HELD = /^(?:sword|knife|axe|spear|bow|key|book|bell|doll|lantern|jar|helmet|shield|cup|hammer|crown|ring)$/;
