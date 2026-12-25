// One thing for another. Somebody lacks something, finds a person who can spare it, offers what they have, haggles, and takes it or walks away. Whoever stands by sees what was given for what.
// No price is written anywhere, and nobody is told that anything is money. Whether a place comes to count in something, and in what, is only what its people remember of one another's bargains.
import { DAY, HOUR, MINUTE, dateOf, type Id } from '../shared/units.ts';
import type { ThingModel } from '../shared/scene.ts';
import type { MoneyYear } from '../shared/money.ts';
import type { EventRecord, MoneyMeta, Person } from './state.ts';
import type { World } from './world.ts';
import type { Occupation } from './routine.ts';
import { id, spot as spot_, type Habit } from './habit.ts';
import { MONEY, TENDER } from './money-switch.ts';
import { coinOf, countable, face, goodsOf, has, heap, near as nearby, put, some, sortsOf, wearOff } from './goods.ts';
import { MEAL, ate, belief, foodHour, hoursIn, house, isWare, kinds, knack, learn, moved, purseWorth, short, stores, use, trusted, wareGain, wareLoss, worthOf } from './worth.ts';
import { acres, bringHome, greed, handOver, has as is, heldBy, household, houseStore, middle, near, own, plotAt, ponder, together, wait } from './estate.ts';
import { bondsOf, passOn, swear, sworn } from './bonds.ts';
import { crownOf, ruling } from './crown.ts';
import { VERBS, offerable } from './verbs.ts';
import { tripOf } from './crossing.ts';
import { feel, tieOf } from './ties.ts';
import { custom, way } from './ways.ts';
import { practise } from './matter.ts';
import { detect, dailyMint, loose, MINTING } from './mint.ts';
import { hold } from './quarrel.ts';
import { cap } from './verbs.ts';
import { chance, clamp, dist2, hash } from './util.ts';

/** What can change hands: a thing, food, counted pieces, a promise of food for later, somebody else's debt, or something done. */
export type Item = { k: 'ware'; t: Id } | { k: 'food'; n: number } | { k: 'goods'; s: string; n: number } | { k: 'owe'; n: number } | { k: 'claim'; b: Id } | { k: 'note'; with: Id; s: string; n: number } | { k: 'act'; what: string; hours: number; need: number; /** Help that is still to come. */ later?: true };
export const meta = (w: World): MoneyMeta => (w.store.meta.money ??= { sinceT: w.now, coins: {}, places: {} });
export const placeMeta = (w: World, site: Id): MoneyMeta['places'][Id] => (meta(w).places[site] ??= { years: [], roll: {}, past: [], first: [] });
export const yearOf = (w: World, site: Id): MoneyYear => { const l = placeMeta(w, site).years, y = dateOf(w.now, w.store.meta.calendar).year; let x = l.at(-1); if (x?.y !== y) { x = { y, deals: 0, of: {}, loaf: {}, work: {}, owed: 0, refused: 0 }; l.push(x); if (l.length > 240) l.shift(); } return x; };

const name = (w: World, i: Item): string => { switch (i.k) { case 'ware': return w.thing(i.t)?.name ?? 'something'; case 'food': return Math.round(i.n) === 1 ? '1 portion of food' : Math.round(i.n) + ' portions of food'; case 'goods': return some(w, i.s, i.n); case 'owe': return 'a promise of ' + Math.round(i.n) + ' portions'; case 'claim': { const b = w.store.t.bond.get(i.b); return `what ${w.person(b?.under)?.name ?? 'somebody'} owes them, ${Math.round(b?.owed ?? 0)} portions`; } case 'note': return `${some(w, i.s, i.n)} that ${w.person(i.with)?.name ?? 'somebody'} keeps`; case 'act': return i.what; } };
export const names = (w: World, l: Item[]): string => l.map((i) => name(w, i)).join(' and ') || 'nothing';
/** How far somebody takes another at their word. */
export const faith = (w: World, p: Person, q: Person): number => clamp((q.island === p.island && !tripOf(q) ? 0.7 : 0.35) + 0.5 * tieOf(p, q).warmth + 0.4 * (p.market?.fair?.[q.id] ?? 0) - 0.25 * bondsOf(w, q).filter((b) => b.under === q.id && b.as === 'debt').length - ((p.grudges?.find((g) => g.who === q.id)?.heat ?? 0) > 0.2 ? 0.5 : 0), 0, 0.95);

/** What an item would bring to somebody, in hours of their own. */
export function gain(w: World, p: Person, q: Person, i: Item): number {
  switch (i.k) {
    case 'ware': { const t = w.thing(i.t); return t ? wareGain(w, p, t) : 0; } case 'food': return i.n * foodHour(w, p, i.n / 2); case 'goods': return i.n * worthOf(w, p, i.s, has(p, i.s) + i.n / 2).v;
    case 'note': { const k = w.person(i.with); return k?.alive ? i.n * worthOf(w, p, i.s, has(p, i.s) + i.n / 2).v * faith(w, p, k) : 0; }
    // What comes in a year from now counts as food does in an ordinary year.
    case 'owe': return i.n * Math.min(MEAL, foodHour(w, p, 0)) * faith(w, p, q); case 'claim': { const b = w.store.t.bond.get(i.b), u = w.person(b?.under); return b && u ? 0.8 * b.owed * foodHour(w, p) * faith(w, p, u) : 0; } case 'act': return i.later ? i.hours * hands(w, p) * faith(w, p, q) : i.need;
  }
}
/** What it costs somebody to part with it. */
export function loss(w: World, p: Person, i: Item): number {
  switch (i.k) {
    case 'ware': { const t = w.thing(i.t); return t ? wareLoss(w, p, t) : Infinity; } case 'food': return i.n > house(w, p).food - house(w, p).l.length ? Infinity : i.n * foodHour(w, p, -i.n / 2); case 'goods': return i.n > has(p, i.s) + 0.01 ? Infinity : i.n * worthOf(w, p, i.s, Math.max(0, has(p, i.s) - i.n / 2)).v;
    case 'note': { const r = keptBy(p, i.with, i.s); return !r || r.n < i.n - 0.01 ? Infinity : i.n * worthOf(w, p, i.s).v; } case 'owe': return i.n * Math.max(0.6 * MEAL, Math.min(MEAL, foodHour(w, p))) * 1.15; case 'claim': { const b = w.store.t.bond.get(i.b), u = w.person(b?.under); return b && b.over === p.id && !b.end && u ? b.owed * foodHour(w, p) * faith(w, p, u) : Infinity; } case 'act': return i.later ? 0.75 * i.hours * (1 + owesWork(p) / 8) : i.hours;
  }
}
const keptBy = (p: Person, k: Id, s: string): { with: Id; s: string; n: number } | undefined => p.market?.kept?.find((r) => r.with === k && r.s === s);
/** What somebody keeps for another, more or less of it. */
export function keeps(w: World, p: Person, k: Id, s: string, n: number): void { const l = ((p.market ??= { by: {} }).kept ??= []), r = keptBy(p, k, s); if (r) r.n += n; else l.push({ with: k, s, n }); p.market.kept = l.filter((x) => x.n >= 0.5); w.touch(p); }
const owesWork = (p: Person): number => (p.market?.due ?? []).reduce((n, x) => n + x.h, 0);
/** How much of an hour of somebody else's work is of use to a house: where there is ground to weed, or where hands grow old. */
const hands = (w: World, p: Person): number => { const l = house(w, p).l, n = acres(w, p), able = l.filter((q) => w.age(q) >= 14 && w.age(q) < 66).length; return clamp(0.25 + 0.35 * n / Math.max(1, able) + (able ? 0 : 0.5), 0.2, 1.7); };
/** It changes hands where it lies. False when it is not there any more. */
function pass(w: World, p: Person, q: Person, i: Item): boolean {
  switch (i.k) {
    case 'ware': { const t = w.thing(i.t); if (!t) return false; t.owner = q.id; w.touchThing(t); moved(w, t, p, q); return true; } case 'food': { const ok = handOver(w, p, q, i.n) >= 0.5; ate(w); return ok; } case 'goods': if (has(p, i.s) < i.n - 0.01) return false; put(w, p, i.s, -i.n); put(w, q, i.s, i.n); return true;
    case 'note': keeps(w, p, i.with, i.s, -i.n); if (i.with === q.id) return true; keeps(w, q, i.with, i.s, i.n); return true; case 'owe': return !!swear(w, { as: 'debt', over: q.id, under: p.id, owed: i.n, dueT: w.now + w.year, cause: 'bargain' }); case 'claim': { const b = w.store.t.bond.get(i.b); if (!b || b.end || b.over !== p.id) return false; passOn(w, b, q); return true; } case 'act': if (i.later) ((p.market ??= { by: {} }).due ??= []).push({ to: q.id, h: i.hours, t: w.now }); return true;
  }
}

