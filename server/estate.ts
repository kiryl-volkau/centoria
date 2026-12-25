// Who holds what: ground, houses, great works and stores, and what becomes of it when somebody dies.
// What is brought in from held ground belongs to somebody from the moment it is cut. A full store and an empty one, a holder's share, a loan and its day all follow from that.
// Nothing here is due to happen. Where nobody claims anything, ground and food stay as common as they always were.
import { DAY, HOUR, MINUTE, type Id, type Vec3 } from '../shared/units.ts';
import type { Person, Plant, Routine, Thing } from './state.ts';
import type { World } from './world.ts';
import type { Occupation } from './routine.ts';
import { id, spot, type Habit } from './habit.ts';
import { bondsOf, ended, sworn, worksFor } from './bonds.ts';
import { crownOf, lawOf, ruling } from './crown.ts';
import { cap } from './verbs.ts';
import { conduct } from './life.ts';
import { spawn } from './matter.ts';
import { hold } from './quarrel.ts';
import { feel, tieOf } from './ties.ts';
import { custom, way } from './ways.ts';
import { RANK } from './society.ts';
import { chance, clamp, dist2 } from './util.ts';
import { TENDER } from './money-switch.ts';
import { isHome } from '../shared/house.ts';


export type How = 'lived in' | 'claimed' | 'built' | 'granted' | 'inherited' | 'taken' | 'given up' | 'brought along';
/** One place somebody holds: a piece of ground, a house, or a great work. Without an owner it is common again. */
export interface Holding { id: Id; what: 'land' | 'house' | 'work'; island: Id; owner?: Id; since: number; how: How; past: { owner?: Id; t: number; how: How }[]; /** Ground that lies bare goes back to everybody. */ tilledT?: number }
/** What a place looked like at the end of a year, for the operator only. */
export interface Tally { t: number; living: number; /** 0 when all households have the same, towards 1 when one has everything. */ gini: number; /** What the richest tenth of the households have of all. */ top: number; landless: number; plots: number; house: number; land: number; arms: number; debt: number; owed: number; ruler?: Id }

type Ctx = Parameters<Occupation['pull']>[2];
const go = (target: string): Habit => ({ verb: 'go', target });
export const wait = (w: World, p: Person, least: number, most: number, anim: Habit['anim'], as: string, o: Partial<Habit> = {}): Habit => ({ verb: 'wait', minutes: least + (most - least) * chance(p.id, w.now, as), ...(anim ? { anim } : {}), as, ...o });
export const near = (w: World, p: Person, at: Vec3, r = 2.4): boolean => dist2(w.at(p), at) <= r;
export const has = (p: Person, ...d: string[]): boolean => p.dispositions.some((x) => d.includes(x));
/** How much somebody wants for themselves, from about -1 to 1. */
export const greed = (p: Person): number => clamp((has(p, 'ambitious') ? 0.5 : 0) + (has(p, 'proud') ? 0.3 : 0) + (has(p, 'stubborn', 'fierce') ? 0.15 : 0) - (has(p, 'generous') ? 0.45 : 0) - (has(p, 'merciful') ? 0.3 : 0) - (has(p, 'peaceable') ? 0.15 : 0) - 0.45 * way(p, 'share') + 0.6 * (chance(p.id, 'wants') - 0.5), -1, 1);
/** A weighty step waits for a mind where there is time for one. True when it has been put before them. */
export function ponder(w: World, p: Person, r: Routine, fact: string): boolean { if (w.speed > 1 || r.chosen) return false; if ((r.last['?ponder'] ?? 0) < w.now) { r.last['?ponder'] = w.now + DAY; w.tell(p, fact); w.need(p); } r.last['!' + r.name!] = w.now + DAY / 2; return true; }

