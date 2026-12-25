// Quarrels between neighbours: what gives cause for one, how long it is held, and how it ends, in words, amends, blows, a judgement or nothing.
// A mind decides for itself what to do about a wrong. Where time runs too fast for thought, people act by temper, by how they were raised and by what they feel for the other.
// Nothing here is due to happen. Without a cause there is no quarrel, and most causes are forgotten.
import { DAY, HOUR, MINUTE, type Id } from '../shared/units.ts';
import type { Anim } from '../shared/scene.ts';
import type { EventRecord, Person, Routine, Structure, Thing } from './state.ts';
import type { World } from './world.ts';
import type { Occupation } from './routine.ts';
import { id, spot, type Habit } from './habit.ts';
import { cap, gettable, room } from './verbs.ts';
import { archer, armed, inFray, nerve, spent, temper } from './fight.ts';
import { conduct, harm } from './life.ts';
import { roof } from './crossing.ts';
import { consume, practise, practised, spawn } from './matter.ts';
import { CROPS } from './found.ts';
import { stir } from './soul.ts';
import { feel, tieOf } from './ties.ts';
import { CUSTOMS_AND_QUARRELS, judge, sway, way } from './ways.ts';
import { chance, clamp, dist2 } from './util.ts';
import { DWELLING } from '../shared/works.ts';

export type Ground = 'taken' | 'crops' | 'words' | 'love' | 'left' | 'promise' | 'struck' | 'kin' | 'old' | 'land' | 'share' | 'unfed' | 'debt' | 'rule';
/** One wrong somebody holds against another. text completes "They ...", with marks where the wronged one is meant. heat goes from 0 to 1, seq is the occurrence it began with. */
export interface Grudge { who: Id; why: Ground; text: string; t: number; heat: number; seq: number; stage?: 'denied' | 'promised' | 'broken' | 'judged' | 'fought'; /** When they are ready to bring it up again. */ next?: number; /** How often they have spoken of it. */ n?: number; /** Until when it was to be made good. */ by?: number; voiced?: boolean; ruled?: boolean }

type Ctx = Parameters<Occupation['pull']>[2];
const go = (target: string, manner?: string): Habit => ({ verb: 'go', target, ...(manner ? { manner } : {}) });
const wait = (w: World, p: Person, least: number, most: number, anim: Anim, as: string, o: Partial<Habit> = {}): Habit => ({ verb: 'wait', minutes: least + (most - least) * chance(p.id, w.now, as), anim, as, ...o });
const near = (w: World, p: Person, q: Person, r = 2.2): boolean => dist2(w.at(p), w.at(q)) <= r;
const tried = (r: Routine, k: string): number => ((r.data ??= {})[k] = ((r.data[k] as number | undefined) ?? 0) + 1) as number;
const kin = (p: Person, q: Person): boolean => p.id !== q.id && (p.partners.includes(q.id) || p.parents.includes(q.id) || q.parents.includes(p.id) || p.parents.some((x) => q.parents.includes(x)));
const flaw = (p: Person, re: RegExp): boolean => re.test(p.soul?.flaw ?? '');
const fire = (p: Person): number => p.soul?.temper.fire ?? 0;
const merry = (w: World, p: Person): boolean => w.now - (p.routine?.last['?ale'] ?? -1e12) < 5 * HOUR;
/** The wrong in words, told to the one who was wronged, or about them. */
const said = (text: string, third = false): string => text.replace(/\{(s|r|rs|y)\}/g, (_m, k: string) => (third ? { s: 'they', y: 'them', r: 'their', rs: 'theirs' } : { s: 'you', y: 'you', r: 'your', rs: 'yours' })[k as 's']);
const against = (p: Person, q: Id): Grudge | undefined => p.grudges?.find((g) => g.who === q);
const roll = (w: World, p: Person, k: string): number => chance(w.seed, p.id, w.now, k);