// ------------------------------------------------------------ what others make of it
const audience = (w: World, p: Person, q: Person): Person[] => { const at = w.at(p); return w.humans().filter((x) => x.id !== p.id && x.id !== q.id && !x.visitor && x.island === p.island && w.age(x) >= 5 && !x.asleep && dist2(w.at(x), at) < 14 && w.canSee(x, at, 14)); };
/** Hours in what stands on the other side of the bargain, as somebody who looks on reckons them. */
const reckoned = (w: World, x: Person, l: Item[]): number => l.reduce((n, i) => { const t = i.k === 'ware' ? w.thing(i.t) : undefined; return n + (t ? hoursIn(t.model) * (1 - 0.7 * t.wear) : i.k === 'food' || i.k === 'owe' ? i.n * foodHour(w, x) : i.k === 'act' ? i.hours : i.k === 'goods' ? i.n * worthOf(w, x, i.s).v : 1); }, 0);
/** Everybody who sees it learns from it, and those at home hear of it. */
function seen(w: World, p: Person, q: Person, gives: Item[], gets: Item[]): void {
  const eyes = audience(w, p, q), at = w.at(p), h = dateOf(w.now, w.store.meta.calendar).hour; for (const [l, other] of [[gives, gets], [gets, gives]] as const) for (const i of l) if (i.k === 'goods') {
    const each = (x: Person, k: number): void => learn(w, x, i.s, reckoned(w, x, other) / Math.max(1, i.n) / l.length, k); for (const x of [p, q]) if (!x.visitor) each(x, 1); for (const x of eyes) each(x, 1); const told = new Set([p.id, q.id, ...eyes.map((x) => x.id)]); for (const x of [...household(w, p), ...household(w, q)]) if (!told.has(x.id) && x.island === p.island && w.age(x) >= 8) { told.add(x.id); each(x, 0.3); }
  }
  for (const x of [p, q, ...eyes]) { const m = (x.market ??= { by: {} }), s = ((m.spot ??= {})[p.island] ??= { x: at[0], z: at[2], h, n: 0 }), k = 1 / Math.min(12, s.n + 1); s.x += (at[0] - s.x) * k; s.z += (at[2] - s.z) * k; s.h += (h - s.h) * k; s.n = Math.min(40, s.n + 1); }
}
/** Who dealt well with whom. */
const fairness = (w: World, p: Person, q: Person, by: number): void => { const m = (p.market ??= { by: {} }), f = (m.fair ??= {}); f[q.id] = Math.round(clamp((f[q.id] ?? 0) * 0.9 + by, -1, 1) * 100) / 100; const l = Object.entries(f); if (l.length > 24) for (const [k] of l.sort((a, b) => Math.abs(a[1]) - Math.abs(b[1])).slice(0, 6)) delete f[k]; w.touch(p); };

/** What somebody could give for something, the cheapest for them first, as far as the other one would have it. need is what the other wants to see for it, in hours, most what it is worth to the one who asks. */
export function terms(w: World, p: Person, q: Person, need: number, most: number, o: { promise?: boolean; only?: (s: string) => boolean } = {}): { item: Item; idle: boolean } | { no: string[] } {
  // How the difference is split: by who is closer with things, and by how they stand with each other.
  const k = clamp(0.5 + 0.22 * (greed(q) - greed(p)) - 0.2 * tieOf(q, p).warmth + 0.15 * (chance(p.id, q.id, w.now, 'haggle') - 0.5), 0.1, 0.9), no: string[] = []; let best: { item: Item; idle: boolean; cost: number } | undefined; const add = (item: Item, idle: boolean): void => { const cost = loss(w, p, item); if (cost <= most && gain(w, q, p, item) >= need && (!best || cost < best.cost)) best = { item, idle, cost }; };
  for (const s of sortsOf(p)) {
    if (o.only && !o.only(s)) continue; const n = has(p, s), g = goodsOf(w, s), first = worthOf(w, q, s), one = first.v; if (one <= 0.001) { no.push(s); continue; } let least = need / one; least = need / Math.max(0.001, worthOf(w, q, s, has(q, s) + least / 2).v); if (worthOf(w, q, s, has(q, s) + least).v < 0.25 * one) { no.push(s); continue; }
    const price = Math.max(0.001, worthOf(w, p, s, Math.max(0, n - least / 2)).v), top = Math.min(n, most / price, 2.2 * least); if (least > top + 1e-6) { if (least > n * 0.3 && least <= n) no.push(s); continue; } const m = Math.min(Math.floor(n), Math.max(1, g.splits < 0.5 ? Math.ceil(least) : Math.round(least + (top - least) * k))); if (m >= 1) add({ k: 'goods', s, n: m }, first.idle);
  }
  if (!o.only) {
    const spare = house(w, p).food - house(w, p).l.length * 3; if (spare > 1) { const a = foodHour(w, q), least = need / Math.max(0.05, foodHour(w, q, need / a / 2)), top = Math.min(spare, most / foodHour(w, p, -least / 2)); if (least <= top) add({ k: 'food', n: Math.max(1, Math.round(least + (top - least) * k * 0.6)) }, false); }
    for (const t of stores(w).sale.get(p.home ?? p.id) ?? []) if (!t.gone && !t.held && short(w, p, t.model) <= -1) add({ k: 'ware', t: t.id }, false);
    for (const r of p.market?.kept ?? []) { const k = w.person(r.with), one = k?.alive ? worthOf(w, q, r.s).v * faith(w, q, k) : 0, n = one > 0.001 ? Math.ceil(need / one) : Infinity; if (n <= r.n) add({ k: 'note', with: r.with, s: r.s, n }, true); }
    for (const b of sworn(w, p.id, 'debt')) if (b.under !== q.id) add({ k: 'claim', b: b.id }, true);
    if (!p.visitor && w.age(p) >= 14 && w.age(p) < 68 && owesWork(p) < 8) { const v = hands(w, q) * faith(w, q, p), least = Math.ceil(2 * need / Math.max(0.05, v)) / 2, top = Math.min(12, most / 0.75); if (least <= top) { const h = Math.max(0.5, Math.round(2 * (least + (top - least) * k * 0.5)) / 2); add({ k: 'act', what: `${h === 0.5 ? 'half an hour' : h === 1 ? 'an hour' : h + ' hours'} of help`, hours: h, need: 0, later: true }, false); } }
    if (!best && o.promise && !p.visitor && faith(w, q, p) > 0.4 && w.age(p) >= 16) { const n = Math.ceil(need / Math.max(0.05, foodHour(w, q) * faith(w, q, p)) * (1 + 0.15 * Math.max(0, greed(q)))); if (n <= 24) add({ k: 'owe', n }, false); }
  }
  return best ? { item: best.item, idle: best.idle } : { no };
}