// ------------------------------------------------------------ places
const SIDE = 12;
export const plotAt = (x: number, z: number): Id => `ld:${Math.floor(x / SIDE)}:${Math.floor(z / SIDE)}`;
const LAND = /^ld:(-?\d+):(-?\d+)$/;
export function middle(w: World, h: Holding): Vec3 { const m = LAND.exec(h.id); if (m) { const x = (Number(m[1]) + 0.5) * SIDE, z = (Number(m[2]) + 0.5) * SIDE; return [x, w.terrain.height(x, z), z]; } return w.store.t.structure.get(h.id)?.pos ?? [0, 0, 0]; }
/** Whoever holds a place and is alive. place is a piece of ground, a structure or a great work. */
export function holderOf(w: World, place: Id): Person | undefined { if (!RANK.on) return undefined; const p = w.person(w.store.t.holding.get(place)?.owner); return p?.alive ? p : undefined; }
/** A place passes to somebody, or back to everybody. What went before stays written down. */
export function entrust(w: World, place: Id, to: Id | undefined, how: How): void {
  if (!RANK.on) return; const old = w.store.t.holding.get(place); if (old && old.owner === to) return; if (!old && !to) return;
  if (old) { old.past.push({ ...(old.owner ? { owner: old.owner } : {}), t: old.since, how: old.how }); if (old.past.length > 16) old.past.shift(); if (to) old.owner = to; else delete old.owner; old.since = w.now; old.how = how; if (old.what === 'land') old.tilledT = w.now; w.store.touch('holding', place); count(w); return; }
  const m = LAND.exec(place), st = w.store.t.structure.get(place), island = m ? w.space.islandOf((Number(m[1]) + 0.5) * SIDE, (Number(m[2]) + 0.5) * SIDE) ?? w.person(to)!.island : st?.island ?? w.person(to)!.island;
  w.store.put('holding', { id: place, what: m ? 'land' : st && (isHome(st) || st.kind === 'building') ? 'house' : 'work', island, owner: to!, since: w.now, how, past: [], ...(m ? { tilledT: w.now } : {}) }); count(w);
}
const lists = new WeakMap<World, Map<Id, Holding[]>>();
const count = (w: World): void => { lists.delete(w); };
/** Everything somebody holds. */
export function heldBy(w: World, p: Person, what?: Holding['what']): Holding[] {
  if (!RANK.on) return []; let m = lists.get(w); if (!m) { m = new Map(); for (const h of w.store.t.holding.values()) if (h.owner) { const l = m.get(h.owner); if (l) l.push(h); else m.set(h.owner, [h]); } lists.set(w, m); }
  const l = m.get(p.id) ?? []; return what ? l.filter((h) => h.what === what) : l;
}
/** The same household shares what it has. */
export const together = (p: Person, q: Person): boolean => p.id === q.id || !!p.home && p.home === q.home || p.partners.includes(q.id);
export const household = (w: World, p: Person): Person[] => (p.home ? w.humans().filter((q) => q.home === p.home) : [p]);
/** Ground of the whole household. */
export const acres = (w: World, p: Person): number => household(w, p).reduce((n, q) => n + heldBy(w, q, 'land').length, 0);
/** Whether somebody may sow, weed and reap here. */
export function mayWork(w: World, p: Person, x: number, z: number): boolean { if (!RANK.on) return true; const o = holderOf(w, plotAt(x, z)); return !o || together(p, o) || !!worksFor(w, p, o); }

