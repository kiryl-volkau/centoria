// Blows, arrows and shields, and what a body does about them before any thought: step back, guard, run, give in, hit back or come to help.
// Nothing here starts a quarrel, that is in quarrel.ts. Harm is a hidden bodily fact in life.ts, and what anybody thinks of it stays with their mind.
import { DAY, MINUTE, SECOND, type Id, type Vec3 } from '../shared/units.ts';
import type { Anim } from '../shared/scene.ts';
import type { Step } from '../shared/mind.ts';
import type { Person, Region, Thing } from './state.ts';
import type { World } from './world.ts';
import { WILD } from './form.ts';
import { id, spot, type Habit } from './habit.ts';
import { ARMS, VERBS, cap, personOf, reachable, resolve, sling, thingOf, travel, type Begin } from './verbs.ts';
import { conduct, harm } from './life.ts';
import { practise, practised, spawn } from './matter.ts';
import { MASTERY } from './arts.ts';
import { feel, tieOf } from './ties.ts';
import { fullName } from './names.ts';
import { befriend, beastName, isBeast, perish, startle } from './animals.ts';
import { chance, clamp, dist2, yawTowards } from './util.ts';

/** harm is that of a full blow by a grown arm. parry is how well it turns one. */
interface Arm { reach: number; harm: number; parry: number; how: 'swing' | 'thrust'; blunt?: boolean }
const ARM: Partial<Record<Thing['model'], Arm>> = {
  sword: { reach: 2, harm: 1, parry: 0.34, how: 'swing' }, spear: { reach: 2.6, harm: 0.92, parry: 0.26, how: 'thrust' }, club: { reach: 1.8, harm: 0.62, parry: 0.2, how: 'swing', blunt: true },
  shield: { reach: 1.4, harm: 0.25, parry: 0.55, how: 'thrust', blunt: true }, bow: { reach: 1.7, harm: 0.2, parry: 0.08, how: 'swing', blunt: true }, arrow: { reach: 1.4, harm: 0.28, parry: 0, how: 'thrust' },
  axe: { reach: 1.7, harm: 0.82, parry: 0.12, how: 'swing' }, knife: { reach: 1.4, harm: 0.58, parry: 0.05, how: 'thrust' }, hammer: { reach: 1.5, harm: 0.52, parry: 0.06, how: 'swing', blunt: true },
  spade: { reach: 2, harm: 0.5, parry: 0.14, how: 'swing' }, hoe: { reach: 2, harm: 0.45, parry: 0.14, how: 'swing' }, lever: { reach: 1.9, harm: 0.6, parry: 0.14, how: 'swing', blunt: true },
};
/** What mastery adds to a fight, filled in by forms.ts: how deep a hand goes, techniques by name, what armour stops, and duels in which blows are counted and not meant. */
export const SKILLED: {
  hand?: (p: Person, skill: string) => number; begun?: (w: World, p: Person, t: Thing | undefined, label: string | undefined) => { moves: Anim[]; ms: number } | undefined; edge?: (w: World, p: Person, q: Person, t: Thing | undefined, label: string | undefined) => { hit: number; harm: number; name: string } | undefined;
  cover?: (w: World, q: Person) => number; armour?: (w: World, q: Person, region: Region) => { t: Thing; k: number } | undefined; spar?: (w: World, p: Person, q: Person) => void; duel?: (w: World, p: Person, q: Person) => boolean; touch?: (w: World, p: Person, q: Person, t: Thing | undefined) => boolean; deed?: (w: World, p: Person, t: Thing | undefined, text: string) => void; yielded?: (w: World, p: Person, q: Person) => void; struck?: (w: World, p: Person, q: Person) => void;
} = {};
const skillOf = (p: Person, k: string): number => SKILLED.hand?.(p, k) ?? practised(p, k);
const HANDS: Arm = { reach: 1.4, harm: 0.16, parry: 0.05, how: 'swing', blunt: true };
const WOODEN: Arm = { ...ARM.spear!, harm: 0.72 };
const armOf = (t: Thing | undefined): Arm => (t ? t.model === 'spear' && !metal(t) ? WOODEN : ARM[t.model] ?? { reach: 1.5, harm: clamp(0.08 + t.mass * 0.07, 0.08, 0.4), parry: 0.05, how: 'swing', blunt: true } : HANDS);
/** What a creature strikes with. */
const CLAWS: Arm = { reach: 2.4, harm: 0.5, parry: 0.12, how: 'swing' }, armed_ = (p: Person): string => { if (p.guise) return BITES[p.guise.name?.split(' ').at(-1) ?? p.guise.kind ?? ''] ?? (p.guise.name?.endsWith('smoke') ? BITES.smoke! : 'its teeth'); const f = p.being?.form; return f?.parts.some((x) => x === 'claws' || x === 'fangs') ? 'claws' : f?.parts.includes('horns') ? (f.kind === 'tusker' ? 'tusks' : 'horns') : f?.body === 'four-legged' ? 'hooves' : 'fists'; };
/** By whom something without a mind was last struck. */
const beaten = new WeakMap<Person, { by: Id; t: number }>(); export const lastBlow = (q: Person): { by: Id; t: number } | undefined => beaten.get(q);
/** Who does not know whom a creature was holds nothing against that person. */
const veiled = (q: Person, p: Person): boolean => (p.guise ? !p.guise.saw.includes(q.id) : !!p.being?.form && !p.being.was?.saw.includes(q.id));
/** What an animal's body that somebody wears bites or strikes with. */
const BITES: Record<string, string> = { wolf: 'its teeth', cat: 'its claws', bear: 'its claws', horse: 'its hooves', stag: 'its antlers', rat: 'its teeth', dragon: 'its claws', bat: 'its teeth', bird: 'its beak', serpent: 'its fangs', spider: 'its fangs', beetle: 'its jaws', swarm: 'a hundred stings', smoke: 'its smoke' };
const beastly = (p: Person): boolean => !!p.guise && !p.guise.keeps?.includes('hands');
const metal = (t: Thing | undefined): boolean => !!t && ['iron', 'bronze', 'copper'].includes(t.material);
export const RANGE = 45;
const who = (w: World, q: Person, p: Person): string => cap(w.nameFor(q, p));
const REGIONS: Region[] = ['torso', 'left arm', 'right arm', 'torso', 'left leg', 'right leg', 'head', 'torso', 'left hand', 'right arm'];

/** Somebody set upon. blows counts those meant in earnest, began marks whoever raised a hand first. */
interface Fray { foe: Id; t: number; since: number; blows: number; began: boolean; ran: number; /** When they were last struck at. */ hit?: number; decided?: number; stance?: 'strike' | 'guard' | 'flee' | 'back' }
interface Alarm { foe: Id; hurt: Id; t: number; since: number; blows: number; did: number; warned?: number }
// These last for moments only. After a restart everybody has simply caught their breath.
const frays = new WeakMap<Person, Fray>(), alarms = new WeakMap<Person, Alarm>(), given = new WeakMap<Person, number>(), ready = new WeakMap<Person, number>(), felled = new WeakMap<Person, Id>(), bouts = new WeakMap<Person, { with: Id; t: number }>(), calls = new WeakMap<World, number>();
const CALM = 75 * SECOND;

