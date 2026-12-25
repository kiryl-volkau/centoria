// What something is worth to one person, in hours of their own work. It follows from what they lack, what they have put by, how long it takes to come by, whether they like it, and what they saw others give for it.
// Nothing is worth anything by itself, and no two people need agree. What somebody saw taken again and again they take as well, though they have no use for it: they expect to pass it on.
import { DAY, HOUR, type Id } from '../shared/units.ts';
import type { ThingModel } from '../shared/scene.ts';
import type { Belief, Person, Thing } from './state.ts';
import type { World } from './world.ts';
import { coinOf, face, goodsOf, has, near } from './goods.ts';
import { household, houseStore } from './estate.ts';
import { crownOf, ruling } from './crown.ts';
import { craftOf } from './craft.ts';
import { mayMake } from './arts.ts';
import { practised } from './matter.ts';
import { WARES } from './routine.ts';
import { tieOf } from './ties.ts';
import { chance, clamp } from './util.ts';

/** Half of what somebody saw is gone after six years. A year has few days for bargains, and what a place takes is remembered longer than any one of them. */
const HALF = 24 * DAY;
const homeland = (w: World, p: Person): Id => w.store.t.structure.get(p.home ?? '')?.island ?? p.island;
const aged = (w: World, b: Belief): number => Math.pow(2, -(w.now - b.t) / HALF);

/** What somebody holds of a sort at a place: what a piece fetched, how often it was taken and how often it was refused. */
export function belief(w: World, p: Person, s: string, site = p.island): { v: number; y: number; x: number } | undefined {
  const b = p.market?.by[site]?.[face(w, s)]; if (b) { const k = aged(w, b); return { v: b.v, y: b.y * k, x: b.x * k }; }
  // New pieces are first of all the metal they are made of, and the word of whoever put the sign on them.
  const c = coinOf(w, face(w, s)); if (c) { const m = belief(w, p, c.metal, site); if (!m) return undefined; const by = w.person(c.for ?? c.by), trust = by ? clamp(0.55 + 0.6 * tieOf(p, by).warmth, 0, 1) : 0.3; return { v: m.v * c.weight, y: m.y * trust, x: m.x }; }
  // Whoever comes from elsewhere tries what goes at home, without counting on it.
  const own = homeland(w, p); if (own !== site) { const h = belief(w, p, s, own); return h && { v: h.v, y: h.y * 0.25, x: h.x + 1 }; } return undefined;
}
/** From what others did before their eyes, from never to always. Five times is not yet a habit. */
export const trusted = (w: World, p: Person, s: string, site = p.island): number => { const b = belief(w, p, s, site); return b ? b.y / (b.y + 1.5 * b.x + 7) : 0; };
export function learn(w: World, p: Person, s: string, hours: number | undefined, weight: number): void {
  const f = face(w, s), m = (p.market ??= { by: {} }), at = (m.by[p.island] ??= {}), old = belief(w, p, f), b = (at[f] ??= { v: old?.v ?? hours ?? 0, y: old?.y ?? 0, x: old?.x ?? 0, t: w.now }), k = aged(w, b); b.y *= k; b.x *= k; b.t = w.now;
  if (hours === undefined) b.x += weight; else { b.v += (hours - b.v) * weight / (weight + Math.min(b.y, 12) + 0.5); b.y += weight; } w.touch(p);
}

/** Not everybody has the eye or the hand for finding each sort. */
export const knack = (p: Person, s: string): number => 0.6 + 1.3 * chance(p.id, s, 'knack');
/** Whether somebody finds a sort beautiful or handy, 0 to 1. Children take after whoever raised them, and a people has its own taste. */
export function taste(w: World, p: Person, s: string, deep = 0): number {
  const own = chance(p.id, s, 'likes'), l = deep < 3 ? p.parents.map((x) => w.person(x)).filter((x): x is Person => !!x) : [], from = l.length ? l.reduce((n, q) => n + taste(w, q, s, deep + 1), 0) / l.length : chance(w.seed, homeland(w, p), s, 'taste'); return 0.35 * own + 0.65 * from;
}