// ------------------------------------------------------------ causes
/** Somebody was wronged. How much it weighs is up to who they are, how they were raised and what the other is to them. */
export function hold(w: World, p: Person | undefined, q: Person | undefined, why: Ground, weight: number, text: string, seq: number): Grudge | undefined {
  if (!CUSTOMS_AND_QUARRELS || !p?.alive || !q || p.id === q.id || p.being || q.being || p.visitor || q.visitor || w.age(p) < 13 || w.age(q) < 13) return undefined;
  const far = foreign(w, p, q), heat = weight * (far ? 1 - 0.3 * way(p, 'guests') : 1) * clamp(1 + 0.35 * way(p, 'honour') + 0.2 * temper(p) + 0.1 * fire(p) - 0.45 * Math.max(0, tieOf(p, q).warmth), 0.25, 1.6), old = against(p, q.id); if (!old && heat < 0.1) return undefined;
  feel(w, p, q, -0.35 * Math.min(1, heat), 0.02, 'They ' + said(text)); p.body.stress = clamp(p.body.stress + 14 * heat, 0, 100); w.touch(p); if (far) sway(w, [p], { guests: -1 }, 0.12 * heat, seq, q.name + ', whose home is elsewhere, ' + said(text, true).replace(/\b(?:them|theirs)\b/, p.name));
  if (old) { const worse = heat > old.heat * 0.6; old.heat = clamp(Math.max(old.heat, heat) + 0.25 * Math.min(old.heat, heat), 0, 1); if (worse) { delete old.n; old.why = why; old.text = text; old.seq = seq; old.t = w.now; delete old.stage; delete old.ruled; delete old.by; } return old; }
  const g: Grudge = { who: q.id, why, text, t: w.now, heat: clamp(heat, 0, 1), seq }; (p.grudges ??= []).push(g); if (p.grudges.length > 6) p.grudges = p.grudges.sort((a, b) => b.heat - a.heat).slice(0, 6); return g;
}
/** At home on different lands. */
const foreign = (w: World, p: Person, q: Person): boolean => { const a = w.store.t.structure.get(p.home ?? '')?.island, b = w.store.t.structure.get(q.home ?? '')?.island; return !!a && !!b && a !== b; };
const KIND = new Set(['thing.given', 'care.given', 'care.fed', 'contact.embraced', 'skill.taught']);
/** Whose a thing is: its owner's, or that of the people in whose house it lies. */
function whose(w: World, p: Person, t: Thing): Person[] {
  const o = w.person(t.owner); if (o) return o.alive && o.id !== p.id && o.home !== p.home ? [o] : []; if (t.owner || !['food', 'cloth', 'jar', 'pot', 'knife', 'axe', 'fishing_rod', 'sword', 'spear', 'bow', 'shield', 'herb'].includes(t.model)) return [];
  const at = w.posOfThing(t), st = w.space.insideOf(at[0], at[2]); if (!st || st.id === p.home || st.id === roof(w, p) || !DWELLING.has(st.kind)) return []; const all = w.humans().filter((q) => q.home === st.id && w.age(q) >= 13); return all.some((q) => kin(p, q)) ? [] : all;
}
/** Taking what is somebody else's counts only for those who saw it, or are told by somebody who did. */
if (CUSTOMS_AND_QUARRELS) conduct.whose = whose;
conduct.took = (w, p, t, of, seq) => {
  if (w.age(p) < 13 || p.visitor) return; const at = w.at(p), what = 'took ' + t.name + ' of {rs}'; let known = of.find((q) => w.canSee(q, at, 22)), by: Person | undefined;
  if (!known) { by = w.humans().find((x) => x.id !== p.id && w.age(x) >= 8 && w.canSee(x, at, 25) && of.some((q) => tieOf(x, q).warmth > tieOf(x, p).warmth) && chance(w.seed, x.id, w.now, 'tells') < 0.7); if (by) known = of.find((q) => q.island === p.island); }
  if (!known) return; const g = hold(w, known, p, 'taken', w.person(t.owner) ? 0.45 : 0.36, what, seq); if (!g) return; const from = by && w.nameFor(known, by); w.remember(known, cap(w.nameFor(known, p)) + ' took ' + t.name + ' of mine.' + (from ? ' ' + cap(from) + ' saw it and told me.' : ''), { salience: 0.7, cues: [w.nameFor(known, p), t.name], ...(by ? { source: 'told' as const } : {}) });
  g.seq = w.store.emit({ kind: 'wrong.taken', filter: 'people', text: p.name + ' took ' + t.name + ' that belonged to ' + known.name + (by ? ', and ' + by.name + ' told them' : ''), people: [p.id, known.id, ...(by ? [by.id] : [])], things: [t.id], pos: at, parent: seq });
};
/** Whoever sowed may mind who reaps. Where people share and have enough, hardly anybody does. */
conduct.reaped = (w, p, sown, seq) => {
  if (w.age(p) < 13 || p.visitor) return; const n = new Map<Id, number>(); for (const x of sown) if (x) n.set(x, (n.get(x) ?? 0) + 1); const at = w.at(p);
  for (const [k, count] of n) { const q = w.person(k); if (!q?.alive || q.id === p.id || count < 3 || q.home === p.home || q.island !== p.island || kin(p, q)) continue; const want = clamp((80 - q.body.food) / 50, 0.2, 1.2), odds = 0.05 * (1 - way(q, 'share')) * want * clamp(1 - tieOf(q, p).warmth, 0.2, 1.4); if (chance(w.seed, q.id, seq, 'reaped') >= odds) continue;
    const g = hold(w, q, p, 'crops', 0.32, 'brought in the crop {s} had sown', seq); if (!g) continue; w.remember(q, cap(w.nameFor(q, p)) + ' brought in what I had sown.', { salience: 0.6, cues: [w.nameFor(q, p), 'crop'] }); g.seq = w.store.emit({ kind: 'wrong.reaped', filter: 'people', text: p.name + ' brought in a crop that ' + q.name + ' had sown, and ' + q.name + ' minded', people: [p.id, q.id], pos: at, parent: seq }); return; }
};
/** Blows of the last minutes, so that whoever only hit back is not taken for the one who began. */
const first = new WeakMap<World, Map<string, { by: Id; t: number }>>();
const pair = (a: Id, b: Id): string => (a < b ? a + b : b + a);
/** Told of everything that enters the record. */
export function wrongs(w: World, e: EventRecord): void {
  if (!CUSTOMS_AND_QUARRELS) return;
  const [a, b] = e.people.map((x) => w.person(x)); if (!a || !b || a.being || b.being) { if (e.kind === 'person.died' && a) bequeath(w, a, e.seq); return; }
  // A grudge needs a name. Whoever was in another body has one only for those who know it.
  const veil = e.veil?.[a.id], knows = (x: Person): boolean => !veil || veil.saw.includes(x.id), doer = veil?.as ?? a.name;
  if (e.kind === 'fight.struck' || e.kind === 'fight.shot') {
    if (!knows(b)) return;
    const m = first.get(w) ?? new Map<string, { by: Id; t: number }>(); first.set(w, m); if (m.size > 200) m.clear(); const k = pair(a.id, b.id), o = m.get(k), began = !o || w.now - o.t > 10 * MINUTE ? a.id : o.by, again = !!o && w.now - o.t <= 10 * MINUTE; m.set(k, { by: began, t: w.now });
    const how = e.kind === 'fight.shot' ? 'shot at {y}' : 'struck {y}'; if (!again || !against(b, a.id)) hold(w, b, a, 'struck', began === a.id ? 0.5 : 0.15, how, e.seq); else { const g = against(b, a.id)!; g.heat = clamp(g.heat + 0.03, 0, 1); }
    const mine = against(a, b.id); if (mine) { mine.stage = 'fought'; mine.voiced = true; mine.next = w.now + DAY; if (!again) mine.heat *= 0.45; }
    if (!again && began === a.id && (b.body.vitality < 55 || b.body.impairments.some((i) => i.severity > 0.45))) for (const x of w.humans()) if (x.id !== a.id && kin(x, b) && x.island === b.island && knows(x)) hold(w, x, a, 'kin', 0.3, 'hurt ' + w.nameFor(x, b), e.seq);
  } else if (e.kind === 'person.killed') {
    for (const x of w.humans()) if (x.id !== a.id && kin(x, b)) { if (knows(x)) hold(w, x, a, 'kin', 0.85, 'killed ' + w.nameFor(x, b), e.seq); sway(w, [x], { honour: 0.5 }, 0.2, e.seq, doer + ' killed ' + b.name); }
    sway(w, w.humans().filter((x) => x.island === b.island && x.id !== a.id && !kin(x, b)), { honour: -0.5, order: 0.6 }, 0.16, e.seq, doer + ' killed ' + b.name);
  } else if (e.kind === 'offer.agreed' && / offer: household\b/.test(e.text)) {
    for (const o of w.store.t.offer.values()) { if (o.kind !== 'household' || o.state !== 'declined' || o.from === a.id || o.from === b.id || o.to !== a.id && o.to !== b.id) continue; const x = w.person(o.from), dear = w.person(o.to)!, rival = o.to === a.id ? b : a; if (x?.alive && x.island === rival.island && !x.partners.some((y) => w.person(y)?.alive) && tieOf(x, dear).warmth > 0.25) hold(w, x, rival, 'love', 0.34, 'moved in with ' + w.nameFor(x, dear) + ', whom {s} had asked', e.seq); }
  } else if (KIND.has(e.kind) && !a.visitor && !b.visitor && foreign(w, a, b)) { const what = e.kind === 'thing.given' ? ' gave ' + b.name + ' something' : e.kind === 'skill.taught' ? ' taught ' + b.name : ' was good to ' + b.name; sway(w, [b], { guests: 1 }, 0.03, e.seq, a.name + ', whose home is elsewhere,' + what); }
  else if (e.kind === 'household.parted') hold(w, b, a, 'left', 0.4, 'left {y}', e.seq);
}
/** An open quarrel outlives whoever had it only where people hold that a wrong must be answered. */
function bequeath(w: World, p: Person, seq: number): void {
  for (const g of p.grudges ?? []) { const q = w.person(g.who); if (!q?.alive || g.heat < 0.4) continue; for (const x of w.humans()) if (x.parents.includes(p.id) && w.age(x) >= 13 && way(x, 'honour') > 0.15) { hold(w, x, q, 'old', g.heat * 0.6, 'never settled the quarrel with ' + w.nameFor(x, p), g.seq); w.remember(x, w.nameFor(x, p) + ' died and the quarrel with ' + w.nameFor(x, q) + ' was never settled.', { salience: 0.75, cues: [w.nameFor(x, q), 'quarrel'] }); w.store.emit({ kind: 'quarrel.inherited', filter: 'people', text: x.name + ' took over the quarrel of ' + p.name + ' with ' + q.name, people: [x.id, q.id, p.id], pos: w.at(x), parent: seq }); break; } }
  p.grudges = [];
}