// ------------------------------------------------------------ stores
const purses = new WeakMap<World, { t: number; by: Map<Id, Thing[]> }>();
/** The food that belongs to somebody, wherever it lies. */
function larders(w: World): Map<Id, Thing[]> {
  const c = purses.get(w); if (c && w.now >= c.t && w.now - c.t < 15 * MINUTE) return c.by; const by = new Map<Id, Thing[]>();
  for (const t of w.store.t.thing.values()) if (t.owner && t.model === 'food' && !t.gone) { const l = by.get(t.owner); if (l) l.push(t); else by.set(t.owner, [t]); } purses.set(w, { t: w.now, by }); return by;
}
const fresh = (w: World, t: Thing): boolean => !t.gone && (t.portions ?? 0) > 0 && !(t.spoilT && t.spoilT < w.now);
export const storeOf = (w: World, p: Person): number => (!RANK.on ? 0 : (larders(w).get(p.id) ?? []).reduce((n, t) => n + (t.owner === p.id && fresh(w, t) ? t.portions! : 0), 0));
/** What the whole household has put by, in portions. */
export const houseStore = (w: World, p: Person): number => household(w, p).reduce((n, q) => n + storeOf(w, q), 0);
/** Food of somebody living is no part of what the village has in common. */
export const belongs = (w: World, t: Thing): boolean => RANK.on && t.model === 'food' && !!t.owner && !!w.person(t.owner)?.alive;
/** What a household has put by for each head. */
export function perHead(w: World, home: Id | undefined): number { if (!RANK.on || !home) return 0; const l = w.humans().filter((q) => q.home === home); return l.length ? l.reduce((n, q) => n + storeOf(w, q), 0) / l.length : 0; }
/** Whoever serves in a house goes in and out there. */
export const boarded = (w: World, p: Person, house: Id): boolean => RANK.on && bondsOf(w, p).some((b) => b.under === p.id && b.as === 'house' && w.person(b.over)?.home === house);
/** Which crops somebody goes to by habit: those they have leave to bring in, and any at all when hunger is great and scruples are small. */
export const reaps = (w: World, p: Person, x: { x: number; z: number }): boolean => mayWork(w, p, x.x, x.z) || p.body.food < 30 && way(p, 'order') < 0.35 && !has(p, 'honest', 'devout');
/** So much food changes hands where it lies. A heap is divided if need be. Returns what really passed. */
export function handOver(w: World, from: Person, to: Person, n: number): number {
  let left = n; for (const q of [from, ...household(w, from).filter((x) => x.id !== from.id)]) for (const t of [...larders(w).get(q.id) ?? []]) {
    if (left < 0.5) break; if (t.owner !== q.id || !fresh(w, t)) continue; if (t.portions! <= left + 0.5) { left -= t.portions!; t.owner = to.id; w.touchThing(t); continue; }
    const at = w.posOfThing(t), part = t.portions!, mass = t.mass * (left / part), x = spawn(w, 'food', [at[0] + 0.2, at[1] + 0.1, at[2] + 0.2], { name: t.name, portions: left, mass, shape: t.shape, ...(t.spoilT ? { spoilT: t.spoilT } : {}), ...(t.special ? { special: t.special } : {}), owner: to.id, tint: t.tint }), box = w.thing(t.inside); t.portions = part - left; t.mass -= mass; w.touchThing(t); if (box) w.store_(x, box); left = 0;
  }
  if (left < n) purses.delete(w); if (left >= 0.5) left -= TENDER.pay?.(w, from, to, left) ?? 0; return n - left;
}
/** Food held in common becomes somebody's, as pay out of the common store never does. Used only for what people bring with them. */
export function own(w: World, t: Thing, p: Person): void { t.owner = p.id; w.touchThing(t); purses.delete(w); }
/** What a household is worth, in portions: a field feeds for a season, a house stands for longer. */
export function worth(w: World, p: Person): number {
  if (!RANK.on) return 0; let n = storeOf(w, p); for (const h of heldBy(w, p)) n += h.what === 'land' ? 30 : h.what === 'house' ? 20 : 150; for (const b of bondsOf(w, p)) if (b.owed) n += b.over === p.id ? 0.6 * b.owed : -b.owed; return n;
}
/** Where something owned is taken: into the house of whoever it belongs to. */
export function bringHome(w: World, p: Person, t: Thing): Habit[] {
  const o = w.person(t.owner)!, st = w.store.t.structure.get(o.home ?? '') ?? w.store.t.structure.get(p.home ?? ''); if (!st || st.island !== p.island) return [{ verb: 'put', target: id(t.id) }];
  const box = w.store.near.closest(st.pos, Math.hypot(st.w, st.d) / 2, (b) => (b.model === 'table' || (b.holds ?? 0) > w.contents(b).length) && !b.held && !b.lock?.locked && !b.restricted && w.space.insideOf(b.pos[0], b.pos[2])?.id === st.id, ['crate', 'shelf', 'basket', 'barrel', 'table']);
  return box ? [go(id(box.id)), { verb: 'put', target: id(t.id), other: id(box.id), manner: box.holds ? 'in' : 'on' }] : [go(id(st.id)), { verb: 'put', target: id(t.id) }];
}
/** Whoever carries what they owe, or fetches it for its owner, is no thief. */
export const entrusted = (w: World, p: Person, t: Thing): boolean => { if (!RANK.on || !t.owner) return false; const o = w.person(t.owner); return !!o && (p.routine?.name === 'bringing what is owed' || !!worksFor(w, p, o)); };
/** A holder's people eat at the holder's table. */
export const fedBy = (w: World, p: Person, o: Person): boolean => RANK.on && bondsOf(w, p).some((b) => b.under === p.id && b.over !== p.id && (b.as === 'house' || b.as === 'arms') && together(w.person(b.over)!, o));