const free = (w: World, p: Person): boolean => w.conscious(p) && !p.carriedBy && !w.swimming(p);
/** The best thing at hand to hit with, whether held or slung. */
export const best = (w: World, p: Person): Thing | undefined => w.held(p).filter((t) => !t.attached && ARM[t.model] && t.model !== 'arrow').sort((a, b) => ARM[b.model]!.harm - ARM[a.model]!.harm)[0];
export const armed = (w: World, p: Person): boolean => w.held(p).some((t) => !t.attached && ARMS.includes(t.model) && t.model !== 'arrow' && t.model !== 'shield');
const quiver = (w: World, p: Person): Thing | undefined => w.held(p).find((t) => t.model === 'arrow' && (t.portions ?? 1) >= 1);
export const archer = (w: World, p: Person): boolean => !!quiver(w, p) && w.held(p).some((t) => t.model === 'bow');
/** Bring something from the back into a hand. Whatever is in the way is slung or dropped. */
function wield(w: World, p: Person, t: Thing | undefined): void {
  if (!t || t.held?.person !== p.id || t.held.slot !== 'back') return; const used = (): Thing[] => w.held(p).filter((x) => !x.attached && x.held!.slot !== 'back'), hand = (): 'left' | 'right' | undefined => { const u = used(); return u.some((x) => x.held!.slot === 'both') ? undefined : (t.model === 'bow' || t.model === 'shield' ? ['left', 'right'] as const : ['right', 'left'] as const).find((s) => !u.some((x) => x.held!.slot === s)); };
  if (!hand()) { sling(w, p, t.model === 'shield' ? undefined : 'shield'); if (!hand()) { const x = used().at(-1); if (x) { const a = w.at(p); w.place(x, [a[0] + 0.3, a[1] + 0.3, a[2] + 0.2]); } } } const h = hand(); if (h) w.hold(p, t, h);
}
const guarding = (w: World, q: Person): boolean => q.act?.step.verb === 'guard' || (ready.get(q) ?? 0) > w.now;
/** Lies hurt, has given in or has run off. Habit never goes on hitting such a person. A mind still could. */
export const spent = (w: World, q: Person): boolean => !q.alive || q.posture === 'collapsed' || (given.get(q) ?? 0) > w.now || frays.get(q)?.stance === 'flee' && w.now - frays.get(q)!.t < CALM;
export const inFray = (w: World, p: Person): Person | undefined => { const f = frays.get(p); return f && w.now - f.t < CALM ? w.person(f.foe) : undefined; };

const HOT = /blunt|stubborn|restless|hot|anger|fierce|proud(?! of)|fearless|bold|harsh|warlike|quarrel|hard/i, SOFT = /patient|gentle|easily moved|timid|peace|mild|shy|forgiv|kind|meek|merciful/i;
const is = (p: Person, d: string): boolean => p.dispositions.includes(d);
/** From -1 for somebody who shrinks from blows to 1 for somebody quick to deal them. */
export const temper = (p: Person): number => clamp(p.dispositions.reduce((n, d) => n + (HOT.test(d) ? 0.5 : 0) - (SOFT.test(d) ? 0.5 : 0), 0), -1, 1);
/** How ready a body is to stand against somebody, 0 to about 1. */
export function nerve(w: World, p: Person, q: Person): number {
  const edge = (x: Person): number => armOf(best(w, x)).harm * 0.4 + (w.held(x).some((t) => t.model === 'shield') ? 0.1 : 0), age = w.age(p), at = w.at(p), mine = w.humans().some((x) => x.id !== q.id && (x.caregivers.includes(p.id) || p.partners.includes(x.id)) && dist2(w.at(x), at) < 9);
  return 0.42 + (w.strength(p) - w.strength(q)) * 0.35 + (skillOf(p, 'fighting') - skillOf(q, 'fighting')) * 0.3 + edge(p) - edge(q) + temper(p) * 0.28 + (p.trade === 'guard' ? 0.25 : 0) + (mine ? 0.2 : 0) - (1 - p.body.vitality / 100) * 0.8 - (age < 16 ? 0.35 : age > 62 ? 0.25 : 0) - (p.body.energy < 20 ? 0.15 : 0) - (q.being?.kind === 'warden' ? 0.3 : 0) + (chance(w.seed, p.id, q.id, Math.floor(w.now / (6 * MINUTE)), 'nerve') - 0.5) * 0.25;
}

// ---------------------------------------------------------------- what follows from a blow
export function enter(w: World, p: Person, q: Person, blow: boolean): Fray {
  const old = frays.get(q), f: Fray = old && old.foe === p.id && w.now - old.t < CALM ? old : { foe: p.id, t: w.now, since: w.now, blows: 0, began: false, ran: 0 }, own = frays.get(p); f.t = w.now; if (blow) { f.blows++; f.hit = w.now; } frays.set(q, f);
  // Whoever strikes again has neither given in nor run away.
  if (blow) { given.delete(p); if (own?.stance === 'flee') delete own.stance; }
  if (!own || w.now - own.t >= CALM) frays.set(p, { foe: q.id, t: w.now, since: w.now, blows: 0, began: true, ran: 0 }); else if (own.foe === q.id) own.t = w.now; return f;
}
/** Stop somebody short, unless they are already busy with this very fight. */
export function startled(w: World, q: Person): void { if (q.being || q.visitor) return; if (q.act && ['strike', 'guard', 'shoot'].includes(q.act.step.verb) && frays.has(q)) { q.mind.urgent = w.now; w.need(q); } else w.interrupt(q, 'always'); }
/** Whether somebody could see that person from where they are, also with their eyes still shut. */
const before = (w: World, x: Person, p: Person): boolean => !w.hidden(p) && (w.conscious(x) ? w.canSee(x, w.at(p), 45) : w.space.sees(w.at(x), w.at(p), Math.min(45, w.lit(w.at(p)) ? 45 : w.sightFrom(x))));
/** Those near enough to see it stop what they do. What comes from afar has a doer only for whoever sees them too. */
function alarm(w: World, p: Person, q: Person, r = 24, afar = false): void {
  // Nobody runs to the help of a creature.
  if (q.being?.form) return;
  for (const x of w.humans()) {
    if (x.id === p.id || x.id === q.id || w.age(x) < 3 || dist2(w.at(x), w.at(q)) > (x.trade === 'guard' ? 45 : r) || !w.canSee(x, w.at(q), 45) || afar && !before(w, x, p)) continue;
    const a = alarms.get(x), same = a && w.now - a.t < CALM && (a.foe === p.id && a.hurt === q.id || a.foe === q.id && a.hurt === p.id); if (same) { if (a.foe === p.id) { a.t = w.now; a.blows++; } continue; }
    alarms.set(x, { foe: p.id, hurt: q.id, t: w.now, since: w.now, blows: 1, did: 0 }); if (!frays.has(x) || w.now - frays.get(x)!.t > CALM) w.interrupt(x, 'always');
  }
}
/** Feelings fall and fear stays. Who only defended themselves is judged more mildly. */
function wronged(w: World, p: Person, q: Person, weight: number, what: string, afar = false): void {
  if (q.being) { if (q.being.kind === 'dog' || q.being.kind === 'cat') for (const x of w.humans()) if ((q.ties?.[x.id]?.warmth ?? 0) > 0.3 && w.canSee(x, w.at(q), 30)) feel(w, x, p, -0.2, 0.02, 'They hurt the ' + q.being.kind + ' you are fond of'); return; }
  const defends = !!frays.get(q)?.began && !frays.get(p)?.began, k = defends ? 0.35 : 1; if (!veiled(q, p) && !(afar && !before(w, q, p))) feel(w, q, p, -(0.18 + weight * 0.6) * k, 0.06, 'They ' + what.replace('%', 'you')); q.body.stress = clamp(q.body.stress + 12 + weight * 30, 0, 100); w.touch(q); if (p.being) return;
  for (const x of w.humans()) { if (x.id === p.id || x.id === q.id || w.age(x) < 5 || !w.canSee(x, w.at(q), 40) || afar && !before(w, x, p)) continue; const t = tieOf(x, q); feel(w, x, p, -(0.03 + 0.1 * weight + Math.max(0, t.warmth) * (0.12 + weight * 0.4)) * k, 0.02, 'They ' + what.replace('%', w.nameFor(x, q))); x.body.stress = clamp(x.body.stress + 5 + Math.max(0, t.warmth) * 14, 0, 100); w.touch(x); }
}
/** Fire, frost and whatever else reaches somebody from an outstretched hand is answered like a blow. */
conduct.scathed = (w, p, q, weight, what) => { if (q.being) return; if (before(w, q, p)) enter(w, p, q, true); felled.set(q, p.id); alarm(w, p, q, 24, true); wronged(w, p, q, weight, what, true); };
conduct.killed = (w, q, found, seq) => {
  // The record of the last blow may not be written yet when somebody dies of it.
  const killer = w.person(felled.get(q)) ?? found;
  if (!killer) return; w.store.emit({ kind: 'person.killed', filter: 'people', text: killer.name + ' killed ' + q.name, people: [killer.id, q.id], pos: w.at(q), parent: seq }); const at = w.at(q);
  for (const x of w.humans()) { if (x.id === killer.id || x.id === q.id || w.age(x) < 4) continue; const t = tieOf(x, q), saw = w.canSee(x, at, 45); if (!saw) continue; const dear = Math.max(0, t.warmth) * (0.4 + t.closeness), knew = before(w, x, killer); if (knew && !veiled(x, killer)) feel(w, x, killer, -(0.35 + dear * 0.6), 0.05, 'They killed ' + w.nameFor(x, q)); x.body.stress = clamp(x.body.stress + 20 + dear * 45, 0, 100); w.remember(x, knew ? who(w, x, killer) + ' killed ' + w.nameFor(x, q) + '. I saw it.' : cap(w.nameFor(x, q)) + ' was killed. I saw it, and not who did it.', { salience: 1, cues: ['death', 'killed', q.name, !knew ? '' : veiled(x, killer) ? 'creature' : x.knows[killer.id] ?? ''] }); if (dear > 0.3) x.expression = 'sad'; w.touch(x); }
};
/** Bring the loop of a being forward, so that it answers at once. */
function rouse(w: World, q: Person, ms: number): void { for (const t of [...w.store.t.timer.values()]) if (t.kind === 'being' && t.data.person === q.id) w.store.cancel(t.id); w.store.after(ms, 'being', { person: q.id }, 6); }
const MEAT: Record<string, number> = { hen: 3, goat: 14, creature: 2 };
/** Bodies without a mind keep their own simple count of harm. */
export function hurtBeing(w: World, p: Person, q: Person, severity: number, blunt: boolean, seq: number): void {
  beaten.set(q, { by: p.id, t: w.now }); const b = q.being!, tough = b.nature ? 45 / b.nature.tough : b.kind === 'warden' ? (blunt ? 34 : 18) : b.kind === 'hen' || b.kind === 'cat' ? 420 : b.kind === 'dog' ? 170 : 150; q.body.vitality = clamp(q.body.vitality - severity * tough * (WILD.weight?.(q, blunt) ?? 1), 0, 100); w.touch(q);
  if (q.body.vitality > 0) { if (isBeast(q)) { befriend(w, q, p, -0.6, 'hit'); startle(w, q, w.at(p)); rouse(w, q, 3 * SECOND); } else rouse(w, q, 900); return; }
  if (b.form) { felled.set(q, p.id); conduct.fallen?.(w, p, q, seq); return; }
  const at = w.at(q), n = MEAT[b.kind], young = w.age(q) < 1 && isBeast(q) ? 0.4 : 1; for (const t of w.held(q)) w.place(t, [at[0], at[1] + 0.3, at[2]]);
  if (isBeast(q)) perish(w, q, 'a blow', p, seq); else { w.halt(q); q.alive = false; q.diedT = w.now; q.posture = 'dead'; q.anim = 'idle'; q.causeOfDeath = 'a blow'; w.touch(q); w.happen({ kind: b.kind + '.fell', filter: 'knowledge', text: p.name + ' brought down ' + q.name, people: [p.id, q.id], pos: at, parent: seq }, { sight: 45, tell: (x) => cap(w.looks(q)) + ' falls and does not move.', salience: 0.9, cues: [b.kind] }); }
  if (!n) return; const meat = spawn(w, 'food', [at[0], w.space.ground(at[0], at[2]) + 0.12, at[2]], { name: b.kind === 'creature' ? 'pale meat' : b.kind + ' meat', portions: Math.max(1, Math.round(n * young)), mass: 0.4 * n * young, shape: { type: 'box', size: [0.34, 0.14, 0.24] }, spoilT: w.now + 2 * DAY, ...(p.visitor || p.being ? {} : { owner: p.id }) }); w.physics.rest(meat.id); if (b.kind === 'goat' && w.age(q) >= 1) { const hide = spawn(w, 'cloth', [at[0] + 0.5, w.space.ground(at[0], at[2]) + 0.05, at[2]], { name: 'a goat hide', material: 'leather', mass: 1.2, ...(p.visitor || p.being ? {} : { owner: p.id }) }); w.physics.rest(hide.id); } w.store.drop('person', q.id);
}

