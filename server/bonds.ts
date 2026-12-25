// What two people are bound to do for one another: service in a house, a share for the use of ground, arms and protection, and what is owed.
// Both sides owe something, either may fail, and either may end it. Nobody belongs to anybody: whoever leaves breaks a promise at most, and is free.
// A mind decides for itself. Where time runs too fast for thought, people ask and answer by need, temper and what they feel for the other.
import { DAY, MINUTE, type Id } from '../shared/units.ts';
import type { Offer, Person } from './state.ts';
import type { World } from './world.ts';
import type { Occupation } from './routine.ts';
import { id, type Habit } from './habit.ts';
import { acres, fields, greed, handOver, has, heldBy, holderOf, household, houseStore, entrust, near, ponder, together, wait } from './estate.ts';
import { crownOf, lawOf, ruling } from './crown.ts';
import { DEALS, cap, type Deal } from './verbs.ts';
import { armed, nerve, temper } from './fight.ts';
import { hold } from './quarrel.ts';
import { feel, tieOf } from './ties.ts';
import { way } from './ways.ts';
import { RANK } from './society.ts';
import { chance, clamp, dist2, newId } from './util.ts';
import { TENDER } from './money-switch.ts';

export type End = 'released' | 'left' | 'broken' | 'fled' | 'paid' | 'forgiven' | 'seized' | 'died' | 'abolished';
/** over holds or gives, under works, pays or serves. part is over's share of what under brings in from held ground, rent a fixed number of portions a day. kept and failed count the days on which each side did what it owes, over first. */
export interface Bond { id: Id; as: 'arms' | 'house' | 'land' | 'debt'; over: Id; under: Id; island: Id; t: number; place?: Id; part: number; rent?: number; owed: number; dueT?: number; cause?: string; refuse?: boolean; kept: [number, number]; failed: [number, number]; paid?: number; passed?: number; pressed?: number; /** What was last given for it instead of food, a sort from shared/money.ts. */ of?: string; seq: number; end?: { t: number; how: End } }

const index = new WeakMap<World, { n: number; by: Map<Id, Bond[]> }>(); let edits = 0;
function listed(w: World): Map<Id, Bond[]> { const c = index.get(w); if (c && c.n === edits) return c.by; const by = new Map<Id, Bond[]>(); for (const b of w.store.t.bond.values()) if (!b.end) for (const k of [b.over, b.under]) { const l = by.get(k); if (l) l.push(b); else by.set(k, [b]); } index.set(w, { n: edits, by }); return by; }
/** Everything somebody is bound by, on either side. */
export const bondsOf = (w: World, p: Person): Bond[] => (RANK.on ? (listed(w).get(p.id) ?? []).filter((b) => !b.end && (b.over === p.id || b.under === p.id)) : []);
/** Those who are bound to somebody. */
export const sworn = (w: World, over: Id, as?: Bond['as']): Bond[] => (RANK.on ? (listed(w).get(over) ?? []).filter((b) => !b.end && b.over === over && (!as || b.as === as)) : []);
/** Whether somebody has leave to work the ground of another household, and on which terms. Service comes before a share. */
export function worksFor(w: World, p: Person, o: Person): Bond | undefined { if (!RANK.on) return undefined; let out: Bond | undefined; for (const b of bondsOf(w, p)) { if (b.under !== p.id || b.as === 'debt' || b.place) continue; const x = w.person(b.over); if (!x || !together(x, o)) continue; if (b.as !== 'land') return b; out = b; } if (!out && p.home && w.age(p) < 18) for (const q of household(w, p)) if (q.id !== p.id && w.age(q) >= 18) for (const b of bondsOf(w, q)) if (b.under === q.id && b.as === 'land' && !b.place && together(w.person(b.over) ?? q, o)) return b; return out; }
/** Told of every bond that is made or ends. */
export const sworn_: ((w: World, b: Bond) => void)[] = [];