/** Once a day. Time, a mild upbringing and a kind feeling cool a grievance. A promise that was not kept warms it again. */
export function cool(w: World, p: Person): void {
  if (!p.grudges?.length) return;
  for (const g of [...p.grudges]) {
    const q = w.person(g.who); if (!q?.alive) { drop(p, g); w.touch(p); continue; }
    g.heat *= 1 - clamp(0.075 + 0.05 * way(p, 'amends') - 0.035 * way(p, 'honour') - 0.02 * temper(p) + 0.06 * Math.max(0, tieOf(p, q).warmth) - (flaw(p, /hold a grudge/) ? 0.04 : 0) - (g.why === 'kin' || g.why === 'old' ? 0.02 : 0), 0.012, 0.22);
    if (g.stage === 'promised' && w.now > (g.by ?? 0)) { g.stage = 'broken'; g.heat = clamp(g.heat + 0.25, 0, 1); feel(w, p, q, -0.08, 0, 'They promised to make it good and did not'); g.seq = w.store.emit({ kind: 'quarrel.broken', filter: 'people', text: q.name + ' had promised ' + p.name + (g.ruled ? ' before a judge' : '') + ' to make it good and did not', people: [q.id, p.id], pos: w.at(q), parent: g.seq }); }
    if (g.heat < 0.09) { if (g.voiced) w.store.emit({ kind: 'quarrel.faded', filter: 'people', text: p.name + ' let the quarrel with ' + q.name + ' rest', people: [p.id, q.id], pos: w.at(p), parent: g.seq }); drop(p, g); } w.touch(p);
  }
}
const drop = (p: Person, g: Grudge): void => { p.grudges = p.grudges?.filter((x) => x !== g); if (!p.grudges?.length) p.grudges = undefined; };
/** The two are even again. */
function settle(w: World, p: Person, q: Person, g: Grudge, kind: string, text: string, warmth: number): number {
  drop(p, g); const back = against(q, p.id); if (back && back.heat < 0.6) drop(q, back); feel(w, p, q, warmth, 0.04, 'You had a quarrel and settled it'); feel(w, q, p, warmth, 0.04, 'You had a quarrel and settled it'); for (const [x, y] of [[p, q], [q, p]] as const) { x.body.stress = clamp(x.body.stress - 10, 0, 100); w.remember(x, 'The quarrel with ' + w.nameFor(x, y) + ' is settled.', { salience: 0.65, cues: [w.nameFor(x, y), 'quarrel'] }); w.touch(x); }
  return w.happen({ kind, filter: 'people', text, people: [q.id, p.id], pos: w.at(p), parent: g.seq }, { sight: 20 });
}