// ------------------------------------------------------------ the harvest
/** Nobody reaps across a boundary by mistake: only where they stand, or where they have leave. */
export const mayReap: NonNullable<typeof conduct.mayReap> = (w, p, x) => !RANK.on || mayWork(w, p, x.x, x.z) || plotAt(x.x, x.z) === plotAt(w.at(p)[0], w.at(p)[2]);
/** Whose the crop is that somebody brings in, and how much of it. Undefined where everything is common. */
export const shares: NonNullable<typeof conduct.shares> = (w, p, crop, plants) => {
  if (!RANK.on) return undefined; const out = new Map<Id | undefined, number>(), add = (k: Id | undefined, n: number): void => { if (n > 0) out.set(k, (out.get(k) ?? 0) + n); }, taken = new Map<Id, number>();
  for (const x of plants) {
    const o = holderOf(w, plotAt(x.x, x.z)); if (!o) { add(undefined, x.yields); continue; } if (together(p, o)) { add(o.id, x.yields); continue; } const b = worksFor(w, p, o);
    if (!b) { add(p.id, x.yields); taken.set(o.id, (taken.get(o.id) ?? 0) + x.yields); } else if (b.as !== 'land') add(o.id, x.yields); else if (b.refuse) { add(p.id, x.yields); b.owed += x.yields * b.part; w.store.touch('bond', b.id); } else { add(o.id, x.yields * b.part); add(p.id, x.yields * (1 - b.part)); b.paid = (b.paid ?? 0) + x.yields * b.part; }
  }
  for (const [k, n] of taken) { const o = w.person(k)!, sees = w.humans().some((q) => together(q, o) && w.canSee(q, w.at(p), 45)); if (!sees || w.age(p) < 13) continue; const seq = w.store.emit({ kind: 'land.reaped', filter: 'people', text: `${p.name} brought in ${Math.round(n)} portions from ground that ${o.name} holds, without leave`, people: [p.id, o.id], pos: w.at(p) }); hold(w, o, p, 'taken', 0.4, 'reaped on {r} ground without leave', seq); }
  // Whoever acknowledges a ruler sets the ruler's part aside while the crop is still in their hands.
  const c = crop === 'flax' ? undefined : crownOf(w, p.island), r = c && ruling(w, c); if (c && r && c.part > 0 && !w.store.meta.money?.dues?.[c.island]) for (const [k, n] of [...out]) { const who = w.person(k) ?? p; if (together(who, r) || (c.stands[who.id] ?? 0) <= 0) continue; const due = n * c.part; out.set(k, n - due); add(r.id, due); c.taken = (c.taken ?? 0) + due; w.store.touch('crown', c.id); }
  return [...out].map(([owner, n]) => ({ ...(owner ? { owner } : {}), n: Math.round(n * 10) / 10 }));
};