/** The two are agreed. Returns the number of the event, or nothing when something was no longer there. */
export function strike(w: World, p: Person, q: Person, gives: Item[], gets: Item[], idle = false, quiet = false): number | undefined {
  for (const i of gives) if (loss(w, p, i) === Infinity) return undefined; for (const i of gets) if (loss(w, q, i) === Infinity) return undefined;
  // A wrong piece is found out in the hand of whoever takes it, or not at all.
  for (const [a, b, l] of [[p, q, gives], [q, p, gets]] as const) for (const i of l) if (i.k === 'goods' && detect(w, a, b, i.s)) return undefined;
  const text = `${p.name} gave ${q.name} ${names(w, gives)} for ${names(w, gets)}`, own_ = names(w, gives), back = names(w, gets); seen(w, p, q, gives, gets);
  if (![...gives.map((i) => pass(w, p, q, i)), ...gets.map((i) => pass(w, q, p, i))].some(Boolean)) return undefined;
  const y = yearOf(w, p.island), m = placeMeta(w, p.island); y.deals++; const count = (l: Item[], other: Item[], from: Person, to: Person, taken: boolean): void => { for (const i of l) { const s = i.k === 'goods' ? face(w, i.s) : i.k === 'food' ? 'food' : i.k === 'claim' ? 'debt' : i.k === 'note' ? 'note' : i.k === 'owe' ? 'promise' : undefined; if (!s) continue; const o = (y.of[s] ??= { n: 0, idle: 0 }), r = (m.roll[s] ??= { n: 0, idle: 0, t: w.now }), f = Math.pow(2, -(w.now - r.t) / (6 * DAY)); o.n++; r.n = r.n * f + 1; r.idle *= f; r.t = w.now; if (taken) { o.idle++; r.idle++; if (!m.first.some((x) => x.sort === s)) m.first.push({ sort: s, t: w.now, by: to.id, from: from.id, for: names(w, other) }); }
    if (i.k !== 'goods' || other.length !== 1) continue; const x = other[0]!, t = x.k === 'ware' ? w.thing(x.t) : undefined, at = x.k === 'food' ? (y.loaf[s] ??= [0, 0]) : t ? (y.work[s] ??= [0, 0]) : x.k === 'act' ? (y.work[s] ??= [0, 0]) : undefined; if (at) { at[0] += i.n; at[1] += x.k === 'food' ? x.n : t ? hoursIn(t.model) : (x as { hours: number }).hours; } } };
  count(gives, gets, p, q, idle); count(gets, gives, q, p, false);
  for (const [a, b] of [[p, q], [q, p]] as const) if (!a.visitor) { fairness(w, a, b, 0.08); feel(w, a, b, 0.02, 0.02); } practise(w, p, 'dealing', 0.3); practise(w, q, 'dealing', 0.3);
  const seq = w.happen({ kind: 'trade.made', filter: 'people', text, people: [p.id, q.id], pos: w.at(p), things: [...gives, ...gets].flatMap((i) => (i.k === 'ware' ? [i.t] : [])) }, { sight: 14, tell: (x) => (quiet || x.id === p.id || x.id === q.id ? null : `${cap(w.nameFor(x, p))} gives ${w.nameFor(x, q)} ${own_} for ${back}.`), salience: 0.2, cues: ['bargain'] });
  const pieces = [...gives, ...gets].find((i) => i.k === 'goods') as Extract<Item, { k: 'goods' }> | undefined; if (pieces) { const g = goodsOf(w, face(w, pieces.s)); w.effect({ kind: 'pieces', pos: w.at(p), from: gives.includes(pieces) ? p.id : q.id, to: gives.includes(pieces) ? q.id : p.id, tint: g.tint, n: pieces.n, metal: ['copper', 'iron', 'bronze'].includes(g.material) }); }
  return seq;
}
/** Nothing came of it. What was held out and not wanted is seen by those who stand there. */
export function refused(w: World, p: Person, q: Person, no: string[], what: string): void { yearOf(w, p.island).refused++; const s = no.sort((a, b) => has(p, b) * worthOf(w, p, b).v - has(p, a) * worthOf(w, p, a).v)[0]; if (s) for (const x of [p, ...audience(w, p, q)]) if (!x.visitor) learn(w, x, s, undefined, x === p ? 1 : 0.6); w.store.emit({ kind: 'trade.failed', filter: 'people', text: `${p.name} and ${q.name} came to no bargain over ${what}`, people: [p.id, q.id], pos: w.at(p) }); }

// ------------------------------------------------------------ looking for what one lacks
interface Wish { q: Id; item: Item; most: number; score: number }
const wishes = new WeakMap<Person, { t: number; x: Wish | undefined }>();
const open = (w: World, p: Person, q: Person): boolean => q.id !== p.id && (!q.visitor || w.speed <= 1) && q.alive && !q.being && q.island === p.island && w.age(q) >= 13 && w.conscious(q) && !q.asleep && !together(p, q) && !tooFar(w, q);
const tooFar = (w: World, q: Person): boolean => tripOf(q)?.stage === 'out' || w.swimming(q);
/** What somebody would most like to have of all that others can spare, and from whom. Worked out anew every few hours. */
function seek(w: World, p: Person): Wish | undefined {
  const c = wishes.get(p); if (c && w.now >= c.t && w.now - c.t < 3 * HOUR) return c.x; const s = stores(w), all = w.humans().filter((q) => open(w, p, q) && !q.visitor), at = w.at(p); const found: (Wish & { sure: boolean })[] = [];
  const tired = p.routine?.last, kind = (q: Person): number => (tired?.['?no ' + q.id] ?? 0) > w.now ? 0 : clamp(1 + 0.4 * tieOf(p, q).warmth + 0.4 * (p.market?.fair?.[q.id] ?? 0) - dist2(at, w.at(q)) / 260, 0.1, 2), put_ = (q: Person, item: Item, most: number, cost: number): void => { const score = (most - cost) * kind(q); if (most > cost * 1.05 && score > 0.15) { const t = p.ties?.[q.id]; found.push({ q: q.id, item, most, score, sure: !!t && t.warmth + t.closeness > 0.25 }); } };
  const lacks = new Set<ThingModel>(); for (const m of kinds()) if (short(w, p, m) > 0.3) lacks.add(m); const homes = new Map<Id, Person>(); for (const q of all) if (!homes.has(q.home ?? q.id)) homes.set(q.home ?? q.id, q);
  for (const [h, q] of homes) { for (const t of s.sale.get(h) ?? []) { if (t.gone || t.held || !lacks.has(t.model)) continue; const o = w.person(t.owner), from = o && open(w, p, o) ? o : q; put_(from, { k: 'ware', t: t.id }, wareGain(w, p, t), wareLoss(w, from, t)); }
    const own_ = house(w, p), heads = own_.l.length, mine = own_.food / heads, his = house(w, q), theirs = his.food / Math.max(1, his.l.length); if (mine < 7 && theirs > mine + 3) { const n = Math.min(12, Math.ceil((8 - mine) * Math.min(2, heads))); put_(q, { k: 'food', n }, n * foodHour(w, p, n / 2), n * foodHour(w, q, -n / 2)); } }
  // Hands for one's own ground, from somebody who has time.
  { const v = hands(w, p); if (v > 0.6) for (const q of all) if (w.age(q) >= 14 && w.age(q) < 68 && owesWork(q) < 4 && acres(w, q) < acres(w, p)) put_(q, { k: 'act', what: '4 hours of help', hours: 4, need: 0, later: true }, 4 * v * faith(w, p, q), 3 * (1 + owesWork(q) / 8)); }
  for (const q of all) for (const k of sortsOf(q)) { const n = Math.min(k === 'fur' ? 1 : 8, Math.floor(has(q, k) / 2)); if (n < 1) continue; put_(q, { k: 'goods', s: k, n }, n * worthOf(w, p, k, has(p, k) + n / 2).v, n * worthOf(w, q, k, has(q, k) - n / 2).v); }
  if (w.speed <= 1) for (const q of w.guests()) if (q.alive && q.island === p.island && dist2(at, w.at(q)) < 30) for (const k of sortsOf(q)) { const n = Math.min(8, Math.ceil(has(q, k) / 2)), v = n * worthOf(w, p, k, has(p, k) + n / 2).v; put_(q, { k: 'goods', s: k, n }, v, 0.5 * v); }
  // Whoever knows somebody well knows whether they have anything that one would take, and does not ask in vain.
  let out: Wish | undefined; for (const x of found.sort((a, b) => b.score - a.score).slice(0, 6)) { const q = w.person(x.q)!; if (x.sure && !q.visitor) { const need = loss(w, q, x.item) * (1 + 0.12 * greed(q)); if (need === Infinity || 'no' in terms(w, p, q, need, x.most, { promise: true })) continue; } out = { q: x.q, item: x.item, most: x.most, score: x.score }; break; }
  wishes.set(p, { t: w.now, x: out }); return out;
}
/** Why nothing came of it, counted since the start of the program, for trials only. */
/** Two people put their heads together. True when they came to terms. */
export function bargain(w: World, p: Person, q: Person, item: Item, most: number): boolean {
  const need = Math.max(loss(w, q, item) * (1 + 0.12 * greed(q) - 0.1 * Math.max(0, tieOf(q, p).warmth)), 0.05); if (need === Infinity) return false; const t = terms(w, p, q, need, most, { promise: true }); if ('no' in t) { if (p.routine) p.routine.last['?no ' + q.id] = w.now + 1.5 * DAY; refused(w, p, q, t.no, name(w, item)); if (need > most) fairness(w, p, q, -0.04); return false; } return strike(w, p, q, [t.item], [item], t.idle) !== undefined;
}
/** Somebody did something for another and asks for something in return, or does not. The other pays as they can, promises, or only gives thanks. */
export function asks(w: World, p: Person, q: Person, what: string, hours: number, need: number): boolean {
  if (!MONEY.on || w.speed <= 1 && (p.visitor || q.visitor) || together(p, q) || !p.alive || !q.alive || p.being || q.being || w.age(q) < 13 || w.age(p) < 13) return false; const last = p.routine?.last; if (!last || (last['?asked ' + q.id] ?? 0) > w.now - DAY / 2) return false; last['?asked ' + q.id] = w.now;
  if (greed(p) + 0.35 - 0.8 * Math.max(0, tieOf(p, q).warmth) - 0.5 * way(p, 'share') + 0.4 * (chance(p.id, q.id, w.now, 'asks') - 0.5) < 0.2) return false; const t = terms(w, q, p, hours * 0.8, need, { promise: hours > 1 }); if ('no' in t) return false; return strike(w, q, p, [t.item], [{ k: 'act', what, hours, need }], t.idle) !== undefined;
}