// ------------------------------------------------------------ having it out
/** Their hottest grievance against somebody who is here to be spoken to. */
function burning(w: World, p: Person, ok: (g: Grudge) => boolean = () => true): { g: Grudge; q: Person } | undefined {
  let out: { g: Grudge; q: Person } | undefined; for (const g of p.grudges ?? []) { if (out && out.g.heat >= g.heat || (g.next ?? 0) > w.now || !ok(g)) continue; const q = w.person(g.who); if (q?.alive && q.island === p.island && w.conscious(q) && !q.asleep && !w.swimming(q) && !q.carriedBy) out = { g, q }; } return out;
}
const ringOf = (w: World, s: Id): Structure | undefined => { for (const x of w.store.t.structure.values()) if (x.island === s && x.kind === 'pen' && /\bring\b/.test(x.name)) return x; return undefined; };
/** Those near enough and respected enough that people mind their tone. */
const calmers = (w: World, p: Person, q: Person): Person | undefined => w.humans().find((x) => x.id !== p.id && x.id !== q.id && w.conscious(x) && (x.trade === 'priest' || x.trade === 'guard' || w.age(x) > 58 && way(x, 'amends') > 0.15) && dist2(w.at(x), w.at(q)) < 14);
/** One of them says it. What follows depends on both. Returns the steps of whoever began, if there is more to it. */
function confront(w: World, p: Person, q: Person, g: Grudge): Habit[] | null {
  const at = w.at(p), say = (kind: string, text: string, sound = 14): number => (g.seq = w.happen({ kind, filter: 'people', text, people: [p.id, q.id], pos: at, parent: g.seq }, { sight: 25, sound, tell: (x, s) => (x.id === q.id ? cap(w.nameFor(x, p)) + ' confronts you because you ' + said(g.text, true) + '.' : s ? cap(w.nameFor(x, p)) + ' and ' + w.nameFor(x, q) + ' are quarrelling.' : 'You hear raised voices.'), salience: 0.45, cues: ['quarrel', p.name, q.name] }));
  g.voiced = true; g.n = (g.n ?? 0) + 1; g.next = w.now + DAY * (1 + 2 * g.n + 3 * roll(w, p, 'again')); say('quarrel.words', p.name + ' had words with ' + q.name + ', who ' + said(g.text, true));
  const still = calmers(w, p, q), calm = still ? 0.3 : 0, owes = g.why === 'taken' || g.why === 'struck' || g.why === 'promise' || g.why === 'crops', deaf = g.why === 'love' || g.why === 'left' || g.why === 'kin' || g.why === 'old', heed = 0.3 + 0.15 * (g.n - 1) + 0.4 * way(q, 'amends') - 0.3 * temper(q) - 0.25 * way(q, 'honour') + 0.4 * tieOf(q, p).warmth + (owes ? 0.1 : deaf ? -0.3 : 0) + 0.25 * (0.42 - nerve(w, q, p)) + calm * 0.6 + (roll(w, q, 'heed') - 0.5) * 0.9 - (merry(w, q) ? 0.2 : 0) - (flaw(q, /last word|say that you are sorry/) ? 0.25 : 0) + (flaw(q, /small lies/) ? -0.1 : 0);
  if (heed > 0.12) {
    if (!owes) { const s = settle(w, p, q, g, 'quarrel.pardoned', q.name + ' asked ' + p.name + ' for pardon, and got it' + (still ? ', with ' + still.name + ' standing by' : ''), 0.12); judge(w, q, { amends: 1 }, 'asked ' + p.name + ' for pardon', s, [p.id]); return null; }
    g.stage = 'promised'; g.by = w.now + 3 * DAY; g.heat *= 0.6; g.next = g.by; g.seq = w.store.emit({ kind: 'quarrel.promised', filter: 'people', text: q.name + ' promised ' + p.name + ' to make it good', people: [q.id, p.id], pos: at, parent: g.seq }); w.remember(q, 'I promised ' + w.nameFor(q, p) + ' to make it good.', { salience: 0.75, cues: [w.nameFor(q, p), 'promise'] }); return null;
  }
  g.stage = g.ruled ? 'judged' : 'denied'; if (g.n > 1) g.heat *= 0.75; feel(w, q, p, -0.06, 0.02, 'They had words with you'); if (!against(q, p.id) && g.n < 2) hold(w, q, p, 'words', 0.16, 'had words with {y}', g.seq); g.seq = w.store.emit({ kind: 'quarrel.denied', filter: 'people', text: q.name + ' would not hear of it', people: [q.id, p.id], pos: at, parent: g.seq });
  const able = (x: Person): boolean => w.age(x) >= 16 && w.age(x) < 66 && x.body.vitality > 55 && !w.held(x).some((t) => t.model === 'cradle'), ring = ringOf(w, p.island);
  // Where there is a ring and both hold with it, one of them names it.
  if (ring && g.heat > 0.25 && able(p) && able(q) && way(p, 'honour') > 0.12 && way(q, 'honour') > 0.12 && way(p, 'arms') + way(q, 'arms') > 0.1 && roll(w, p, 'ring') < 0.55) return toRing(w, p, q, g, ring);
  const guard = w.humans().some((x) => x.trade === 'guard' && x.id !== p.id && w.conscious(x) && dist2(w.at(x), at) < 45), push = 0.85 * g.heat + 0.35 * temper(p) + 0.4 * way(p, 'honour') + 0.15 * fire(p) + p.body.stress / 500 + (merry(w, p) ? 0.2 : 0) - calm - (guard ? 0.15 : 0) - 0.3 * Math.max(0, tieOf(p, q).warmth) - 0.5 * (0.45 - nerve(w, p, q)) - (w.age(p) > 60 ? 0.3 : 0) - (g.why === 'words' ? 0.15 : 0) - 0.6;
  if (g.why === 'left' || !able(p) || w.age(q) < 16 || w.age(q) > 70 || roll(w, p, 'blow') >= clamp(push, 0, 0.85)) return null;
  // Bare hands, unless it has gone far beyond words and they go armed anyway.
  const steel = armed(w, p) && !archer(w, p) && g.heat > 0.75 && roll(w, p, 'steel') < 0.5 && (g.why === 'kin' || g.why === 'struck' || g.why === 'old') && temper(p) > 0 && way(p, 'honour') > 0.25;
  const s = w.store.emit({ kind: 'quarrel.blows', filter: 'people', text: p.name + ' went for ' + q.name + (steel ? ' with ' + (w.held(p).find((t) => ['sword', 'spear', 'club'].includes(t.model))?.name ?? 'a weapon') : ' with bare hands'), people: [p.id, q.id], pos: at, parent: g.seq }); g.seq = s; g.stage = 'fought'; judge(w, p, { honour: 1, amends: -0.3, order: -0.2 }, 'went for ' + q.name + ' in a quarrel', s, [q.id]);
  const hit: Habit = { verb: 'strike', target: id(q.id), ...(steel ? {} : { other: 'hands' }), manner: 'full' }; return [hit, hit];
}
/** Settled with bare hands between the two, and before everybody who cares to come. */
function toRing(w: World, p: Person, q: Person, g: Grudge, ring: Structure): Habit[] {
  g.seq = w.store.emit({ kind: 'quarrel.challenged', filter: 'people', text: p.name + ' and ' + q.name + ' agreed to settle it in ' + ring.name, people: [p.id, q.id], pos: w.at(p), parent: g.seq }); meets.set(p, { with: q.id, t: w.now }); meets.set(q, { with: p.id, t: w.now }); if (q.routine?.auto) w.free(q); return [go(spot(ring.pos[0] + 0.7, ring.pos[2]))];
}
const meets = new WeakMap<Person, { with: Id; t: number }>();
function bout(w: World, p: Person, q: Person, g: Grudge): void {
  const power = (x: Person): number => 0.6 * w.strength(x) + 0.5 * practised(x, 'fighting') + 0.4 * roll(w, x, 'bout'), won = power(p) >= power(q) ? p : q, lost = won === p ? q : p, ring = ringOf(w, p.island);
  const s = w.happen({ kind: 'quarrel.ring', filter: 'people', text: p.name + ' and ' + q.name + ' settled their quarrel in ' + (ring?.name ?? 'the ring') + ' with bare hands. ' + won.name + ' had the better of it', people: [p.id, q.id], pos: w.at(p), parent: g.seq }, { sight: 40, sound: 20, tell: (x, y) => (y ? cap(w.nameFor(x, p)) + ' and ' + w.nameFor(x, q) + ' fight out a quarrel in the ring. ' + cap(w.nameFor(x, won)) + ' has the better of it.' : null), salience: 0.5, cues: ['ring', 'quarrel', p.name, q.name] });
  for (const x of [p, q]) { practise(w, x, 'fighting', 1); x.body.energy = clamp(x.body.energy - 10, 0, 100); harm(w, x, (['head', 'torso', 'left arm', 'right arm'] as const)[Math.floor(roll(w, x, 'where') * 4)]!, (x === lost ? 0.05 : 0.02) + 0.06 * roll(w, x, 'hurt'), 'a bout in the ring', s); }
  stir(w, won, 0.2, 'you had the better of ' + w.nameFor(won, lost) + ' in the ring', { how: 'pride' }); stir(w, lost, -0.2, w.nameFor(lost, won) + ' had the better of you in the ring', { how: 'shame' }); judge(w, won, { honour: 1, arms: 0.4 }, 'settled a quarrel in the ring', s, [lost.id]); g.seq = s;
  // Most who fought before everybody call it even. Whoever cannot lose does not.
  const sore = lost === p ? g : against(q, p.id); if (lost.dispositions.includes('proud') && way(lost, 'amends') < 0.2 && roll(w, lost, 'sore') < 0.5) { if (sore) { sore.heat = Math.max(sore.heat * 0.7, 0.2); sore.next = w.now + 3 * DAY; } else hold(w, lost, won, 'words', 0.25, 'beat {y} in the ring', s); if (won === p) drop(p, g); return; }
  settle(w, p, q, g, 'quarrel.settled', p.name + ' and ' + q.name + ' let it be over after that', 0.14 + 0.08 * Math.max(0, way(p, 'amends')));
}