// ---------------------------------------------------------------- one blow
type Manner = 'warn' | 'hold back' | 'full';
const mannerOf = (s: Step): Manner => (s.manner === 'warn' || s.manner === 'hold back' ? s.manner : 'full');
/** Practising together: both agreed by habit, or the other one took no offence and answers in kind. */
const sparring = (w: World, p: Person, q: Person): boolean => !q.being && (!!SKILLED.duel?.(w, p, q) || q.routine?.name === 'sparring' && q.routine.data?.with === p.id || bouts.get(q)?.with === p.id && w.now - bouts.get(q)!.t < 3 * MINUTE && !(frays.get(q)?.blows && w.now - frays.get(q)!.t < CALM) || !p.visitor && tieOf(q, p).warmth > 0.1 && !frays.get(q)?.blows && temper(q) >= 0 && w.conscious(q));
/** Returns what the one who struck could tell of it. */
export function blow(w: World, p: Person, q: Person, t: Thing | undefined, manner: Manner, label?: string): string | void {
  const a = !t && (p.being?.form || beastly(p) && w.height(p) > 0.5) ? CLAWS : armOf(t), at = w.at(p), to = w.at(q), draw = (k: string): number => chance(w.seed, p.id, q.id, w.now, k), aware = w.conscious(q) && w.canSee(q, at, 12), mine = skillOf(p, 'fighting'), theirs = skillOf(q, 'fighting'), form = SKILLED.edge?.(w, p, q, t, label), withIt = t ? ' with ' + t.name : p.being?.form || beastly(p) ? ' with ' + armed_(p) : ' with bare hands', spar = manner === 'hold back' && sparring(w, p, q); p.body.energy = clamp(p.body.energy - 0.7, 0, 100);
  if (!p.visitor) p.yaw = yawTowards(to[0] - at[0], to[2] - at[2]);
  const shield = w.held(q).find((x) => x.model === 'shield' && x.held!.slot !== 'back'), cover = shield ?? w.held(q).filter((x) => !x.attached && x.held!.slot !== 'back').sort((x, y) => armOf(y).parry - armOf(x).parry)[0], up = guarding(w, q);
  const lame = p.body.impairments.filter((i) => /arm|hand/.test(i.region)).reduce((n, i) => n + i.severity, 0), hit = clamp(0.66 + (form?.hit ?? 0) + 0.28 * mine - (aware ? 0.24 * theirs : -0.28) - (p.body.energy < 25 ? 0.15 : 0) - lame * 0.2 - (q.motion ? 0.12 : 0) - (q.being?.kind === 'hen' ? 0.2 : 0), 0.12, 0.98);
  const parry = !aware || q.being && q.being.kind !== 'warden' ? 0 : clamp((armOf(cover).parry + 0.26 * theirs + (SKILLED.cover?.(w, q) ?? 0) + (up ? 0.12 : 0)) * (up ? 1 : 0.4) - (q.body.energy < 20 ? 0.12 : 0), 0, 0.88), people = { people: [p.id, q.id], pos: to, ...(t ? { things: [t.id] } : {}) };
  if (spar) {
    const first = !(bouts.get(p)?.with === q.id && w.now - bouts.get(p)!.t < 20 * MINUTE); for (const [x, y] of [[p, q], [q, p]] as const) { bouts.set(x, { with: y.id, t: w.now }); practise(w, x, 'fighting', 0.03); feel(w, x, y, 0.001, 0.0015); } w.effect({ kind: 'sound', sound: metal(t) && metal(cover) ? 'clash' : 'thud', pos: to, loudness: 0.4 }); if (t && draw('dull') < 0.2) { t.wear = clamp(t.wear + 0.003, 0, 1); w.touchThing(t); }
    if (first) w.happen({ kind: 'fight.sparred', filter: 'people', text: p.name + ' and ' + q.name + ' practised fighting', ...people }, { sight: 30, sound: 14, tell: (x, s) => (s ? x.id === q.id ? who(w, x, p) + ' strikes at you lightly, to practise.' : who(w, x, p) + ' and ' + w.nameFor(x, q) + ' are practising blows. Neither means harm.' : null) }); if (!w.canSee(q, at, 12) && first) w.need(q);
    const duel = !!SKILLED.duel?.(w, p, q), caught = draw('hit') < parry || duel && draw('land') > hit; if (duel && !caught && SKILLED.touch?.(w, p, q, t)) return 'That was the last touch.';
    if (!duel && draw('slip') < 0.03) harm(w, q, REGIONS[1 + Math.floor(draw('r') * 2)]!, 0.04, 'a slip while practising'); return caught ? 'It is caught.' : 'You touch them lightly.';
  }
  const f = enter(w, p, q, true); practise(w, p, 'fighting', 0.3); if (aware) practise(w, q, 'fighting', 0.2);
  const told = f.blows > 2 ? 0.2 : 0.75, cues = ['fight', 'struck', q.name];
  if (draw('hit') > hit) { w.happen({ kind: 'fight.missed', filter: 'health', text: p.name + ' struck at ' + q.name + withIt + ' and missed', ...people }, { sight: 40, sound: 10, tell: (x, s) => (s ? who(w, x, p) + ' strikes at ' + w.nameFor(x, q) + withIt + ' and misses.' : null), salience: told * 0.7, cues }); alarm(w, p, q); wronged(w, p, q, 0.05, 'struck at %'); startled(w, q); if (q.being) rouse(w, q, 900); return 'You miss.'; }
  if (draw('parry') < parry) {
    w.effect({ kind: 'sound', sound: metal(t) && metal(cover) ? 'clash' : 'thud', pos: to, loudness: 0.8 }); if (metal(t) && metal(cover)) w.effect({ kind: 'sparks', pos: [to[0], to[1] + 1.1, to[2]] }); q.body.energy = clamp(q.body.energy - 0.6, 0, 100); for (const x of [t, cover]) if (x) wearOut(w, x, 0.015 + (1 - armOf(x).parry) * 0.01);
    w.happen({ kind: 'fight.parried', filter: 'health', text: fullName(q) + ' turned a blow of ' + fullName(p) + withIt, ...people }, { sight: 45, sound: 30, tell: (x, s) => (s ? x.id === q.id ? 'You turn aside a blow from ' + w.nameFor(x, p) + '.' : w.nameFor(x, q) === 'you' ? null : who(w, x, q) + ' turns aside a blow from ' + w.nameFor(x, p) + '.' : 'You hear blows.'), salience: told, cues }); alarm(w, p, q); wronged(w, p, q, 0.08, 'struck at %'); startled(w, q); if (q.being) rouse(w, q, 900); return 'It is turned aside.';
  }
  const forced = a.harm * (form?.harm ?? 1) * (t?.tale ? 0.92 + 0.2 * t.tale.q : 1) * (0.35 + 0.65 * w.strength(p)) * (0.75 + 0.5 * mine) * (0.55 + 0.7 * draw('force')) * (1 - 0.4 * (t?.wear ?? 0)), region = REGIONS[Math.floor(draw('region') * REGIONS.length)]!, mail = SKILLED.armour?.(w, q, region), force = forced * (1 - (mail?.k ?? 0)), severity = manner === 'hold back' ? Math.min(0.1, force * 0.18) : clamp(force * 0.72, mail ? 0.015 : 0.03, 1); if (mail) wearOut(w, mail.t, 0.012 * forced);
  w.effect({ kind: 'sound', sound: 'thud', pos: to, loudness: clamp(0.4 + severity, 0.4, 1) }); if (t) wearOut(w, t, 0.008);
  const seq = w.happen({ kind: 'fight.struck', filter: 'health', text: p.name + ' struck ' + q.name + withIt + (form ? ', by ' + form.name : '') + (manner === 'hold back' ? ', holding back' : ''), ...people }, { sight: 45, sound: 24, tell: (x, s) => (s ? who(w, x, p) + ' strikes ' + w.nameFor(x, q) + withIt + (mail ? ', and it is caught by ' + mail.t.name : '') + '.' : 'You hear a blow and a cry.'), salience: told, cues });
  alarm(w, p, q); wronged(w, p, q, severity, 'struck %' + withIt); if (q.being) { hurtBeing(w, p, q, severity, !!a.blunt, seq); return q.alive ? 'You strike home.' : 'It falls and does not get up.'; }
  felled.set(q, p.id); SKILLED.struck?.(w, p, q); harm(w, q, region, severity, t ? 'a blow with ' + t.name : p.being?.form || beastly(p) ? 'a blow with ' + armed_(p) : 'a blow with a bare hand', seq); if (!q.alive) { SKILLED.deed?.(w, p, t, 'killed ' + q.name); return 'They fall and do not breathe.'; } if (w.conscious(q)) { if (severity > 0.25 && !q.motion) w.onMotion({ actor: q.id, anim: 'stagger', points: [{ t: w.now, pos: to, yaw: q.yaw }, { t: w.now + 500, pos: to, yaw: q.yaw }] }); startled(w, q); } return q.posture === 'collapsed' ? 'They go down.' : 'You strike home.';
}
function wearOut(w: World, t: Thing, by: number): void { t.wear = clamp(t.wear + by, 0, 1); if (t.wear < 1) { w.touchThing(t); return; } const at = w.posOfThing(t), p = w.person(t.held?.person); w.effect({ kind: 'sound', sound: 'crash', pos: at, loudness: 0.5 }); if (p) w.tell(p, cap(t.name) + ' breaks in your hands.'); w.store.emit({ kind: 'thing.broke', filter: 'work', text: cap(t.name) + ' broke in a fight', things: [t.id], pos: at }); w.destroy(t, 'broken'); }