// ------------------------------------------------------------ paying what is owed in something else than food
/** A portion that is owed counts for as much as it is worth to the one who gets it. */
TENDER.can = (w, p, o) => MONEY.on && sortsOf(p).some((s) => { const g = worthOf(w, o, s).v; return g > 0.02 && has(p, s) * g > 1.2 * foodHour(w, o); });
TENDER.pay = (w, p, o, n, first) => {
  if (!MONEY.on || n < 0.5 || p.id === o.id || !p.purse) return 0; const each = foodHour(w, o), mine = foodHour(w, p); let left = n;
  for (const s of sortsOf(p).map((k) => ({ k, r: worthOf(w, o, k).v / Math.max(0.01, worthOf(w, p, k).v) })).sort((a, b) => b.r - a.r)) {
    if (left < 0.5) break; const g = worthOf(w, o, s.k); if (g.v < 0.02 || goodsOf(w, s.k).splits < 0.5 && g.v > left * each) continue; const per = each / g.v, k = Math.min(Math.floor(has(p, s.k)), Math.ceil(left * per)); if (k < 1 || first && k * worthOf(w, p, s.k).v > 1.15 * Math.min(left, k / per) * mine) continue; if (detect(w, p, o, s.k)) continue;
    const done = Math.min(left, k / per); seen(w, p, o, [{ k: 'goods', s: s.k, n: k }], [{ k: 'food', n: done }]); put(w, p, s.k, -k); put(w, o, s.k, k); left -= done; const y = yearOf(w, p.island), f = face(w, s.k), r = (y.of[f] ??= { n: 0, idle: 0 }); r.n++; if (g.idle) r.idle++;
    w.store.emit({ kind: 'debt.paid', filter: 'people', text: `${p.name} gave ${o.name} ${some(w, s.k, k)} for ${Math.round(done * 10) / 10} portions that were owed`, people: [p.id, o.id], pos: w.at(p) });
    for (const b of bondsOf(w, p)) if (b.under === p.id && b.over === o.id && (b.owed || b.rent)) { b.of = f; w.store.touch('bond', b.id); }
  }
  return n - left;
};
TENDER.pocket = (w, p, t) => { if (!MONEY.on) return false; const c = countable(t); if (!c) return false; put(w, p, c.s, c.n); w.destroy(t, 'counted into a purse'); return true; };
/** Whoever makes something keeps it, or leaves it for everybody, as they and their village are. */
TENDER.made = (w, p, t) => { if (!MONEY.on || p.visitor || p.being || t.owner || !isWare(t) || greed(p) - 0.6 * custom(w, p.island).share < -0.1) return; t.owner = p.id; w.touchThing(t); };
/** People see which houses go without a thing. One is made for them when they could give something for it and nobody has one to spare. */
const lacking = new WeakMap<World, { t: number; of: Map<string, number> }>();
TENDER.asked = (w, p, m) => {
  if (!MONEY.on || greed(p) - 0.6 * custom(w, p.island).share < -0.1 || (stores(w).sale.get(p.home ?? p.id) ?? []).filter((t) => t.model === m).length > 2) return false;
  let c = lacking.get(w); if (!c || w.now < c.t || w.now - c.t > 4 * HOUR) lacking.set(w, (c = { t: w.now, of: new Map() })); const k = p.island + m; let n = c.of.get(k);
  if (n === undefined) { n = 0; const seen_ = new Set<Id>(), h = hoursIn(m); for (const q of w.humans()) { const at = q.home ?? q.id; if (q.island !== p.island || q.visitor || w.age(q) < 16 || seen_.has(at)) continue; seen_.add(at); const s = short(w, q, m); if (s > 0.3 && (purseWorth(w, q) > h || house(w, q).food > house(w, q).l.length * 5)) n++; else if (s <= -1 && stores(w).sale.get(at)?.some((t) => t.model === m)) n--; } c.of.set(k, n); }
  return n > 0;
};
/** What goes home for more than it is taken for here, or the other way about. */
TENDER.away = (w, p) => { if (!MONEY.on || !p.market || greed(p) < -0.1 && !is(p, 'curious', 'restless')) return false; const here = p.island; for (const site in p.market.by) { if (site === here) continue; for (const s in p.market.by[site]) { const a = belief(w, p, s, site), b = belief(w, p, s, here), n = has(p, s); if (!a || a.y < 1.5) continue; const at = b?.v ?? nearby(w, here)[s] ?? Infinity; if (n > 6 && a.v > 1.7 * Math.min(at, worthOf(w, p, s).v + 0.01)) return true; } } return false; };