// ------------------------------------------------------------ before somebody who judges
/** Whom people here go to: the head of a public circle, a priest, the captain of the guards, or an old person most of them think well of. */
export function judgeOf(w: World, p: Person, q: Person): Person | undefined {
  const fit = (x: Person | undefined): x is Person => !!x?.alive && x.id !== p.id && x.id !== q.id && x.island === p.island && w.conscious(x) && w.age(x) >= 25 && !kin(x, p) && !kin(x, q) && x.home !== p.home && x.home !== q.home, all = w.humans(), out: { x: Person; n: number }[] = [];
  for (const g of w.store.t.group.values()) if (g.public) { const head = g.members.find((m) => m.office); for (const m of g.members) if (!m.untilT && m.office && (m.office === head?.office || /captain|chief|elder|judge/.test(m.office))) { const x = w.person(m.person); if (fit(x)) out.push({ x, n: 2 + (m.office === head?.office ? 1 : 0) + tieOf(p, x).warmth }); } }
  for (const x of all) if (fit(x)) { if (x.trade === 'priest') out.push({ x, n: 2.6 + way(p, 'faith') + tieOf(p, x).warmth }); else if (w.age(x) > 55) out.push({ x, n: all.reduce((n, y) => n + (y.island === x.island ? tieOf(y, x).warmth : 0), 0) / Math.max(1, all.length) + tieOf(p, x).warmth }); }
  const r = conduct.rulerFor?.(w, p); if (fit(r) && !r.visitor) out.push({ x: r, n: 5 + 2 * tieOf(p, r).warmth });
  return out.sort((a, b) => b.n - a.n)[0]?.x;
}
const officeOf = (w: World, x: Person): string => { const s = conduct.seated?.(w, x); if (s) return 'the ' + s + ' '; for (const g of w.store.t.group.values()) if (g.public) { const m = g.members.find((y) => y.person === x.id && y.office && !y.untilT); if (m) return 'the ' + m.office + ' '; } return x.trade === 'priest' ? 'the priest ' : ''; };
/** The judge weighs what was done and who is dear to them, and says what is owed. */
function hearing(w: World, j: Person, p: Person, q: Person, g: Grudge): void {
  const by = officeOf(w, j) + j.name, grave = g.why === 'kin' || g.why === 'struck' && g.heat > 0.7, fair = { taken: 0.6, crops: 0.15, words: 0.05, love: -0.5, left: -0.4, promise: 0.6, struck: 0.55, kin: 0.7, old: -0.1, land: 0.05, share: -0.2, unfed: 0.4, debt: -0.15, rule: -0.4 }[g.why] + 0.45 * (tieOf(j, p).warmth - tieOf(j, q).warmth) + (roll(w, j, 'verdict') - 0.5) * 0.5; g.ruled = true; g.next = w.now + 2 * DAY;
  const told = (text: string, kind = 'law.judged'): number => (g.seq = w.happen({ kind, filter: 'people', text, people: [j.id, p.id, q.id], pos: w.at(j), parent: g.seq }, { sight: 30, sound: 12, salience: 0.5, tell: (x, s) => (s ? cap(w.nameFor(x, j)) + ' judges the quarrel between ' + w.nameFor(x, p) + ' and ' + w.nameFor(x, q) + '.' : null), cues: ['judgement', p.name, q.name] })), hear = (x: Person, text: string): void => { w.tell(x, text); w.remember(x, text, { salience: 0.8, cues: ['judgement', w.nameFor(x, j)] }); };
  if (fair < 0.1) { const s = told(by + ' heard ' + p.name + ' against ' + q.name + ' and found that nothing was owed'); g.stage = 'judged'; g.heat *= 0.75 - 0.35 * Math.max(0, way(p, 'order')); feel(w, p, j, -0.08, 0, 'They judged against you'); hear(p, cap(w.nameFor(p, j)) + ' judged that ' + w.nameFor(p, q) + ' owes me nothing.'); hear(q, cap(w.nameFor(q, j)) + ' judged that I owe ' + w.nameFor(q, p) + ' nothing.'); sway(w, [p], { order: -0.5 }, 0.05, s, j.name + ' judged against ' + p.name); return; }
  sway(w, w.humans().filter((x) => x.island === p.island && dist2(w.at(x), w.at(j)) < 30), { order: 0.6, amends: 0.2 }, 0.03, 0, 'a judgement of ' + j.name);
  if (grave) {
    const arms = w.held(q).filter((t) => ['sword', 'spear', 'bow', 'club', 'shield', 'arrow'].includes(t.model)); const s = told(by + ' judged that ' + q.name + ' ' + (g.why === 'kin' && /killed/.test(g.text) ? 'has blood on their hands' : 'did grave harm') + ', shall go without weapons for two years and owes ' + p.name + ' amends'); for (const t of arms) { const a = w.at(q); w.place(t, [a[0] + 0.4, a[1] + 0.3, a[2]]); } if (q.routine) for (const k of ['arming themselves', 'sparring', 'hunting']) q.routine.last['!' + k] = w.now + 2 * w.year; judge(w, q, { honour: 0.2, amends: -0.8, order: -0.8 }, 'did grave harm to a neighbour', s, [p.id], -0.5);
  } else told(by + ' judged that ' + q.name + ' owes ' + p.name + ' amends');
  g.stage = 'promised'; g.by = w.now + 2 * DAY; g.heat *= 0.7; feel(w, p, j, 0.06, 0.03, 'They judged fairly'); hear(p, cap(w.nameFor(p, j)) + ' judged that ' + w.nameFor(p, q) + ' owes me amends.'); hear(q, cap(w.nameFor(q, j)) + ' judged that I owe ' + w.nameFor(q, p) + ' amends.');
}
/** Whom a judgement has set on their way to fetch what was owed. */
const orders = new WeakMap<Person, { from: Id; to: Id; t: number }>();
/** Something fit to give, out of what somebody has at home. */
function gift(w: World, q: Person): Thing | undefined {
  const st = w.store.t.structure.get(q.home ?? ''), fit = (t: Thing): boolean => !t.fixed && !t.text && !t.attached && !t.lock && !t.special?.kind.startsWith('guard') && (t.model === 'food' && (t.portions ?? 0) >= 2 && !(t.spoilT && t.spoilT < w.now) || ['cloth', 'jar', 'pot', 'bowl', 'knife'].includes(t.model) && t.mass < 8), mine = w.held(q).find((t) => fit(t) && t.held!.slot !== 'back'); if (mine) return mine;
  let out: Thing | undefined; if (st && st.island === q.island) for (const t of w.around(st.pos, Math.hypot(st.w, st.d) / 2 + 0.4)) { if (!fit(t) || t.held || !gettable(w, t) || t.owner && t.owner !== q.id && w.person(t.owner)?.alive) continue; const a = w.posOfThing(t); if (w.space.insideOf(a[0], a[2])?.id !== st.id) continue; if (!out || t.model === 'food' && out.model !== 'food') out = t; } if (out) return out;
  for (const t of w.around(w.at(q), 60)) if (t.model === 'food' && fit(t) && !t.held && gettable(w, t) && !w.person(t.owner)?.alive) { const a = w.posOfThing(t); if (!w.space.insideOf(a[0], a[2])?.household) return t; } return undefined;
}
/** Those who wait for amends from this person. */
const owed = (w: World, q: Person): { p: Person; g: Grudge } | undefined => { for (const p of w.humans()) if (p.grudges && p.island === q.island && p.id !== q.id) { const g = against(p, q.id); if (g && (g.stage === 'promised' || g.stage === 'broken') && w.conscious(p) && !p.asleep) return { p, g }; } return undefined; };

/** Somebody they respect has spoken to them about a wrong. It may move them to make it good. */
export function admonished(w: World, by: Person, q: Person): void {
  for (const g of q.grudges ?? []) g.heat *= 0.85; for (const p of w.humans()) { const g = p.island === q.island ? against(p, q.id) : undefined; if (!g || p.id === by.id || !(g.stage === 'denied' || g.stage === 'broken' || g.stage === 'fought' || g.why === 'taken' || g.why === 'struck')) continue; if (0.5 * way(q, 'amends') + 0.4 * way(q, 'faith') + 0.3 * way(q, 'order') + 0.4 * tieOf(q, by).warmth - 0.3 * temper(q) + (roll(w, q, 'admonished') - 0.5) * 0.8 < 0.25) continue;
    g.stage = 'promised'; g.by = w.now + 3 * DAY; g.heat *= 0.7; g.seq = w.store.emit({ kind: 'quarrel.promised', filter: 'people', text: q.name + ' promised to make it good to ' + p.name + ', after ' + by.name + ' had spoken to them', people: [q.id, p.id, by.id], pos: w.at(q), parent: g.seq }); w.remember(q, 'After ' + w.nameFor(q, by) + ' spoke to me I promised to make it good to ' + w.nameFor(q, p) + '.', { salience: 0.75, cues: [w.nameFor(q, p), w.nameFor(q, by), 'promise'] }); }
}