/** Small children are no target for anybody's blows, whatever the quarrel. */
export const small = (w: World, q: Person): boolean => !q.being && !q.visitor && w.age(q) < 13;
export const target = (w: World, p: Person, q: Person): boolean => q.id !== p.id && q.alive && !small(w, q) && !w.swimming(q);
const rise = (w: World, p: Person): void => { if (p.seat || p.posture === 'sit' || p.posture === 'lie') { p.seat = undefined; p.posture = 'stand'; w.touch(p); } };
const close = (w: World, p: Person, r: number): boolean => { const at = w.at(p); for (const q of w.living()) if (target(w, p, q) && dist2(w.at(q), at) < r) return true; return false; };
VERBS.strike = { means: 'Strike a person or an animal with what you hold (other) or with your bare hands (other "hands"). Manner "warn" only threatens, "hold back" spares them, "full" means it.' + (MASTERY.on ? ' The label names a technique you know.' : ''), fields: ['target', 'other', 'manner', ...(MASTERY.on ? ['label' as const] : [])], manners: ['warn', 'hold back', 'full'], reach: 1.75, offered: (w, p) => free(w, p) && (p.visitor || w.age(p) >= 10) && close(w, p, 30),
  begin(w, p, s) {
    if (!free(w, p)) return 'You cannot do that like this.'; const q = personOf(w, p, s.target); if (!q) return 'There is nobody to strike.'; if (!q.alive) return 'There is no life left in them.'; if (small(w, q)) return 'That is a child. Your arm will not do it.'; if (w.swimming(q)) return 'You cannot reach them in the water.';
    const bare = s.other === 'hands', t = bare ? undefined : s.other ? thingOf(w, p, s.other) : best(w, p); if (s.other && !bare && t?.held?.person !== p.id) return 'You are not holding that.'; const m = mannerOf(s); if (dist2(w.at(q), w.at(p)) > armOf(t).reach + (m === 'warn' ? 4 : 0.4)) return 'They are out of reach.'; wield(w, p, t); rise(w, p); if (!p.visitor) p.yaw = w.space.facing(w.at(p), w.at(q));
    if (m !== 'warn' && !(m === 'hold back' && sparring(w, p, q)) && !q.being && w.canSee(q, w.at(p), 12)) { if (!inFray(w, q)) w.tell(q, who(w, q, p) + (t ? ' raises ' + t.name : ' raises a hand') + ' against you.'); enter(w, p, q, false); startled(w, q); }
    const form = m === 'warn' ? undefined : SKILLED.begun?.(w, p, t, s.label), pace = clamp(w.strength(p), 0.55, 1.2); if (form) { const at = w.at(p), each = Math.round(form.ms / pace), ms = each * form.moves.length; w.onMotion({ actor: p.id, anim: form.moves[0]!, points: [{ t: w.now, pos: at, yaw: p.yaw }, { t: w.now + ms, pos: at, yaw: p.yaw }], moves: form.moves.map((anim) => ({ anim, ms: each })) }); return { ms, anim: form.moves.at(-1)!, data: { m } }; }
    return { ms: Math.round((m === 'warn' ? 1300 : 850) / pace), anim: m === 'warn' ? 'brandish' : armOf(t).how, data: { m } };
  },
  finish(w, p, s, act) {
    const q = personOf(w, p, s.target), m = act.data!.m as Manner, t = s.other === 'hands' ? undefined : s.other ? thingOf(w, p, s.other) : best(w, p); if (!q?.alive || small(w, q)) return 'The moment passed.'; if (t && t.held?.person !== p.id) return 'You no longer hold it.';
    if (p.routine?.auto && !p.visitor && !q.being && spent(w, q)) return 'You hold your hand.'; if (m === 'warn') { threaten(w, p, q, t); return; } if (dist2(w.at(q), w.at(p)) > armOf(t).reach + 0.6) return 'They are out of reach.'; return blow(w, p, q, t, m, s.label);
  } };