// ------------------------------------------------------------ claiming ground
interface Field { id: Id; x: number; z: number; n: number; by: Map<Id, number> }
const fieldsAt = new WeakMap<World, Map<Id, { t: number; l: Field[] }>>();
const CROP = new Set(['greens', 'roots', 'grain', 'flax']);
/** The pieces of ground on which something is growing. */
export function fields(w: World, site: Id): Field[] {
  const m = fieldsAt.get(w) ?? new Map<Id, { t: number; l: Field[] }>(); fieldsAt.set(w, m); const o = m.get(site); if (o && w.now >= o.t && w.now - o.t < 2 * HOUR) return o.l; const by = new Map<Id, Field>();
  for (const x of w.store.t.plant.values()) { if (x.island !== site || !CROP.has(x.kind)) continue; const k = plotAt(x.x, x.z); let f = by.get(k); if (!f) by.set(k, (f = { id: k, x: (Math.floor(x.x / SIDE) + 0.5) * SIDE, z: (Math.floor(x.z / SIDE) + 0.5) * SIDE, n: 0, by: new Map() })); f.n++; if (x.by) f.by.set(x.by, (f.by.get(x.by) ?? 0) + 1); }
  const l = [...by.values()]; m.set(site, { t: w.now, l }); return l;
}
/** How much ground somebody can hope to keep in hand: their own two hands, and everybody who works for them. */
const reach = (w: World, p: Person): number => 1 + 2.5 * Math.max(0, greed(p)) + 0.4 * household(w, p).filter((q) => w.age(q) > 13).length + 0.8 * (sworn(w, p.id, 'house').length + sworn(w, p.id, 'land').length) + (ruling(w, crownOf(w, p.island))?.id === p.id ? 3 : 0);
function choice(w: World, p: Person, site: Id): Field | undefined {
  const at = w.store.t.structure.get(p.home ?? '')?.pos ?? w.at(p); let best: Field | undefined, top = 1;
  for (const f of fields(w, site)) { if (holderOf(w, f.id)) continue; let mine = 0, other = 0; for (const [k, n] of f.by) { const q = w.person(k); if (!q?.alive) continue; if (together(p, q)) mine += n; else other += n * (0.4 + Math.max(0, tieOf(p, q).warmth)); } const s = f.n + 1.5 * mine - other * (1 - greed(p)) - Math.hypot(f.x - at[0], f.z - at[2]) / 12 + 2 * chance(p.id, f.id); if (s > top) { top = s; best = f; } } return best;
}
/** Somebody says before everybody that this ground is theirs from now on. Those who had sown there may mind. */
export function claim(w: World, p: Person, place: Id): string {
  const o = holderOf(w, place); if (o) return o.id === p.id ? 'You hold it already.' : `${cap(w.nameFor(p, o))} holds it.`; const h = w.store.t.holding.get(place), m = LAND.exec(place), pos = m ? middle(w, { id: place } as Holding) : w.store.t.structure.get(place)?.pos ?? w.at(p); entrust(w, place, p.id, 'claimed'); void h; const what = m ? 'a piece of ground' : w.store.t.structure.get(place)?.name ?? 'a place';
  const seq = w.happen({ kind: 'land.claimed', filter: 'people', text: `${p.name} claimed ${what} as their own`, people: [p.id], pos }, { sight: 40, tell: (q) => `${cap(w.nameFor(q, p))} marks out ${what} and calls it their own.`, salience: 0.45, cues: ['land', p.name] });
  if (m) for (const [k, n] of fields(w, p.island).find((f) => f.id === place)?.by ?? []) { const q = w.person(k); if (q?.alive && n >= 3 && !together(p, q) && q.island === p.island) hold(w, q, p, 'land', 0.3 + 0.2 * Math.max(0, way(q, 'share')), 'fenced off the ground {s} had sown', seq); }
  return 'It is yours as far as others respect it.';
}