/** The two are bound from now on. The least ages hold for everybody: sixteen for arms, thirteen for anything else. */
export function swear(w: World, o: { as: Bond['as']; over: Id; under: Id; part?: number; rent?: number; owed?: number; dueT?: number; place?: Id; cause?: string; quiet?: boolean }): Bond | undefined {
  const a = w.person(o.over), b = w.person(o.under); if (!RANK.on || !a?.alive || !b?.alive || a.id === b.id || a.being || b.being || w.age(b) < (o.as === 'arms' ? 16 : 13) || w.age(a) < 13) return undefined;
  const old = sworn(w, a.id, o.as).find((x) => x.under === b.id && x.place === o.place); if (old) { if (o.as === 'debt' && o.owed) { old.owed += o.owed; if (o.dueT) old.dueT = Math.max(old.dueT ?? 0, o.dueT); w.store.touch('bond', old.id); } return old; }
  const x: Bond = { id: newId('bd'), as: o.as, over: a.id, under: b.id, island: b.island, t: w.now, part: o.part ?? 0, ...(o.rent ? { rent: o.rent } : {}), owed: o.owed ?? 0, ...(o.dueT ? { dueT: o.dueT } : {}), ...(o.place ? { place: o.place } : {}), ...(o.cause ? { cause: o.cause } : {}), kept: [0, 0], failed: [0, 0], seq: 0 }; w.store.put('bond', x); edits++;
  if (!o.quiet) { x.seq = w.happen({ kind: 'bond.' + o.as, filter: 'people', text: SWORN[o.as](a, b, x), people: [a.id, b.id], pos: w.at(b) }, { sight: 18, tell: (q) => (o.as === 'debt' ? null : `${cap(w.nameFor(q, b))} ${{ arms: 'swears to stand by', house: 'enters the service of', land: 'will work the ground of', debt: '' }[o.as]} ${w.nameFor(q, a)}.`), salience: o.as === 'arms' ? 0.6 : 0.35, cues: ['oath', a.name, b.name] });
    if (o.as !== 'debt') { feel(w, b, a, 0.08, 0.06, 'You bound yourself to them'); feel(w, a, b, 0.08, 0.06, 'They bound themselves to you'); for (const [p, q, t] of [[b, a, OWED[o.as][1]], [a, b, OWED[o.as][0]]] as const) w.remember(p, `${p === b ? 'I bound myself to ' + w.nameFor(p, q) : cap(w.nameFor(p, q)) + ' bound themselves to me'}: ${t}.`, { salience: 0.85, cues: [w.nameFor(p, q), 'oath'] }); } }
  for (const f of sworn_) f(w, x); return x;
}
const share = (n: number): string => (n < 0.13 ? 'a tenth' : n < 0.18 ? 'a sixth' : n < 0.23 ? 'a fifth' : n < 0.29 ? 'a quarter' : n < 0.42 ? 'a third' : n < 0.55 ? 'half' : 'more than half'); export { share };
const SWORN: Record<Bond['as'], (a: Person, b: Person, x: Bond) => string> = { arms: (a, b) => `${b.name} swore to stand by ${a.name} with arms`, house: (a, b, x) => `${b.name} entered the service of ${a.name}${x.cause === 'debt' ? ' to work off a debt' : ''}`, land: (a, b, x) => (x.place ? `${b.name} pays ${a.name} for living in their house` : `${b.name} works the ground of ${a.name}, who gets ${share(x.part)} of the crop`), debt: (a, b, x) => `${b.name} owes ${a.name} ${Math.round(x.owed)} portions of food` };
const OWED: Record<'arms' | 'house' | 'land', [string, string]> = { arms: ['they stand by me with arms, I feed and protect them', 'I stand by them with arms, they feed and protect me'], house: ['they work for my house, I feed them and give them a roof', 'I work for their house, they feed me and give me a roof'], land: ['they may use what is mine, and a part of what it yields comes to me', 'I may use what is theirs, and a part of what it yields goes to them'] };
/** Somebody else is owed it from now on. Whoever owes it hears of that. */
export function passOn(w: World, b: Bond, to: Person): void { const u = w.person(b.under), a = w.person(b.over); b.over = to.id; b.passed = (b.passed ?? 0) + 1; edits++; w.store.touch('bond', b.id); if (u && a) w.tell(u, `What you owed ${w.nameFor(u, a)} you owe ${w.nameFor(u, to)} now.`); }
/** It is over. Nothing more is told or decided here. */
export function ended(w: World, b: Bond, how: End): void { if (b.end) return; b.end = { t: w.now, how }; edits++; w.store.touch('bond', b.id); for (const f of sworn_) f(w, b); }
/** One of the two ends it. by says who, how says in what manner. */
export function unswear(w: World, b: Bond, how: Exclude<End, 'died'>, by?: Id): void {
  const a = w.person(b.over), u = w.person(b.under); if (b.end || !a || !u) return; ended(w, b, how); const who = by === a.id ? a : u, other = who === a ? u : a, owed = b.as !== 'debt' && b.owed >= 1;
  const text: Record<Exclude<End, 'died'>, string> = { released: `${a.name} released ${u.name} from ${OF[b.as]}`, left: `${u.name} left ${OF[b.as]} ${b.as === 'debt' ? 'to' : 'with'} ${a.name}`, broken: `${who.name} broke ${b.as === 'debt' ? 'their word' : OF[b.as]} to ${other.name}`, fled: `${u.name} ran away from ${OF[b.as]} ${b.as === 'debt' ? 'to' : 'with'} ${a.name}`, paid: `${u.name} paid ${a.name} everything they owed`, forgiven: `${a.name} forgave ${u.name} ${b.as === 'debt' ? `a debt of ${Math.round(b.owed)} portions` : OF[b.as]}`, seized: `${a.name} took what ${u.name} had, for a debt`, abolished: `${cap(OF[b.as])} between ${u.name} and ${a.name} no longer holds` };
  const seq = w.happen({ kind: 'bond.' + how, filter: 'people', text: text[how], people: [who.id, other.id], pos: w.at(who), ...(b.seq ? { parent: b.seq } : {}) }, { sight: 14 });
  for (const p of [a, u]) { const q = p === a ? u : a, t = { released: p === a ? 'I released {q}.' : '{q} released me.', left: p === a ? '{q} left me.' : 'I left {q}.', broken: p === who ? 'I broke my word to {q}.' : '{q} broke their word to me.', fled: p === a ? '{q} ran away from what they owed me.' : 'I ran away from what I owed {q}.', paid: p === a ? '{q} paid everything they owed me.' : 'I paid {q} everything I owed.', forgiven: p === a ? 'I forgave {q} what they owed me.' : '{q} forgave me what I owed.', seized: p === a ? 'I took what {q} had, because they could not pay.' : '{q} took what I had, because I could not pay.', abolished: 'I and {q} owe each other nothing any more.' }[how].replace(/\{q\}/, w.nameFor(p, q)); w.remember(p, cap(t), { salience: 0.75, cues: [w.nameFor(p, q), 'oath'] }); if (p !== who) w.tell(p, cap(t)); }
  if (how === 'forgiven') { feel(w, u, a, 0.25, 0.05, 'They forgave you what you owed'); fame(w, a, 'deeds', 1); } else if (how === 'released') feel(w, u, a, 0.06, 0, 'They let you go'); else if (how === 'fled' || how === 'broken') { hold(w, other, who, 'promise', how === 'fled' ? 0.3 : 0.35, how === 'fled' ? 'ran away from what they had promised {y}' : 'broke their word to {y}', seq); fame(w, who, 'deeds', -2); }
  if (owed && how !== 'forgiven' && how !== 'abolished' && how !== 'seized') swear(w, { as: 'debt', over: a.id, under: u.id, owed: b.owed, dueT: w.now + 2 * DAY, cause: 'arrears' });
}
const OF: Record<Bond['as'], string> = { arms: 'the oath', house: 'the service', land: 'the lease', debt: 'the debt' };
/** What somebody is known for: bold or good deeds, work, and prayer. It fades over the years. */
export function fame(w: World, p: Person, k: 'deeds' | 'craft' | 'piety', by: number): void { if (!RANK.on || p.being) return; const f = (p.fame ??= { deeds: 0, craft: 0, piety: 0 }); f[k] = clamp(f[k] + by, -20, 60); w.touch(p); }