function threaten(w: World, p: Person, q: Person, t: Thing | undefined): void {
  const f = q.being ? undefined : enter(w, p, q, false), withIt = t ? ' with ' + t.name : ' with a raised fist'; if (isBeast(q)) { startle(w, q, w.at(p)); return; }
  w.happen({ kind: 'fight.warned', filter: 'health', text: p.name + ' threatened ' + q.name + withIt, people: [p.id, q.id], pos: w.at(p), ...(t ? { things: [t.id] } : {}) }, { sight: 40, tell: (x, s) => (s ? who(w, x, p) + ' threatens ' + w.nameFor(x, q) + withIt + '.' : null), salience: 0.5, cues: ['threat', q.name] }); if (!f) return;
  feel(w, q, p, frays.get(q)?.began ? -0.02 : -0.08, 0.02, 'They threatened you'); q.body.stress = clamp(q.body.stress + 10, 0, 100); w.touch(q); startled(w, q);
}
/** Whoever stands most nearly straight ahead, for somebody who only points a bow. */
export function ahead(w: World, p: Person): Person | undefined {
  const at = w.at(p), f = [-Math.sin(p.yaw), -Math.cos(p.yaw)]; let bestOf: Person | undefined, score = 0.955; for (const q of w.living()) { if (!target(w, p, q)) continue; const b = w.at(q), d = dist2(b, at); if (d < 0.5 || d > RANGE) continue; const c = ((b[0] - at[0]) * f[0]! + (b[2] - at[2]) * f[1]!) / d; if (c > score && w.space.sees(at, b, RANGE)) { score = c; bestOf = q; } } return bestOf;
}
VERBS.shoot = { means: 'Shoot an arrow at a person, an animal or a thing in clear sight, up to about 45 steps away. Manner "warn" sends it past them.', fields: ['target', 'manner'], manners: ['warn', 'full'], offered: (w, p) => free(w, p) && (p.visitor || w.age(p) >= 10) && archer(w, p),
  begin(w, p, s) {
    if (!free(w, p)) return 'You cannot do that like this.'; const bow = w.held(p).find((t) => t.model === 'bow'); if (!bow) return 'You have no bow.'; if (!quiver(w, p)) return 'You have no arrows.'; const q = personOf(w, p, s.target), t = thingOf(w, p, s.target), at = q ? w.at(q) : t && !t.held ? w.posOfThing(t) : undefined; if (!at) return 'There is nothing to aim at.'; if (q && !q.alive) return 'There is no life left in them.'; if (q && small(w, q)) return 'That is a child. Your arm will not do it.';
    const d = dist2(at, w.at(p)); if (d > RANGE) return 'It is too far for an arrow.'; if (!w.canSee(p, at, RANGE + 1)) return 'You have no clear sight of it.'; if (w.held(p).filter((x) => !x.attached && x.held!.slot !== 'back').length > 1) sling(w, p, 'bow'); wield(w, p, bow); rise(w, p); if (!p.visitor) p.yaw = w.space.facing(w.at(p), at);
    if (q && !q.being && d < 30 && w.canSee(q, w.at(p), 30)) { w.tell(q, who(w, q, p) + ' draws a bow and aims at you.'); enter(w, p, q, false); startled(w, q); } return { ms: Math.round(2600 - 900 * practised(p, 'archery')), anim: 'shoot' };
  },
  finish(w, p, s) {
    const q = personOf(w, p, s.target), t = thingOf(w, p, s.target), a = quiver(w, p), bow = w.held(p).find((x) => x.model === 'bow'), to = q?.alive ? w.at(q) : t && !t.held ? w.posOfThing(t) : undefined; if (!a || !bow || !to || q && small(w, q)) return 'The moment passed.'; const at = w.at(p), d = dist2(to, at); if (d > RANGE + 4 || !w.space.sees(at, to, RANGE + 5)) return 'You have lost sight of it.';
    const skill = practised(p, 'archery'), air = w.weather.at(w.now, at[0], at[2]), draw = (k: string): number => chance(w.seed, p.id, w.now, k), shield = q && w.conscious(q) && w.canSee(q, at, RANGE) ? w.held(q).find((x) => x.model === 'shield' && x.held!.slot !== 'back') : undefined;
    const p0 = clamp(1.06 - d / (22 + 34 * skill), 0.03, 0.96) * (q?.motion ? 0.55 + 0.2 * skill : 1) * (q?.being?.kind === 'hen' || q?.being?.kind === 'cat' ? 0.6 : 1) * clamp(0.4 + w.weather.daylight(w.now), 0.4, 1) * clamp(1.05 - air.windSpeed / 40, 0.6, 1) * clamp(w.strength(p) + 0.3, 0.4, 1), late = w.now + Math.round((d / 48) * 1000), past = s.manner === 'warn', hit = !past && draw('hit') < p0;
    if (a.portions !== undefined && a.portions > 1) { a.mass *= 1 - 1 / a.portions; a.portions -= 1; w.touchThing(a); } else w.destroy(a, 'shot'); wearOut(w, bow, 0.004); practise(w, p, 'archery', hit ? 0.7 : 0.45); p.body.energy = clamp(p.body.energy - 0.5, 0, 100); w.effect({ kind: 'sound', sound: 'twang', pos: at, loudness: 0.7 }); w.effect({ kind: 'sound', sound: 'thud', pos: to, loudness: 0.5, t: late });
    const l = d || 1, over = hit ? 0.35 : 1.5 + draw('over') * 7, side = hit ? 0.2 : (draw('side') - 0.5) * 4; land(w, [to[0] + ((to[0] - at[0]) / l) * over - ((to[2] - at[2]) / l) * side, 0, to[2] + ((to[2] - at[2]) / l) * over + ((to[0] - at[0]) / l) * side], draw('snap') < 0.25);
    if (!q) return hit ? 'The arrow strikes where you meant it.' : 'The arrow goes past.'; const people = { people: [p.id, q.id], pos: to }, cues = ['arrow', 'fight', q.name]; if (!isBeast(q)) { enter(w, p, q, !past); alarm(w, p, q); }
    if (hit && shield && draw('shield') < (guarding(w, q) ? 0.75 : 0.3)) { wearOut(w, shield, 0.02); w.happen({ kind: 'fight.parried', filter: 'health', text: fullName(q) + ' caught an arrow of ' + fullName(p) + ' with a shield', ...people }, { sight: 45, tell: (x, y) => (y ? x.id === q.id ? 'An arrow from ' + w.nameFor(x, p) + ' strikes your shield.' : who(w, x, q) + ' catches an arrow with a shield.' : null), salience: 0.7, cues }); wronged(w, p, q, 0.2, 'shot at %'); startled(w, q); return 'The arrow strikes a shield.'; }
    const seq = w.happen({ kind: hit ? 'fight.shot' : 'fight.missed', filter: 'health', text: p.name + (hit ? ' shot ' : ' shot at ') + q.name + (hit ? '' : ' and missed'), ...people }, { sight: 60, tell: (x, y) => (y ? hit ? w.canSee(x, at, 60) ? 'An arrow from ' + w.nameFor(x, p) + ' hits ' + w.nameFor(x, q) + '.' : 'An arrow hits ' + w.nameFor(x, q) + '.' : 'An arrow flies past ' + w.nameFor(x, q) + '.' : null), salience: 0.75, cues });
    if (!hit) { if (isBeast(q)) { startle(w, q, at); rouse(w, q, 3 * SECOND); } else if (q.being) rouse(w, q, 900); else if (w.canSee(q, at, 60)) { wronged(w, p, q, past ? 0.05 : 0.25, 'shot at %'); startled(w, q); } return 'The arrow goes past.'; }
    const severity = clamp(0.8 * (0.5 + 0.5 * w.strength(p)) * (0.75 + 0.35 * skill) * (0.55 + 0.7 * draw('force')) * 0.78, 0.1, 1); wronged(w, p, q, severity, 'shot %'); if (q.being) { hurtBeing(w, p, q, severity, false, seq); return q.alive ? 'The arrow hits.' : 'The arrow hits. It falls and does not get up.'; } felled.set(q, p.id); harm(w, q, REGIONS[Math.floor(draw('region') * 8)]!, severity, 'an arrow', seq); if (w.conscious(q)) startled(w, q); return q.alive ? 'The arrow hits.' : 'The arrow hits. They do not get up.';
  } };