// ------------------------------------------------------------ what the dead leave
/** Holdings, stores, debts and oaths pass to those who come after. Whether one takes all or each a part is a matter of custom. */
export function bequeath(w: World, p: Person, seq: number): void {
  if (!RANK.on || p.being) return; const alive = (l: (Person | undefined)[]): Person[] => l.filter((q): q is Person => !!q?.alive && !q.visitor), young = alive([...w.store.t.person.values()].filter((q) => q.parents.includes(p.id))).sort((a, b) => a.bornT - b.bornT), mate = alive(p.partners.map((x) => w.person(x)))[0], kin = alive([...w.store.t.person.values()].filter((q) => q.id !== p.id && q.parents.some((x) => p.parents.includes(x)))).sort((a, b) => a.bornT - b.bornT);
  const all = heldBy(w, p).slice(), food = (larders(w).get(p.id) ?? []).filter((t) => t.owner === p.id && fresh(w, t)), bonds = bondsOf(w, p), one = !!crownOf(w, p.island) || custom(w, p.island).share < 0.12, line = young.length ? (mate && young.every((q) => w.age(q) < 18) ? [mate] : young) : mate ? [mate] : kin.slice(0, 1), heirs = one ? line.slice(0, 1) : line, first = heirs[0];
  const ruler = ruling(w, crownOf(w, p.island)), got = new Map<Id, { land: number; house: number; work: number; food: number }>(), note = (q: Person): { land: number; house: number; work: number; food: number } => { const o = got.get(q.id) ?? { land: 0, house: 0, work: 0, food: 0 }; got.set(q.id, o); return o; };
  all.sort((a, b) => a.id.localeCompare(b.id)).forEach((h, i) => { const to = h.what === 'house' && mate && mate.home === h.id ? mate : heirs[i % Math.max(1, heirs.length)] ?? (ruler && ruler.id !== p.id && h.what !== 'house' ? ruler : undefined); entrust(w, h.id, to?.id, to ? 'inherited' : 'given up'); if (to) note(to)[h.what]++; });
  food.forEach((t, i) => { const to = heirs[i % Math.max(1, heirs.length)] ?? mate; if (to) { t.owner = to.id; note(to).food += t.portions!; } else t.owner = undefined; w.touchThing(t); }); purses.delete(w);
  for (const [k, n] of got) { const q = w.person(k)!, l = said(n); if (!l) continue; w.remember(q, `What ${w.nameFor(q, p)} left is mine now: ${l}.`, { salience: 0.8, cues: ['inheritance', w.nameFor(q, p)] }); w.tell(q, `What ${w.nameFor(q, p)} left is yours now: ${l}.`); w.store.emit({ kind: 'estate.inherited', filter: 'people', text: `${q.name} inherited ${l} from ${p.name}`, people: [q.id, p.id], pos: w.at(q), parent: seq }); }
  // Whoever goes empty-handed while a brother or sister takes everything does not always take it well.
  if (first && one && young.length > 1 && all.length > 1) for (const q of young.slice(1)) if (w.age(q) >= 16 && q.id !== first.id && !together(q, first)) hold(w, q, first, 'share', 0.22 + 0.25 * Math.max(0, greed(q)), 'inherited everything, and {s} nothing', seq);
  for (const b of bonds) {
    const over = b.over === p.id, q = w.person(over ? b.under : b.over); if (!q?.alive) { ended(w, b, 'died'); continue; } const to = first && first.id !== q.id && !together(first, q) ? first : undefined;
    if (over) { if (to && (b.as === 'debt' || b.as === 'land' || w.age(to) >= 16 && tieOf(q, to).warmth > -0.2)) { b.over = to.id; b.passed = (b.passed ?? 0) + 1; w.store.touch('bond', b.id); w.tell(q, `${cap(w.nameFor(q, to))} has taken the place of ${w.nameFor(q, p)}. What was agreed between you holds with them now.`); } else ended(w, b, 'died'); }
    else if (b.as === 'debt' && to && got.has(to.id)) { b.under = to.id; b.owed = Math.min(b.owed, 30 * (got.get(to.id)!.land + got.get(to.id)!.house) + got.get(to.id)!.food); b.passed = (b.passed ?? 0) + 1; w.store.touch('bond', b.id); w.tell(to, `With what ${w.nameFor(to, p)} left comes a debt of ${Math.round(b.owed)} portions to ${w.nameFor(to, q)}.`); }
    else if ((b.as === 'arms' || b.as === 'land') && to && w.age(to) >= 16 && way(to, 'order') + tieOf(to, q).warmth > 0) { b.under = to.id; b.passed = (b.passed ?? 0) + 1; b.t = w.now; w.store.touch('bond', b.id); w.store.emit({ kind: 'bond.inherited', filter: 'people', text: `${to.name} took over what ${p.name} had sworn to ${q.name}`, people: [to.id, q.id, p.id], pos: w.at(to), parent: seq }); }
    else ended(w, b, 'died');
  }
}
const some = (n: number, one: string, many: string): string => (n === 1 ? one : `${n} ${many}`);
const said = (n: { land: number; house: number; work: number; food: number }): string => [n.land && some(n.land, 'a piece of ground', 'pieces of ground'), n.house && some(n.house, 'a house', 'houses'), n.work && some(n.work, 'a great work', 'great works'), n.food >= 1 && `${Math.round(n.food)} portions of food`].filter(Boolean).join(', ');