// ------------------------------------------------------------ how it shows in a day
type Ctx = Parameters<Occupation['pull']>[2];
const day = (c: Ctx): boolean => c.h > 7 && c.h < 19.5 && c.light > 0.2;
const gathers = (w: World, p: Person): { s: string; cost: number; r: number } | undefined => { const l = nearby(w, p.island); let out: { s: string; cost: number; r: number } | undefined; for (const s in l) { const cost = l[s]! * knack(p, s), r = Math.max(worthOf(w, p, s).v, use(w, p, s, has(p, s), true)) / cost; if (r > (out?.r ?? 1.1)) out = { s, cost, r }; } return out; };
const AS: Record<string, string> = { shell: 'looking for shells', salt: 'getting salt', bead: 'making beads', ring: 'making copper rings', fur: 'setting snares', silver: 'washing silver out of the gravel', old: 'digging among old walls' };
const HABITS: Occupation[] = [
  { name: 'dealing', means: 'offer somebody something of yours for something you lack', as: 'talking over a bargain', minutes: 30, listed: true,
    pull(w, p, c) { if (c.age < 13 || !day(c) || w.now - (p.routine?.last['dealing'] ?? -1e12) < 2.5 * HOUR) return 0; const x = seek(w, p); if (!x) return 0; const m = p.market?.spot?.[p.island], hour = m && m.n > 5 && Math.abs(c.h - m.h) < 1.5 ? 1 + m.n / 20 : 1; return clamp(0.25 + 0.3 * x.score, 0, 2) * hour * (0.8 + 0.4 * chance(p.id, c.day, 'deals')); },
    lay(w, p, c, r) {
      const d = (r.data ??= {}); if (d.got) { const t = w.thing(d.got as Id); d.got = undefined; return t && !t.held && t.owner === p.id && t.mass < 14 && dist2(w.posOfThing(t), w.at(p)) < 120 ? [go(id(t.id)), { verb: 'take', target: id(t.id) }] : null; }
      const load = w.held(p).find((t) => isWare(t) && t.owner === p.id && t.id === d.ware); if (load) { d.ware = undefined; return bringHome(w, p, load); } if (d.done) return null;
      const x = (d.x ??= seek(w, p)) as Wish | undefined, q = w.person(x?.q); if (!x || !q || !open(w, p, q)) return null; if (ponder(w, p, r, `${cap(w.nameFor(p, q))} has ${name(w, x.item)}, and you could use that.`)) return null;
      // Where people are used to meeting for this, one looks there first.
      const m = p.market?.spot?.[p.island]; if (m && m.n > 5 && !d.met && Math.abs(c.h - m.h) < 1.5 && dist2(w.at(p), [m.x, 0, m.z]) > 10) { d.met = 1; return [go(spot_(m.x, m.z)), wait(w, p, 2, 5, 'look_around', 'looking who is there')]; }
      if (!near(w, p, w.at(q), 2.6)) { if ((d.way = ((d.way as number | undefined) ?? 0) + 1) as number > 3) return null; return [go(id(q.id))]; } d.done = 1; wishes.delete(p); if (q.visitor) { const t = terms(w, p, q, 0.55 * x.most, x.most); return 'no' in t || t.item.k === 'claim' ? null : [{ verb: 'propose', target: id(q.id), manner: 'trade', text: `${names(w, [t.item])} for ${names(w, [x.item])}` }]; } const ok = bargain(w, p, q, x.item, x.most); if (ok && x.item.k === 'ware') { d.got = x.item.t; d.ware = x.item.t; }
      return [wait(w, p, 1.5, 4, ok ? 'talk' : 'shake_head', 'talking over a bargain', { with: q.id })];
    } },
  { name: 'helping as agreed', means: 'do the work for somebody that you gave your word for', as: 'working for somebody, as agreed', minutes: 90, listed: true,
    pull: (w, p, c) => { const d = p.market?.due?.[0], q = w.person(d?.to); return d && q?.alive && q.island === p.island && day(c) && c.age >= 13 ? 1.5 + 0.8 * way(p, 'order') + (w.now - d.t > DAY ? 0.8 : 0) - (is(p, 'forgetful') ? 0.5 : 0) : 0; },
    lay(w, p, _c, r) {
      const d = (r.data ??= {}), x = p.market?.due?.[0], q = w.person(x?.to); if (!x || !q?.alive) return null; const land = heldBy(w, q, 'land'), h = land[Math.floor(chance(p.id, x.t) * land.length)], at = h ? middle(w, h) : w.store.t.structure.get(q.home ?? '')?.pos ?? w.at(q);
      if (d.at !== undefined) { const done = Math.min(x.h, (w.now - (d.at as number)) / HOUR); d.at = undefined; if (done < 0.2) return null; x.h -= done; if (h) for (const l of w.store.plots.about(at[0], at[2], 14, (y) => plotAt(y.x, y.z) === h.id && !y.ripe)) { l.soil = w.now; w.store.touch('plant', l.id); } else q.body.energy = clamp(q.body.energy + 5 * done, 0, 100); w.touch(q); practise(w, p, 'growing', 0.5 * done); if (x.h < 0.3) { p.market!.due = p.market!.due!.slice(1); fairness(w, q, p, 0.12); feel(w, q, p, 0.03, 0.03); w.store.emit({ kind: 'work.given', filter: 'people', text: `${p.name} did for ${q.name} the work they had promised`, people: [p.id, q.id], pos: w.at(p) }); } w.touch(p); return null; }
      if (!near(w, p, at, h ? 9 : 5)) { if (d.went) return null; d.went = 1; return [go(h ? spot_(at[0], at[2]) : id(q.id))]; } d.at = w.now; return [wait(w, p, Math.min(100, 60 * x.h), Math.min(110, 60 * x.h + 5), h ? 'dig' : 'sweep', 'working for somebody, as agreed')]; } },
  { name: 'finding small things', means: 'look for shells, salt, copper, furs or whatever else the land here has that you would like to have', as: 'looking for something small', minutes: 100, listed: true,
    pull(w, p, c) { if (c.age < 8 || !day(c) || c.rain > 0.4 || w.now - (p.routine?.last['finding small things'] ?? -1e12) < DAY / 2) return 0; const x = gathers(w, p); return x ? clamp(0.16 * (x.r - 1), 0, 0.8) * (0.7 + 0.6 * chance(p.id, c.day, 'finds')) : 0; },
    lay(w, p, _c, r) {
      const d = (r.data ??= {}); if (d.t !== undefined) { const h = (w.now - (d.t as number)) / HOUR, s = d.s as string, n = Math.round((h / (d.cost as number)) * (0.6 + 0.8 * chance(p.id, w.now, 'found'))); d.t = undefined; if (n < 1) return null; put(w, p, s, n); w.store.emit({ kind: 'goods.found', filter: 'work', text: `${p.name} came home with ${some(w, s, n)}`, people: [p.id], pos: w.at(p) }); return null; }
      if (d.went) return null; const x = gathers(w, p); if (!x) return null; d.went = 1; d.s = x.s; d.cost = x.cost; const a = chance(p.island, x.s, 'where') * 6.283 + 0.6 * (chance(p.id, w.now, 'side') - 0.5), at = w.store.meta.sites.find((s) => s.id === p.island)!, to = w.space.stand(at.x + Math.cos(a) * 70, at.z + Math.sin(a) * 70, 12); d.t = w.now; return [...(to ? [go(spot_(to[0], to[1]))] : []), wait(w, p, 60, 110, x.s === 'fur' || x.s === 'shell' ? 'harvest' : 'dig', AS[x.s] ?? 'looking for something small')];
    } },
];
const go = (target: string): Habit => ({ verb: 'go', target });
export const arrangeMoney = (): Occupation[] => (MONEY.on ? [...HABITS, ...MINTING] : []);