// ------------------------------------------------------------ a sharp word
/** Tired, hungry, drunk or crossed people snap at whoever is near. Most never do it twice a year. */
function snap(w: World, p: Person): Person | undefined {
  const r = p.routine!, was = r.last['?sharp'] ?? 0; if (w.now - was < 3 * HOUR) return undefined; r.last['?sharp'] = w.now; const b = p.body, odds = 0.0015 * Math.exp(0.9 * temper(p) + 0.9 * fire(p) + 0.5 * way(p, 'honour') - 0.4 * way(p, 'amends') + b.stress / 45 + (b.energy < 30 ? 0.5 : 0) + (b.food < 40 ? 0.5 : 0) + (merry(w, p) ? 1.3 : 0) + (flaw(p, /last word|spiteful|look down on|envious|know better/) ? 0.6 : 0)); if (roll(w, p, 'snap') >= Math.min(0.12, odds)) return undefined;
  return w.humans().filter((q) => q.id !== p.id && w.age(q) >= 13 && w.conscious(q) && !q.asleep && dist2(w.at(q), w.at(p)) < 9 && w.canSee(p, w.at(q), 9)).sort((a, b) => tieOf(p, a).warmth - tieOf(p, b).warmth)[0];
}
function sharp(w: World, p: Person, q: Person): void {
  const b = p.body, why = merry(w, p) ? 'over the ale' : b.food < 40 ? 'hungry and short of temper' : b.energy < 30 ? 'worn out' : b.stress > 45 ? 'with too much on their mind' : tieOf(p, q).warmth < -0.1 ? 'out of old dislike' : 'over a small thing', seq = w.happen({ kind: 'quarrel.slighted', filter: 'people', text: p.name + ' spoke to ' + q.name + ' in a way that hurt, ' + why, people: [p.id, q.id], pos: w.at(p) }, { sight: 12, sound: 8, tell: (x, s) => (x.id === q.id ? cap(w.nameFor(x, p)) + ' speaks to you in a way that hurts.' : s ? cap(w.nameFor(x, p)) + ' speaks sharply to ' + w.nameFor(x, q) + '.' : null), salience: 0.35, cues: [p.name, 'insult'] }), others = w.humans().some((x) => x.id !== p.id && x.id !== q.id && w.age(x) > 12 && w.canSee(x, w.at(q), 12)); p.body.stress = clamp(b.stress - 5, 0, 100);
  hold(w, q, p, 'words', others ? 0.32 : 0.22, 'insulted {y}' + (others ? ' before others' : ''), seq);
}
/** What happens by itself between people when time runs fast. Asked before the day's work, and nearly always nothing. */
export function friction(w: World, p: Person): Habit[] | undefined {
  if (!CUSTOMS_AND_QUARRELS || w.speed <= 1 || p.visitor || w.age(p) < 14 || p.act) return undefined; const m = meets.get(p);
  if (m) { const q = w.person(m.with), g = q && (against(p, q.id) ?? against(q, p.id)), ring = ringOf(w, p.island); if (!q?.alive || !g || !ring || !w.conscious(q) || w.now - m.t > 8 * HOUR || inFray(w, p)) meets.delete(p); else if (dist2(w.at(p), ring.pos) > 3) return [go(spot(ring.pos[0] + (p.id < q.id ? 0.7 : -0.7), ring.pos[2]))]; else if (!near(w, p, q, 3.5)) return [wait(w, p, 2, 5, 'guard', 'waiting in the ring', { with: q.id })]; else { meets.delete(p); meets.delete(q); const [x, y] = against(p, q.id) ? [p, q] : [q, p]; bout(w, x, y, against(x, y.id)!); return [wait(w, p, 1, 3, 'stretch', 'catching their breath')]; } }
  const q = snap(w, p); if (q) { sharp(w, p, q); return [wait(w, p, 0.3, 1, 'talk', 'speaking sharply', { with: q.id })]; } return undefined;
}

// ------------------------------------------------------------ what a body does about it
const awake = (c: Ctx): boolean => c.h > 7 && c.h < 21.5;
/** A jar with ale in it that stands about. */
const ale = (w: World, c: Ctx): Thing | undefined => { if (!w.store.near.some(c.centre, 60, '#ale')) return undefined; for (const t of w.around(c.centre, 60)) if (t.special?.kind === 'ale' && !t.held && (t.state?.fill ?? 0) > 0.05) return t; return undefined; };
const grain = (w: World, c: Ctx): Thing | undefined => { let best: Thing | undefined, sum = 0; for (const t of w.around(c.centre, 130)) if (t.model === 'food' && t.name === CROPS.grain!.gives && !t.held && !t.inside && !t.owner) { sum += t.portions ?? 0; if (!best || (t.portions ?? 0) > (best.portions ?? 0)) best = t; } return sum > 60 && (best?.portions ?? 0) >= 8 ? best : undefined; };
/** Food in a house where nobody of those who live there is about. */
function unwatched(w: World, p: Person): Thing | undefined {
  let out: Thing | undefined; const at = w.at(p); for (const t of w.around(at, 90)) { if (t.model !== 'food' && t.special?.kind !== 'goods' || (t.portions ?? 0) < 1 || t.held || t.fixed || t.spoilT && t.spoilT < w.now || !gettable(w, t) || out && dist2(w.posOfThing(t), at) >= dist2(w.posOfThing(out), at)) continue; const of = whose(w, p, t); if (of.length && !of.some((q) => w.canSee(q, w.posOfThing(t), 15)) && room(w, p, t)) out = t; } return out;
}
/** How far somebody would go for food that is not theirs: hunger first, and otherwise only a few, now and then. */
const tempted = (w: World, p: Person, c: Ctx): number => { if (w.speed <= 1 || c.age < 13 || c.age > 75) return 0; const hungry = p.body.food < 30, light = flaw(p, /take things that lie about/), n = (hungry ? 1.2 : 0) + (light ? 0.7 : 0) + Math.max(0, -way(p, 'share') - 0.2) * 0.8; return n && chance(w.seed, p.id, c.day, 'tempted') < (hungry ? 0.4 : 0.07) * clamp(1 - 0.6 * way(p, 'order') - 0.4 * way(p, 'faith'), 0.2, 1.8) ? 2.5 * n : 0; };

/** Nobody goes on for ever about one thing, and what a judge has ruled is for the guards, where there are any. */
const speakable = (w: World, p: Person, g: Grudge): boolean => g.stage === 'judged' && g.why === 'kin' && g.heat > 0.45 && way(p, 'honour') > 0.3 && way(p, 'order') < 0.2 && (g.n ?? 0) < 4 || g.stage !== 'promised' && g.stage !== 'judged' && (g.n ?? 0) < 3 && !(g.ruled && g.stage === 'broken' && w.humans().some((x) => x.trade === 'guard' && x.island === p.island && x.id !== p.id && x.id !== g.who));
/** Where there is time to think, habit only calls the matter to mind. Whether to act on it is for them to say. */
function ponder(w: World, p: Person, r: Routine, fact: string): boolean { if (w.speed > 1 || r.chosen) return false; if ((r.last['?ponder'] ?? 0) < w.now) { r.last['?ponder'] = w.now + DAY; w.tell(p, fact); w.need(p); } r.last['!' + r.name!] = w.now + DAY / 2; return true; }