// ------------------------------------------------------------ once a day
/** Houses belong to those who live in them or raised them, ground that lies bare goes back to everybody, and once a year it is written down how unequal a place has become. */
export function estates(w: World): void {
  const lived = new Map<Id, Person[]>(); for (const q of w.humans()) if (q.home && !q.visitor) lived.set(q.home, [...(lived.get(q.home) ?? []), q]);
  for (const [k, l] of lived) { const st = w.store.t.structure.get(k), h = w.store.t.holding.get(k); if (!st || !isHome(st) || h?.owner && w.person(h.owner)?.alive) continue; const o = (st.by ? l.find((q) => q.id === st.by) : undefined) ?? [...l].sort((a, b) => a.bornT - b.bornT)[0]!; entrust(w, k, o.id, st.by === o.id ? 'built' : 'lived in'); }
  for (const s of w.store.meta.sites) {
    const grows = new Map(fields(w, s.id).map((f) => [f.id, f.n])); for (const h of [...w.store.t.holding.values()]) { if (h.island !== s.id || !h.owner) continue; if (!w.person(h.owner)?.alive) { entrust(w, h.id, undefined, 'given up'); continue; } if (h.what !== 'land') continue; if ((grows.get(h.id) ?? 0) > 0) { h.tilledT = w.now; w.store.touch('holding', h.id); } else if (w.now - (h.tilledT ?? h.since) > 7 * DAY) { const o = w.person(h.owner)!; entrust(w, h.id, undefined, 'given up'); w.store.emit({ kind: 'land.lapsed', filter: 'people', text: `Ground that ${o.name} held lay bare for so long that it is common again`, people: [o.id], pos: middle(w, h), site: s.id }); } }
    const log = (w.store.meta.society ??= {})[s.id] ?? [], last = log.at(-1); if (!last || w.now - last.t >= w.year) { const n = measure(w, s.id); if (n.living > 2) { log.push(n); if (log.length > 400) log.splice(1, 1); w.store.meta.society[s.id] = log; } }
  }
}
/** How unequal the households of a place are, counted from what they hold. */
export function measure(w: World, site: Id): Tally {
  const here = w.humans().filter((q) => !q.visitor && (w.store.t.structure.get(q.home ?? '')?.island ?? q.island) === site), homes = new Map<string, Person[]>(); for (const q of here) { const k = q.home ?? q.id; homes.set(k, [...(homes.get(k) ?? []), q]); }
  const v = [...homes.values()].map((l) => Math.max(0, l.reduce((n, q) => n + worth(w, q), 0)) / Math.max(1, l.length)).sort((a, b) => a - b), sum = v.reduce((a, b) => a + b, 0), n = v.length, held = [...w.store.t.holding.values()].filter((h) => h.island === site && h.owner), b = [...w.store.t.bond.values()].filter((x) => !x.end && x.island === site), r = ruling(w, crownOf(w, site)), top = Math.max(1, Math.round(n / 10));
  return { t: w.now, living: here.length, /* Where hardly anything belongs to anybody, a full basket is no wealth. */ gini: n && sum > 3 * n ? clamp((2 * v.reduce((s, x, i) => s + (i + 1) * x, 0)) / (n * sum) - (n + 1) / n, 0, 1) : 0, top: sum > 3 * n ? v.slice(-top).reduce((a, c) => a + c, 0) / sum : 0, landless: [...homes.values()].filter((l) => !l.some((q) => heldBy(w, q, 'land').length)).length / Math.max(1, n), plots: held.filter((h) => h.what === 'land').length, house: b.filter((x) => x.as === 'house').length, land: b.filter((x) => x.as === 'land').length, arms: b.filter((x) => x.as === 'arms').length, debt: b.filter((x) => x.as === 'debt').length, owed: Math.round(b.reduce((s, x) => s + x.owed, 0)), ...(r ? { ruler: r.id } : {}) };
}