// ------------------------------------------------------------ asking and answering
const free = (w: World, p: Person): boolean => !bondsOf(w, p).some((b) => b.under === p.id && b.as !== 'debt' && !b.place);
/** How badly somebody needs another's ground, table or help. */
export const want = (w: World, p: Person): number => clamp((acres(w, p) ? 0 : 0.35) + (houseStore(w, p) < 4 ? 0.25 : 0) + (p.body.food < 45 ? 0.3 : 0) - (ruling(w, crownOf(w, p.island))?.id === p.id ? 1 : 0), 0, 1);
const pride = (p: Person): number => (has(p, 'proud') ? 0.35 : 0) + (has(p, 'ambitious') ? 0.2 : 0) + (has(p, 'stubborn') ? 0.1 : 0) - (has(p, 'loyal') ? 0.25 : 0) + 0.15 * temper(p);
const terms = (w: World, o: Person, u: Person): number => clamp(0.3 + 0.22 * greed(o) - 0.12 * tieOf(o, u).warmth, 0.08, 0.6);
/** Whether there is more ground than hands. */
const hands = (w: World, o: Person): number => acres(w, o) - 0.8 * household(w, o).filter((q) => w.age(q) > 13).length - sworn(w, o.id, 'house').length - sworn(w, o.id, 'land').length;
function bar(as: 'arms' | 'house' | 'land' | 'debt', over: (p: Person, q: Person) => Person): NonNullable<Deal['check']> { return (w, p, q) => { const o = over(p, q), u = o === p ? q : p; if (q.being) return 'That is not something you can offer.'; if (together(p, q)) return 'You share a household.'; if (w.age(u) < (as === 'arms' ? 16 : 13) || w.age(o) < 16) return 'That is nothing for a child.'; if (sworn(w, o.id, as).some((b) => b.under === u.id && !b.place) && as !== 'debt') return 'It is so between you already.'; if (as === 'land' && !acres(w, o)) return o === p ? 'You hold no ground.' : 'They hold no ground.'; if (as === 'debt' && houseStore(w, o) < 1) return o === p ? 'You have nothing put by.' : 'They have nothing put by.'; return undefined; }; }
const mine = (p: Person, _q: Person): Person => p, theirs_ = (_p: Person, q: Person): Person => q;
const bind = (as: 'arms' | 'house' | 'land') => (w: World, o: Offer): string | undefined => { const a = w.person(o.data.over as Id), u = w.person(o.data.under as Id); if (!a || !u) return undefined; for (const b of bondsOf(w, u)) if (b.under === u.id && b.as !== 'debt' && !b.place && b.over !== a.id && (as === 'house' || b.as === as)) unswear(w, b, 'left', u.id); return swear(w, { as, over: a.id, under: u.id, part: as === 'land' ? (o.data.part as number | undefined) ?? terms(w, a, u) : 0 }) ? 'From now on it holds between you.' : undefined; };
const pact = (as: 'arms' | 'house' | 'land', over: (p: Person, q: Person) => Person, words: string, leans: NonNullable<Deal['leans']>): Deal => ({ words, kind: 'service', check: bar(as, over), data: (w, p, q, s) => { const o = over(p, q), u = o === p ? q : p; return { as, over: o.id, under: u.id, ...(as === 'land' ? { part: s.amount && s.amount > 0 && s.amount < 1 ? clamp(s.amount, 0.05, 0.6) : terms(w, o, u) } : {}) }; }, agreed: bind(as), leans });
const luck = (w: World, p: Person, o: Offer): number => 0.5 * (chance(w.seed, p.id, o.id, 'answer') - 0.5);
/** Food lent has a day on which it is due, a year from now. */
function lend(w: World, o: Offer): string | undefined { const a = w.person(o.data.over as Id), u = w.person(o.data.under as Id); if (!a || !u) return undefined; const n = handOver(w, a, u, clamp((o.data.amount as number | undefined) ?? 8, 1, 30)); if (n < 1) return 'There was nothing left to lend.'; if (o.data.gift) { feel(w, u, a, 0.15, 0.05, 'They gave you food when you asked'); fame(w, a, 'piety', 1); w.store.emit({ kind: 'alms.given', filter: 'people', text: `${a.name} gave ${u.name} ${Math.round(n)} portions of food`, people: [a.id, u.id], pos: w.at(a), witnesses: [a.id, u.id] }); return undefined; } swear(w, { as: 'debt', over: a.id, under: u.id, owed: n, dueT: w.now + 4 * DAY, cause: 'loan' }); return `${Math.round(n)} portions change hands.`; }
const open = (w: World, p: Person, q: Person): number => (has(p, 'generous') ? 0.5 : 0) + (has(p, 'merciful') ? 0.3 : 0) + 0.4 * way(p, 'share') + 0.6 * tieOf(p, q).warmth - 0.45 * greed(p) + (q.body.food < 25 ? 0.25 : 0) + (houseStore(w, p) > 25 ? 0.2 : houseStore(w, p) < 8 ? -0.6 : 0);
/** What one person may ask or offer of another besides what everybody always could. */
export const PACTS: Record<string, Deal> = {
  serve: pact('house', theirs_, 'to work for your house for food and a roof', (w, p, q, o) => hands(w, p) * 0.2 + 0.4 * tieOf(p, q).warmth + (houseStore(w, p) > 8 ? 0.25 : -0.6) - 0.1 * sworn(w, p.id, 'house').length + luck(w, p, o) > 0.1),
  hire: pact('house', mine, 'food and a roof if you work for their house', (w, p, q, o) => want(w, p) + 0.5 * tieOf(p, q).warmth - pride(p) - (free(w, p) ? 0.15 : 0.6) + luck(w, p, o) > 0.25),
  tenancy: pact('land', theirs_, 'to work your ground for a share of the crop', (w, p, q, o) => 0.25 + hands(w, p) * 0.25 + 0.4 * tieOf(p, q).warmth + luck(w, p, o) > 0.1),
  lease: pact('land', mine, 'their ground to work, for a share of the crop', (w, p, q, o) => want(w, p) + 0.4 * tieOf(p, q).warmth - 0.6 * pride(p) - (free(w, p) ? 0 : 0.5) + luck(w, p, o) > 0.2),
  oath: pact('arms', theirs_, 'to swear to stand by you with arms', (w, p, q, o) => 0.2 + 0.5 * tieOf(p, q).warmth + 0.3 * way(p, 'arms') + 0.4 * greed(p) + (houseStore(w, p) / 8 > sworn(w, p.id, 'arms').length ? 0.2 : -0.6) + luck(w, p, o) > 0.2),
  retain: pact('arms', mine, 'food, honour and protection if you swear to stand by them with arms', (w, p, q, o) => 0.6 * want(w, p) + 0.5 * tieOf(p, q).warmth + 0.4 * way(p, 'arms') + 0.25 * temper(p) + (has(p, 'loyal', 'fearless', 'fierce') ? 0.25 : 0) - 0.5 * pride(p) - (free(w, p) ? 0 : 0.35) + luck(w, p, o) > 0.45),
  borrow: { words: 'to pay back later what you lend them in food now', kind: 'loan', check: bar('debt', theirs_), data: (w, p, q, s) => ({ over: q.id, under: p.id, amount: s.amount && s.amount >= 1 ? s.amount : 8, ...(w.speed > 1 && open(w, q, p) > 0.75 ? { gift: 1 } : {}) }), agreed: lend, leans: (w, p, q, o) => open(w, p, q) + luck(w, p, o) > 0.05 },
  lend: { words: 'food now, to be paid back later', kind: 'loan', check: bar('debt', mine), data: (_w, p, q, s) => ({ over: p.id, under: q.id, amount: s.amount && s.amount >= 1 ? s.amount : 8 }), agreed: lend, leans: (w, p, q, o) => want(w, p) - 0.3 * pride(p) + 0.3 * tieOf(p, q).warmth + luck(w, p, o) > 0.3 },
  relief: { words: 'a plea to be let off a part of what they owe you', kind: 'plea', check: (w, p, q) => (bondsOf(w, p).some((b) => b.under === p.id && b.over === q.id && (b.owed >= 1 || b.part > 0.1)) || ruling(w, crownOf(w, p.island))?.id === q.id ? undefined : 'You owe them nothing.'), data: (w, p, q) => ({ over: q.id, under: p.id }), agreed: relieve, leans: (w, p, q, o) => mercy(p) + 0.6 * tieOf(p, q).warmth + (q.body.food < 40 ? 0.2 : 0) + luck(w, p, o) > 0.1 },
};
/** How ready somebody is to let another off. */
export const mercy = (p: Person): number => (has(p, 'merciful') ? 0.5 : 0) + (has(p, 'generous') ? 0.25 : 0) + (has(p, 'devout') ? 0.1 : 0) + 0.35 * way(p, 'amends') - 0.35 * greed(p) - (has(p, 'stern') ? 0.3 : 0) - 0.1;
/** Somebody who holds or rules lets another off: a debt first, else a part of the share or of the ruler's part. */
function relieve(w: World, o: Offer): string | undefined {
  const a = w.person(o.data.over as Id), u = w.person(o.data.under as Id); if (!a || !u) return undefined; const l = bondsOf(w, u).filter((b) => b.under === u.id && b.over === a.id), d = l.find((b) => b.as === 'debt') ?? l.find((b) => b.owed >= 1); feel(w, u, a, 0.2, 0.04, 'They listened when you asked for relief'); u.grudges = u.grudges?.filter((g) => g.who !== a.id || g.heat > 0.6); fame(w, a, 'deeds', 1);
  if (d) { if (d.as === 'debt') { unswear(w, d, 'forgiven', a.id); return undefined; } d.owed = 0; w.store.touch('bond', d.id); } else { const b = l.find((x) => x.part > 0.1), c = crownOf(w, u.island); if (b) { b.part = clamp(b.part * 0.7, 0.05, 1); w.store.touch('bond', b.id); } else if (c && ruling(w, c)?.id === a.id) { c.part = Math.round(clamp(c.part * 0.7, 0, 1) * 100) / 100; c.stands[u.id] = 1; w.store.touch('crown', c.id); } }
  w.store.emit({ kind: 'plea.heard', filter: 'people', text: `${a.name} let ${u.name} off a part of what was asked of them`, people: [a.id, u.id], pos: w.at(a), witnesses: [a.id, u.id] }); return undefined;
}
/** What somebody answers by feeling to an offer of this kind. */
export const inclined = (w: World, p: Person, from: Person, o: Offer): boolean | undefined => DEALS[o.data.deal as string]?.leans?.(w, p, from, o);