/** An arrow comes to rest on the ground, where anybody can pick it up. Thin things are laid down, not dropped, or they would slip through. */
function land(w: World, at: Vec3, broken: boolean): void {
  if (broken || w.terrain.height(at[0], at[2]) < w.space.surface(at[0], at[2]) - 0.3) return; const near = [...w.around(at, 1.2)].find((t) => t.model === 'arrow' && !t.inside); if (near) { const n = near.portions ?? 1; near.mass *= (n + 1) / n; near.portions = n + 1; w.touchThing(near); return; }
  const t = spawn(w, 'arrow', [at[0], w.space.ground(at[0], at[2]) + 0.03, at[2]], { portions: 1, mass: 0.05 }); w.physics.rest(t.id);
}
VERBS.guard = { means: 'Stand ready with a shield, a weapon or your hands to turn blows, for some minutes. Target is whom or what you face or protect.', fields: ['target', 'minutes'], offered: (w, p) => free(w, p) && (p.visitor || w.age(p) >= 10),
  begin(w, p, s): Begin | string { if (!free(w, p)) return 'You cannot do that like this.'; const x = resolve(p, s.target), q = w.person(x), t = w.thing(x), at = q ? w.at(q) : t ? w.posOfThing(t) : undefined; wield(w, p, best(w, p)); wield(w, p, w.held(p).find((y) => y.model === 'shield')); rise(w, p); if (at && !p.visitor && dist2(at, w.at(p)) > 0.3) p.yaw = w.space.facing(w.at(p), at); if (p.visitor) ready.set(p, w.now + 30 * SECOND); return { ms: Math.round(clamp(s.minutes ?? 5, 0.05, 60) * MINUTE), anim: 'guard' }; },
  finish() { return undefined; } };