// ------------------------------------------------------------ how it shows in a day
const day = (c: Ctx): boolean => c.h > 7 && c.h < 19 && c.light > 0.2;
export const ESTATE: Occupation[] = [
  { name: 'marking out land', means: 'mark out ground that nobody holds and call it your own', as: 'marking out a piece of ground', minutes: 30, listed: true,
    pull(w, p, c) {
      if (c.age < 19 || !day(c) || w.now - (p.routine?.last['marking out land'] ?? -1e12) < 1.5 * DAY) return 0; const n = acres(w, p), want = greed(p) + (n ? 0 : 0.4) - 0.25 * Math.max(0, way(p, 'share')) - (lawOf(w, p.island, 'land') && (crownOf(w, p.island)?.stands[p.id] ?? 0) > 0 && ruling(w, crownOf(w, p.island))?.id !== p.id ? 1 : 0); return want > 0.1 && n < reach(w, p) && choice(w, p, c.site) ? 0.9 * want : 0;
    },
    lay(w, p, c, r) { const d = (r.data ??= {}); if (d.done) return null; const f = choice(w, p, c.site); if (!f || ponder(w, p, r, 'Nobody holds the ground you know best here. Whoever marks it out and is respected holds it from then on.')) return null; if (!near(w, p, [f.x, 0, f.z], 7)) { if (d.went) return null; d.went = 1; return [go(spot(f.x, f.z))]; } d.done = 1; claim(w, p, f.id); return [wait(w, p, 6, 14, 'dig', 'marking out a piece of ground')]; } },
  { name: 'holding a feast', means: 'feed everybody who comes from what you have put by', as: 'feeding everybody who comes', minutes: 50, listed: true,
    pull(w, p, c) { if (c.age < 20 || c.h < 16.5 || c.h > 20.5 || w.now - (p.routine?.last['holding a feast'] ?? -1e12) < 6 * DAY) return 0; const n = houseStore(w, p); return n > 28 ? (0.25 + (has(p, 'generous', 'quick to laugh') ? 0.7 : 0) + (has(p, 'proud', 'restless', 'easily bored') ? 0.35 : 0) + 0.5 * way(p, 'share')) * Math.min(2, n / 40) : 0; },
    lay(w, p, c, r) {
      const d = (r.data ??= {}); if (d.done) return null; if (!d.went) { d.went = 1; return [go(spot(c.centre[0] + 1.5, c.centre[2] + 1.5))]; } d.done = 1; const guests = w.humans().filter((q) => q.island === p.island && w.age(q) >= 3 && w.conscious(q) && !q.asleep && dist2(w.at(q), w.at(p)) < 60).sort((a, b) => a.body.food - b.body.food).slice(0, 30), took = handOver(w, p, p, 0); void took; let n = Math.min(houseStore(w, p) * 0.6, guests.length * 2); const all = n;
      for (const q of guests) { if (n < 1) break; const bite = Math.min(2, n, (100 - q.body.food) / 11); if (bite < 0.3) continue; n -= use(w, p, bite); q.body.food = clamp(q.body.food + 12 * bite, 0, 100); q.body.stress = clamp(q.body.stress - 6, 0, 100); if (q.id !== p.id) feel(w, q, p, 0.05, 0.03, 'They fed you at a feast'); w.touch(q); }
      if (all - n > 2) w.happen({ kind: 'feast.held', filter: 'people', text: `${p.name} fed ${guests.length} people at a feast`, people: [p.id], pos: w.at(p) }, { sight: 40, tell: (q) => `${cap(w.nameFor(q, p))} feeds everybody who comes.`, salience: 0.4, cues: ['feast', p.name] }); return [wait(w, p, 25, 45, 'laugh', 'feeding everybody who comes', { gain: { stress: -8 } })];
    } },
  { name: 'giving to the poor', means: 'bring food to somebody who has less than you', as: 'bringing food to somebody', minutes: 25, listed: true,
    pull(w, p, c) { if (c.age < 16 || !day(c) || w.now - (p.routine?.last['giving to the poor'] ?? -1e12) < DAY || houseStore(w, p) < 10) return 0; const v = (has(p, 'generous') ? 0.8 : 0) + (has(p, 'merciful') ? 0.6 : 0) + (has(p, 'devout') ? 0.3 : 0) + 0.6 * way(p, 'share') + 0.3 * way(p, 'faith') - 0.4 * greed(p); return v > 0.3 && poor(w, p) ? v : 0; },
    lay(w, p, _c, r) { const d = (r.data ??= {}), q = w.person(d.to as Id | undefined) ?? poor(w, p); if (!q?.alive || d.done) return null; d.to = q.id; if (!near(w, p, w.at(q))) { if (d.went) return null; d.went = 1; return [go(id(q.id))]; } d.done = 1; const n = handOver(w, p, q, clamp(houseStore(w, p) * 0.2, 2, 9)); if (n < 1) return null; feel(w, q, p, 0.14, 0.05, 'They gave you food when you had little'); w.remember(q, `${cap(w.nameFor(q, p))} gave me food when I had little.`, { salience: 0.6, cues: ['food', w.nameFor(q, p)] }); w.happen({ kind: 'alms.given', filter: 'people', text: `${p.name} gave ${q.name} ${Math.round(n)} portions of food`, people: [p.id, q.id], pos: w.at(p) }, { sight: 20 }); return [wait(w, p, 1, 3, 'talk', 'bringing food to somebody', { with: q.id })]; } },
];
/** Eat out of a household's store. */
export function use(w: World, p: Person, n: number): number { let left = n; for (const q of household(w, p)) for (const t of [...larders(w).get(q.id) ?? []]) { if (left <= 0) break; if (t.owner !== q.id || !fresh(w, t)) continue; const k = Math.min(left, t.portions!); t.mass = Math.max(0.05, t.mass * (1 - (k / t.portions!) * 0.9)); t.portions! -= k; left -= k; if (t.portions! < 0.1) w.destroy(t, 'used up'); else w.touchThing(t); } return n - left; }
const poor = (w: World, p: Person): Person | undefined => w.humans().filter((q) => q.island === p.island && !together(p, q) && w.age(q) >= 10 && w.conscious(q) && !q.asleep && q.body.food < 60 && houseStore(w, q) < 3).sort((a, b) => a.body.food - b.body.food)[0];
export type { Plant };