// ------------------------------------------------------------ once a day
/** Whether each side did what it owes. What is missing is remembered by the one it was owed to. */
export function accounts(w: World): void {
  for (const b of [...w.store.t.bond.values()]) {
    if (b.end) { if (w.now - b.end.t > 40 * w.year) w.store.drop('bond', b.id); continue; } const o = w.person(b.over), u = w.person(b.under); if (!o?.alive || !u?.alive) { ended(w, b, 'died'); continue; } w.store.touch('bond', b.id);
    if (together(o, u)) { ended(w, b, 'released'); continue; } const far = o.island !== u.island; b.island = u.island;
    if (b.as === 'debt') { if (b.owed < 1) { unswear(w, b, 'paid', u.id); continue; } if (w.now > (b.dueT ?? 0) && Math.floor(w.now / DAY) % 4 === 0) b.owed *= 1 + 0.2 * Math.max(0, greed(o)); overdue(w, b, o, u); continue; }
    if (b.place) { if (u.home !== b.place) { unswear(w, b, 'left', u.id); continue; } b.owed += b.rent ?? 0; }
    if (far) { b.failed[1]++; if (b.failed[1] - b.kept[1] * 0.1 > 5) unswear(w, b, b.as === 'house' && b.cause ? 'fled' : 'left', u.id); continue; }
    if (b.as !== 'land') {
      const stock = houseStore(w, o), meal = b.as === 'arms' ? 2.5 : 1.5, got = stock > household(w, o).length * 1.5 ? handOver(w, o, u, meal) : 0;
      if (got > 0.5 || u.body.food > 55) b.kept[0]++; else { b.failed[0]++; if (b.failed[0] % 2 === 0) hold(w, u, o, 'unfed', 0.28, 'had nothing for {s} at their table', b.seq); }
      if (b.cause === 'debt') { b.owed = Math.max(0, b.owed - 4); if (b.owed < 1) { b.owed = 0; unswear(w, b, 'released', o.id); continue; } }
    }
    const heat = u.grudges?.find((g) => g.who === o.id)?.heat ?? 0, bitter = heat + 0.08 * (b.failed[0] - 0.25 * b.kept[0]) + 0.5 * Math.max(0, b.part - 0.35) - 0.4 * tieOf(u, o).warmth;
    if (w.speed <= 1 || u.visitor) continue; // Whether to go on with it is for a mind to decide where there is time.
    if (bitter > 0.5 && nerve(w, u, o) > 0.25 && chance(w.seed, u.id, w.now, 'leaves') < 0.35) { unswear(w, b, b.failed[0] > 2 ? 'left' : b.owed > 4 || b.cause ? 'fled' : has(u, 'loyal') ? 'left' : 'broken', u.id); continue; }
    if (b.as === 'land' && !b.place && !b.refuse && bitter > 0.32 && chance(w.seed, u.id, w.now, 'refuses') < 0.4) { b.refuse = true; b.seq = w.store.emit({ kind: 'rent.refused', filter: 'people', text: `${u.name} keeps back the share that is due to ${o.name}`, people: [u.id, o.id], pos: w.at(u) }); hold(w, o, u, 'promise', 0.3, 'kept back what is due to {y}', b.seq); }
    else if (b.refuse && bitter < 0.1) b.refuse = false;
    if (b.refuse) b.failed[1]++; else b.kept[1]++;
    // Better times and a small field of one's own make another's ground less needful.
    if (b.as !== 'arms' && !b.cause && want(w, u) < 0.05 && pride(u) > 0 && chance(w.seed, u.id, w.now, 'own feet') < 0.12) unswear(w, b, 'left', u.id); else if (b.as === 'land' && !b.place && !acres(w, o)) unswear(w, b, 'released', o.id);
  }
  // Whoever lives under another's roof is asked for something, or not, as the owner is.
  for (const h of w.store.t.holding.values()) { if (h.what !== 'house' || !h.owner) continue; const o = w.person(h.owner); if (!o?.alive || o.home === h.id || w.now - h.since < DAY) continue; const l = w.humans().filter((q) => q.home === h.id && w.age(q) >= 18 && !q.parents.includes(o.id) && !o.parents.includes(q.id)).sort((a, b) => a.bornT - b.bornT), u = l[0]; if (!u || l.some((q) => bondsOf(w, q).some((b) => b.under === q.id && b.over === o.id))) continue; if (greed(o) > 0.05 && w.speed > 1) swear(w, { as: 'land', over: o.id, under: u.id, place: h.id, rent: Math.round((0.6 + 1.6 * greed(o)) * 10) / 10 }); }
}
/** A day has passed on which something was due. */
function overdue(w: World, b: Bond, o: Person, u: Person): void {
  const late = w.now - (b.dueT ?? 0); if (late < 0 || w.speed <= 1 || b.pressed && w.now - b.pressed < 3 * DAY) return; b.pressed = w.now; const kind = mercy(o) + 0.6 * tieOf(o, u).warmth + (houseStore(w, o) > 30 ? 0.15 : 0) + 0.5 * (chance(w.seed, b.id, w.now, 'mercy') - 0.5);
  if (kind > 0.42) { unswear(w, b, 'forgiven', o.id); return; } if (kind > 0.1 || late < DAY) return;
  // What is there is taken first, then ground, then work. Before any of that somebody may run.
  const n = handOver(w, u, o, Math.min(b.owed, Math.max(0, houseStore(w, u) - 2))); if (n >= 1) { b.owed -= n; b.seq = w.store.emit({ kind: 'debt.pressed', filter: 'people', text: `${o.name} had ${Math.round(n)} portions fetched from the house of ${u.name} for a debt`, people: [o.id, u.id], pos: w.at(u), witnesses: [o.id, u.id] }); hold(w, u, o, 'debt', 0.24, 'had food fetched from {r} house for a debt', b.seq); if (b.owed < 1) unswear(w, b, 'paid', u.id); return; }
  const plot = heldBy(w, u, 'land')[0]; if (plot && b.owed > 6) { entrust(w, plot.id, o.id, 'taken'); b.owed -= 30; b.seq = w.store.emit({ kind: 'land.seized', filter: 'people', text: `${o.name} took a piece of ground from ${u.name} for a debt`, people: [o.id, u.id], pos: w.at(u), witnesses: [o.id, u.id] }); hold(w, u, o, 'debt', 0.45, 'took {r} ground for a debt', b.seq); if (b.owed < 1) unswear(w, b, 'paid', u.id); return; }
  if (lawOf(w, u.island, 'free') || b.owed < 5 || !free(w, u) || w.age(u) < 18) return; const yields = want(w, u) + 0.4 * way(u, 'order') + 0.4 * tieOf(u, o).warmth - pride(u) + 0.4 * (chance(w.seed, b.id, 'yields') - 0.5) > 0.25;
  if (yields) { const owed = b.owed; unswear(w, b, 'seized', o.id); swear(w, { as: 'house', over: o.id, under: u.id, owed, cause: 'debt' }); } else if (late > 6 * DAY && nerve(w, u, o) > 0.3) { unswear(w, b, 'fled', u.id); if (u.routine) u.routine.last['?away'] = w.now; }
}