export const QUARREL: Occupation[] = !CUSTOMS_AND_QUARRELS ? [] : [
  { name: 'having it out', means: 'go to somebody who wronged you and tell them so', as: 'having words with somebody', minutes: 20, listed: true,
    pull(w, p, c) { if (!p.grudges || c.age < 13 || !awake(c)) return 0; const x = burning(w, p, (g) => speakable(w, p, g)); return x ? Math.max(0, x.g.heat * (1 + 0.6 * temper(p) + 0.5 * way(p, 'honour') + 0.3 * Math.max(0, way(p, 'amends')) + 0.25 * fire(p)) * 5 - 0.75) : 0; },
    lay(w, p, _c, r) {
      const d = (r.data ??= {}), x = d.about ? { q: w.person(d.about as Id)!, g: against(p, d.about as Id)! } : burning(w, p, (g) => speakable(w, p, g)); if (!x?.g || !x.q?.alive || d.spoke) return null; d.about = x.q.id; if (!near(w, p, x.q)) return tried(r, 'way') > 4 ? null : [go(id(x.q.id))]; if (!d.faced) { d.faced = 1; return [wait(w, p, 0.4, 1.2, 'talk', 'having words with somebody', { with: x.q.id })]; } d.spoke = 1;
      if (w.speed <= 1) { x.g.next = w.now + DAY; w.tell(p, 'You stand before ' + w.nameFor(p, x.q) + '. They ' + said(x.g.text) + '.'); w.need(p); return [wait(w, p, 0.5, 1.5, 'listen', 'standing before somebody', { with: x.q.id })]; } return confront(w, p, x.q, x.g);
    } },
  { name: 'making amends', means: 'bring something to somebody you owe amends', as: 'making amends', minutes: 40, listed: true,
    pull(w, p, c) { if (c.age < 13 || !awake(c) || (p.routine?.last['?owes'] ?? 0) > w.now) return 0; const x = owed(w, p); if (!x) { if (p.routine) p.routine.last['?owes'] = w.now + HOUR; return 0; } const will = 0.8 + 0.8 * way(p, 'amends') + (x.g.ruled ? 0.8 * way(p, 'order') + 0.4 : 0) - 0.4 * temper(p) + 0.6 * tieOf(p, x.p).warmth - (flaw(p, /promise more than you can keep|late for everything|do as you like/) ? 0.7 : 0) - (p.dispositions.includes('forgetful') ? 0.4 : 0); return chance(w.seed, p.id, x.p.id, x.g.seq, 'keeps') < clamp(0.45 + 0.35 * will, 0.05, 0.97) ? 3 * Math.max(0.3, will) : 0; },
    lay(w, p, _c, r) {
      const d = (r.data ??= {}), x = d.to ? { p: w.person(d.to as Id)!, g: against(w.person(d.to as Id)!, p.id)! } : owed(w, p); if (!x?.g || !x.p?.alive) return null; if (ponder(w, p, r, 'You owe ' + w.nameFor(p, x.p) + ' amends, because you ' + said(x.g.text, true) + '.')) return null; d.to = x.p.id; const t = w.thing(d.gift as Id | undefined) ?? (d.gift ? undefined : gift(w, p));
      if (t && t.owner === x.p.id && d.gave || !t && near(w, p, x.p) && d.came) { const what = t && d.gave ? 'brought ' + x.p.name + ' ' + t.name : 'came to ' + x.p.name + ' with empty hands and offered to work it off';
        // Nothing pays for a death. It may be taken as a sign, and the rest is left to the years.
        if (/^killed/.test(x.g.text)) { x.g.stage = 'judged'; x.g.heat *= 0.6; delete x.g.by; feel(w, x.p, p, 0.08, 0.02, 'They came to answer for what they did'); x.g.seq = w.store.emit({ kind: 'quarrel.answered', filter: 'people', text: p.name + ' ' + what + '. Nobody called it even, but it was heard', people: [p.id, x.p.id], pos: w.at(p), parent: x.g.seq }); w.remember(x.p, cap(w.nameFor(x.p, p)) + ' came to answer for the death. I have not forgotten it.', { salience: 0.85, cues: [w.nameFor(x.p, p), 'death'] }); return null; }
        const s = settle(w, x.p, p, x.g, 'quarrel.amended', p.name + ' ' + what + ', and with that it was made good', 0.16); judge(w, p, { amends: 1, order: 0.3, share: 0.3 }, 'made good what they owed', s, [x.p.id]); return [wait(w, p, 1, 3, 'talk', 'talking', { with: x.p.id })]; }
      if (tried(r, 'way') > 6) return null; if (t && !d.gift) { d.gift = t.id; if (t.held?.person !== p.id) return [{ verb: 'take', target: id(t.id) }]; } if (t && t.held?.person !== p.id) { if (t.held?.person === x.p.id) { d.gave = 1; t.owner = x.p.id; return [wait(w, p, 0.2, 0.5, 'nod', 'making amends', { with: x.p.id })]; } delete d.gift; return [wait(w, p, 0.2, 0.5, 'look_around', 'looking for something to give')]; }
      if (!near(w, p, x.p)) return [go(id(x.p.id))]; if (t) { d.gave = 1; return [{ verb: 'give', target: id(t.id), other: id(x.p.id) }]; } d.came = 1; return [wait(w, p, 0.4, 1, 'talk', 'asking for pardon', { with: x.p.id })];
    } },
  { name: 'asking for a judgement', means: 'bring a quarrel before somebody whose word counts', as: 'bringing a quarrel before a judge', minutes: 45, listed: true,
    pull(w, p, c) { if (!p.grudges || c.age < 15 || !awake(c)) return 0; const x = burning(w, p, (g) => !g.ruled && (g.stage === 'denied' || g.stage === 'broken' || g.stage === 'fought' || g.why === 'struck' || g.why === 'kin') && g.heat > 0.15); if (!x) return 0; const v = 1.3 * x.g.heat + 0.9 * way(p, 'order') + 0.4 * (0.45 - nerve(w, p, x.q)) - 0.35 * way(p, 'honour'); return v > 0.35 && judgeOf(w, p, x.q) ? 4 * v : 0; },
    lay(w, p, _c, r) {
      const d = (r.data ??= {}), q = w.person(d.about as Id | undefined) ?? burning(w, p, (g) => !g.ruled)?.q, g = q && against(p, q.id); if (!q?.alive || !g || g.ruled || ponder(w, p, r, cap(w.nameFor(p, q)) + ' ' + said(g.text) + ', and it is not settled.')) return null; d.about = q.id; const j = w.person(d.judge as Id | undefined) ?? judgeOf(w, p, q); if (!j?.alive || !w.conscious(j)) return null; d.judge = j.id; if (!near(w, p, j, 2.6)) return tried(r, 'way') > 5 ? null : [go(id(j.id))];
      if (!d.asked) { d.asked = 1; g.voiced = true; g.seq = w.happen({ kind: 'law.asked', filter: 'people', text: p.name + ' asked ' + officeOf(w, j) + j.name + ' to judge between them and ' + q.name + ', who ' + said(g.text, true), people: [p.id, q.id, j.id], pos: w.at(p), parent: g.seq }, { sight: 15 }); w.tell(j, cap(w.nameFor(j, p)) + ' asks you to judge between them and ' + w.nameFor(j, q) + ', who ' + said(g.text, true) + '.'); if (w.speed <= 1) { g.next = w.now + DAY; w.need(j); w.need(p); return [wait(w, p, 1, 3, 'talk', 'bringing a quarrel before a judge', { with: j.id })]; } return [wait(w, p, 1, 4, 'talk', 'bringing a quarrel before a judge', { with: j.id })]; } if (w.speed > 1) hearing(w, j, p, q, g); return null;
    } },
  { name: 'carrying out a judgement', means: 'fetch what a judgement says is owed', as: 'carrying out a judgement', minutes: 40,
    pull(w, p) { if (w.speed <= 1 || p.trade !== 'guard' && !orders.has(p)) return 0; if (orders.has(p)) return 12; for (const x of w.humans()) for (const g of x.grudges ?? []) if (g.ruled && g.stage === 'broken' && x.island === p.island && g.who !== p.id && x.id !== p.id && w.person(g.who)?.island === p.island) { orders.set(p, { from: g.who, to: x.id, t: w.now }); return 12; } return 0; },
    lay(w, p, _c, r) {
      const o = orders.get(p), q = w.person(o?.from), x = w.person(o?.to), g = x && q && against(x, q.id), d = (r.data ??= {}), over = (): null => { orders.delete(p); return null; }; if (!o || !q?.alive || !x?.alive || !g || w.now - o.t > DAY || tried(r, 'way') > 8) return over();
      if (!d.stood) { if (!near(w, p, q)) return [go(id(q.id))]; d.stood = 1; const t = gift(w, q); d.got = t?.id; g.seq = w.happen({ kind: 'law.enforced', filter: 'people', text: 'The guard ' + p.name + ' came to ' + q.name + ' and took ' + (t?.name ?? 'nothing, for there was nothing to take') + ' for ' + x.name, people: [p.id, q.id, x.id], pos: w.at(q), parent: g.seq }, { sight: 25, tell: (y) => (y.id === q.id ? cap(w.nameFor(y, p)) + ' has come to take what you owe ' + w.nameFor(y, x) + '.' : cap(w.nameFor(y, p)) + ' takes from ' + w.nameFor(y, q) + ' what they owe ' + w.nameFor(y, x) + '.'), salience: 0.6, cues: ['guard', 'judgement'] }); feel(w, q, p, -0.1, 0.02, 'They took from you what a judge said you owed'); stir(w, q, -0.3, 'a guard came to your door', { how: 'shame' }); if (t?.held?.person === q.id) { const a = w.at(q); w.place(t, [a[0] + 0.3, a[1] + 0.3, a[2]]); } return t ? [{ verb: 'take', target: id(t.id) }] : [wait(w, p, 1, 2, 'guard', 'carrying out a judgement', { with: q.id })]; }
      const t = w.thing(d.got as Id | undefined); if (t?.held?.person === p.id) { if (!near(w, p, x)) return [go(id(x.id))]; return [{ verb: 'give', target: id(t.id), other: id(x.id) }]; } settle(w, x, q, g, 'quarrel.settled', 'With that the matter between ' + x.name + ' and ' + q.name + ' was closed', 0.02); return over();
    } },
  { name: 'helping themselves', means: 'take food out of somebody else’s house', as: 'looking for something to eat', minutes: 15,
    pull: (w, p, c) => (awake(c) && tempted(w, p, c) && w.now - (p.routine?.last['helping themselves'] ?? -1e12) > DAY && unwatched(w, p) ? tempted(w, p, c) : 0), lay(w, p, _c, r) { const d = (r.data ??= {}); if (d.took_) return p.body.food < 70 && w.thing(d.took_ as Id)?.held?.person === p.id ? (tried(r, 'ate') > 2 ? null : [{ verb: 'eat', target: id(d.took_ as Id), amount: 2 }]) : null; const t = unwatched(w, p); if (!t) return null; d.took_ = t.id; return [{ verb: 'take', target: id(t.id) }]; } },
  { name: 'brewing', means: 'brew ale from grain there is plenty of', as: 'brewing ale', minutes: 60, listed: true,
    pull: (w, p, c) => (c.age > 20 && c.h > 8 && c.h < 17 && w.now - (brewed.get(w)?.get(c.site) ?? -1e12) > 1.5 * DAY && !ale(w, c) && grain(w, c) ? 0.25 * (p.trade === 'cook' ? 4 : 1) * (1 + 0.4 * temper(p)) : 0),
    lay(w, p, c, r) { const d = (r.data ??= {}), t = d.done ? undefined : grain(w, c); if (!t) return null; if (dist2(w.at(p), w.posOfThing(t)) > 2.4) return tried(r, 'way') > 3 ? null : [go(id(t.id))]; d.done = 1; consume(w, t, 8); const m = brewed.get(w) ?? new Map<Id, number>(); m.set(c.site, w.now); brewed.set(w, m); const jar = spawn(w, 'jar', [c.centre[0] + 1.1, w.space.ground(c.centre[0] + 1.1, c.centre[2]) + 0.05, c.centre[2]], { name: 'a jar of ale', madeBy: p.id, special: { kind: 'ale', data: {} }, state: { fill: 1 } }); w.physics.rest(jar.id); w.store.emit({ kind: 'ale.brewed', filter: 'work', text: p.name + ' brewed a jar of ale', people: [p.id], things: [jar.id], pos: w.at(p), site: c.site }); return [wait(w, p, 20, 45, 'pour', 'brewing ale', { gain: { skill: 'cooking', amount: 1 } })]; } },
  { name: 'drinking together', means: 'sit with the others over a jar of ale', as: 'sitting over the ale', minutes: 60, listed: true,
    pull: (w, p, c) => (c.age >= 17 && c.h > 17 && c.h < 22 && !merry(w, p) && ale(w, c) ? 1.3 * (1 + 0.3 * temper(p) - 0.7 * way(p, 'faith')) * (p.dispositions.includes('quick to laugh') ? 1.5 : 1) : 0),
    lay(w, p, c, r) { const t = ale(w, c), d = (r.data ??= {}); if (!t) return null; if (dist2(w.at(p), w.posOfThing(t)) > 3) return tried(r, 'way') > 3 ? null : [go(id(t.id))]; if (tried(r, 'cups') > 3) return null; t.state!.fill = Math.max(0, (t.state!.fill ?? 0) - 0.04); if (t.state!.fill! <= 0.05) w.destroy(t, 'emptied'); else w.touchThing(t); if (!d.merry) { d.merry = 1; (r.last ??= {})['?ale'] = w.now; } const by = w.humans().find((q) => q.id !== p.id && dist2(w.at(q), w.at(p)) < 5 && w.conscious(q)); return [wait(w, p, 8, 18, 'talk', 'sitting over the ale', { ...(by ? { with: by.id } : {}), gain: { stress: -4, tie: 0.01 } })]; } },
];
const brewed = new WeakMap<World, Map<Id, number>>();

/** What somebody knows about their own open quarrels, as plain facts. */
export function grievances(w: World, p: Person): string[] {
  const out = [...p.grudges ?? []].filter((g) => g.heat > 0.12 && w.person(g.who)?.alive).sort((a, b) => b.heat - a.heat).slice(0, 2).map((g) => { const q = w.nameFor(p, w.person(g.who)!); return cap(q) + ' ' + said(g.text) + '. ' + (g.stage === 'promised' ? 'They promised to make it good and have not yet.' : g.stage === 'broken' ? 'They promised to make it good and did not.' : g.stage === 'denied' ? 'You told them so and they would not hear of it.' : 'It has not been settled.'); });
  const x = owed(w, p); if (x) out.push('You owe ' + w.nameFor(p, x.p) + ' amends, because you ' + said(x.g.text, true) + '.'); if (merry(w, p)) out.push('The ale has gone to your head.'); return out;
}
export { spent };