// ------------------------------------------------------------ food and wares
export const MEAL = 0.4;
/** Hours that a portion is worth, with so many more or fewer in the house. */
export function foodHour(w: World, p: Person, more = 0): number { const h = house(w, p), per = Math.max(0, h.food + more) / Math.max(1, h.l.length); return MEAL * clamp(9 / (1.5 + per), 0.25, 5) * (p.body.food < 35 ? 1.6 : 1); }
/** Everyday things and how many a household wants for each head. */
const WANT = new Map<ThingModel, { per: number; what: string }>();
const wants = (): typeof WANT => { if (!WANT.size) for (const [m, , what, per] of WARES) if (!WANT.has(m) && !['club', 'sword', 'shield', 'helmet', 'armour'].includes(m)) WANT.set(m, { per, what }); return WANT; };
export const isWare = (t: Thing): boolean => wants().has(t.model) && !t.fixed && !t.text && !t.attached && !t.restricted && !t.special && !t.keyOf && !t.lock;
const counted = new WeakMap<World, { t: number; of: Map<Id, Map<ThingModel, number>>; sale: Map<Id, Thing[]> }>(), housed = new WeakMap<World, { t: number; of: Map<Id, { l: Person[]; food: number }> }>();
/** Who lives together and what they have to eat, looked up once an hour. */
export function house(w: World, p: Person): { l: Person[]; food: number } { let c = housed.get(w); if (!c || w.now < c.t || w.now - c.t >= HOUR) housed.set(w, (c = { t: w.now, of: new Map() })); const k = p.home ?? p.id; let h = c.of.get(k); if (!h) c.of.set(k, (h = { l: household(w, p), food: houseStore(w, p) })); return h; }
/** Food went from one house to another. */
export const ate = (w: World): void => void housed.delete(w);
/** What every house has of each kind, its own and what is common and stands there, and what belongs to somebody, by household. */
export function stores(w: World): { of: Map<Id, Map<ThingModel, number>>; sale: Map<Id, Thing[]> } {
  const c = counted.get(w); if (c && w.now >= c.t && w.now - c.t < 2 * HOUR) return c; const of = new Map<Id, Map<ThingModel, number>>(), sale = new Map<Id, Thing[]>();
  for (const t of w.store.t.thing.values()) { if (t.gone || !isWare(t)) continue; const o = t.owner ? w.person(t.owner) : undefined; let home: Id | undefined; if (o?.alive) { home = o.home ?? o.id; const l = sale.get(home); if (l) l.push(t); else sale.set(home, [t]); } else { const a = w.posOfThing(t); home = w.space.insideOf(a[0], a[2])?.id; } if (!home) continue; let m = of.get(home); if (!m) of.set(home, (m = new Map())); m.set(t.model, (m.get(t.model) ?? 0) + 1); }
  const x = { t: w.now, of, sale }; counted.set(w, x); return x;
}
export const recount = (w: World): void => { counted.delete(w); housed.delete(w); };
/** A thing went from one house to another, without counting everything anew. */
export function moved(w: World, t: Thing, from: Person, to: Person): void { const c = counted.get(w); if (!c) return; const a = from.home ?? from.id, b = to.home ?? to.id, l = c.sale.get(a), i = l?.indexOf(t) ?? -1; if (i >= 0) l!.splice(i, 1); const m = c.sale.get(b); if (m) m.push(t); else c.sale.set(b, [t]); const x = c.of.get(a); if (x && i >= 0) x.set(t.model, (x.get(t.model) ?? 1) - 1); let y = c.of.get(b); if (!y) c.of.set(b, (y = new Map())); y.set(t.model, (y.get(t.model) ?? 0) + 1); }
/** How many of a kind the house is short of, below nothing when there are more than it uses. */
export function short(w: World, p: Person, m: ThingModel): number { const n = house(w, p).l.length, per = wants().get(m)?.per ?? 0, want = per >= 0.3 ? Math.max(1, per * n) : per * n >= 0.4 ? 1 : 0; return want - (stores(w).of.get(p.home ?? p.id)?.get(m) ?? 0); }
export const kinds = (): Iterable<ThingModel> => wants().keys();
/** Hours in a thing: the work, and what it takes to bring the material together. */
export function hoursIn(m: ThingModel): number { const w = wants().get(m), c = w && craftOf(w.what); return c ? c.minutes / 60 + 0.4 * Object.keys(c.need ?? {}).length : 1; }
/** What a thing is worth to whoever would get it, and to whoever would part with it. */
export function wareGain(w: World, p: Person, t: Thing): number {
  const h = hoursIn(t.model), lack = short(w, p, t.model), c = craftOf(wants().get(t.model)?.what ?? ''), self = c && mayMake(p, c.names[0]!) ? h / (0.45 + practised(p, c.skill)) : 1.8 * h; return self * (lack >= 0.5 ? 1 : lack > 0 ? 0.5 : 0.1) * (1 - 0.7 * t.wear);
}
export const wareLoss = (w: World, p: Person, t: Thing): number => { const h = hoursIn(t.model) * (1 - 0.7 * t.wear); return short(w, p, t.model) > -1 ? 2.2 * h : 0.4 * h; };