// ------------------------------------------------------------ what happens around it
/** Something given for nothing, or for what cannot be handed back: a song, need, faith. Returns what was given. */
function gives(w: World, p: Person, q: Person, hours: number, why: string, kind: string): boolean { const s = sortsOf(p).filter((k) => worthOf(w, q, k).v > 0.01).sort((a, b) => worthOf(w, p, a).v - worthOf(w, p, b).v)[0]; if (!s) return false; const n = Math.min(Math.floor(has(p, s) * 0.2), Math.max(1, Math.round(hours / Math.max(0.02, worthOf(w, p, s).v)))); if (n < 1 || detect(w, p, q, s)) return false; put(w, p, s, -n); put(w, q, s, n); for (const x of [p, q, ...audience(w, p, q)]) if (!x.visitor) learn(w, x, s, belief(w, x, s)?.v ?? hours / n, 0.4); feel(w, q, p, 0.02, 0.02); w.happen({ kind, filter: 'people', text: `${p.name} gave ${q.name} ${some(w, s, n)} ${why}`, people: [p.id, q.id], pos: w.at(p) }, { sight: 10, salience: 0.2 }); return true; }
/** Whoever holds the bridge, the gate or the wall of a place may ask a stranger for something. */
function toll(w: World, p: Person): void { const h = [...w.store.t.holding.values()].find((x) => x.what === 'work' && x.owner && x.island === p.island && ['bridge', 'gatehouse', 'rampart'].includes(w.store.t.structure.get(x.id)?.kind ?? '')), q = w.person(h?.owner); if (q?.alive && q.island === p.island) asks(w, q, p, 'letting them pass', 0.4, 1.4); }
/** What people do with what they have besides exchanging it: they leave it with somebody, fetch it back, help whoever has nothing, and give to those who pray for them. */
function besides(w: World, p: Person): void {
  const day_ = Math.floor(w.now / DAY), m = p.market; for (const r of [...(m?.kept ?? [])]) { const k = w.person(r.with); if (!k?.alive) { keeps(w, p, r.with, r.s, -r.n); continue; } if (r.asked && w.now - r.asked < w.store.meta.calendar.daysPerYear * DAY || k.island !== p.island || has(p, r.s) * worthOf(w, p, r.s).v > 2 && faith(w, p, k) > 0.55) continue; const n = Math.min(r.n, faith(w, p, k) > 0.55 ? 10 : Infinity), got = Math.min(Math.floor(has(k, r.s)), Math.ceil(n)); if (got > 0) { put(w, k, r.s, -got); put(w, p, r.s, got); keeps(w, p, k.id, r.s, -got); } if (got < Math.floor(n)) { r.asked = w.now; fairness(w, p, k, -0.5); hold(w, p, k, 'promise', 0.35, 'could not give back what {y} had left with them', 0); w.happen({ kind: 'keeping.failed', filter: 'people', text: `${k.name} could not give back what ${p.name} had left with them`, people: [k.id, p.id], pos: w.at(k) }, { sight: 14, salience: 0.5, tell: (x) => (x.id === k.id ? null : `${cap(w.nameFor(x, k))} cannot give back what others left there.`) }); for (const x of audience(w, k, p)) if (!x.visitor) fairness(w, x, k, -0.3); } }
  if (w.age(p) < 16) return; const s = sortsOf(p).filter((k) => !coinOf(w, k)?.as).sort((a, b) => has(p, b) * worthOf(w, p, b).v - has(p, a) * worthOf(w, p, a).v)[0]; if (!s) return; const rich = has(p, s) * worthOf(w, p, s).v;
  // Some help themselves to what a sleeper has put by. Who it was is known only if somebody saw it.
  if (loose(p) && chance(p.id, day_, 'purse') < (p.body.food < 30 ? 0.05 : 0.012)) {
    const l = w.humans().filter((x) => x.island === p.island && !x.visitor && w.age(x) >= 16 && !together(p, x) && !p.parents.includes(x.id) && !x.parents.includes(p.id) && sortsOf(x).some((k) => has(x, k) * worthOf(w, p, k).v > 2)), q = l[Math.floor(chance(p.id, day_, 'whose') * l.length)];
    if (q) { const k = sortsOf(q).sort((a, b) => has(q, b) * worthOf(w, p, b).v - has(q, a) * worthOf(w, p, a).v)[0]!, n = Math.max(1, Math.floor(has(q, k) / 2)), what = some(w, k, n); put(w, q, k, -n); put(w, p, k, n);
      if (chance(p.id, q.id, day_, 'seen') < 0.45) { const g = hold(w, q, p, 'taken', 0.45, 'took ' + what + ' of {rs}', 0), seq = w.store.emit({ kind: 'wrong.taken', filter: 'people', text: `${p.name} took ${what} that belonged to ${q.name}`, people: [p.id, q.id], pos: w.at(q) }); if (g) g.seq = seq; w.remember(q, `${cap(w.nameFor(q, p))} took ${what} of mine.`, { salience: 0.7, cues: [w.nameFor(q, p)] }); }
      else { w.store.emit({ kind: 'purse.missed', filter: 'people', text: `${q.name} woke and ${what} were gone`, people: [q.id], pos: w.at(q) }); w.remember(q, `I woke and ${what} of mine were gone. Nobody saw who took them.`, { salience: 0.6, cues: ['theft'] }); } } }
  if (rich > 12 && trusted(w, p, s) > 0.35 && chance(p.id, day_, 'keeps') < 0.06) { const k = w.humans().filter((q) => q.island === p.island && !q.visitor && w.age(q) >= 25 && !together(p, q) && way(q, 'order') > 0.1 && faith(w, p, q) > 0.88).sort((a, b) => faith(w, p, b) - faith(w, p, a))[0], n = Math.floor(has(p, s) * 0.6); if (k && n >= 5) { put(w, p, s, -n); put(w, k, s, n); keeps(w, p, k.id, s, n); w.store.emit({ kind: 'keeping.begun', filter: 'people', text: `${p.name} left ${some(w, s, n)} with ${k.name} to keep`, people: [p.id, k.id], pos: w.at(p) }); } }
  if (rich > 3 && way(p, 'share') > 0 && chance(p.id, day_, 'alms') < 0.12 * (1 + way(p, 'share'))) { const q = w.humans().find((x) => x.island === p.island && !x.visitor && !together(p, x) && w.age(x) >= 13 && x.body.food < 38 && house(w, x).food < house(w, x).l.length); if (q) gives(w, p, q, 1, 'because they had nothing', 'gift.alms'); }
  if (rich > 2 && way(p, 'faith') > 0.2 && chance(p.id, day_, 'tithe') < 0.05 * (1 + way(p, 'faith'))) { const q = w.humans().find((x) => x.trade === 'priest' && x.island === p.island && x.id !== p.id && !together(p, x)); if (q) gives(w, p, q, 0.1 * rich, 'for the prayers', 'gift.tithe'); }
}
/** Told of every event. Help, teaching, a bed and a wedding are where people first give something in return. */
export function dealt(w: World, e: EventRecord): void {
  if (!MONEY.on) return; if (e.kind === 'offer.made' && w.speed <= 1) { for (const o of w.store.t.offer.values()) if (o.state === 'open' && o.data.deal === 'trade' && o.data.gives && o.from === e.people[0] && o.to === e.people[1] && w.now - o.t < MINUTE && !w.person(o.to)?.visitor) w.store.after(w.person(o.from)?.visitor ? 20_000 : 35_000, 'offer_habit', { offer: o.id }); return; } if (e.kind === 'person.died') { const d = w.person(e.people[0]); if (d) leave(w, d); return; } if (w.speed <= 1) return; const p = w.person(e.people[0]), q = w.person(e.people[1]);
  // Some of those who hear somebody sing or play leave something for it.
  if (e.kind === 'song.begun' && p && !p.being) { let n = 0; for (const x of audience(w, p, p)) if (n < 3 && w.age(x) >= 13 && !together(x, p) && has(x, sortsOf(x)[0] ?? '') > 0 && chance(x.id, p.id, Math.floor(w.now / HOUR), 'song') < 0.1 * (1 - greed(x)) * (1 + tieOf(x, p).warmth) && gives(w, x, p, 0.3, 'for a song', 'gift.song')) n++; return; }
  if (!p || !q || p.shade || q.shade) return;
  if (e.kind === 'song.begun') return; if (e.kind === 'care.given') asks(w, p, q, 'tending to them', 0.8, 2.5 * (1.4 - q.body.vitality / 100)); else if (e.kind === 'skill.taught') asks(w, p, q, 'teaching them', 1.2, 2.2);
  else if (e.kind === 'offer.agreed' && /: household$/.test(e.text.replace(/ out of .*$/, ''))) { const s = sortsOf(q).sort((a, b) => has(q, b) * worthOf(w, q, b).v - has(q, a) * worthOf(w, q, a).v)[0], n = s ? Math.floor(has(q, s) * 0.3) : 0; if (s && n >= 1 && worthOf(w, p, s).v > 0) { put(w, q, s, -n); put(w, p, s, n); w.happen({ kind: 'gift.bridal', filter: 'people', text: `${q.name} gave ${p.name} ${some(w, s, n)} when they moved in together`, people: [q.id, p.id], pos: w.at(p) }, { sight: 14, salience: 0.4 }); } }}