// ---------------------------------------------------------------- the body's own answer
export const away = (w: World, p: Person, from: Vec3, d: number): [number, number] | undefined => {
  const at = w.at(p), a0 = Math.atan2(at[2] - from[2], at[0] - from[0]); for (const k of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) { const a = a0 + k, x = at[0] + Math.cos(a) * d, z = at[2] + Math.sin(a) * d; if (w.space.depth(x, z) > -0.3) continue; const s = w.space.footing(x, z) % 2 === 1 ? [x, z] as [number, number] : w.space.stand(x, z, 4); if (s && Math.hypot(s[0] - from[0], s[1] - from[2]) > dist2(at, from) + d * 0.3 && w.space.route(at, { x: s[0], z: s[1] }, 1)) return s; } return undefined;
};
const still = (minutes: number, anim: Anim, as: string, q?: Person, more: Partial<Habit> = {}): Habit => ({ verb: 'wait', minutes, anim, as, ...(q ? { with: q.id } : {}), ...more });
/** Give in: whatever could hurt or was taken is dropped, in plain sight. */
function yieldTo(w: World, p: Person, q: Person): Habit[] {
  const at = w.at(p); for (const t of w.held(p)) if (!t.attached && (t.held!.slot !== 'back' && ARM[t.model] || t.special?.kind === 'guarded')) w.place(t, [at[0] + 0.4, at[1] + 0.25, at[2] + 0.2]);
  SKILLED.yielded?.(w, p, q); if ((given.get(p) ?? 0) < w.now) w.happen({ kind: 'fight.yielded', filter: 'health', text: p.name + ' gave in to ' + q.name, people: [p.id, q.id], pos: at }, { sight: 40, tell: (x, s) => (s ? who(w, x, p) + ' drops everything and gives in to ' + w.nameFor(x, q) + '.' : null), salience: 0.6, cues: ['fight', 'gave in'] }); given.set(p, w.now + 4 * MINUTE); frays.delete(p); w.need(p); return [still(0.6, 'kneel', 'giving in', q)];
}
function seize(w: World, p: Person): Habit[] { if (best(w, p) || w.held(p).some((t) => !t.attached && t.held!.slot === 'both')) return []; const t = [...w.around(w.at(p), 4)].filter((x) => ARM[x.model] && x.model !== 'arrow' && !x.fixed && !x.restricted && reachable(w, x)).sort((a, b) => ARM[b.model]!.harm - ARM[a.model]!.harm)[0]; return t ? [{ verb: 'take', target: id(t.id) }] : []; }
/** Somebody set upon answers before thinking. */
function stand(w: World, p: Person, f: Fray): Habit[] | undefined {
  const q = w.person(f.foe), at = w.at(p); if (!q?.alive || !target(w, p, q) || dist2(w.at(q), at) > 26) { frays.delete(p); return f.blows ? [still(0.4, 'look_around', 'getting their breath back')] : undefined; }
  const b = w.at(q), d = dist2(b, at); if (spent(w, q)) { frays.delete(p); return [still(0.25, 'guard', 'standing over a quarrel', q)]; }
  // Whoever raised a hand and met no answer stands facing the other until the mind has spoken.
  if (f.began && !f.blows) { if (w.now - f.t > 12 * SECOND) { frays.delete(p); return undefined; } return [still(0.1, armed(w, p) ? 'guard' : 'idle', 'facing somebody down', q)]; }
  if (f.decided !== f.blows || !f.stance) { const n = nerve(w, p, q) - (w.now - f.since) / (4 * MINUTE) * 0.2 - Math.max(0, tieOf(p, q).warmth) * 0.25; f.decided = f.blows; f.stance = !f.blows ? (n > 0.5 ? 'guard' : n > 0.3 ? 'back' : 'flee') : n > 0.6 ? 'strike' : n > 0.38 ? 'guard' : 'flee'; if (f.blows && n < 0.38 && (p.body.vitality < (is(p, 'merciful') ? 65 : 40) || w.age(p) > 66 || p.body.impairments.some((i) => /leg/.test(i.region) && i.severity > 0.4))) return yieldTo(w, p, q); }
  if (f.stance === 'back') { const s = d < 5 ? away(w, p, b, 3.5) : undefined; return [...(s ? [{ verb: 'go', target: spot(...s) } as Habit] : []), still(0.15, 'guard', 'keeping their distance', q)]; }
  if (f.stance === 'flee') { if (f.ran && d > 12) { if (w.now - f.t > 25 * SECOND) frays.delete(p); return [still(0.1, 'look_around', 'looking back, out of breath', undefined, { face: b })]; } if (f.ran++ > 2 && d < 5) return yieldTo(w, p, q); const s = away(w, p, b, 19) ?? away(w, p, b, 9); return s ? [...(f.ran === 1 ? [still((0.6 + 0.35 * chance(p.id, w.now, 'start')) / 60, 'stagger', 'starting back', q)] : []), { verb: 'go', target: spot(...s), manner: 'run' }] : yieldTo(w, p, q); }
  // A priest's presence stays the hand of the devout.
  if (f.stance === 'strike' && is(p, 'devout') && w.humans().some((x) => x.trade === 'priest' && x.id !== p.id && x.id !== q.id && w.conscious(x) && dist2(w.at(x), at) < 14)) f.stance = 'guard';
  // Anger lasts as long as the blows do. Nobody goes on beating by habit somebody who has stopped.
  if (f.stance === 'strike' && w.now - (f.hit ?? 0) < 9 * SECOND) {
    const arm = seize(w, p); if (arm.length && d > 1.2) return arm; const t = best(w, p); if (d <= armOf(t).reach + 0.3 || d < 5 && nerve(w, p, q) > 0.7) { const foe = q.being?.form ? CLAWS.harm : armOf(best(w, q)).harm; return [{ verb: 'strike', target: id(q.id), manner: is(p, 'merciful') && p.body.vitality > 35 || foe < 0.3 && armOf(t).harm > 0.4 && p.body.vitality > 45 ? 'hold back' : 'full' }, still(0.015 + 0.02 * chance(p.id, w.now), 'guard', 'fighting', q)]; }
  }
  return [{ verb: 'guard', target: id(q.id), minutes: 0.12 }];
}
/** Cry out so that others hear it. The words, if any, come from a mind. */
function cry(w: World, p: Person, a: Alarm): void {
  if (w.now - (calls.get(w) ?? -1e12) < 8 * SECOND) return; calls.set(w, w.now); const at = w.at(p), reach = p.trade === 'priest' ? 120 : 65, foe = w.person(a.foe), hurt = w.person(a.hurt); w.effect({ kind: 'sound', sound: 'cry', pos: at, loudness: 1 });
  w.happen({ kind: 'fight.called', filter: 'people', text: p.name + ' cried out for help' + (hurt ? ' for ' + hurt.name : ''), people: [p.id], pos: at }, { sight: 30, sound: reach, tell: (x, s) => (s ? who(w, x, p) + ' cries out for help.' : 'Somebody cries out for help, ' + w.where(x, at) + '.'), interrupt: 'loud_sound' });
  if (foe) for (const x of w.humans()) if (x.trade === 'guard' && x.id !== p.id && x.id !== a.foe && x.id !== a.hurt && w.conscious(x) && w.space.hears(at, w.at(x), reach) > 0.04 && !(w.now - (alarms.get(x)?.t ?? -1e12) < CALM)) { alarms.set(x, { ...a, t: w.now, since: w.now, did: 0 }); w.interrupt(x, 'always'); }
}
/** Somebody who sees it: runs, calls, watches from further off, or steps in. */
function rally(w: World, p: Person, a: Alarm): Habit[] | undefined {
  const foe = w.person(a.foe), hurt = w.person(a.hurt), at = w.at(p), over = (): undefined => { alarms.delete(p); }; if (!foe?.alive || !hurt || foe.id === p.id || dist2(w.at(foe), at) > 70 || spent(w, foe)) return over();
  const b = w.at(foe), d = dist2(b, at), kin = hurt.caregivers.includes(p.id) || p.caregivers.includes(hurt.id) || p.partners.includes(hurt.id) || p.parents.includes(hurt.id), t = tieOf(p, hurt), care = Math.max(0, t.warmth) * (0.5 + t.closeness) + (kin ? 0.4 : 0) - Math.max(0, tieOf(p, foe).warmth) * 0.6, duty = p.trade === 'guard', n = nerve(w, p, foe), age = w.age(p);
  const helps = age >= 15 && (duty && n > 0.2 || n > 0.4 && care > 0.35 || n > 0.7 && care > 0.1 || is(p, 'merciful') && n > 0.45 && care > -0.05), first = !a.did++;
  if (first && age > 6 && (care > 0.3 || p.trade === 'priest' || chance(p.id, a.since, 'call') < 0.3)) cry(w, p, a);
  if (!helps && (age < 14 || n < 0.35 || age > 68)) { if (!first && d > 14) return over(); const s = d < 16 ? away(w, p, b, 15) : undefined; return s && a.did < 4 ? [{ verb: 'go', target: spot(...s), manner: 'run' }, still(0.2, 'look_around', 'looking back, frightened', undefined, { face: b })] : over(); }
  if (!helps) { if (a.did > 5) return over(); const s = d < 5 ? away(w, p, b, 5) : undefined; return [...(s ? [{ verb: 'go', target: spot(...s) } as Habit] : []), still(0.2, 'look_around', 'watching a quarrel', foe)]; }
  if (a.did > 14) return over(); const t0 = best(w, p); if (d > armOf(t0).reach + 2.4) return [...(first ? seize(w, p) : []), { verb: 'go', target: id(foe.id), manner: 'run' }];
  // First a warning, then a hand on whoever will not stop.
  if ((a.warned ??= foe.being?.form ? 0 : -1) < 0) { a.warned = a.blows; return [{ verb: 'strike', target: id(foe.id), manner: 'warn' }, { verb: 'guard', target: id(foe.id), minutes: 0.08 }]; } if (a.blows > a.warned) { a.warned = a.blows; return [{ verb: 'strike', target: id(foe.id), manner: foe.being?.form || armOf(best(w, foe)).harm > 0.4 ? 'full' : 'hold back' }]; }
  return [{ verb: 'guard', target: id(foe.id), minutes: 0.15 }];
}
/** Those who were hurt by somebody keep out of their way while that person goes about armed. */
function shun(w: World, p: Person): Habit[] | undefined {
  if (!p.ties || (p.routine?.last['!shun'] ?? 0) > w.now) return undefined; const at = w.at(p); for (const [k, t] of Object.entries(p.ties)) { if (t.warmth > -0.2 || !/struck|shot|killed|threatened|burned|froze/.test(t.note ?? '')) continue; const q = w.person(k); if (!q || !w.conscious(q) || q.asleep || dist2(w.at(q), at) > 6 || !w.canSee(p, w.at(q), 8) || !w.held(q).some((x) => ARMS.includes(x.model) && x.held!.slot !== 'back') || nerve(w, p, q) > 0.5) continue; (p.routine!.last ??= {})['!shun'] = w.now + 4 * MINUTE; const s = away(w, p, w.at(q), 10); if (s) return [{ verb: 'go', target: spot(...s) }]; } return undefined;
}
/** Asked again in the same instant, they were just refused: no way there, or out of reach. After the second time they stand and look for a moment, or they would begin it over and over. */
const asked = new WeakMap<Person, { t: number; n: number }>();
function unless(w: World, p: Person, s: Habit[], foe: Id, mine: boolean): Habit[] { const a = asked.get(p), n = a?.t === w.now ? a.n + 1 : 1; asked.set(p, { t: w.now, n }); return n < 3 ? s : [mine ? still(0.15, 'guard', 'keeping their distance', w.person(foe)) : still(0.2, 'look_around', 'watching a quarrel', w.person(foe))]; }
/** What the body does about violence just now, or nothing. Comes before every other habit. */
export function answer(w: World, p: Person): Habit[] | undefined {
  if (p.posture === 'collapsed' || p.carriedBy || w.swimming(p)) return undefined; if ((given.get(p) ?? 0) > w.now + 2 * MINUTE) { const q = w.living().find((x) => x.id !== p.id && dist2(w.at(x), w.at(p)) < 6 && frays.get(x)?.foe === p.id); if (q && p.mind.need) return [still(0.4, 'kneel', 'giving in', q)]; }
  const f = frays.get(p); if (f) { if (w.now - f.t < CALM) { const s = stand(w, p, f); if (s) return unless(w, p, s, f.foe, true); } else frays.delete(p); } const a = alarms.get(p); if (a) { if (w.now - a.t < CALM) { const s = rally(w, p, a); if (s) return unless(w, p, s, a.foe, false); } else alarms.delete(p); } return shun(w, p);
}
/** What others notice about somebody in this. */
export function bearing(w: World, q: Person): string[] {
  const s: string[] = []; if ((given.get(q) ?? 0) > w.now && q.alive) s.push('empty hands raised, giving in'); if (q.alive && !q.being && q.body.impairments.some((i) => i.severity > 0.7)) s.push('badly wounded'); for (const t of w.held(q)) if (t.held!.slot === 'back' && ARMS.includes(t.model) && t.model !== 'arrow') s.push('with ' + t.name + ' on their back'); const f = inFray(w, q); if (f && frays.get(q)!.blows) s.push('in a fight'); return s;
}
/** What a person feels about it themselves. */
export function peril(w: World, p: Person): string[] { const q = inFray(w, p), f = frays.get(p), a = alarms.get(p); return q && f ? [f.began && !f.blows ? 'You have raised a hand against ' + w.nameFor(p, q) + '.' : f.blows ? who(w, p, q) + ' is attacking you.' : who(w, p, q) + ' threatens you.'] : a && w.now - a.t < CALM && w.person(a.foe) && w.person(a.hurt) ? [who(w, p, w.person(a.foe)!) + ' is attacking ' + w.nameFor(p, w.person(a.hurt)!) + ' before your eyes.'] : []; }
/** People whom this person has seen do harm lately. */
export const offenders = (w: World, p: Person): Person[] => Object.entries(p.ties ?? {}).filter(([, t]) => w.now - t.t < 4 * DAY && /struck|shot|killed|threatened|burned|froze/.test(t.note ?? '')).sort((a, b) => b[1].t - a[1].t).map(([k]) => w.person(k)).filter((q): q is Person => !!q?.alive && !q.being && !q.visitor && q.island === p.island);