// ------------------------------------------------------------ what is counted
/** What a piece does for somebody who keeps it. */
export function use(w: World, p: Person, s: string, n: number, raw = false): number {
  const c = coinOf(w, face(w, s)); if (c) return use(w, p, c.metal, n * c.weight) * c.weight * 0.8;
  const cost = near(w, homeland(w, p))[s], folk = house(w, p).l.length, most = (v: number): number => (cost === undefined || raw ? v : Math.min(v, 1.6 * cost * knack(p, s))); let v = 0;
  if (s === 'salt') { const food = house(w, p).food; v = food > n * 12 ? 12 * 0.3 * foodHour(w, p) / (1 + (n * 12) / food) : 0.03; }
  else if (s === 'fur') { const all = house(w, p).l.reduce((k, q) => k + has(q, 'fur'), 0), at = w.at(p), cold = w.terrain.wide ? clamp((14 - w.terrain.wide.warmth(at[0], at[2])) / 14, 0, 1) : 0.4; v = all < folk ? 2.4 * cold + 0.5 * taste(w, p, s) : 0.15 * cold; }
  else v = Math.max(0, taste(w, p, s) - 0.35) * { shell: 4, bead: 5, ring: 8, silver: 9, old: 6 }[s]! / (1 + n / 4);
  return most(v);
}
/** Where a ruler wants one sort taken and no other, those who stand by the ruler are shy of the rest. */
function barred(w: World, p: Person, s: string): number { const o = w.store.meta.money?.only?.[p.island]; if (!o || o.sort === face(w, s) || o.by === p.id) return 1; return (crownOf(w, p.island)?.stands[p.id] ?? 0) > 0 ? 0.45 : 1; }
/** What it is worth because others will take it. Of what somebody has already in plenty, one more matters less. */
function passes(w: World, p: Person, s: string, n: number, site = p.island): number { const b = belief(w, p, s, site); if (!b?.y) return 0; const g = goodsOf(w, face(w, s)), c = trusted(w, p, s, site); return c * b.v * barred(w, p, s) * (0.4 + 0.6 * g.keeps) * (0.6 + 0.4 * g.splits) * (0.75 + 0.25 * g.plain) / (1 + (n * b.v) / 40); }
/** What the ruler asks for has a use for everybody of whom it is asked. */
function dues(w: World, p: Person, s: string, n: number): number { const m = w.store.meta.money?.dues?.[p.island]; if (!m || m.sort !== face(w, s) || n >= m.n) return 0; const c = crownOf(w, p.island), r = ruling(w, c); return r && r.id !== p.id && (c?.stands[p.id] ?? 0) > 0 ? 0.9 * m.v : 0; }
/** What one more piece is worth to somebody who has n of them, and whether that is only because it can be passed on. */
export function worthOf(w: World, p: Person, s: string, n = has(p, s)): { v: number; idle: boolean } {
  const u = Math.max(use(w, p, s, n), dues(w, p, s, n)), own = homeland(w, p), away = own !== p.island ? 0.75 * passes(w, p, s, n, own) : 0, o = Math.max(passes(w, p, s, n), away); return { v: Math.max(u, o) + 0.15 * Math.min(u, o), idle: o > u };
}
/** What a purse would fetch, as its holder sees it. */
export const purseWorth = (w: World, p: Person): number => { let n = 0; for (const s in p.purse) { const k = has(p, s); if (k > 0) n += k * worthOf(w, p, s, k / 2).v; } return n; };