// ------------------------------------------------------------ how it shows in a day
type Ctx = Parameters<Occupation['pull']>[2];
const go = (target: string): Habit => ({ verb: 'go', target });
const day = (c: Ctx): boolean => c.h > 7 && c.h < 20 && c.light > 0.15;
const rare = (w: World, p: Person, k: string, days: number): boolean => w.now - (p.routine?.last[k] ?? -1e12) > days * DAY;
const there = (w: World, p: Person, q: Person): boolean => q.id !== p.id && q.alive && q.island === p.island && !q.visitor && w.conscious(q) && !q.asleep && !together(p, q);
/** Ask somebody for something: go there, stand before them, and put it to them. */
function approach(w: World, p: Person, r: Parameters<Occupation['lay']>[3], find: () => { q: Person; manner: string; amount?: number } | undefined, fact: (q: string) => string): Habit[] | null {
  const d = (r.data ??= {}); if (d.asked) return null; const x = d.q ? { q: w.person(d.q as Id)!, manner: d.manner as string, amount: d.amount as number | undefined } : find(); if (!x?.q || !there(w, p, x.q)) return null; if (!d.q) { d.q = x.q.id; d.manner = x.manner; d.amount = x.amount; if (ponder(w, p, r, fact(w.nameFor(p, x.q)))) return null; }
  if (!near(w, p, w.at(x.q), 2)) { if ((d.tries = ((d.tries as number | undefined) ?? 0) + 1) as number > 3) return null; return [go(id(x.q.id))]; } d.asked = 1; return [{ verb: 'propose', target: id(x.q.id), manner: x.manner, ...(x.amount ? { amount: x.amount } : {}) }, wait(w, p, 0.5, 2, 'talk', 'asking somebody for something', { with: x.q.id })];
}
const best = (l: Person[], v: (q: Person) => number): Person | undefined => { let out: Person | undefined, top = 0; for (const q of l) { const n = v(q); if (n > top) { top = n; out = q; } } return out; };
export const BONDS: Occupation[] = [
  { name: 'asking for work', means: 'ask somebody who holds ground for a field to work or a place in their house', as: 'asking for work', minutes: 25, listed: true,
    pull: (w, p, c) => (c.age >= 16 && c.age < 66 && day(c) && !acres(w, p) && free(w, p) && rare(w, p, 'asking for work', 1) && fields(w, c.site).some((f) => holderOf(w, f.id)) ? 2.2 * Math.max(0, want(w, p) - 0.3 - 0.4 * Math.max(0, pride(p))) : 0),
    lay: (w, p, _c, r) => approach(w, p, r, () => { const q = best(w.humans().filter((x) => there(w, p, x) && acres(w, x) > 0), (x) => 0.3 + 0.3 * hands(w, x) + tieOf(p, x).warmth + 0.3 * Math.min(1, houseStore(w, x) / 20) + 0.4 * chance(p.id, x.id, w.now)); return q && { q, manner: houseStore(w, q) > 15 && c_young(w, p) ? 'serve' : 'tenancy' }; }, (q) => `You hold no ground of your own. ${cap(q)} holds more than one household can work.`) },
  { name: 'looking for hands', means: 'offer somebody ground to work, or a place in your house', as: 'looking for somebody to work for them', minutes: 25, listed: true,
    pull: (w, p, c) => (c.age >= 18 && day(c) && rare(w, p, 'looking for hands', 1.5) && hands(w, p) > 0.8 ? 0.8 + 0.5 * greed(p) : 0),
    lay: (w, p, _c, r) => approach(w, p, r, () => { const q = best(w.humans().filter((x) => there(w, p, x) && w.age(x) >= 16 && w.age(x) < 66 && free(w, x)), (x) => 2 * want(w, x) + 0.5 * tieOf(p, x).warmth + 0.3 * chance(p.id, x.id, w.now) - 0.5); return q && { q, manner: houseStore(w, p) > 15 && c_young(w, q) ? 'hire' : 'lease' }; }, (q) => `You hold more ground than your household can work. ${cap(q)} holds none.`) },
  { name: 'asking for food', means: 'ask somebody who has enough to lend you food', as: 'asking for food', minutes: 20, listed: true,
    pull: (w, p, c) => (c.age >= 14 && day(c) && p.body.food < 42 && houseStore(w, p) < 2 && rare(w, p, 'asking for food', 0.6) ? 3.5 - 2 * Math.max(0, pride(p)) : 0),
    lay: (w, p, _c, r) => approach(w, p, r, () => { const q = best(w.humans().filter((x) => there(w, p, x) && w.age(x) >= 18 && houseStore(w, x) > 8), (x) => 0.4 + tieOf(p, x).warmth + houseStore(w, x) / 60 + 0.4 * mercy(x) - dist2(w.at(p), w.at(x)) / 300); return q && { q, manner: 'borrow', amount: 6 + household(w, p).length * 2 }; }, (q) => `You are hungry and have nothing put by. ${cap(q)} has.`) },
  { name: 'bringing what is owed', means: 'bring somebody what you owe them', as: 'carrying food to somebody it is owed to', minutes: 30, listed: true,
    pull(w, p, c) { const b = owing(w, p); return b && c.age >= 13 && day(c) && w.person(b.over)?.island === p.island && (houseStore(w, p) > household(w, p).length * 2.5 || TENDER.can?.(w, p, w.person(b.over)!)) ? (0.8 + 0.7 * way(p, 'order') + (w.now > (b.dueT ?? 0) - DAY ? 1.4 : 0) + (has(p, 'loyal') ? 0.4 : 0) - (p.soul?.flaw && /promise more/.test(p.soul.flaw) ? 0.7 : 0)) * 1.2 : 0; },
    lay(w, p, _c, r) {
      const d = (r.data ??= {}), b = w.store.t.bond.get((d.bond as Id | undefined) ?? owing(w, p)?.id ?? ''), o = w.person(b?.over); if (!b || !o?.alive) return null; const load = w.held(p).find((t) => t.model === 'food' && t.owner && together(w.person(t.owner) ?? p, o));
      if (load) { const st = w.store.t.structure.get(o.home ?? ''); return st && st.island === p.island ? [go(id(st.id)), { verb: 'put', target: id(load.id) }] : [go(id(o.id)), { verb: 'give', target: id(load.id), other: id(o.id) }]; }
      if (d.bond) return null; d.bond = b.id; const light = TENDER.pay?.(w, p, o, b.owed, true) ?? 0; if (light >= 0.5) { b.owed = Math.max(0, b.owed - light); b.paid = (b.paid ?? 0) + light; w.store.touch('bond', b.id); if (b.owed < 1 && b.as === 'debt') unswear(w, b, 'paid', p.id); return [go(id(o.id)), wait(w, p, 1, 3, 'reach', 'counting out what is owed', { with: o.id })]; } const n = handOver(w, p, o, Math.min(b.owed, houseStore(w, p) - household(w, p).length * 1.5)); if (n < 0.5) return null; b.owed = Math.max(0, b.owed - n); b.paid = (b.paid ?? 0) + n; w.store.touch('bond', b.id); w.store.emit({ kind: 'debt.paid', filter: 'people', text: `${p.name} measured out ${Math.round(n)} portions for ${o.name}`, people: [p.id, o.id], pos: w.at(p) }); if (b.owed < 1 && b.as === 'debt') unswear(w, b, 'paid', p.id);
      const home = w.store.t.structure.get(p.home ?? ''), t = home && w.store.near.closest(home.pos, Math.hypot(home.w, home.d) / 2 + 1, (x) => x.model === 'food' && !!x.owner && together(w.person(x.owner) ?? p, o) && !x.held, ['food']); return t ? [{ verb: 'take', target: id(t.id) }] : null;
    } },
  { name: 'serving at the house', means: 'do what is to be done in the house you serve', as: 'at work in the house they serve', minutes: 80, listed: true,
    pull: (w, p, c) => { const b = bondsOf(w, p).find((x) => x.under === p.id && x.as === 'house'), o = w.person(b?.over); return o && o.island === p.island && c.h > 6.5 && c.h < 20.5 ? 1.6 + (b!.cause ? 0.5 : 0) : 0; },
    lay(w, p, _c, r) { const o = w.person(bondsOf(w, p).find((x) => x.under === p.id && x.as === 'house')?.over), st = w.store.t.structure.get(o?.home ?? ''), d = (r.data ??= {}); if (!o || !st || st.island !== p.island) return null; const n = (d.n = ((d.n as number | undefined) ?? 0) + 1) as number; if (n > 6) return null; if (dist2(w.at(p), st.pos) > Math.hypot(st.w, st.d) / 2 + 1) return (d.went = ((d.went as number | undefined) ?? 0) + 1) as number > 2 ? null : [go(id(st.id))]; const k = Math.floor(chance(p.id, w.now, 'chore') * 4), fast = w.speed > 60 ? 4 : 1; return [wait(w, p, 5 * fast, 11 * fast, (['sweep', 'cook', 'wash', 'pour'] as const)[k], ['sweeping the floor of the house they serve', 'cooking for the house they serve', 'washing for the house they serve', 'fetching and pouring for the house they serve'][k]!)]; } },
  { name: 'looking for sworn hands', means: 'ask somebody to stand by you with arms', as: 'asking somebody to stand by them', minutes: 25, listed: true,
    pull: (w, p, c) => (c.age >= 20 && day(c) && rare(w, p, 'looking for sworn hands', 3) && houseStore(w, p) / 12 > sworn(w, p.id, 'arms').length + 1 ? (ruling(w, crownOf(w, p.island))?.id === p.id ? 1.3 : 0) + 0.8 * greed(p) + 0.6 * way(p, 'arms') + 0.3 * temper(p) - 0.35 * sworn(w, p.id, 'arms').length - 0.45 : 0),
    lay: (w, p, _c, r) => approach(w, p, r, () => { const q = best(w.humans().filter((x) => there(w, p, x) && w.age(x) >= 16 && w.age(x) < 55 && !bondsOf(w, x).some((b) => b.under === x.id && b.as === 'arms')), (x) => tieOf(p, x).warmth + (x.skills.fighting ?? 0) / 40 + (x.trade === 'guard' ? 0.5 : 0) + (armed(w, x) ? 0.25 : 0) + 0.3 * way(x, 'arms') + 0.3 * chance(p.id, x.id, w.now)); return q && { q, manner: 'retain' }; }, (q) => `You could feed somebody who stands by you with arms. ${cap(q)} is known to handle them.`) },
  { name: 'pleading', means: 'ask to be let off a part of what is asked of you', as: 'pleading with somebody', minutes: 25, listed: true,
    pull(w, p, c) { if (c.age < 16 || !day(c) || !rare(w, p, 'pleading', 3)) return 0; const b = heavy(w, p); return b ? 1.3 + (p.body.food < 45 ? 1 : 0) - 1.2 * Math.max(0, pride(p)) : 0; },
    lay: (w, p, _c, r) => approach(w, p, r, () => { const q = w.person(heavy(w, p)); return q && { q, manner: 'relief' }; }, (q) => `What ${q} asks of you is more than you can well give.`) },
];
const c_young = (w: World, p: Person): boolean => !p.partners.some((x) => w.person(x)?.alive) && w.age(p) < 40;
const owing = (w: World, p: Person): Bond | undefined => bondsOf(w, p).filter((b) => b.under === p.id && b.owed >= 1 && !b.refuse && b.cause !== 'debt').sort((a, b) => (a.dueT ?? 0) - (b.dueT ?? 0))[0];
/** To whom somebody owes more than they can well bear. */
function heavy(w: World, p: Person): Id | undefined { const b = bondsOf(w, p).filter((x) => x.under === p.id && (x.owed > 6 || x.part > 0.38)).sort((x, y) => y.owed + 20 * y.part - x.owed - 20 * x.part)[0]; if (b) return b.over; const c = crownOf(w, p.island), r = c && ruling(w, c); return r && r.id !== p.id && c.part > 0.12 && (c.stands[p.id] ?? 0) > 0 && houseStore(w, p) < 5 ? r.id : undefined; }
void MINUTE;