// ---------------------------------------------------------------- those who keep a place
interface Watch { stage: number; t: number; from: number }
const watches = new WeakMap<Person, Map<Id, Watch>>();
/** Warn, bar the way, strike, and stop as soon as the person leaves. Returns the time until the next look, or nothing when all is quiet. */
conduct.warden = (w, p) => {
  const b = p.being!, at = w.at(p), seenBy = (q: Person): boolean => w.space.sees(at, w.at(q), 20); p.body.vitality = clamp(p.body.vitality + 0.05, 0, 100);
  if (!p.skills.armed) { p.skills.armed = 1; p.skills.fighting = 36; const t = spawn(w, 'spear', [at[0], at[1] + 1, at[2]], { name: 'a long grey spear', material: 'bronze', mass: 3.4 }); w.hold(p, t, 'right'); }
  let map = watches.get(p); if (!map) watches.set(p, (map = new Map())); const taken = (q: Person): Thing | undefined => w.held(q).find((t) => t.special?.kind === 'guarded' && t.special.data.by === p.id), passes = (q: Person): boolean => !!b.phrase && w.store.events({ ref: q.id, limit: 8 }).some((e) => e.kind === 'speech.said' && e.text.toLowerCase().includes(b.phrase!.toLowerCase()));
  const here = w.living().filter((q) => !q.being && !w.hidden(q) && w.conscious(q) && dist2(w.at(q), at) < 20 && seenBy(q)); for (const k of [...map.keys()]) { const q = w.person(k); if (!q || !here.includes(q) || dist2(w.at(q), b.home) > b.range + 3 && !taken(q) && frays.get(p)?.foe !== k) { map.delete(k); if (frays.get(p)?.foe === k) frays.delete(p); } }
  const about = here.filter((q) => (taken(q) || dist2(w.at(q), b.home) < b.range + 1 || frays.get(p)?.foe === q.id && w.now - frays.get(p)!.t < CALM) && !spentHere(q)).sort((x, y) => Number(!!taken(y)) - Number(!!taken(x)) || dist2(w.at(x), at) - dist2(w.at(y), at)), q = about[0]; if (!q) { if (p.anim === 'guard' || p.anim === 'brandish') p.anim = 'idle'; return undefined; }
  function spentHere(x: Person): boolean { const far = dist2(w.at(x), b.home), inner = far < 1.8 || far < (map!.get(x.id)?.from ?? 99) - 0.8; return !taken(x) && (!x.alive || x.posture === 'collapsed' || (given.get(x) ?? 0) > w.now && !(inner && x.motion) || !inner && spent(w, x) || passes(x) && !(frays.get(p)?.foe === x.id && frays.get(p)!.blows > 0)); }
  const a = w.at(q), d = dist2(a, at), inwards = dist2(a, b.home), t = best(w, p), look = (anim: Anim): void => { p.yaw = w.space.facing(at, a); p.anim = anim; }; let s = map.get(q.id); if (!s) map.set(q.id, (s = { stage: 0, t: w.now, from: inwards }));
  const struck = frays.get(p)?.foe === q.id && frays.get(p)!.blows > 0; if (struck) s.stage = 3;
  if (s.stage === 0) { s.stage = 1; s.t = w.now; s.from = inwards; look('brandish'); if (b.line && !(b.saidT! > w.now - MINUTE)) { b.saidT = w.now; const line = w.language.render(p.tongue, b.line); w.speak(p, line, p.tongue, 'normal', q.id, w.language.duration(line)); } enter(w, p, q, false); frays.delete(p); w.happen({ kind: 'warden.warned', filter: 'knowledge', text: p.name + ' warned ' + q.name + ' off', people: [p.id, q.id], pos: at }, { sight: 30, tell: (x) => 'The grey figure lowers its spear towards ' + w.nameFor(x, q) + '. It wants ' + (x.id === q.id ? 'you' : 'them') + ' gone.', salience: 0.7, cues: ['grey figure', 'warning'] }); startled(w, q); return 6 * SECOND; }
  if (s.stage === 1 && w.now - s.t < 5 * SECOND) return 2 * SECOND; const goesOn = !!taken(q) || inwards < s.from - 0.8 || inwards < 1.8 && w.now - s.t > 12 * SECOND;
  if (s.stage === 1) { if (!goesOn && w.now - s.t < 25 * SECOND) { look('guard'); return 3 * SECOND; } s.stage = 2; s.t = w.now; s.from = inwards; const v: Vec3 = taken(q) ? [a[0] + (a[0] - b.home[0]) * 0.25, 0, a[2] + (a[2] - b.home[2]) * 0.25] : [(a[0] * 2 + b.home[0]) / 3, 0, (a[2] * 2 + b.home[2]) / 3], pts = w.space.route(at, { x: v[0], z: v[2] }, 0.8), ms = pts?.length ? travel(w, p, pts) : 0; if (!ms) look('guard'); w.happen({ kind: 'warden.barred', filter: 'knowledge', text: p.name + ' barred the way of ' + q.name, people: [p.id, q.id], pos: at }, { sight: 30, tell: (x) => 'The grey figure steps into ' + (x.id === q.id ? 'your' : w.nameFor(x, q) + '’s') + ' way.', salience: 0.6, cues: ['grey figure'] }); startled(w, q); return ms + 3500; }
  if (s.stage === 2) { if (!goesOn) { look('guard'); return 3 * SECOND; } s.stage = 3; }
  if (small(w, q)) { look('guard'); return 4 * SECOND; } if (d > armOf(t).reach + 0.4) { if (dist2(a, b.home) > b.range * 1.4 + 6) { look('guard'); return 3 * SECOND; } const pts = w.space.route(at, { x: a[0], z: a[2] }, 1.5); if (!pts?.length) { look('guard'); return 3 * SECOND; } return Math.min(travel(w, p, pts), 4 * SECOND) + 300; }
  look('thrust'); w.onMotion({ actor: p.id, anim: 'thrust', points: [{ t: w.now, pos: at, yaw: p.yaw }, { t: w.now + 700, pos: at, yaw: p.yaw }] }); blow(w, p, q, t, 'full'); s.from = dist2(w.at(q), b.home); return 2600 + Math.round(1400 * chance(p.id, w.now)); };