/** What somebody had on them goes to those of their house, or lies where they fell. */
export function leave(w: World, p: Person): void {
  if (!MONEY.on || !p.purse && !p.market?.kept?.length) { return; } const heirs = [...w.humans()].filter((q) => q.id !== p.id && q.alive && !q.visitor && (p.partners.includes(q.id) || q.parents.includes(p.id))), l = sortsOf(p), kept = p.market?.kept; if (kept?.length) { if (heirs[0]) for (const r of kept) keeps(w, heirs[0], r.with, r.s, r.n); p.market!.kept = undefined; } if (heirs[0]) for (const q of w.humans()) for (const r of [...(q.market?.kept ?? [])]) if (r.with === p.id && q.id !== p.id) { const n = r.n; keeps(w, q, p.id, r.s, -n); if (q.id !== heirs[0].id) keeps(w, q, heirs[0].id, r.s, n); } if (!l.length) return;
  for (const s of l) { const n = has(p, s); if (heirs.length) { const each = Math.floor(n / heirs.length); heirs.forEach((q, i) => put(w, q, s, i ? each : n - each * (heirs.length - 1))); } else heap(w, w.at(p), s, n); } p.purse = undefined; w.touch(p);
  if (heirs[0]) w.store.emit({ kind: 'purse.inherited', filter: 'people', text: `${heirs.map((q) => q.name).join(', ')} got what ${p.name} had put by in small things`, people: [heirs[0].id, p.id], pos: w.at(heirs[0]) });
}
const PARTS = 8;
/** What a day brings each of them. The people are taken in parts over the day, so that nobody has to wait for all of them at once. Without a part everybody has their turn. */
export function moneyOf(w: World, part?: number): void {
  if (!MONEY.on) return; const year = w.store.meta.calendar.daysPerYear;
  for (const p of w.humans()) { if (!p.alive || p.visitor || part !== undefined && hash(p.id) % PARTS !== part) continue; if (p.market) for (const site in p.market.by) for (const s in p.market.by[site]) { const b = p.market.by[site]![s]!; if (w.now - b.t > 6 * year * DAY) delete p.market.by[site]![s]; }
    // A word that was not kept is remembered by the one who waited.
    if (p.market?.due?.length) { const late = p.market.due.filter((x) => w.now - x.t > 5 * DAY || !w.person(x.to)?.alive); if (late.length) { p.market.due = p.market.due.filter((x) => !late.includes(x)); for (const x of late) { const q = w.person(x.to); if (q?.alive) { fairness(w, q, p, -0.4); hold(w, q, p, 'promise', 0.25, 'did not do the work they had promised {y}', 0); } } w.touch(p); } }
    if (w.speed > 1) besides(w, p);
    // Whoever stays under another's roof is asked for something, or not.
    const t = tripOf(p); if (t?.stage === 'guest' && w.speed > 1 && w.now - t.t < DAY) toll(w, p); if (t?.stage === 'guest' && t.lodge && w.speed > 1) { const h = w.humans().filter((q) => q.home === t.lodge && w.age(q) >= 18).sort((a, b) => a.bornT - b.bornT)[0]; if (h && way(h, 'guests') < 0.45) asks(w, h, p, 'a bed for the night', 1, 2.6); } }
}
/** Once a day. */
export function dailyMoney(w: World): void {
  if (!MONEY.on) return; const m = meta(w); wearOff(w); dailyMint(w); const year = w.store.meta.calendar.daysPerYear; for (let i = 0; i < PARTS; i++) w.store.after((i + 0.5) * 2.5 * HOUR, 'money_part', { i });
  // A ruler who takes something else than a part of the harvest has it fetched once a year.
  for (const site in m.dues) { const d = m.dues[site], c = crownOf(w, site), r = ruling(w, c); if (!d) continue; if (!c || !r) { m.dues[site] = undefined; continue; } const seen_ = new Set<Id>(); for (const p of w.humans()) { const h = p.home ?? p.id; if (p.island !== site || w.age(p) < 18 || seen_.has(h) || together(p, r) || (c.stands[p.id] ?? 0) <= 0 || (d.paid[h] ?? -1e12) > w.now - year * DAY) continue; const x = household(w, p).filter((q) => w.age(q) >= 13).sort((a, b) => has(b, d.sort) - has(a, d.sort))[0]; if (!x || has(x, d.sort) < d.n) continue; seen_.add(h); d.paid[h] = w.now; put(w, x, d.sort, -d.n); put(w, r, d.sort, d.n); for (const q of [r, x, ...audience(w, x, r)]) if (!q.visitor) learn(w, q, d.sort, d.v, 1); w.store.emit({ kind: 'dues.paid', filter: 'people', text: `${x.name} gave ${r.name} ${some(w, d.sort, d.n)} as their part of the year`, people: [x.id, r.id], pos: w.at(x) }); } }
  for (const s of w.store.meta.sites) { const x = m.places[s.id]; if (!x) continue; yearOf(w, s.id).owed = Math.round([...w.store.t.bond.values()].reduce((n, b) => n + (!b.end && b.island === s.id && b.owed && b.as === 'debt' ? b.owed : 0), 0)); settle(w, s.id); }
}
/** What a place counts in is nobody's decision. It is written down here when most who could take something would take it without any use for it, and most bargains with counted things go in it, and struck out when that is over. Nobody who lives there is told. */
function settle(w: World, site: Id): void {
  const m = placeMeta(w, site), all = Object.entries(m.roll).filter(([s]) => s !== 'food' && s !== 'promise' && s !== 'debt' && s !== 'note').map(([s, r]) => { const f = Math.pow(2, -(w.now - r.t) / (6 * DAY)); return { s, n: r.n * f, idle: r.idle * f }; }), sum = all.reduce((n, x) => n + x.n, 0), folk = w.humans().filter((p) => p.island === site && !p.visitor && w.age(p) >= 16), top = all.sort((a, b) => b.n - a.n)[0], share = (s: string): number => folk.filter((p) => trusted(w, p, s) > 0.45).length / Math.max(1, folk.length), held = m.counts && all.find((x) => x.s === m.counts!.sort);
  const on = !!top && folk.length >= 6 && top.n > 5 && top.n > 0.5 * sum && share(top.s) > 0.5;
  // Where two kinds go side by side, the older one stays until the other has clearly outrun it.
  if (m.counts && (!held || held.n < 2 || share(held.s) < 0.3 || on && top.s !== held.s && top.n > 1.5 * held.n)) { m.past.push({ ...m.counts, from: m.counts.since, to: w.now } as { sort: string; from: number; to: number }); m.counts = undefined; w.store.emit({ kind: 'money.lost', filter: 'places', text: `People at ${label(w, site)} no longer take ${goodsOf(w, m.past.at(-1)!.sort).many} for whatever they give`, people: [], site }); }
  if (on && !m.counts) { m.counts = { sort: top.s, since: w.now }; w.store.emit({ kind: 'money.found', filter: 'places', text: `Most people at ${label(w, site)} now take ${goodsOf(w, top.s).many} for nearly anything`, people: [], site }); }
}
const label = (w: World, site: Id): string => w.store.meta.sites.find((s) => s.id === site)?.label ?? 'a place';

// ------------------------------------------------------------ in words, for a mind and for whoever visits
const NUM: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, twenty: 20 };
const MODELS: [RegExp, string][] = [[/корзин/i, 'basket'], [/одеял/i, 'blanket'], [/табурет/i, 'stool'], [/мис[ко]/i, 'bowl'], [/кувшин/i, 'jar'], [/горш/i, 'pot'], [/в[её]др/i, 'bucket'], [/фонар/i, 'lantern'], [/нож/i, 'knife'], [/топор/i, 'axe'], [/молот/i, 'hammer'], [/вер[её]в/i, 'rope'], [/ящик/i, 'box'], [/метл|метёл/i, 'broom'], [/мотыг/i, 'hoe'], [/игл/i, 'needle'], [/\bпил[аыу]/i, 'handsaw'], [/кроват/i, 'bed'], [/кук[ло]/i, 'doll'], [/мяч/i, 'ball'], [/флейт|дуд/i, 'flute'], [/ткан/i, 'cloth'], [/лук/i, 'bow'], [/стрел/i, 'arrow'], [/копь/i, 'spear']];
const STEMS: [RegExp, string][] = [[/shell|ракуш/i, 'shell'], [/\bsalt|\bсол[иь]/i, 'salt'], [/bead|бусин/i, 'bead'], [/copper ring|медн\S* кол/i, 'ring'], [/\bfurs?\b|шкур/i, 'fur'], [/old coin|стар\S* монет/i, 'old'], [/bits? of silver|\bsilver$|серебра/i, 'silver']];
/** Reads "12 shells for a bowl" from the side of whoever offers it. */
export function parse(w: World, p: Person, q: Person, text: string): { gives: Item[]; gets: Item[] } | string {
  const [a, b] = text.split(/\s+(?:in exchange for|for|за|в обмен на)\s+/i), side = (o: Person, l: string | undefined): Item[] | string => { const out: Item[] = []; for (const raw of (l ?? '').split(/\s*(?:,|\band\b|\sи\s|\+)\s*/i)) { const s = raw.trim().replace(/[.!?"]+$/, ''); if (!s || /^(?:nothing|ничего)$/i.test(s)) continue; const m = /^(\d+(?:[.,]\d+)?|[a-z]+)\b/i.exec(s), n = m ? Number(m[1]!.replace(',', '.')) || NUM[m[1]!.toLowerCase()] || 1 : 1;
    if (/promise|owe|later|обещ|долг/i.test(s)) { out.push({ k: 'owe', n: clamp(n, 1, 40) }); continue; } if (/portion|\bfood|порци|\bед[аыу]/i.test(s)) { out.push({ k: 'food', n }); continue; }
    const c = sortsOf(o).find((k) => k.startsWith('c:') && (goodsOf(w, k).many.toLowerCase() === s.replace(/^\S+\s+/, '').toLowerCase() || goodsOf(w, k).one.toLowerCase() === s.replace(/^\S+\s+/, '').toLowerCase())) ?? (/coin|piece|монет/i.test(s) && !/old|стар/i.test(s) ? sortsOf(o).find((k) => k.startsWith('c:')) : undefined) ?? STEMS.find(([re]) => re.test(s))?.[1]; if (c) { out.push({ k: 'goods', s: c, n }); continue; }
    const ru = MODELS.find(([re]) => re.test(s))?.[1], word = ru ?? s.replace(/^(?:\d+|an?|the|one|my|your|his|her|their)\s+/i, '').toLowerCase(), t = [...w.held(o), ...(stores(w).sale.get(o.home ?? o.id) ?? [])].find((x) => !x.gone && !x.attached && (x.owner === o.id || x.held?.person === o.id || !!w.person(x.owner) && together(w.person(x.owner)!, o)) && (x.name.toLowerCase().includes(word) || x.model === word)); if (!t) return s; out.push({ k: 'ware', t: t.id }); } return out; };
  const g = side(p, a), t = side(q, b); if (typeof g === 'string') return 'You have no ' + g + '.'; if (typeof t === 'string') return 'They have no ' + t + '.'; return { gives: g, gets: t };
}
/** Whether somebody agrees to what is put to them. */
export function accepts(w: World, q: Person, p: Person, gives: Item[], gets: Item[]): boolean { if (gets.length && !gives.length) return gets.every((i) => i.k !== 'goods' && loss(w, q, i) < 0.6 * (0.5 + tieOf(q, p).warmth)); const cost = gets.reduce((n, i) => n + loss(w, q, i), 0), v = gives.reduce((n, i) => n + gain(w, q, p, i), 0); return v >= cost * (1 + 0.1 * greed(q) - 0.12 * Math.max(0, tieOf(q, p).warmth)); }
/** What people know of their own counting, as facts. */
export function moneyLines(w: World, p: Person): string[] {
  if (!MONEY.on) return []; const l = sortsOf(p), out: string[] = []; if (l.length) out.push('You have by you: ' + l.map((s) => some(w, s, has(p, s))).join(', ') + '.');
  const m = p.market?.by[p.island]; if (m) for (const [s] of Object.entries(m).sort((a, b) => b[1].y - a[1].y).slice(0, 2)) { const b = belief(w, p, s)!, n = Math.round(b.y); if (n >= 3) out.push(`You have seen ${goodsOf(w, s).many} given for other things here about ${n} times${b.x >= 1.5 ? ', and refused ' + Math.round(b.x) + ' times' : ''}. One went for about ${b.v < 0.9 ? Math.round(b.v * 60) + ' minutes' : b.v < 1.1 ? 'an hour' : Math.round(b.v * 10) / 10 + ' hours'} of work.`); } return out;
}
/** Whoever has not made up their mind about a bargain by then answers as they would by habit. */
export function byHabit(w: World, offer: Id): void { const o = w.store.t.offer.get(offer), q = w.person(o?.to), p = w.person(o?.from); if (!o?.data.gives || !o.data.gets || o.state !== 'open' || !q?.alive || !p || q.asleep) return; const yes = accepts(w, q, p, o.data.gives as Item[], o.data.gets as Item[]); VERBS.answer.finish!(w, q, { verb: 'answer', target: id(o.id), manner: yes ? 'agree' : 'decline' }, { step: { verb: 'answer' } } as never); }
/** Opened with the world. */
export function settleMoney(w: World): void {
  if (!MONEY.on) return; meta(w);
  offerable({ trade: { words: 'a trade', check: (w, p, q, s) => { if (q.being) return 'That is not something you can offer.'; if (w.age(q) < 8) return 'They are too young for that.'; const x = s.text ? parse(w, p, q, s.text) : undefined; return typeof x === 'string' ? x : undefined; },
    data: (w, p, q, s) => { const x = s.text ? parse(w, p, q, s.text) : undefined; return x && typeof x !== 'string' && (x.gives.length || x.gets.length) ? { gives: x.gives, gets: x.gets } : {}; },
    agreed: (w, o) => { const p = w.person(o.from), q = w.person(o.to), d = o.data as { gives?: Item[]; gets?: Item[] }; if (!p || !q || !d.gives || !d.gets) return undefined; if (dist2(w.at(p), w.at(q)) > 6) return 'You are too far from each other.'; return strike(w, p, q, d.gives, d.gets, d.gives.some((i) => i.k === 'goods' && worthOf(w, q, i.s).idle)) === undefined ? 'It was not to be had any more.' : 'It has changed hands.'; },
    leans: (w, q, p, o) => { const d = o.data as { gives?: Item[]; gets?: Item[] }; return d.gives && d.gets ? accepts(w, q, p, d.gives, d.gets) : undefined; } } }, 'For a trade say in the text what you give for what, such as "a basket for 5 portions of food", "a promise of 6 portions for a bowl".');
}
