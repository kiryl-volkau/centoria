// Ordinary days. Hunger, sleep, trades, small children, company and weather give everybody something to do without asking a mind.
// Nothing here decides anything that matters: no words, no promises, no plans. Quarrels have their own habits in quarrel.ts. A mind may break in at any moment.
import { DAY, HOUR, MINUTE, SECOND, dateOf, type Id, type Vec3 } from '../shared/units.ts';
import type { Anim, ThingModel } from '../shared/scene.ts';
import type { Step } from '../shared/mind.ts';
import type { Person, Plant, Project, Routine, Structure, Thing } from './state.ts';
import type { World } from './world.ts';
import { UNDER } from './under.ts';
import { MODS } from './modules-switch.ts';
import { BODY } from './strange-switch.ts';
import { TEXT, type Sort } from './nearby.ts';
import { id, spot, type Habit } from './habit.ts';
import { ARMS, DEALS, VERBS, atHand, cap, closed, nearTool, pagesOf, placeIn, placeOf, thingOf, gettable, reachable, readingOf, resolve, room, shunned, signTo, vesselNear, waterNear } from './verbs.ts';
import { leaning, yearning, friends, suits, tieOf } from './ties.ts';
import { startPlay } from './company.ts';
import { craftOf, plotNear, wants } from './craft.ts';
import { SKILLED, answer, archer, armed, away, best, offenders, temper } from './fight.ts';
import { MEMORY } from './fading.ts';
import { dreads, metOf } from './kith.ts';
import { astray, drawOfSea, landed, leftBehind, openShores, overdue, roof, sail, setOut, shoreOf, sight, slip, passage, staying, tripOf, unburden, wild, wish } from './crossing.ts';
import { stream } from './roam.ts';
import { emptyHomes, restless } from './village.ts';
import { LORE } from './lore.ts';
import { ripen as ripenText } from './russian.ts';
import { latin } from '../minds/language/natural.ts';
import { HANDED, HOUSE } from './scribe.ts';
import { DIVINE } from './divine-switch.ts';
import { PRAYING, prayed } from './prayers.ts';
import { MASTERY, entry, inHand, literate, mayMake, untaught } from './arts.ts';
import { MASTERS, depth } from './mastery.ts';
import { FORMS, YARD, duelOf, pick } from './forms.ts';
import { KNIGHTS, SERVICE } from './knights.ts';
import { QUARREL, admonished, friction } from './quarrel.ts';
import { custom, habitOf, way } from './ways.ts';
import { floating, gap, practised } from './matter.ts';
import { seek, tilt, soulOf } from './soul.ts';
import { PRACTICE, touched } from './gifted.ts';
import { fleece, isWild, udder } from './animals.ts';
import { HUSBANDRY } from './herds.ts';
import { wildNear } from './land.ts';
import { LINK } from './plans.ts';
import { ROOMS } from './rooms-switch.ts';
import { DWELLING, GREAT } from '../shared/works.ts';
import { doorSpot } from '../shared/house.ts';
import { watchPosts, worksOf, yardOf } from './works.ts';
import { SICKBED, bedridden, keepsAway } from './nursing.ts';
import { ONLOOKING } from './onlooking.ts';
import { matter } from './whereabouts.ts';
import { belongs, boarded, bringHome, entrust, entrusted, holderOf, fedBy, together, mayWork, perHead, reaps } from './estate.ts';
import { bondsOf, worksFor } from './bonds.ts';
import { isLord, seatOf } from './crown.ts';
import { RITES, riteDue } from './rite.ts';
import { given } from './boons.ts';
import { sickness } from './illness.ts';
import { wake } from './life.ts';
import { extents } from './catalog.ts';
import { pieceOfTheirs, underWay } from './begun.ts';
import { witOf } from './wits.ts';
import { chance, clamp, dist2, hash } from './util.ts';
import { callName, raceOf } from './peoples.ts';
import { TENDER } from './money-switch.ts';

export interface Ctx { h: number; day: number; age: number; light: number; rain: number; cold: boolean; home?: Structure; centre: Vec3; site: Id; roll(k: string): number }
export interface Occupation {
  name: string; means: string; as: string;
  /** Usual length in minutes. */
  minutes: number;
  /** Offered to a mind as an everyday occupation. */
  listed?: boolean;
  /** Pull of habit, 0 for never. */
  pull(w: World, p: Person, c: Ctx): number;
  /** The next few steps, or null when there is nothing left to do. */
  lay(w: World, p: Person, c: Ctx, r: Routine): Habit[] | null;
}

// ------------------------------------------------------------ small helpers
/** Length of one stretch of an activity in minutes. Short and varied while somebody may be watching, long when years go by. */
const span = (w: World, p: Person, least: number, most: number, k = ''): number => (least + (most - least) * chance(p.id, w.now, k)) * (w.speed <= 1 ? 1 : w.speed < 3000 ? 4 : 9);
/** Whether people run for water when something burns. */
const QUENCH: boolean = true;
const wait = (w: World, p: Person, least: number, most: number, anim: Anim, as: string, o: Partial<Habit> = {}): Habit => ({ verb: 'wait', minutes: span(w, p, least, most, as), anim, as, ...o });
const go = (target: string, manner?: string): Habit => ({ verb: 'go', target, ...(manner ? { manner } : {}) });
const near = (w: World, p: Person, at: Vec3, r = 1.8): boolean => dist2(w.at(p), at) <= r;
export const routineOf = (w: World, p: Person): Routine => (p.routine ??= { startT: w.now, untilT: 0, last: {}, thinkT: w.now + chance(p.id, 'first') * 3 * MINUTE });
const homeOf = (w: World, p: Person): Structure | undefined => w.store.t.structure.get(roof(w, p) ?? '');
const members = (w: World, p: Person): Person[] => { const h = roof(w, p); return h ? w.humans().filter((q) => q.id === p.id || roof(w, q) === h) : [p]; };
/** Somebody else's house is not a larder, unless the need is desperate. */
export function mayUse(w: World, p: Person, t: Thing): boolean {
  if (t.lock?.locked || t.restricted || !t.held && !t.inside && w.space.depth(t.pos[0], t.pos[2]) > 0.6) return false; if (t.owner && t.owner !== p.id) { const o = w.person(t.owner); if (o && o.alive && o.home !== p.home && o.home !== roof(w, p) && !entrusted(w, p, t) && !(t.model === 'food' && fedBy(w, p, o))) return false; }
  const at = w.posOfThing(t), st = w.space.insideOf(at[0], at[2]); return !st || !(st.household || DWELLING.has(st.kind)) || st.id === roof(w, p) || boarded(w, p, st.id) || !w.humans().some((q) => q.home === st.id);
}
/** Seed belongs to whoever sows it, under whatever roof it was put away. */
const shared = (w: World, t: Thing): boolean => t.model === 'seed' && !t.lock?.locked && !t.restricted && !w.person(t.owner)?.alive;
/** The closest thing that will do. Naming the only sorts that could ever do saves looking at everything else. */
export function nearest(w: World, from: Vec3, r: number, ok: (t: Thing) => boolean, sorts?: readonly Sort[]): Thing | undefined {
  return w.store.near.closest(from, r, (t) => ok(t) && !shunned(w, t.id, from), sorts);
}
const within = (w: World, st: Structure): Thing[] => [...w.around(st.pos, Math.hypot(st.w, st.d) / 2 + 0.3)].filter((t) => { const a = w.posOfThing(t); return w.space.insideOf(a[0], a[2])?.id === st.id; });
const tool = (w: World, p: Person, r: number, ...m: ThingModel[]): Thing | undefined => w.held(p).find((t) => m.includes(t.model)) ?? nearest(w, w.at(p), r, (t) => m.includes(t.model) && gettable(w, t) && mayUse(w, p, t), m);
/** Fetch something first unless it is in hand. */
export function fetch(w: World, p: Person, r: Routine, t: Thing, amount?: number): Habit[] {
  if (t.held?.person === p.id) return []; const took = ((r.data ??= {}).took ??= []) as Id[], full = !room(w, p, t), down: Habit[] = full ? w.held(p).filter((x) => !x.attached && x.held!.slot !== 'back').map((x) => ({ verb: 'put', target: id(x.id) })) : []; took.push(t.id); if (took.length > 12) took.shift();
  return [...down, { verb: 'take', target: id(t.id), ...(amount ? { amount } : {}) }];
}
/** The small movements before a piece of handwork somebody has decided on: the knife or the cord from the shelf of the same room, and the two pieces laid against each other. */
export function errand(w: World, p: Person, s: Step): Habit[] | undefined {
  const r = routineOf(w, p), a = thingOf(w, p, s.target), b = thingOf(w, p, s.other); if (!a) return undefined;
  const bring = (...m: ThingModel[]): Habit[] | undefined => { if (nearTool(w, p, ...m)) return undefined; const t = atHand(w, p, ...m); return t && mayUse(w, p, t) ? fetch(w, p, r, t) : undefined; };
  if (s.verb === 'shape') return a.material === 'clay' ? undefined : bring('knife', 'axe');
  if (s.verb === 'cut') return ['cloth', 'fiber', 'paper', 'leather'].includes(a.material) ? bring('knife', 'needle') : bring('saw', 'handsaw', 'axe');
  if (s.verb !== 'join' || !b || a === b) return undefined;
  const mine = (t: Thing): boolean => t.held?.person === p.id;
  if (a.held && !mine(a) || b.held && !mine(b)) return undefined;
  if (mine(a) || mine(b) || gap(a, b) > 0.4) return a.fixed ? undefined : [...(mine(b) ? [{ verb: 'put', target: id(b.id) } as Habit] : []), ...(mine(a) ? [] : fetch(w, p, r, a)), { verb: 'put', target: id(a.id), other: id(b.id), manner: 'on' }];
  return (s.manner ?? 'lash') === 'lash' ? bring('rope', 'cord_reel') : bring('fastener');
}
/** A free place to sit near a point, not further than r from it. */
export function seatNear(w: World, p: Person, at: Vec3, r: number): Thing | undefined {
  const taken = new Map<Id, number>(); for (const q of w.living()) if (q.seat && q.id !== p.id) taken.set(q.seat, (taken.get(q.seat) ?? 0) + 1);
  return nearest(w, at, r, (t) => (t.model === 'bench' || t.model === 'stool') && !t.id.endsWith('.seat') && Math.abs(t.quat[0]) < 0.3 && Math.abs(t.quat[2]) < 0.3 && (taken.get(t.id) ?? 0) < places(t), ['bench', 'stool']);
}
export const places = (t: Thing): number => (t.model === 'bench' ? Math.max(1, Math.floor(extents(t.shape)[0] / 0.55)) : 1);
/** A free point on open ground around a centre. */
function around(w: World, p: Person, at: Vec3, least: number, most: number, k: string): [number, number] | undefined {
  for (let i = 0; i < 8; i++) { const a = chance(p.id, w.now, k, i) * 6.283, d = least + (most - least) * chance(p.id, w.now, k, i, 'd'), x = at[0] + Math.cos(a) * d, z = at[2] + Math.sin(a) * d; if (w.space.footing(x, z) % 2 === 1 && w.space.depth(x, z) < -0.35) return [x, z]; }
  return undefined;
}
const plantsNear = function* (w: World, at: Vec3, r: number, kinds: string[]): Generator<Plant> { wildNear(w, at[0], at[2], r); yield* w.store.plots.about(at[0], at[2], r, (l) => kinds.includes(l.kind) && Math.hypot(l.x - at[0], l.z - at[2]) < r); };
const CROP = ['greens', 'roots', 'grain', 'flax'], NIGHT_FROM = (p: Person, age: number): number => (age < 8 ? 19.8 : age < 12 ? 20.6 : age < 18 ? 21.8 : age > 60 ? 20.8 : 21.4) + chance(p.id, 'bedtime') * 1.1;
const trait = (p: Person, ...words: string[]): boolean => p.dispositions.some((d) => words.some((x) => d.toLowerCase().includes(x)));
export const isInfant = (w: World, p: Person): boolean => w.age(p) < 3;
/** Whoever looks after a small child for this part of the day. */
export function minderOf(w: World, c: Person): Person | undefined {
  const part = Math.floor(w.now / (4 * HOUR)), able = (q: Person | undefined): q is Person => !!q?.alive && !q.being && q.id !== c.id && q.island === c.island && w.age(q) >= 14 && q.posture !== 'collapsed' && q.body.vitality > 25;
  const pick = (l: (Person | undefined)[]): Person | undefined => l.filter(able).sort((a, b) => Number(a.asleep) - Number(b.asleep) || hash(c.id, a.id, part) - hash(c.id, b.id, part))[0];
  return pick(c.caregivers.map((x) => w.person(x))) ?? pick(c.parents.map((x) => w.person(x))) ?? pick(w.humans().filter((q) => q.home === c.home)) ?? pick(w.humans().filter((q) => w.age(q) > 18).sort((a, b) => tieOf(b, c).closeness - tieOf(a, c).closeness).slice(0, 3));
}
function charge(w: World, p: Person): Person | undefined { if (w.age(p) < 14) return undefined; for (const c of w.humans()) if (c.island === p.island && w.age(c) < 3 && c.id !== p.id && minderOf(w, c)?.id === p.id) return c; return undefined; }

export function bedOf(w: World, p: Person): Thing | undefined {
  const own = w.thing(p.bed); if (own && (own.model === 'bed' || own.model === 'cot') && !own.held && homeOf(w, p) && w.space.insideOf(own.pos[0], own.pos[2])?.id === roof(w, p)) return own;
  const st = homeOf(w, p); if (!st) return undefined; const small = w.age(p) < 3, all = within(w, st).filter((t) => t.model === 'bed' || t.model === 'cot'), used = new Map<Id, Person[]>();
  for (const q of members(w, p)) if (q.id !== p.id && q.bed) used.set(q.bed, [...(used.get(q.bed) ?? []), q]);
  const mate = members(w, p).find((q) => p.partners.includes(q.id) && q.bed), free = all.filter((t) => !used.has(t.id)).sort((a, b) => Number(b.model === 'cot') - Number(a.model === 'cot'));
  const got = small ? free.find((t) => t.model === 'cot') ?? free[0] : free.filter((t) => t.model === 'bed' && extents(t.shape)[2] * (1) > w.height(p) - 0.05).at(-1) ?? free.filter((t) => t.model === 'bed').at(-1) ?? (mate ? w.thing(mate.bed) : undefined) ?? all.find((t) => t.model === 'bed' && (used.get(t.id)?.length ?? 0) < 2 && w.age(p) < 14);
  if (got) { p.bed = got.id; w.touch(p); } return got;
}

// ------------------------------------------------------------ needs
const portions = (t: Thing): number => (t.model === 'food' ? t.portions ?? 0 : 0);
const spoiled = (w: World, t: Thing): boolean => !!t.spoilT && t.spoilT < w.now;
const ownStore = (w: World, p: Person, t: Thing): number => { const a = w.posOfThing(t), st = w.space.insideOf(a[0], a[2]); return st && st.id === roof(w, p) ? 0 : 1; };
const pantry = new Map<string, { t: number; ids: Id[] }>();
/** Where food lies hardly changes from one minute to the next, so an island's stores are listed now and then. */
function* foodAround(w: World, p: Person, r: number): Generator<Thing> {
  const at = w.at(p); if (r < 30) { yield* w.around(at, r); return; } const cx = Math.floor(at[0] / 96), cz = Math.floor(at[2] / 96), k = `${w.seed} ${cx} ${cz} ${r}`; let c = pantry.get(k);
  if (!c || w.now < c.t || w.now - c.t > 4 * MINUTE) { if (pantry.size > 200) pantry.clear(); const mid: Vec3 = [(cx + 0.5) * 96, 0, (cz + 0.5) * 96]; pantry.set(k, (c = { t: w.now, ids: [...w.store.t.thing.values()].filter((t) => !t.gone && t.model === 'food' && dist2(w.posOfThing(t), mid) < r + 70).map((t) => t.id) })); }
  for (const x of c.ids) { const t = w.thing(x); if (t && !t.gone && !t.held && dist2(w.posOfThing(t), at) < r) yield t; }
}
export function findFood(w: World, p: Person, r = 160, cooked = true): Thing | undefined {
  const from = w.at(p), desperate = p.body.food < 8; let best: Thing | undefined, score = Infinity;
  for (const t of [...w.held(p), ...foodAround(w, p, r)]) { const off = spoiled(w, t); if (portions(t) < 1 || off && !desperate) continue; let s = (off ? 400 : 0) + dist2(w.posOfThing(t), from) + (t.held ? -30 : 0) + (cooked && t.special?.kind === 'cooked' ? -45 : 0); if (s >= score) continue; s += ownStore(w, p, t) * 12; if (s >= score || !t.held && (!gettable(w, t) || !desperate && !mayUse(w, p, t))) continue; best = t; score = s; }
  return best;
}
/** Something fresh to put over the fire, enough for more than one mouth. */
function uncooked(w: World, p: Person): Thing | undefined {
  const from = w.at(p); let best: Thing | undefined, score = Infinity; for (const t of foodAround(w, p, 160)) { if (portions(t) < 2 || t.special?.kind === 'cooked' || spoiled(w, t)) continue; const s = dist2(w.posOfThing(t), from) + ownStore(w, p, t) * 12; if (s < score && gettable(w, t) && mayUse(w, p, t)) { best = t; score = s; } } return best;
}
function meal(w: World, p: Person): Habit[] | null {
  const f = findFood(w, p); if (!f) return null; const at = w.posOfThing(f), out: Habit[] = [], per = f.special?.kind === 'cooked' ? 14 : 11, n = clamp(Math.ceil((92 - p.body.food) / per), 1, 3), seat = p.body.food > 12 ? seatNear(w, p, at, 2.3) : undefined;
  if (!f.held && !reachable(w, f)) { const b = id(f.inside!); out.push(go(b), { verb: 'open', target: b }); }
  if (f.held) { const s = seatNear(w, p, w.at(p), 12); if (s) out.push({ verb: 'sit', target: id(s.id) }); }
  else if (seat) out.push({ verb: 'sit', target: id(seat.id) }); else if (!near(w, p, at)) out.push(go(id(f.id)));
  out.push({ verb: 'eat', target: id(f.id), amount: n }); if (w.speed <= 1) out.push(wait(w, p, 0.6, 2, 'look_around', 'sitting over an empty bowl', { settled: true }));
  return out;
}
function drink(w: World, p: Person): Habit[] | null {
  const at = w.at(p); if (waterNear(w, p) || vesselNear(w, p)) return [{ verb: 'drink' }];
  /* A well behind a wall is no well for whoever stands outside: where the way failed today, the next one is tried. */ const shut = (k: Id): boolean => (p.routine?.last['!at ' + k] ?? 0) > w.now;
  let best: Vec3 | undefined, d = Infinity, ref = ''; const land = w.space.islandOf(at[0], at[2]); for (const s of w.store.t.structure.values()) if (s.kind === 'well') { let n = dist2(s.pos, at); if (w.space.islandOf(s.pos[0], s.pos[2]) !== land) n += 1e4; if (shut(s.id)) n += 2e3; if (n < d) { d = n; best = s.pos; ref = id(s.id); } }
  const v = nearest(w, at, d < 200 ? 60 : 260, (t) => (t.special?.kind === 'water' || !t.special && ['jar', 'barrel', 'bucket'].includes(t.model) && (t.state?.fill ?? 0) > 0.15 && mayUse(w, p, t)) && w.space.islandOf(w.posOfThing(t)[0], w.posOfThing(t)[2]) === land && reachable(w, t) && !shut(t.id), ['jar', 'barrel', 'bucket', '#water']); if (v && dist2(w.posOfThing(v), at) < d) { best = w.posOfThing(v); ref = id(v.id); }
  if (w.terrain.wide && d > 200 && !(v && dist2(w.posOfThing(v), at) < 200)) { const s = stream(w, at); if (s && !shut(s.id)) { best = s.pos; ref = id(s.id); } else if (best && w.age(p) < 12 && dist2(best, at) > 400) return null; }
  if (ref && p.routine) (p.routine.data ??= {}).water = ref.slice(1); return best && ref ? [go(ref), { verb: 'drink' }] : null;
}
function warm(w: World, p: Person, c: Ctx): Habit[] | null {
  const fire = nearest(w, w.at(p), 70, (t) => t.model === 'hearth' && (t.state?.burning ?? 0) > 0 && mayUse(w, p, t), ['hearth']);
  if (fire && (!c.home || dist2(fire.pos, w.at(p)) < 12)) return [...(near(w, p, fire.pos, 2.2) ? [] : [go(id(fire.id))]), wait(w, p, 3, 7, 'warm_hands', 'warming up by the fire', { face: fire.pos })];
  const hearth = c.home ? within(w, c.home).find((t) => t.model === 'hearth') : undefined; if (hearth) { const s = light(w, p, hearth); if (s) return [...s, wait(w, p, 3, 6, 'warm_hands', 'warming up by the fire', { face: hearth.pos })]; return p.inside === c.home!.id ? [wait(w, p, 5, 9, 'shiver', 'keeping out of the cold')] : [go(id(hearth.id))]; }
  return fire ? [go(id(fire.id)), wait(w, p, 3, 7, 'warm_hands', 'warming up by the fire', { face: fire.pos })] : c.home && p.inside !== c.home.id ? [go(id(c.home.id))] : null;
}
/** Light a hearth, bringing wood if none lies by it. */
export function light(w: World, p: Person, hearth: Thing): Habit[] | null {
  if ((hearth.state?.burning ?? 0) > 0 && (hearth.fuel ?? 0) > 2) return []; const wood = nearest(w, hearth.pos, 4, (t) => t.model === 'firewood' && t.wet < 0.5);
  if (wood || (hearth.fuel ?? 0) > 0 && !(hearth.state?.burning)) return [{ verb: 'kindle', target: id(hearth.id) }];
  const mine = w.held(p).find((t) => t.model === 'firewood' && t.wet < 0.5); if (mine) return [go(id(hearth.id)), { verb: 'put', target: id(mine.id), other: id(hearth.id), manner: 'beside' }, { verb: 'kindle', target: id(hearth.id) }];
  const far = nearest(w, w.at(p), 140, (t) => t.model === 'firewood' && t.wet < 0.5 && mayUse(w, p, t) && reachable(w, t), ['firewood']); if (!far) return null;
  return [...fetch(w, p, routineOf(w, p), far, 9), go(id(hearth.id))];
}
/** The great hall of the place, for whoever may sit down in it. One that nobody holds is everybody's, one that is held is for the house of its holder and for those who work for them. */
const hallFor = (w: World, p: Person): Structure | undefined => { for (const g of w.store.t.raising.values()) { if (g.island !== p.island) continue; const st = LINK.hall?.(w, g.id); if (!st) continue; const o = holderOf(w, g.id); if (!o || o.id === p.id || together(p, o) || worksFor(w, p, o)) return st; } return undefined; };
/** A bed there that nobody calls their own and nobody lies in, for whoever has none at home. */
const guestBed = (w: World, p: Person): Thing | undefined => { const st = w.age(p) >= 14 ? hallFor(w, p) : undefined; return st && within(w, st).find((t) => t.model === 'bed' && mayUse(w, p, t) && !w.living().some((q) => q.id !== p.id && (q.bed === t.id || q.seat === t.id))); };
function toBed(w: World, p: Person, c: Ctx): Habit[] {
  if (p.bed && !roof(w, p)) p.bed = undefined;
  if (p.body.energy >= 78) return p.inside && p.inside === c.home?.id ? [wait(w, p, 8, 20, 'idle', 'sitting quietly', { settled: true })] : c.home ? [go(id(c.home.id))] : [wait(w, p, 8, 20, 'idle', 'sitting quietly')];
  const bed = bedOf(w, p) ?? guestBed(w, p); // Whoever has no bed sleeps on the floor at home, if home is not a journey away.
  return [...stow(w, p), ...(!bed && c.home && p.inside !== c.home.id && dist2(c.home.pos, w.at(p)) < 500 ? [go(id(c.home.id))] : []), { verb: 'sleep', ...(bed ? { target: id(bed.id) } : {}), minutes: 620 }];
}
/** How much of one kind lies under somebody's own roof. */
const hoard = (w: World, p: Person, t: Thing): number => { const st = homeOf(w, p); return st ? within(w, st).reduce((n, x) => n + (x.model !== t.model ? 0 : t.model === 'firewood' ? x.fuel ?? 6 : spoiled(w, x) ? 0 : x.portions ?? 0), 0) : 0; };
/** Put back what habit had picked up. Things the person chose to carry stay with them. */
export function stow(w: World, p: Person): Habit[] {
  const r = routineOf(w, p), took = [...((r.data?.took ?? []) as Id[]), ...w.held(p).filter((t) => (t.madeBy === p.id || w.speed > 1 && ['food', 'herb', 'rope', 'seed', 'firewood'].includes(t.model)) && !t.attached && (t.owner === undefined || belongs(w, t)) && !tripOf(p)?.gear?.includes(t.id) && (!ARMS.includes(t.model) || w.held(p).some((x) => x.id !== t.id && x.model === t.model))).map((t) => t.id)]; if (!took.length) return []; const out: Habit[] = [];
  for (const t of w.held(p)) {
    if (!took.includes(t.id) || t.attached) continue; const at = w.at(p); if (belongs(w, t)) { out.push(...bringHome(w, p, t)); if (out.length > 5) break; continue; }
    const h = roof(w, p), full = t.model === 'seed' || t.model === 'food' && hoard(w, p, t) > members(w, p).length * 6 || t.model === 'firewood' && hoard(w, p, t) > 24, shared = (b: Thing): boolean => !full || w.space.insideOf(b.pos[0], b.pos[2])?.id !== h, pick = (r: number, ok: (b: Thing) => boolean, sorts: Sort[]): Thing | undefined => (full ? nearest(w, at, r, (b) => shared(b) && ok(b), sorts) : undefined) ?? nearest(w, at, r, ok, sorts);
    const goal = t.model === 'food' || t.model === 'herb' || t.model === 'seed' ? pick(120, (b) => (b.model === 'table' && t.model === 'food' || ['crate', 'shelf', 'basket', 'barrel'].includes(b.model)) && mayUse(w, p, b) && !closed(b) && !!w.space.insideOf(b.pos[0], b.pos[2]) && (!b.holds || w.contents(b).length < b.holds), ['table', 'crate', 'shelf', 'basket', 'barrel'])
      : t.model === 'firewood' ? pick(120, (b) => (b.model === 'firewood' || b.model === 'hearth') && mayUse(w, p, b), ['firewood', 'hearth'])
      : t.text ? nearest(w, at, 90, (b) => b.model === 'shelf' && mayUse(w, p, b) && w.contents(b).length < (b.holds ?? 0), ['shelf'])
      : nearest(w, at, 90, (b) => (b.model === 'workbench' || b.model === 'shelf' || b.model === 'chest' && !!b.open) && mayUse(w, p, b) && (!b.holds || w.contents(b).length < b.holds), ['workbench', 'shelf', 'chest']);
    if (goal) out.push(go(id(goal.id)), { verb: 'put', target: id(t.id), other: id(goal.id), manner: goal.holds ? 'in' : goal.model === 'firewood' || goal.model === 'hearth' ? 'beside' : 'on' }); else out.push({ verb: 'put', target: id(t.id) });
    if (out.length > 5) break;
  }
  r.data!.took = []; return out;
}

// ------------------------------------------------------------ occupations
const day = (c: Ctx, from = 6.3, to = 19): boolean => c.h >= from && c.h < to && c.light > 0.2;
const dry = (c: Ctx): number => (c.rain > 0.5 ? 0.08 : c.rain > 0.15 ? 0.45 : 1);
const by = (p: Person, ...t: string[]): number => (p.trade && t.includes(p.trade) ? 5 : 1);
const grown = (c: Ctx): number => (c.age < 8 ? 0 : c.age < 14 ? 0.5 : c.age > 72 ? 0.35 : c.age > 62 ? 0.7 : 1);
const loose = (w: World, c: Ctx, m: ThingModel, r = 130): Thing[] => [...w.around(c.centre, r)].filter((t) => t.model === m);
/** Stand at a fixture and work with a tool or bare hands. */
const at = (w: World, p: Person, t: Thing | undefined, anim: Anim, as: string, skill: string, least = 1.5, most = 5): Habit[] | null => (!t ? null : [...(near(w, p, w.posOfThing(t), 1.9) ? [] : [go(id(t.id))]), wait(w, p, least, most, anim, as, { face: w.posOfThing(t), gain: { ...(inHand(p, skill) || (p.skills[skill] ?? 0) < 12 ? { skill, amount: 0.25 } : {}), stress: -1 } })]);
const known = new Map<string, { t: number; v: number }>();
/** Village-wide counts are looked up now and then, not at every step. */
function tally(w: World, c: Ctx, what: string, count: () => number): number { const k = w.seed + c.site + what, o = known.get(k); if (o && w.now >= o.t && w.now - o.t < 40 * MINUTE) return o.v; const v = count(); known.set(k, { t: w.now, v }); return v; }
const people = (w: World, c: Ctx): number => tally(w, c, 'people', () => w.humans().filter((q) => q.island === c.site).length);
const larder = (w: World, c: Ctx): number => tally(w, c, 'food', () => loose(w, c, 'food').reduce((n, t) => n + (spoiled(w, t) || belongs(w, t) ? 0 : portions(t)), 0)) / Math.max(1, people(w, c)) + perHead(w, c.home?.id);
const woodpile = (w: World, c: Ctx): number => tally(w, c, 'wood', () => { const lived = new Set(w.humans().map((q) => q.home)); return loose(w, c, 'firewood').reduce((n, t) => { const st = w.space.insideOf(t.pos[0], t.pos[2]); return n + (st && lived.has(st.id) ? 0.25 : 1) * (t.fuel ?? 6); }, 0); }) / Math.max(1, people(w, c));
const has = (w: World, c: Ctx, m: ThingModel): number => tally(w, c, 'has ' + m, () => loose(w, c, m).length);
/** Everyday things a village keeps making, with the number per head it is content with. */
export const WARES: [ThingModel, string, string, number][] = [['basket', 'weaving', 'basket', 0.5], ['blanket', 'weaving', 'blanket', 1], ['cloth', 'weaving', 'cloth', 0.3], ['stool', 'carpentry', 'stool', 0.9], ['broom', 'carpentry', 'broom', 0.3], ['box', 'carpentry', 'box', 0.5], ['bowl', 'pottery', 'bowl', 1.1], ['jar', 'pottery', 'jar', 0.6], ['pot', 'pottery', 'pot', 0.35], ['rope', 'weaving', 'rope', 0.35], ['doll', 'weaving', 'doll', 0.12], ['ball', 'weaving', 'ball', 0.12], ['flute', 'carpentry', 'flute', 0.1], ['lantern', 'smithing', 'lantern', 0.6], ['bed', 'carpentry', 'bed', 0.8], ['bucket', 'carpentry', 'bucket', 0.4], ['fishing_rod', 'carpentry', 'fishing rod', 0.15],
  ['axe', 'smithing', 'axe', 0.12], ['knife', 'smithing', 'knife', 0.35], ['hammer', 'smithing', 'hammer', 0.1], ['handsaw', 'smithing', 'handsaw', 0.08], ['hoe', 'smithing', 'hoe', 0.14], ['needle', 'smithing', 'needle', 0.3],
  ['spear', 'carpentry', 'spear', 0.12], ['bow', 'carpentry', 'bow', 0.12], ['arrow', 'carpentry', 'arrows', 0.16], ['shield', 'carpentry', 'shield', 0.14], ['club', 'carpentry', 'club', 0.1], ['sword', 'smithing', 'sword', 0.14],
  ...(MASTERY.on ? [['armour', 'weaving', 'padded coat', 0.05], ['helmet', 'smithing', 'iron cap', 0.05], ['armour', 'smithing', 'ring coat', 0.08], ['helmet', 'smithing', 'closed helmet', 0.08], ['armour', 'smithing', 'plate armour', 0.1]] as [ThingModel, string, string, number][] : [])];
/** How far a village leans to weapons: the temper of its grown people and what they have seen done to one another. */
const mood = (w: World, c: Ctx): number => tally(w, c, 'mood', () => { const all = w.humans().filter((q) => q.island === c.site && w.age(q) >= 16); return Math.round(100 * clamp(0.12 + all.reduce((n, q) => n + temper(q) * 0.5 + way(q, 'arms') * 0.6 + (offenders(w, q).length ? 0.5 : 0), 0) / Math.max(1, all.length), 0.04, 1)); }) / 100;
/** Weapons are counted wherever they are, on a back or under a lid. */
const stock = (w: World, c: Ctx, m: ThingModel): number => (!ARMS.includes(m) ? has(w, c, m) : tally(w, c, 'arms ' + m, () => w.store.near.number(m, (t) => dist2(w.posOfThing(t), c.centre) < 160)));
const wanted = (w: World, c: Ctx, m: ThingModel, per: number): number => per * people(w, c) * (ARMS.includes(m) ? 3 * mood(w, c) : 1) + (m === 'spear' ? tally(w, c, 'guards', () => w.humans().filter((q) => q.trade === 'guard' && q.island === c.site).length) : 0) + (MASTERY.on && m === 'sword' ? tally(w, c, 'knights', () => w.humans().filter((q) => q.knight && !q.knight.fallen && q.island === c.site && !w.held(q).some((t) => t.model === 'sword')).length) : 0);
const LIKE: Record<string, (t: Thing) => boolean> = {
  timber: (t) => ['log', 'plank'].includes(t.model) && t.mass < 40 && Math.max(...extents(t.shape)) > 0.36, wood: (t) => ['plank', 'offcut', 'firewood'].includes(t.model) && t.mass < 40, fibre: (t) => t.model === 'rope' && (t.special?.kind === 'fibre' || /fibre|flax|reed/.test(t.name)), tie: (t) => t.model === 'rope' && !t.special && !/fibre|flax|reed/.test(t.name) || t.model === 'cord_reel',
  cloth: (t) => t.model === 'cloth', clay: (t) => t.material === 'clay' && !t.holds && !['jar', 'pot', 'bowl'].includes(t.model) && t.mass < 40, stone: () => false, cover: () => false, sheets: (t) => t.model === 'sheet' && !t.text,
  iron: (t) => t.model === 'part' && t.material === 'iron', ore: (t) => t.special?.kind === 'ore',
};
/** The only sorts among which each material is found. */
const SORTS: Record<string, Sort[]> = { timber: ['log', 'plank'], wood: ['plank', 'offcut', 'firewood'], fibre: ['rope'], tie: ['rope', 'cord_reel'], cloth: ['cloth'], stone: [], cover: [], sheets: ['sheet'], iron: ['part'], ore: ['#ore'] };
/** A piece of material still to be brought to the bench, undefined when all is there, null when the village has none. */
function material(w: World, p: Person, name: string, bench: Thing): Thing | undefined | null {
  const c = craftOf(name), hub = w.posOfThing(bench); if (!c) return null;
  for (const [k, n] of Object.entries(c.need ?? {})) {
    const count = (t: Thing): number => (['fibre', 'tie', 'sheets'].includes(k) ? t.portions ?? 0 : t.mass), ok = (t: Thing): boolean => LIKE[k]!(t) && !t.fixed && !t.text && !t.attached && gettable(w, t) && mayUse(w, p, t) && w.assembly(t.id).length < 2, have = [...w.held(p), ...w.around(hub, 5)].filter(ok).reduce((s, t) => s + count(t), 0); if (have >= n) continue;
    return nearest(w, hub, 140, (t) => ok(t) && dist2(t.pos, hub) > 5 && !t.held, SORTS[k]) ?? null;
  }
  return undefined;
}
/** The tool a piece of work asks for, in the same terms as its material. */
function implement(w: World, p: Person, name: string, bench: Thing): Thing | undefined | null {
  const c = craftOf(name), hub = w.posOfThing(bench); if (!c?.tool) return undefined; const fits = (t: Thing): boolean => c.tool!.includes(t.model);
  if (w.held(p).some(fits) || [...w.around(hub, 5)].some((t) => fits(t) && reachable(w, t) && mayUse(w, p, t))) return undefined;
  return nearest(w, hub, 140, (t) => fits(t) && !t.held && !t.fixed && !shunned(w, t.id, w.at(p)) && gettable(w, t) && mayUse(w, p, t), c.tool as ThingModel[]) ?? null;
}
/** Iron does not lie about. Rusty earth is dug by the shore, smelted into a bar and only then hammered. Nothing left to do is an empty list, no way is null. */
const FORGED = new Set<string>(['sword', 'axe', 'knife', 'hammer', 'handsaw', 'hoe', 'needle', 'iron cap', 'closed helmet', 'ring coat', 'plate armour']);
function forge(w: World, p: Person, c: Ctx, r: Routine, bench: Thing, what: string): Habit[] | null {
  const hub = w.posOfThing(bench), fire = nearest(w, hub, 5, (t) => t.model === 'hearth' || t.model === 'oven'); if (!fire || !craftOf(what)) return null; const lit = (): Habit[] | null => light(w, p, fire), bar = material(w, p, what, bench); if (bar !== null) return bar ? [...fetch(w, p, r, bar), go(id(bench.id)), { verb: 'put', target: id(bar.id) }] : lit();
  const ore = material(w, p, 'iron bar', bench); if (ore) return [...fetch(w, p, r, ore), go(id(bench.id)), { verb: 'put', target: id(ore.id) }]; if (ore === undefined) { const s = lit(); return s === null ? null : [...s, ...(near(w, p, hub) ? [] : [go(id(bench.id))]), { verb: 'make', label: 'iron bar' }]; }
  // The crumb that is left of a lump is no reason to stop digging.
  if (r.data?.dug || nearest(w, hub, 140, (t) => LIKE.ore!(t) && t.mass > 5, SORTS.ore)) return null; (r.data ??= {}).dug = 1; const s = shore(w, w.at(p), 160); return s ? [go(spot(...s)), { verb: 'make', label: 'bog ore' }] : null;
}
function craft(w: World, p: Person, c: Ctx, r: Routine, kind: string, place: ThingModel[], anim: Anim, as: string, skill: string): Habit[] | null {
  const bench = nearest(w, w.at(p), 130, (t) => place.includes(t.model) && mayUse(w, p, t), place) ?? (kind === 'weaving' || kind === 'pottery' ? seatNear(w, p, w.at(p), 60) : undefined); if (!bench) return null;
  const done = (r.data ??= {}).made as number | undefined;
  if (!done && VERBS.make && c.roll('make' + as) < 0.75) { for (const want of WARES.filter(([m, k, what, per]) => k === kind && mayMake(p, craftOf(what)?.names[0] ?? what) && (stock(w, c, m) < Math.floor(wanted(w, c, m, per) + 0.35) || !ARMS.includes(m) && !!TENDER.asked?.(w, p, m))).sort((a, b) => stock(w, c, a[0]) / wanted(w, c, a[0], a[3]) - stock(w, c, b[0]) / wanted(w, c, b[0], b[3])).slice(0, 3)) {
      if (FORGED.has(want[0])) { const s = forge(w, p, c, r, bench, want[2]); if (s?.length) return s; if (!s) continue; }
      const part = material(w, p, want[2], bench), missing = part === undefined ? implement(w, p, want[2], bench) : part; if (missing === null) { if (kind === 'carpentry' && part === null && craftOf(want[2])?.need?.timber && !r.data.hauled) { const h = haul(w, p, r, { id: bench.id, pos: w.posOfThing(bench) }, 'timber', c); if (h?.some((x) => x.verb === 'put')) r.data.hauled = 1; if (h) return h; } continue; } if (missing) return [...fetch(w, p, r, missing, 8), go(id(bench.id)), { verb: 'put', target: id(missing.id) }];
      r.data.made = 1; return [...(near(w, p, w.posOfThing(bench)) ? [] : [go(id(bench.id))]), wait(w, p, 1, 3, anim, as, { face: w.posOfThing(bench) }), { verb: 'make', label: want[2] }];
    }
    r.data.made = 1;
  }
  if (!done && VERBS.repair) { const worn = nearest(w, w.at(p), 60, (t) => t.wear > 0.35 && !t.fixed && !t.text && mayUse(w, p, t) && reachable(w, t)); if (worn && (['pine', 'driftwood'].includes(worn.material) ? 'carpentry' : ['iron', 'copper', 'bronze'].includes(worn.material) ? 'smithing' : 'weaving') === kind) { r.data.made = 1; return [{ verb: 'repair', target: id(worn.id) }]; } }
  return at(w, p, bench, anim, as, skill);
}

export const OCCUPATIONS: Occupation[] = [
  { name: 'gardening', means: 'sow, weed, water and bring in the crops', as: 'gardening', minutes: 90, listed: true,
    pull: (w, p, c) => (day(c) ? ((tally(w, c, 'crops', () => [...plantsNear(w, c.centre, 140, CROP)].filter((l) => l.island === c.site).length) < people(w, c) * 5 ? 1.5 : 0.35) + 1.1 * tally(w, c, 'weeds', () => { const l = [...plantsNear(w, c.centre, 130, CROP)]; return l.length ? l.filter((x) => !x.ripe && (x.soil ?? -1e12) < w.now - 7.5 * HOUR).length / l.length : 0; })) * by(p, 'gardener') * grown(c) * dry(c) * (larder(w, c) < 8 ? 2.2 : 1) * (tally(w, c, 'ripe', () => [...plantsNear(w, c.centre, 130, CROP)].filter((l) => l.ripe).length) > 6 ? 1.8 : 1) : 0),
    lay(w, p, c, r) {
      const from = w.at(p), sown = [...plantsNear(w, from, 140, CROP)].filter((l) => l.island === p.island), crops = sown.filter((l) => reaps(w, p, l)), close = (l: Plant): number => Math.hypot(l.x - from[0], l.z - from[2]) + chance(p.id, l.id) * 6;
      const load = w.held(p).find((t) => (t.model === 'food' || t.special?.kind === 'fibre') && (t.portions ?? 0) >= 8); if (load) { ((r.data ??= {}).took ??= [] as Id[]); (r.data.took as Id[]).push(load.id); return stow(w, p); }
      const ripe = crops.filter((l) => l.ripe).sort((a, b) => close(a) - close(b))[0]; if (ripe && larder(w, c) < 40) return [go(spot(ripe.x, ripe.z)), { verb: 'harvest' }];
      const seed = w.held(p).find((t) => t.model === 'seed') ?? nearest(w, from, 120, (t) => t.model === 'seed' && (t.portions ?? 0) >= 1 && (t.special?.data.crop !== 'flax' || tally(w, c, 'fibre', () => loose(w, c, 'rope').reduce((n, x) => n + (x.special?.kind === 'fibre' ? x.portions ?? 0 : 0), 0)) < people(w, c) * 4 && crops.filter((l) => l.kind === 'flax').length < people(w, c) * 1.5) && gettable(w, t) && (mayUse(w, p, t) || shared(w, t)), ['seed']), want = people(w, c) * 9;
      if (seed && tally(w, c, 'crops', () => sown.length) < want) { const soil = plot(w, p, c); if (soil) return [...fetch(w, p, r, seed), go(spot(...soil)), { verb: 'plant', target: id(seed.id), amount: 12 }]; }
      const any = crops.filter((l) => !l.ripe && (l.soil ?? -1e12) < w.now - 7.5 * HOUR).sort((a, b) => close(a) - close(b))[0]; if (!any) return null;
      const water = parchedGround(w, p.island) ? drawn(w, p, r, [any.x, 0, any.z]) : undefined; if (water) return water;
      const t = w.held(p).find((x) => x.model === 'hoe' || x.model === 'spade') ?? (w.held(p).length ? undefined : tool(w, p, 40, 'hoe'));
      return [...(t ? fetch(w, p, r, t) : []), go(spot(any.x + 0.5, any.z + 0.4)), VERBS.tend ? { verb: 'tend', target: id(any.id), minutes: span(w, p, 4, 9) } : wait(w, p, 3, 7, t ? 'hoe' : 'harvest', 'weeding')];
    } },
  { name: 'setting a pump', means: 'set a wooden pump beside the beds', as: 'building a pump', minutes: 200,
    pull: (w, p, c) => (['carpenter', 'mender', 'smith'].includes(p.trade ?? '') && c.age > 19 && c.age < 66 && day(c, 7, 18) && !tripOf(p) && tally(w, c, 'carried water', () => (pumpSpot(w, c.site) ? w.humans().filter((q) => q.island === c.site).reduce((n, q) => n + (q.toil?.water?.length ?? 0), 0) : 0)) >= 12 && !w.humans().some((q) => q.id !== p.id && q.island === p.island && q.routine?.name === 'setting a pump') ? 1.6 * dry(c) : 0),
    lay(w, p, c, r) {
      const at_ = pumpSpot(w, c.site); if (!at_ || r.data?.set) return null; const to: [number, number] = [at_[0], at_[2]], long = (t: Thing): boolean => ['log', 'plank', 'part'].includes(t.model) && WOODEN.has(t.material) && !t.fixed && !(t.shape.type === 'box' && t.shape.worked) && Math.max(...extents(t.shape)) > 0.6 && w.assembly(t.id).length < 2;
      if ([...w.around(at_, 4)].filter((t) => !t.held && long(t)).reduce((n, t) => n + t.mass, 0) < 14) { const load = w.held(p).find(long); if (load) return [go(spot(...to)), { verb: 'put', target: id(load.id) }]; return haul(w, p, r, { id: '', pos: at_ }, 'timber', c, to); }
      if ([...w.held(p), ...w.around(at_, 5)].filter(LIKE.tie!).reduce((n, t) => n + (t.portions ?? 0), 0) < 3) { const t = nearest(w, at_, 160, (x) => LIKE.tie!(x) && (x.portions ?? 0) >= 3 && !x.held && gettable(w, x) && mayUse(w, p, x)); return t ? fetch(w, p, r, t) : null; }
      const saw = tool(w, p, 130, 'handsaw', 'axe'); if (!saw) return null; (r.data ??= {}).set = 1; return [...fetch(w, p, r, saw), go(spot(...to)), { verb: 'make', label: 'pump' }];
    } },
  { name: 'gathering', means: 'bring in berries, herbs, reeds and shellfish', as: 'gathering', minutes: 70, listed: true,
    pull: (w, p, c) => (day(c) ? 0.9 * by(p, 'fisher', 'healer') * (c.age < 6 ? 0 : Math.max(0.6, grown(c))) * dry(c) * (larder(w, c) < 7 ? 2.5 : larder(w, c) > 18 ? 0.2 : 1) : 0),
    lay(w, p, c, r) {
      const from = w.at(p), full = w.held(p).find((t) => (t.model === 'food' || t.model === 'herb') && (t.portions ?? 0) >= 6); if (full) { ((r.data ??= {}).took ??= [] as Id[]); (r.data.took as Id[]).push(full.id); return stow(w, p); }
      // From bush to bush over endless land somebody would be far from home before they knew. Children stay where a call still reaches them.
      const hut = w.terrain.wide ? w.store.t.structure.get(p.home ?? '')?.pos : undefined, away = hut ? dist2(hut, from) : 0, bounds = (x: number, z: number): boolean => !hut || away > 1200 || Math.hypot(x - hut[0], z - hut[2]) < Math.max(c.age < 14 ? 260 : 900, away - 20);
      const need = tally(w, c, 'gather', () => { const n = people(w, c), sum = (m: ThingModel): number => loose(w, c, m).reduce((k, t) => k + (t.portions ?? 0), 0); return (sum('herb') < n * 3 ? 1 : 0) + (sum('rope') < n * 8 ? 2 : 0); }), best = [...plantsNear(w, from, 130, ['berries', ...(need & 1 ? ['herb'] : []), ...(need & 2 ? ['reeds'] : [])])].filter((l) => l.ripe && bounds(l.x, l.z)).sort((a, b) => Math.hypot(a.x - from[0], a.z - from[2]) - Math.hypot(b.x - from[0], b.z - from[2]))[Math.floor(chance(p.id, w.now) * 3)]; if (best) return [{ verb: 'gather', target: id(best.id) }];
      const s = shore(w, from, 90); return s && bounds(...s) && !r.data?.shore ? ((r.data ??= {}).shore = 1, [go(spot(...s)), { verb: 'gather' }]) : null;
    } },
  { name: 'fishing', means: 'fish from the shore or the pier', as: 'fishing', minutes: 100, listed: true,
    pull: (w, p, c) => (VERBS.fish && day(c, 5.5, 20.5) ? 0.8 * by(p, 'fisher') * (c.age < 7 ? 0 : Math.max(0.5, grown(c))) * (c.rain > 0.6 ? 0.2 : 1) * (larder(w, c) < 9 ? 2 : larder(w, c) > 18 ? 0.35 : 1) : 0),
    lay(w, p, _c, r) { const rod = w.held(p).find((t) => t.model === 'fishing_rod') ?? tool(w, p, 120, 'fishing_rod'), s = shore(w, w.at(p), 160); if (!s) return null; const catch_ = w.held(p).find((t) => t.model === 'food' && (t.portions ?? 0) >= 5); if (catch_) { ((r.data ??= {}).took ??= [] as Id[]); (r.data.took as Id[]).push(catch_.id); return stow(w, p); } return [...(rod ? fetch(w, p, r, rod) : []), ...(dist2(w.at(p), [s[0], 0, s[1]]) > 5 ? [go(spot(...s))] : []), { verb: 'fish', minutes: span(w, p, 12, 26) }]; } },
  { name: 'woodcutting', means: 'fetch dead wood, fell and split trees', as: 'cutting wood', minutes: 90, listed: true,
    pull: (w, p, c) => (day(c) ? 0.9 * by(p, 'woodcutter') * grown(c) * (c.age < 14 ? 0.5 : 1) * dry(c) * (woodpile(w, c) < 8 ? 2.6 : woodpile(w, c) > 25 ? 0.25 : 1) : 0),
    lay(w, p, c, r) {
      const got = w.held(p).find((t) => t.model === 'firewood'); if (got) { ((r.data ??= {}).took ??= [] as Id[]); (r.data.took as Id[]).push(got.id); return stow(w, p); }
      const lying = nearest(w, w.at(p), 90, (t) => t.model === 'firewood' && t.mass < 30 && !w.space.insideOf(t.pos[0], t.pos[2]) && !w.store.near.any(t.pos, 6, (x) => x.id !== t.id && x.model === 'firewood' && !shunned(w, x.id, t.pos)), ['firewood']); if (lying && dist2(lying.pos, c.centre) > 30) return [...fetch(w, p, r, lying), ...home(w, p, lying)];
      const logs = tally(w, c, 'logs', () => loose(w, c, 'log', 150).filter((t) => t.mass > 15 && !t.fixed).length), log = logs > 3 && c.age > 15 ? nearest(w, w.at(p), 150, (t) => t.model === 'log' && t.mass > 15 && !t.fixed && gettable(w, t) && mayUse(w, p, t) && w.assembly(t.id).length < 2) : undefined, blade = log && tool(w, p, 110, 'axe', 'handsaw');
      if (log && blade) return [...fetch(w, p, r, blade), go(id(log.id)), { verb: 'make', label: 'firewood' }];
      const from = w.at(p), trees = [...plantsNear(w, from, 150, ['pine', 'birch', 'stump'])].filter((l) => l.island === p.island && !w.space.insideOf(l.x, l.z)).sort((a, b) => Math.hypot(a.x - from[0], a.z - from[2]) - Math.hypot(b.x - from[0], b.z - from[2])), t = trees[Math.floor(chance(p.id, w.now, 'tree') * Math.min(6, trees.length))]; if (!t) return null;
      const axe = c.age > 16 && t.kind !== 'stump' && c.roll('fell') < 0.25 && logs < 12 && !r.data?.felled ? w.held(p).find((x) => x.model === 'axe') ?? tool(w, p, 90, 'axe') : undefined;
      if (axe && Math.hypot(t.x - c.centre[0], t.z - c.centre[2]) > 45) { (r.data ??= {}).felled = 1; return [...fetch(w, p, r, axe), { verb: 'cut', target: id(t.id) }]; }
      return [{ verb: 'gather', target: id(t.id) }];
    } },
  { name: 'cooking', means: 'cook a meal over a fire', as: 'cooking', minutes: 60, listed: true,
    pull(w, p, c) { if (c.age < 12 || !(c.h > 5.6 && c.h < 20)) return 0; const hot = kitchenOf(w, p, c); if (!hot) return 0; const ready = [...w.around(hot.pos, 7)].reduce((n, t) => n + (t.special?.kind === 'cooked' ? portions(t) : 0), 0), eaters = w.space.insideOf(hot.pos[0], hot.pos[2])?.id === p.home ? members(w, p).length : people(w, c); if (ready >= eaters * 0.8) return 0; const mealtime = c.h < 8 || c.h > 10.5 && c.h < 13.5 || c.h > 16.5; return (mealtime ? 2.2 : 0.4) * by(p, 'cook') * (0.6 + practised(p, 'cooking')) * (w.humans().some((q) => q.id !== p.id && q.routine?.name === 'cooking' && q.home === p.home) ? 0.05 : 1); },
    lay(w, p, c, r) {
      const hot = kitchenOf(w, p, c); if (!hot || r.data?.cooked) return null; const fire = light(w, p, hot); if (fire === null) return null; if (fire.length) return fire;
      const raw = nearest(w, hot.pos, 3, (t) => portions(t) >= 2 && t.special?.kind !== 'cooked' && !t.held && !spoiled(w, t) && reachable(w, t)), eaters = clamp(w.space.insideOf(hot.pos[0], hot.pos[2])?.id === p.home ? members(w, p).length * 2 : people(w, c), 3, 10);
      if (!raw) { const from = tally(w, c, 'raw', () => loose(w, c, 'food').reduce((n, t) => n + (t.special?.kind === 'cooked' ? 0 : portions(t)), 0)) > 2 ? uncooked(w, p) : undefined, mine = w.held(p).find((t) => portions(t) >= 2 && t.special?.kind !== 'cooked' && !spoiled(w, t)); if (mine) return [go(id(hot.id)), { verb: 'put', target: id(mine.id), other: id(hot.id), manner: 'beside' }]; if (!from) return null; return [...fetch(w, p, r, from, clamp(eaters, 3, 12)), go(id(hot.id))]; }
      (r.data ??= {}).cooked = 1; return [...(near(w, p, hot.pos, 2) ? [] : [go(id(hot.id))]), wait(w, p, 1, 3, 'knead', 'preparing food', { face: hot.pos }), { verb: 'cook', target: id(raw.id), amount: eaters }];
    } },
  { name: 'fetching water', means: 'fill the water jars', as: 'fetching water', minutes: 20, listed: true,
    pull: (w, p, c) => (c.h > 6 && c.h < 20.5 && c.age > 7 && thirsty(w, p, c) && (wellNear(w, p) || pouring(w, p)) ? (wellNear(w, p) ? 1 : 9) * 1.8 * grown(c) + (c.age < 14 ? 0.8 : 0) : 0),
    lay(w, p, c, r) { const v = w.held(p).find((t) => t.model === 'jar' || t.model === 'bucket') ?? thirsty(w, p, c); if (!v) return null; const well = wellNear(w, p);
      if (!well && pouring(w, p) && (v.state?.fill ?? 0) < 0.9) { const out = p.inside || !v.held && w.space.insideOf(v.pos[0], v.pos[2]) ? w.store.t.structure.get(p.inside ?? w.space.insideOf(v.pos[0], v.pos[2])!.id) : undefined; return [...fetch(w, p, r, v), ...(out ? [go(spot(...front(w, out)))] : []), { verb: 'pour', target: id(v.id) }, ...(tripOf(p) ? [] : [...(c.home ? [go(id(c.home.id))] : []), { verb: 'put', target: id(v.id) } as Habit])]; } if (!well || (v.state?.fill ?? 0) > 0.9 && v.held?.person !== p.id) return null; if ((v.state?.fill ?? 0) > 0.9) return c.home ? [go(id(c.home.id)), { verb: 'put', target: id(v.id) }] : [{ verb: 'put', target: id(v.id) }]; return [...fetch(w, p, r, v), go(id(well.id)), { verb: 'pour', target: id(v.id) }, ...(c.home ? [go(id(c.home.id))] : []), { verb: 'put', target: id(v.id) }]; } },
  { name: 'making a bucket', means: 'make a bucket to keep rainwater in', as: 'making a bucket', minutes: 100,
    pull: (w, p, c) => (c.age > 15 && day(c, 7, 19) && parched(w, p, c) && !members(w, p).some((q) => q.id !== p.id && q.routine?.name === 'making a bucket') ? 2.4 : 0),
    lay(w, p, c, r) {
      const h = c.home!, cord = (t: Thing): boolean => t.model === 'rope' && t.special?.kind !== 'net' && (t.portions ?? 0) >= 1 || t.model === 'cord_reel', has = (k: 'wood' | 'tie'): boolean => [...w.held(p), ...w.around(h.pos, 4)].some((t) => (k === 'tie' ? cord(t) : LIKE.wood!(t)) && !t.fixed && (!t.held || t.held.person === p.id)); if (r.data?.made) return null;
      if (!has('tie')) { const l = [...plantsNear(w, h.pos, 170, ['reeds'])].filter((x) => x.ripe && x.island === p.island)[0], t = nearest(w, h.pos, 150, (x) => cord(x) && gettable(w, x) && mayUse(w, p, x)); return t ? [...fetch(w, p, r, t), go(id(h.id)), { verb: 'put', target: id(t.id) }] : l ? [{ verb: 'gather', target: id(l.id) }, go(id(h.id))] : null; }
      if (!has('wood')) { const t = nearest(w, h.pos, 150, (x) => LIKE.wood!(x) && x.mass > 1.8 && x.mass < 40 && !x.fixed && gettable(w, x) && mayUse(w, p, x) && w.assembly(x.id).length < 2); return t ? [...fetch(w, p, r, t), go(id(h.id)), { verb: 'put', target: id(t.id) }] : null; }
      const blade = tool(w, p, 120, 'knife', 'handsaw', 'axe'); if (!blade) return null; (r.data ??= {}).made = 1; return [...fetch(w, p, r, blade), go(id(h.id)), { verb: 'make', manner: 'bucket' }];
    } },
  { name: 'cleaning', means: 'sweep, wash and put things in order', as: 'cleaning', minutes: 35, listed: true,
    pull: (_w, p, c) => (c.home && c.h > 7 && c.h < 20 ? 0.55 * (c.age < 8 ? 0 : 1) * (trait(p, 'routine', 'careful', 'tidy') ? 1.6 : 1) * (c.rain > 0.3 ? 1.6 : 1) : 0),
    lay(w, p, c, r) { if (!c.home) return null; if (p.inside !== c.home.id) return [go(id(c.home.id))]; if (VERBS.clean && !r.data?.cleaned) { (r.data ??= {}).cleaned = 1; return [{ verb: 'clean', minutes: span(w, p, 4, 9) }]; } const things = within(w, c.home), t = things[Math.floor(chance(p.id, w.now) * things.length)]; return t ? [go(id(t.id)), wait(w, p, 1, 3, chance(p.id, w.now, 'k') < 0.5 ? 'sweep' : 'wash', 'cleaning', { face: t.pos })] : null; } },
  { name: 'weaving', means: 'spin, weave and sew', as: 'weaving', minutes: 100, listed: true, pull: (_w, p, c) => (c.h > 7 && c.h < 20.5 ? 0.6 * by(p, 'weaver') * grown(c) * (c.rain > 0.3 ? 1.7 : 1) : 0), lay: (w, p, c, r) => craft(w, p, c, r, 'weaving', ['loom'], 'weave', 'weaving', 'weaving') },
  { name: 'carpentry', means: 'work wood at the bench', as: 'working wood', minutes: 100, listed: true, pull: (_w, p, c) => (day(c, 7, 20) ? 0.55 * by(p, 'carpenter', 'mender') * grown(c) * (c.rain > 0.3 ? 1.5 : 1) : 0), lay: (w, p, c, r) => craft(w, p, c, r, 'carpentry', ['workbench'], chance(p.id, w.now) < 0.5 ? 'saw' : 'hammer', 'working wood', 'joining') },
  { name: 'pottery', means: 'shape and fire clay', as: 'shaping clay', minutes: 90, listed: true, pull: (_w, p, c) => (day(c, 7, 19.5) ? 0.35 * by(p, 'potter') * grown(c) : 0), lay: (w, p, c, r) => craft(w, p, c, r, 'pottery', ['oven'], 'knead', 'shaping clay', 'shaping') },
  { name: 'smithing', means: 'mend and make metal things at the anvil', as: 'working at the anvil', minutes: 90, listed: true, pull: (w, p, c) => (day(c, 7, 19.5) && c.age > 13 && has(w, c, 'anvil') ? 0.3 * by(p, 'smith') * grown(c) : 0), lay: (w, p, c, r) => craft(w, p, c, r, 'smithing', ['anvil'], 'hammer', 'working at the anvil', 'smithing') },
  { name: 'herding', means: 'look after the animals', as: 'looking after the animals', minutes: 45, listed: true,
    pull: (w, p, c) => (day(c, 5.8, 20) && flock(w, p).length ? 0.6 * ((flock(w, p)[0]!.skills.care ?? 0.5) < 0.3 ? 1.6 : 1) * by(p, 'herder') * (c.age < 6 ? 0 : 1) * dry(c) * (trait(p, 'animals') ? 1.8 : 1) : 0),
    // Fodder and water first, for whichever kind has gone longest without. Then what they have to give.
    lay(w, p, c, r) {
      const d = (r.data ??= {}), fed = ((d.fed as string[] | undefined) ?? []), q = flock(w, p).find((x) => !fed.includes(x.being!.kind)); if (q) { d.fed = [...fed, q.being!.kind]; return [go(id(q.id)), { verb: 'feed', target: id(q.id) }]; }
      const full = w.held(p).length > 1 ? undefined : flock(w, p).find((x) => udder(x) >= 1), jar = full && !d.milked ? tool(w, p, 90, 'bucket', 'jar', 'bowl', 'pot') : undefined; if (full && jar) { d.milked = 1; return [...fetch(w, p, r, jar), go(id(full.id)), { verb: 'make', label: 'milk' }]; }
      // Nobody shears while there is a portion of wool for everybody.
      const short = (): boolean => tally(w, c, 'wool', () => loose(w, c, 'rope').reduce((n, x) => n + (x.name === 'goat wool' ? x.portions ?? 0 : 0), 0)) < people(w, c), coat = !d.shorn && shearing(w, p) && short() ? flock(w, p).find((x) => fleece(x) >= 1) : undefined, blade = coat ? tool(w, p, 90, 'knife', 'needle') : undefined; if (coat && blade) { d.shorn = 1; return [...fetch(w, p, r, blade), go(id(coat.id)), { verb: 'make', label: 'wool' }]; }
      const any = flock(w, p)[0], eggs = any && !d.eggs ? nearest(w, w.at(any), 25, (t) => t.model === 'egg_basket' && (t.portions ?? 0) >= 1 || t.model === 'food' && /egg|milk/.test(t.name) && portions(t) >= 2) : undefined; if (!eggs || w.held(p).length > 1) return null; d.eggs = 1; return fetch(w, p, r, eggs);
    } },
  { name: 'healing', means: 'look in on the sick and hurt', as: 'tending the sick', minutes: 40, listed: true,
    pull(w, p, c) { const q = bedridden(p) ? undefined : ailing(w, p); return q && c.age > 11 ? (q.home === p.home || p.partners.includes(q.id) ? 5 : 1.2) * by(p, 'healer') * (q.body.vitality < 30 || q.posture === 'collapsed' ? 3 : 1) * (w.humans().some((x) => x.id !== p.id && x.routine?.name === 'healing' && dist2(w.at(x), w.at(q)) < 3) ? 0.15 : 1) : 0; },
    lay(w, p, _c, r) { const q = ailing(w, p); if (!q || (r.data ??= {})[q.id] as number > 2) return null; r.data[q.id] = ((r.data[q.id] as number | undefined) ?? 0) + 1; const herb = q.body.impairments.some((i) => i.severity > 0.25) || sickness(q) > 0.2 ? w.held(p).find((t) => t.model === 'herb') ?? tool(w, p, 110, 'herb') : undefined, hungry = q.body.food < (bedridden(q) ? 65 : 25) || q.body.water < (bedridden(q) ? 60 : 25); const f = hungry ? findFood(w, p) : undefined; return [...(herb ? fetch(w, p, r, herb, 1) : []), ...(f ? fetch(w, p, r, f, 2) : []), go(id(q.id)), ...(herb ? [{ verb: 'support', target: id(q.id), other: id(herb.id) } as Habit] : []), ...(f ? [{ verb: 'feed', target: id(q.id), other: id(f.id) } as Habit] : []), { verb: 'support', target: id(q.id), minutes: span(w, p, 3, 7) }]; } },
  { name: 'teaching', means: 'keep school for the children', as: 'teaching', minutes: 150, listed: true,
    pull: (w, p, c) => (c.age > 16 && c.h > 8.6 && c.h < 11.5 && schoolDay(w, c) && literate(p) && pupils(w, p).length >= 1 && schoolOf(w, c) ? (p.trade === 'teacher' ? 14 : p.skills.writing! > 15 && !w.humans().some((q) => q.trade === 'teacher' && q.island === c.site) ? 1.6 : 0) : 0),
    lay(w, p, c) { const s = schoolOf(w, c); if (!s || c.h > 12.3) return null; const kids = w.humans().filter((q) => q.id !== p.id && q.routine?.name === 'lessons' && dist2(w.at(q), s.pos) < 8), q = kids[Math.floor(chance(p.id, w.now) * kids.length)]; return [...(near(w, p, s.pos, 3.5) ? [] : [go(id(s.id))]), wait(w, p, 1.5, 4, q ? 'teach' : 'look_around', 'teaching', { ...(q ? { with: q.id, gain: { skill: 'teaching', amount: 0.3, tie: 0.01 } } : {}) })]; } },
  { name: 'lessons', means: 'sit in school with the others', as: 'at lessons', minutes: 150, listed: true,
    pull: (w, p, c) => (c.h > 8.8 && c.h < 11.4 && schooled(w, p, c) && schoolDay(w, c) && schoolOf(w, c) && w.humans().some((q) => q.routine?.name === 'teaching' && q.island === c.site) ? 12 : 0),
    lay(w, p, c) { const s = schoolOf(w, c); if (!s || c.h > 12.3 || !w.humans().some((q) => q.routine?.name === 'teaching' && q.island === c.site)) return null; const seat = p.seat ? undefined : seatNear(w, p, s.pos, 5), teacher = w.humans().find((q) => q.routine?.name === 'teaching' && q.island === c.site)!, k = chance(p.id, w.now, 'lesson'); if (!p.seat && !seat && !near(w, p, s.pos, 4)) return [go(id(s.id))]; return [...(seat ? [{ verb: 'sit', target: id(seat.id) } as Habit] : []), wait(w, p, 2, 5, k < 0.5 ? 'listen' : k < 0.8 ? 'write' : 'look_around', 'listening to the lesson', { settled: true, with: teacher.id, gain: { skill: k < 0.6 ? 'writing' : 'reckoning', amount: 0.5, stress: -1, art: lesson(w, p, teacher) } })]; } },
  { name: 'reading', means: 'read something from a shelf', as: 'reading', minutes: 40, listed: true,
    pull: (_w, p, c) => (c.age > 6 && literate(p) && c.h > 7 && c.h < 22.3 ? 0.4 * by(p, 'keeper of records', 'teacher', 'storyteller') ** 0.6 * (c.rain > 0.3 || c.h > 18 ? 1.6 : 1) * (trait(p, 'curious', 'private', 'patient') ? 1.6 : 1) : 0),
    lay(w, p, _c, r) { const old = w.thing(r.data?.read as Id | undefined); if (old && placeIn(w, p, old) && ((r.data!.parts as number | undefined) ?? 1) < (w.speed >= 1000 ? 4 : 2) && near(w, p, w.posOfThing(old), 1.8)) { r.data!.parts = ((r.data!.parts as number | undefined) ?? 1) + 1; return [{ verb: 'read', target: id(old.id) }]; } if (r.data?.read) return p.seat ? [wait(w, p, 2, 5, 'read', 'reading', { settled: true, gain: { stress: -3 } })] : null;
      // First what was begun and not finished, then for some the Scripture, then whatever is new.
      const open = (x: Thing): boolean => !!x.text && ['book', 'sheet', 'register'].includes(x.model) && reachable(w, x) && mayUse(w, p, x), t = w.held(p).find((x) => x.text && !readBy(w, p, x)) ?? nearest(w, w.at(p), 120, (x) => !!x.text && placeIn(w, p, x) > 0 && open(x), [TEXT]) ?? (trait(p, 'devout') ? nearest(w, w.at(p), 160, (x) => holy(w, x) && open(x) && !readBy(w, p, x), [TEXT]) : undefined) ?? nearest(w, w.at(p), 120, (x) => !!x.text && ['book', 'sheet', 'register'].includes(x.model) && reachable(w, x) && mayUse(w, p, x) && !readBy(w, p, x), [TEXT]); if (!t) return null; (r.data ??= {}).read = t.id; if (w.speed >= 1000) r.last['!reading'] = w.now + 3 * HOUR; const s = seatNear(w, p, w.posOfThing(t), 12); return [...(t.fixed ? [] : fetch(w, p, r, t)), ...(s && !t.fixed ? [{ verb: 'sit', target: id(s.id) } as Habit] : []), { verb: 'read', target: id(t.id) }]; } },
  { name: 'minding the child', means: 'look after a small child', as: 'minding a child', minutes: 90, listed: true,
    pull: (w, p, c) => { const q = charge(w, p); return q ? (c.h > 5.5 && c.h < 21 ? 3.4 : 1) * (p.caregivers.includes(q.id) || q.caregivers.includes(p.id) ? 1.3 : 0.8) : 0; },
    lay(w, p, c) {
      const q = p.grip && w.person(p.grip.target)?.carriedBy === p.id ? w.person(p.grip.target)! : charge(w, p); if (!q) return null; const carrying = q.carriedBy === p.id, k = chance(p.id, w.now, 'mind'), out: Habit[] = [], cot = bedOf(w, q);
      if (q.carriedBy && !carrying) return null;
      if (carrying) {
        if (q.asleep || c.h > 19.5 || c.rain > 0.3 && !p.inside) return cot ? [go(id(cot.id)), { verb: 'release', target: id(cot.id) }] : [...(c.home ? [go(id(c.home.id))] : []), { verb: 'release' }];
        if (k < 0.5) { const s = seatNear(w, p, c.centre, 26); if (s && !p.seat) return [{ verb: 'sit', target: id(s.id) }, wait(w, p, 2, 5, 'hold_child', 'holding a child', { settled: true, gain: { stress: -3 } })]; return [wait(w, p, 2, 5, 'hold_child', 'holding a child', { settled: true, gain: { stress: -3 } })]; }
        if (k < 0.8) { const a = around(w, p, c.centre, 4, 22, 'walk'); if (a) return [go(spot(...a)), wait(w, p, 0.7, 2, 'hold_child', 'holding a child')]; } return c.home ? [go(id(c.home.id)), { verb: 'release' }] : [{ verb: 'release' }];
      }
      if (!near(w, p, w.at(q), 2.2)) out.push(go(id(q.id)));
      if (q.asleep) return [...out, wait(w, p, 4, 9, 'sit_play', 'watching over a sleeping child', { with: q.id })];
      if (k < 0.3 && c.rain < 0.2 && c.light > 0.4 && !w.held(p).some((t) => !t.attached && t.held!.slot !== 'back')) return [...out, { verb: 'carry', target: id(q.id) }];
      if (k < 0.42 && VERBS.sing) return [...out, { verb: 'sing', minutes: 2 }]; if (k < 0.55 && VERBS.embrace) return [...out, { verb: 'embrace', target: id(q.id) }];
      return [...out, wait(w, p, 1.5, 4, w.age(q) > 1 ? 'play' : 'kneel', 'playing with a small child', { with: q.id, gain: { tie: 0.01, stress: -2, skill: 'care', amount: 0.2 } })];
    } },
  { name: 'building', means: 'work on something being raised nearby', as: 'building', minutes: 100, listed: true,
    pull: (w, p, c) => (VERBS.build && day(c, 7, 19) && c.age > 11 && site(w, p) ? 1.8 * by(p, 'carpenter') ** 0.6 * grown(c) * dry(c) * (site(w, p)!.household === homeOf(w, p)?.household || site(w, p)!.by === p.id ? 3 : 1) : 0),
    lay(w, p, c, r) { const s = site(w, p); if (!s) return null; const x = wants(w, p, s); if (x.short) { const h = haul(w, p, r, s, x.kind, c); if (h) return h; if (x.none) return null; } return [go(id(s.id)), { verb: 'build', target: id(s.id), minutes: span(w, p, 15, 35) }]; } },
  { name: 'mending the house', means: 'mend the walls and the roof of the house you live in', as: 'mending the house', minutes: 110, listed: true,
    pull: (w, p, c) => (VERBS.repair && c.home && !tripOf(p) && c.age > 15 && day(c, 7, 19) && (c.home.built ?? 1) >= 1 && !c.home.plan && c.home.wear > 0.25 ? (1 + 2.6 * c.home.wear) * by(p, 'carpenter') ** 0.6 * grown(c) * dry(c) : 0),
    lay(w, p, c, r) { const s = c.home; if (!s || s.wear < 0.05) return null; const lies = [...w.around(s.pos, 7)].reduce((n, t) => n + (WOODEN.has(t.material) && ['log', 'plank', 'part'].includes(t.model) && !t.fixed && !t.held && !t.inside ? t.mass : 0), 0); if (lies < 10) return haul(w, p, r, s, 'timber', c); return [go(id(s.id)), { verb: 'repair', target: id(s.id) }]; } },
  { name: 'raising a house', means: 'mark out a new house where the old ones have grown too full', as: 'looking for a place to build', minutes: 40,
    pull: (w, p, c) => (c.age > 19 && c.age < 58 && day(c, 7.5, 16) && !site(w, p) && (tripOf(p) ? staying(w, p) : restless(w, p, c.home ? bedsIn(w, c, c.home) : 0)) && !emptyHomes(w, p.island).length ? (tripOf(p) ? 5 : 1.4) * dry(c) : 0),
    lay(w, p, c, r) { if (r.data?.marked) return null; (r.data ??= {}).marked = 1; r.last['!raising a house'] = w.now + 3 * DAY; const own = ROOMS.home?.(w, p, tripOf(p) ? c.centre : c.home?.pos ?? c.centre); if (own) return own; const plot = plotNear(w, tripOf(p) ? c.centre : c.home?.pos ?? c.centre, 'hut'); return plot ? [go(spot(plot[0], plot[1])), { verb: 'build', manner: 'hut', plot } as Habit] : null; } },
  { name: 'laying a hearth', means: 'build a hearth in a house that has none', as: 'building a hearth', minutes: 80,
    pull: (w, p, c) => (c.home && c.age > 16 && day(c, 7, 19) && !tripOf(p) && !hearthIn(w, c) ? 1.6 : 0),
    lay(w, p, c, r) {
      const h = c.home!, stone = (t: Thing): boolean => t.model === 'boulder' && t.material === 'stone' && !t.special && !t.fixed && t.mass < 34; if (r.data?.laid) return null; if (within(w, h).filter(stone).reduce((n, t) => n + t.mass, 0) >= 41) { (r.data ??= {}).laid = 1; known.delete(w.seed + c.site + 'hearth ' + h.id); return [go(id(h.id)), { verb: 'build', manner: 'hearth' }]; }
      const got = w.held(p).find(stone), t = got ?? nearest(w, h.pos, 150, (x) => stone(x) && !w.space.insideOf(x.pos[0], x.pos[2]) && gettable(w, x)); if (t) return [...fetch(w, p, r, t), go(id(h.id)), { verb: 'put', target: id(t.id) }];
      const s = shore(w, w.at(p), 160); return s ? [go(spot(...s)), { verb: 'make', label: 'stones' }] : null;
    } },
  { name: 'furnishing the house', means: 'bring home a bed for somebody who has none', as: 'carrying a bed home', minutes: 25,
    pull: (w, p, c) => (c.home && c.age > 16 && day(c, 7, 20) && members(w, p).length > bedsIn(w, c, c.home) && spareBed(w, p, c) ? 2 : 0),
    lay(w, p, c, r) { const t = spareBed(w, p, c); if (!t || r.data?.bed) return null; (r.data ??= {}).bed = 1; known.delete(w.seed + c.site + 'beds ' + c.home!.id); return [...fetch(w, p, r, t), go(LINK.room?.(w, c.home!) ?? id(c.home!.id)), { verb: 'put', target: id(t.id) }]; } },
  { name: 'lashing a raft', means: 'lash logs together at the shore to go over the water again', as: 'working on a raft', minutes: 110,
    pull: (w, p, c) => (!w.terrain.wide && c.age > 17 && c.age < 60 && day(c, 7, 18) && (larder(w, c) > 6 || wild(w, c.site)) && tally(w, c, 'raftless', () => (slip(w, c.site) ? 1 : 0)) ? 1.1 * by(p, 'carpenter', 'fisher', 'mender') ** 0.5 * (overdue(w, p) ? 8 : ['land', 'back'].includes(wish(w, p) ?? '') ? 3 : 1) * dry(c) : 0),
    lay(w, p, c, r) {
      const to = slip(w, c.site); if (!to || r.data?.laid) return null; const at_: Vec3 = [to[0], w.space.ground(to[0], to[1]), to[1]], long = (t: Thing): number => Math.max(...extents(t.shape)), fit = (t: Thing): boolean => t.model === 'log' && WOODEN.has(t.material) && !t.fixed && !t.held && long(t) > 1.2 && long(t) < 1.9 && w.assembly(t.id).length < 2;
      const there = [...w.around(at_, 5)].filter(fit); if (there.length < 7) { const load = w.held(p).find((t) => t.model === 'log' && long(t) > 1.2); if (load) return [go(spot(...to)), { verb: 'put', target: id(load.id) }]; return haul(w, p, r, { id: '', pos: at_ }, 'timber', c, to); }
      const cord = there.length && [...w.held(p), ...w.around(at_, 6)].filter(LIKE.tie!).reduce((n, t) => n + (t.portions ?? 0), 0); if (cord < 24) { const t = nearest(w, at_, 160, (x) => LIKE.tie!(x) && dist2(x.pos, at_) > 6 && !x.held && gettable(w, x) && mayUse(w, p, x)); return t ? [...fetch(w, p, r, t), go(spot(...to)), { verb: 'put', target: id(t.id) }] : null; }
      (r.data ??= {}).laid = 1; known.delete(w.seed + c.site + 'raftless'); return [go(id(there[0]!.id)), { verb: 'lay', target: id(there[0]!.id), amount: 7 }];
    } },
  { name: 'crossing the water', means: 'go over the water to the people on the other shore, or home again', as: 'going over the water', minutes: 240, listed: true,
    pull: (w, p, c) => (c.h > 6 && c.h < 16 && !w.terrain.wide ? drawOfSea(w, p) : 0), lay: (w, p, _c, r) => setOut(w, p, (ok, from, far = 60) => nearest(w, from, far, (t) => ok(t) && !t.held && gettable(w, t) && mayUse(w, p, t)), (t, n) => fetch(w, p, r, t, n)) },
  { name: 'going over land', means: 'walk a long way over open country, to other people or to where nobody lives, or home again', as: 'on a long way on foot', minutes: 240, listed: true,
    pull: (w, p, c) => (c.h > 5.5 && (c.h < 16 || c.h < 20 && astray(w, p)) && w.terrain.wide ? drawOfSea(w, p) : 0), lay: (w, p, c, r) => BY_NAME.get('crossing the water')!.lay(w, p, c, r) },
  { name: 'looking round', means: 'look round a land that is new to you', as: 'looking round a new land', minutes: 70, listed: true,
    pull: (w, p, c) => { const t = tripOf(p); return t?.stage === 'guest' && day(c, 6.5, 19.5) && wild(w, p.island) && (t.seen?.length ?? 0) < 22 ? (t.stays ? 0.5 : 2) * dry(c) : 0; },
    lay(w, p, _c, r) { r.thinkT = Math.min(r.thinkT, w.now + 60 * SECOND); const s = sight(w, p); return s ? [go(spot(...s)), wait(w, p, 1.5, 5, 'look_around', 'looking round', { gain: { stress: -3 } })] : null; } },
  { name: 'getting to know people', means: 'sit with people of the place you are visiting', as: 'getting to know people', minutes: 80, listed: true,
    pull: (w, p, c) => (tripOf(p)?.stage === 'guest' && c.h > 7 && c.h < 21.5 ? 2.6 : 0),
    lay(w, p, _c, r) {
      const q = w.person(r.data?.with as Id | undefined) ?? w.humans().filter((x) => x.id !== p.id && x.island === p.island && w.conscious(x) && w.age(x) > 12 && !x.lease && tieOf(x, p).warmth > -0.3).sort((a, b) => Number(suits(w, p, b)) * 0.6 + tieOf(p, b).warmth + chance(p.id, b.id, w.now, 'meet') - Number(suits(w, p, a)) * 0.6 - tieOf(p, a).warmth - chance(p.id, a.id, w.now, 'meet'))[0];
      if (!q?.alive || !w.conscious(q) || q.island !== p.island) return null; (r.data ??= {}).with = q.id; return [...(near(w, p, w.at(q), 2.6) ? [] : [go(id(q.id))]), wait(w, p, 1.5, 4, chance(p.id, w.now) < 0.6 ? 'talk' : 'listen', 'getting to know somebody', { with: q.id, gain: { tie: 0.03, stress: -1 } })];
    } },
  { name: 'moving house', means: 'settle in a house that stands empty, or with your partner', as: 'moving house', minutes: 30,
    pull: (w, p, c) => { if (c.age < 18 || !day(c, 8, 18)) return 0; if (tripOf(p)) return staying(w, p) && emptyHomes(w, p.island).length ? 5 : 0; const why = restless(w, p, c.home ? bedsIn(w, c, c.home) : 0); return why === 'partner' ? 6 : why && emptyHomes(w, p.island).length ? (why === 'roof' ? 6 : 1.6) : 0; },
    lay(w, p, c, r) { if (r.data?.moved) return null; (r.data ??= {}).moved = 1; const mate = p.partners.map((x) => w.person(x)).find((q) => q?.alive && q.island === p.island && q.home && q.home !== p.home), st = mate ? w.store.t.structure.get(mate.home!) : emptyHomes(w, p.island).sort((a, b) => dist2(a.pos, c.centre) - dist2(b.pos, c.centre))[0]; if (!st) return null; routineOf(w, p).last['!moving house'] = w.now + (mate ? DAY : 4 * DAY); return [{ verb: 'dwell', target: id(st.id) }]; } },
  { name: 'burying the dead', means: 'lay a dead person to rest', as: 'burying the dead', minutes: 60, listed: true,
    pull(w, p, c) { const d = fallen(w, p); return d && VERBS.bury && c.age > 13 && c.light > 0.2 ? (tieOf(p, d).closeness > 0.5 || p.home === d.home ? 9 : 3) : 0; },
    lay(w, p, _c, r) { const d = fallen(w, p); if (d && !w.space.route(w.at(p), { x: d.pos[0], z: d.pos[2] }, 1.3)) { r.last['?' + d.id] = w.now + 24 * HOUR; return null; } return d ? [go(id(d.id)), wait(w, p, 1, 3, 'mourn', 'standing by the dead', { with: d.id }), { verb: 'bury', target: id(d.id) }] : null; } },
  { name: 'visiting a grave', means: 'stand a while at a grave', as: 'standing at a grave', minutes: 12, listed: true,
    pull: (w, p, c) => { if (c.age < 7 || !day(c, 8, 20)) return 0; const g = graveOf(w, p); return g ? 0.35 : 0; }, lay(w, p, _c, r) { const g = graveOf(w, p); if (!g || r.data?.stood) return null; (r.data ??= {}).stood = 1; return [go(id(g.id)), wait(w, p, 2, 6, 'mourn', 'standing at a grave', { face: g.pos, gain: { stress: -4 } })]; } },
  { name: 'ringing the hour', means: 'ring the bell for the hour', as: 'ringing the bell', minutes: 8,
    pull: (w, p, c) => (p.trade === 'clock keeper' && w.now - (p.routine?.last['ringing the hour'] ?? -1e12) > 2 * HOUR && [7, 12, 18].some((x) => c.h >= x && c.h < x + 0.5) ? 20 : 0), lay(w, p, _c, r) { const b = nearest(w, w.at(p), 150, (t) => t.model === 'bell', ['bell']); if (!b || r.data?.rung) return null; (r.data ??= {}).rung = 1; return [go(id(b.id)), { verb: 'use', target: id(b.id), amount: 0.3 }]; } },
  { name: 'lighting the lanterns', means: 'light the lanterns for the evening', as: 'lighting lanterns', minutes: 15,
    pull: (w, p, c) => (c.age > 9 && c.light < 0.35 && c.h > 17 && c.h < 21.5 && (dark(w, p, c) || switched(w, p, true)) ? 4 : 0), lay(w, p, c) { const s = switched(w, p, true); if (s) return [go(id(s.id)), { verb: 'use', target: id(s.id) }]; const t = dark(w, p, c); return t ? [go(id(t.id)), { verb: 'kindle', target: id(t.id) }] : null; } },
  { name: 'putting out the lanterns', means: 'put out the lanterns that still burn by day', as: 'putting out lanterns', minutes: 15,
    pull: (w, p, c) => (c.age > 9 && c.light > 0.6 && c.h > 6 && c.h < 12 && (dark(w, p, c, true) || switched(w, p, false)) ? 4 : 0), lay(w, p, c) { const s = switched(w, p, false); if (s) return [go(id(s.id)), { verb: 'use', target: id(s.id) }]; const t = dark(w, p, c, true); return t ? [go(id(t.id)), { verb: 'douse', target: id(t.id) }] : null; } },
  // ---- weapons, watch and prayer
  { name: 'arming themselves', means: 'fetch a weapon to carry', as: 'fetching a weapon', minutes: 6, listed: true,
    pull: (w, p, c) => (c.age > 15 && c.h > 6 && c.h < 21 && !armed(w, p) && tally(w, c, 'free arms', () => loose(w, c, 'sword').length + loose(w, c, 'spear').length + loose(w, c, 'club').length) ? (Math.max(0, temper(p) + way(p, 'arms')) * mood(w, c) + (offenders(w, p).length ? 0.5 : 0)) * 1.6 : 0), lay(w, p, _c, r) { const t = arms(w, p); if (!t || armed(w, p) || r.data?.got) return null; (r.data ??= {}).got = 1; return [{ verb: 'take', target: id(t.id) }]; } },
  { name: 'sparring', means: 'practise fighting with somebody willing, without harm', as: 'sparring', minutes: 30, listed: true,
    pull: (w, p, c) => (day(c, 7, 20) && ringOf(w, c.site) && rested(w, p) && keen(w, p) && partner(w, p) ? (0.45 + 0.7 * Math.max(0, temper(p))) * (p.trade === 'guard' ? 2 : 1) * (0.5 + mood(w, c)) * dry(c) : 0),
    lay(w, p, c, r) {
      const d = (r.data ??= {}), q = w.person(d.with as Id | undefined) ?? partner(w, p), ring = ringOf(w, c.site); if (!q || !w.conscious(q) || p.body.vitality < 65 || p.body.energy < 25 || dist2(w.at(q), w.at(p)) > (ring ? 130 : 60)) return null;
      if (!d.with) { d.with = q.id; r.last['!spar ' + q.id] = routineOf(w, q).last['!spar ' + p.id] = w.now + 3 * DAY; begin(w, q, BY_NAME.get('sparring')!, false, 25); q.routine!.data!.with = p.id; w.free(q); } else if (q.routine?.name !== 'sparring' || q.routine.data?.with !== p.id) return null;
      if (!d.armed) { d.armed = 1; const t = w.held(p).find((x) => ARMS.includes(x.model) && x.model !== 'arrow') ?? tool(w, p, 40, 'club', 'spear', 'sword'); if (t && !t.held) return fetch(w, p, r, t); }
      if (ring && !d.ringed) { d.ringed = 1; const s = around(w, p, ring.pos, 0.5, 1.6, 'ring'); if (s) return [go(spot(...s))]; } if (ring && dist2(w.at(q), ring.pos) > 7) return (d.waited = ((d.waited as number | undefined) ?? 0) + 1) as number > 8 ? null : [wait(w, p, 0.3, 0.7, 'stretch', 'waiting for a sparring partner', { with: q.id })];
      if (!near(w, p, w.at(q), 1.7)) return d.led === undefined && p.id < q.id ? ((d.led = 1), [wait(w, p, 0.2, 0.4, 'guard', 'waiting for a sparring partner', { with: q.id })]) : [go(id(q.id))];
      if (w.speed > 25 && d.led !== 2 && p.id < q.id) { d.led = 2; w.happen({ kind: 'fight.sparred', filter: 'people', text: p.name + ' and ' + q.name + ' practised fighting', people: [p.id, q.id], pos: w.at(p) }, { sight: 30, tell: (x, s) => (s && x.id !== p.id && x.id !== q.id ? cap(w.nameFor(x, p)) + ' and ' + w.nameFor(x, q) + ' are practising blows. Neither means harm.' : null) }); }
      if (w.speed > 25 && p.id < q.id) SKILLED.spar?.(w, p, q); const known = w.speed > 25 ? undefined : pick(w, p, best(w, p)); return w.speed > 25 ? [wait(w, p, 1, 2, 'guard', 'sparring', { with: q.id, gain: { skill: 'fighting', amount: 0.15, tie: 0.003, stress: -2 } })] : [chance(p.id, w.now, 'spar') < 0.55 ? { verb: 'strike', target: id(q.id), manner: 'hold back', ...(known && chance(p.id, w.now, 'form') < 0.5 ? { label: known.name } : {}) } : { verb: 'guard', target: id(q.id), minutes: 0.04 }, { verb: 'wait', minutes: 0.02 + 0.05 * chance(p.id, w.now, 'breath'), anim: 'guard', as: 'sparring', with: q.id }];
    } },
  { name: 'hunting', means: 'kill an animal for its meat', as: 'hunting', minutes: 60, listed: true,
    pull: (w, p, c) => (c.age >= 15 && day(c, 6, 19) && tally(w, c, 'game', () => Math.max(...['hen', 'goat'].map((k) => w.living().filter((q) => q.being?.kind === k && q.island === c.site).length))) > 3 ? 0.16 * (temper(p) < 0 ? 0.4 : 1) * by(p, 'herder', 'fisher', 'woodcutter') ** 0.4 * grown(c) * dry(c) * (larder(w, c) < 5 ? 6 : larder(w, c) < 10 ? 1.6 : 0.4) : 0),
    lay(w, p, _c, r) {
      const d = (r.data ??= {}), at = w.at(p), meat = d.shot ? w.held(p).find((t) => t.model === 'food' && / meat$/.test(t.name)) ?? nearest(w, at, 45, (t) => t.model === 'food' && / meat$/.test(t.name) && !t.inside && mayUse(w, p, t)) : undefined;
      if (d.home) return null; if (meat) { d.done = 1; if (meat.held) { d.home = 1; ((d.took ??= []) as Id[]).push(meat.id); return stow(w, p); } return fetch(w, p, r, meat); } if (d.done) return null;
      const arrow = d.shot ? nearest(w, at, 40, (t) => t.model === 'arrow' && !t.inside) : undefined; if (((d.shot as number | undefined) ?? 0) > 7) return arrow && !d.last ? ((d.last = 1), [{ verb: 'take', target: id(arrow.id) }]) : null;
      const t = weapon(w, p); if (!t) return null; if (!t.held || t.held.person !== p.id) return fetch(w, p, r, t); if (t.model === 'bow' && !archer(w, p)) { const a = arrow ?? tool(w, p, 120, 'arrow'); return a ? fetch(w, p, r, a) : null; }
      const q = w.person(d.prey as Id | undefined)?.alive ? w.person(d.prey as Id)! : prey(w, p); if (!q) return null; d.prey = q.id; const b = w.at(q), l = dist2(b, at); d.shot = ((d.shot as number | undefined) ?? 0) + 1; if (t.model !== 'bow') return [{ verb: 'strike', target: id(q.id), other: id(t.id), manner: 'full' }]; if (l < 15 && w.space.sees(at, b, 20)) return [{ verb: 'shoot', target: id(q.id) }];
      const s = w.space.stand(b[0] + ((at[0] - b[0]) / (l || 1)) * 9, b[2] + ((at[2] - b[2]) / (l || 1)) * 9, 5); return s ? [go(spot(...s)), { verb: 'shoot', target: id(q.id) }] : [{ verb: 'strike', target: id(q.id), manner: 'full' }];
    } },
  { name: 'standing guard', means: 'walk a round and keep watch over the village', as: 'standing guard', minutes: 120, listed: true,
    pull: (w, p, c) => (p.trade === 'guard' && c.h > 5.5 && c.h < 23 ? 4 * (p.body.vitality < 50 ? 0.1 : 1) * (w.humans().some((q) => q.id !== p.id && q.trade === 'guard' && q.routine?.name === 'standing guard' && q.island === p.island) ? 0.6 : 1) : 0),
    lay(w, p, c, r) {
      const d = (r.data ??= {}); if (!armed(w, p) && !d.sought) { d.sought = 1; const t = arms(w, p); if (t) return [{ verb: 'take', target: id(t.id) }]; } if (armed(w, p) && !d.shield && !w.held(p).some((t) => t.model === 'shield')) { d.shield = 1; const t = tool(w, p, 60, 'shield'); if (t && !t.held) return [{ verb: 'take', target: id(t.id) }]; }
      const high = watchPosts(w, p.island), all = high.length ? [...high.map((q) => [q[0], q[2], q[1]] as unknown as [number, number]), ...posts(w, p, c).slice(0, 3)] : posts(w, p, c), n = ((d.round as number | undefined) ?? Math.floor(chance(p.id, w.now, 'post') * all.length)) + 1; d.round = n; const post = all[n % all.length]; if (!post) return null; return [go(high.length > n % all.length ? spot(post[0], post[1]) + ',' + (post as readonly number[])[2]!.toFixed(2) : spot(post[0], post[1])), { verb: 'guard', minutes: span(w, p, 1.2, 4) }];
    } },
  { name: 'answering a call', means: 'go with the priest who asked for a guard', as: 'going with the priest', minutes: 12,
    pull(w, p) { const s = summons.get(p); return s && w.now - s.t < 20 * MINUTE && w.person(s.by)?.alive ? 15 : 0; }, lay(w, p, _c, r) { const s = summons.get(p), q = w.person(s?.by); if (!s || !q?.alive || (r.data?.stood as number | undefined ?? 0) > 2) { summons.delete(p); return null; } (r.data ??= {}).stood = ((r.data.stood as number | undefined) ?? 0) + 1; const x = w.person(s.about); return [go(id(q.id)), { verb: 'guard', ...(x ? { target: id(x.id) } : {}), minutes: span(w, p, 0.8, 1.6) }]; } },
  { name: 'leading prayers', means: 'lead the others in prayer', as: 'leading prayers', minutes: 35, listed: true,
    pull: (w, p, c) => (p.trade === 'priest' && prayerTime(c, 1.4) && w.now - (p.routine?.last['leading prayers'] ?? -1e12) > 6 * HOUR && shrine(w, c) ? 16 : 0), lay(w, p, c) { const s = shrine(w, c); if (!s) return null; const a = pew(w, p, s, 0.3, 1.6); return [...(a ? [go(spot(...a))] : []), (prayed(w, p, 'together'), wait(w, p, 1.5, 4, chance(p.id, w.now, 'pray') < 0.4 ? 'teach' : 'kneel', 'leading prayers', { face: s.pos, gain: { stress: -4 } }))]; } },
  { name: 'praying', means: 'pray together with the others', as: 'praying', minutes: 25, listed: true,
    pull(w, p, c) { if (c.age < 5 || p.trade === 'priest' || !prayerTime(c, 2.2)) return 0; const q = w.humans().find((x) => x.routine?.name === 'leading prayers' && x.island === p.island); return q ? 1.5 * (1 - 0.3 * temper(p)) * (trait(p, 'routine', 'patient') ? 1.5 : trait(p, 'restless', 'bored') ? 0.5 : 1) * (1 + tieOf(p, q).warmth) : 0; }, lay(w, p, c) { const s = shrine(w, c); if (!s || !w.humans().some((x) => x.routine?.name === 'leading prayers' && x.island === p.island)) return null; const a = pew(w, p, s, 1.4, 4.5); return [...(a ? [go(spot(...a))] : []), (prayed(w, p, 'together'), wait(w, p, 1.5, 4, 'kneel', 'praying', { face: s.pos, gain: { stress: -5 } }))]; } },
  { name: 'reading aloud', means: 'read from the Scripture so that others hear it', as: 'reading aloud from the Scripture', minutes: 25, listed: true,
    pull: (w, p, c) => (p.trade === 'priest' && literate(p) && day(c, 8.5, 20) && w.now - (p.routine?.last['reading aloud'] ?? -1e12) > 4 * HOUR && scripture(w, p) ? 2.6 : 0),
    lay(w, p, c, r) {
      const d = (r.data ??= {}), t = scripture(w, p); if (!t || (d.verses as number | undefined ?? 0) >= (w.speed > 25 ? 1 : 2)) return null; if (!t.fixed && t.held?.person !== p.id) return fetch(w, p, r, t); if (!d.came) { d.came = 1; const a = t.fixed ? undefined : around(w, p, c.centre, 2, 7, 'read'); return [t.fixed ? go(id(t.id)) : a ? go(spot(...a)) : go(id(t.id))]; }
      const e = w.store.t.edition.get(t.text!.edition); if (!e) return null; ripenText(w, e); const had = versesOf.get(e); let lines = had?.of === e.surface ? had.lines : undefined; if (!lines) versesOf.set(e, { of: e.surface, lines: (lines = (readingOf(w, e).match(/[^.!?]+[.!?]+/g) ?? []).map((x) => x.trim()).filter((x) => x.length > 12 && x.length < 260)) }); if (!lines.length) return null; const k = '&' + e.id, n = r.last[k] ?? 0; r.last[k] = (n + 1) % lines.length; d.verses = ((d.verses as number | undefined) ?? 0) + 1;
      // When time runs fast it is told once that somebody read, and to whom, and not line by line as if it were their own talk.
      if (d.verses === 1) w.happen({ kind: 'text.recited', filter: 'knowledge', text: p.name + ' read aloud from ' + t.name, people: [p.id], things: [t.id], pos: w.at(p) }, { sight: 20, sound: 20, tell: (q, seen) => (seen && w.speed > 25 ? cap(w.nameFor(q, p)) + ' reads aloud from the Scripture.' : null) });
      return [...(w.speed > 25 ? [] : [{ verb: 'say' as const, text: lines[n % lines.length]! }]), wait(w, p, 0.15, 0.4, 'read', 'reading aloud from the Scripture', { settled: true })];
    } },
  { name: 'admonishing', means: 'call on somebody who has done wrong', as: 'calling on somebody', minutes: 25, listed: true,
    pull: (w, p, c) => ((p.trade === 'priest' || c.age > 20 && trait(p, 'stern')) && c.h > 7 && c.h < 21 && strayed(w, p) ? p.trade === 'priest' ? 5 : 1.4 : 0),
    lay(w, p, _c, r) {
      const d = (r.data ??= {}), q = w.person(d.about as Id | undefined) ?? strayed(w, p); if (!q?.alive || d.spoke) return null; d.about = q.id; const t = tieOf(p, q), what = (t.note ?? '').replace(/^They /, ''); if (!near(w, p, w.at(q), 2.4)) {
        if ((d.tries = ((d.tries as number | undefined) ?? 0) + 1) as number > 4) return null; if (/killed|shot/.test(what) && !d.called) { d.called = 1; const g = w.humans().filter((x) => x.trade === 'guard' && x.island === p.island && x.id !== q.id && w.conscious(x)).sort((a, b) => dist2(w.at(a), w.at(p)) - dist2(w.at(b), w.at(p)))[0]; if (g) { summons.set(g, { by: p.id, about: q.id, t: w.now }); w.tell(g, w.nameFor(g, p) + ' sends for you, because of ' + w.nameFor(g, q) + '.'); if (g.routine?.auto) w.free(g); w.need(g); } } return [go(id(q.id))]; }
      // The words are the priest's own. Habit only brings the two together.
      d.spoke = 1; r.last['!to ' + q.id] = w.now + 10 * HOUR; if (w.speed > 1) admonished(w, p, q); w.tell(p, 'You stand before ' + w.nameFor(p, q) + '. You have not forgotten: they ' + (what || 'did wrong') + '.' + (p.trade === 'priest' || trait(p, 'devout') ? ' The Scripture has something to say to that.' : '')); w.need(p);
      // A devout person takes a priest's word to heart: weapons and hunting rest for some days, and there is something to pray about.
      if (p.trade === 'priest' && trait(q, 'devout') && !q.visitor) { const l = routineOf(w, q).last; for (const k of ['arming themselves', 'sparring', 'hunting']) l['!' + k] = w.now + 3 * DAY; q.body.stress = clamp(q.body.stress + 8, 0, 100); w.tell(q, cap(w.nameFor(q, p)) + ' speaks to you about what you did. You feel the weight of it.'); } return [wait(w, p, 0.8, 1.6, 'listen', 'speaking earnestly with somebody', { with: q.id })];
    } },
  // ---- company and rest
  { name: 'playing', means: 'play with whoever joins in', as: 'playing', minutes: 40, listed: true,
    pull: (_w, p, c) => (c.age >= 3 && c.age < 15 && c.h > 7 && c.h < 20 && c.light > 0.25 ? (c.age < 12 ? 3.4 : 1.2) * dry(c) : c.age < 40 && c.h > 16 && c.h < 20 ? 0.15 * (trait(p, 'laugh') ? 2 : 1) : 0),
    lay(w, p, c) {
      const mates = w.humans().filter((q) => q.id !== p.id && q.island === p.island && w.age(q) >= 3 && w.age(q) < 15 && w.conscious(q) && !q.lease && dist2(w.at(q), w.at(p)) < 45 && (q.routine?.auto ?? true) && q.routine?.name !== 'lessons' && q.body.food > 30 && q.body.energy > 25).slice(0, 5);
      if (VERBS.play && mates.length && chance(p.id, w.now, 'game') < 0.7) { startPlay(w, [p, ...mates]); return [{ verb: 'play', target: id(mates[0]!.id), minutes: span(w, p, 3, 7) }]; }
      const toy = nearest(w, w.at(p), 40, (t) => ['ball', 'hoop', 'doll', 'swing'].includes(t.model) && mayUse(w, p, t)); if (toy && chance(p.id, w.now, 'toy') < 0.5) return [go(id(toy.id)), VERBS.play ? { verb: 'play', other: id(toy.id), minutes: span(w, p, 2, 6) } : wait(w, p, 1, 3, 'play', 'playing', { face: toy.pos })];
      const a = around(w, p, c.age < 6 && c.home ? c.home.pos : c.centre, 2, c.age < 6 ? 14 : 30, 'run'); return a ? [go(spot(...a), 'run'), wait(w, p, 0.2, 0.9, (['skip', 'play', 'toss', 'look_around', 'sit_play'] as Anim[])[Math.floor(chance(p.id, w.now, 'x') * 5)]!, 'playing', { gain: { stress: -2 } })] : [wait(w, p, 1, 3, 'play', 'playing')];
    } },
  { name: 'keeping company', means: 'sit or stand with others and pass the time', as: 'keeping company', minutes: 45, listed: true,
    pull: (w, p, c) => (c.h > 7 && c.h < 22.5 && c.age > 6 ? (c.h > 17 ? 1.9 : c.h > 12 && c.h < 14 ? 1 : 0.35) * (c.rain > 0.3 && !hallFor(w, p) ? 0.3 : 1) * (trait(p, 'talkative', 'laugh', 'generous') ? 1.6 : trait(p, 'private', 'slow to trust') ? 0.5 : 1) : 0),
    lay(w, p, c, r) {
      // When it rains, is cold or gets dark, a hall with a fire in it is the better place.
      const hall = c.rain > 0.3 || c.cold || c.light < 0.4 ? hallFor(w, p) : undefined, fire = hall && within(w, hall).find((t) => t.model === 'hearth'), centre = fire?.pos ?? hall?.pos ?? c.centre;
      const others = w.humans().filter((q) => q.id !== p.id && w.conscious(q) && w.age(q) > 5 && !q.motion && !keepsAway(w, p, q) && dist2(w.at(q), centre) < (hall ? 12 : 22) && dist2(w.at(q), w.at(p)) < 160), q = others.sort((a, b) => tieOf(p, b).warmth + seek(w, p, b) - tieOf(p, a).warmth - seek(w, p, a))[Math.floor(chance(p.id, w.now, 'who') * Math.min(3, others.length))];
      if (!r.data?.came) { (r.data ??= {}).came = 1; r.thinkT = Math.min(r.thinkT, w.now + 40 * SECOND); const s = seatNear(w, p, q ? w.at(q) : centre, 9) ?? seatNear(w, p, centre, hall ? 10 : 24), warm = fire && !(fire.state?.burning) ? light(w, p, fire) ?? [] : []; if (s) return [...warm, { verb: 'sit', target: id(s.id) }, wait(w, p, 0.7, 2, 'look_around', 'sitting with the others', { settled: true })]; if (q) return [go(id(q.id)), wait(w, p, 0.7, 2, 'listen', 'keeping company', { with: q.id })]; const a = around(w, p, centre, 2, hall ? 4 : 7, 'stand'); return a ? [go(spot(...a))] : null; }
      const k = chance(p.id, w.now, 'c'); if (k > 0.93 && VERBS.sing && c.h > 16) return [{ verb: 'sing', minutes: span(w, p, 1, 3) }];
      return [wait(w, p, 1, 3.5, q && k < 0.6 ? 'listen' : k < 0.8 ? 'look_around' : k < 0.9 ? 'stretch' : 'idle', q ? 'keeping company' : 'sitting for a while', { settled: true, ...(q ? { with: q.id, gain: { tie: 0.006, stress: -2 } } : { gain: { stress: -2 } }) })];
    } },
  { name: 'visiting', means: 'call on somebody you like', as: 'visiting', minutes: 45, listed: true,
    pull: (w, p, c) => (c.age > 9 && (c.h > 15 && c.h < 21 || c.h > 9 && c.h < 11) ? 0.6 * (friends(w, p).length ? 1 : 0) * (trait(p, 'private') ? 0.4 : 1) : 0),
    lay(w, p, _c, r) { const f = w.person((r.data ??= {}).friend as Id | undefined) ?? friends(w, p).filter((q) => w.conscious(q) && q.home !== p.home && !keepsAway(w, p, q)).slice(0, 4)[Math.floor(chance(p.id, w.now) * 4)]; if (!f?.alive || !w.conscious(f) || f.island !== p.island) return null; r.data.friend = f.id; if (!near(w, p, w.at(f), 3)) { r.thinkT = Math.min(r.thinkT, w.now + 90 * SECOND); return [go(id(f.id)), wait(w, p, 0.5, 1.5, 'listen', 'visiting', { with: f.id })]; } return [wait(w, p, 1.5, 4, chance(p.id, w.now) < 0.7 ? 'listen' : 'look_around', 'visiting', { with: f.id, gain: { tie: 0.01, stress: -2 } })]; } },
  { name: 'walking', means: 'walk about and look around', as: 'taking a walk', minutes: 30, listed: true,
    pull: (_w, p, c) => (c.age > 9 && day(c, 6.5, 21) ? 0.45 * dry(c) * (trait(p, 'restless', 'curious', 'bored') ? 2 : 1) : 0),
    lay(w, p, c, r) { const k = chance(p.id, Math.floor(w.now / HOUR), 'way'), s = k < 0.4 ? shore(w, w.at(p), 120) : undefined; if (s && !r.data?.sea) { (r.data ??= {}).sea = 1; return [go(spot(...s)), wait(w, p, 1.5, 5, 'look_around', 'looking out over the sea', { gain: { stress: -4 } })]; } const a = around(w, p, c.centre, 12, 85, 'walk'); return a ? [go(spot(...a)), wait(w, p, 0.4, 1.8, 'look_around', 'looking around', { gain: { stress: -2 } })] : null; } },
  { name: 'resting', means: 'sit down and rest', as: 'resting', minutes: 25, listed: true,
    pull: (_w, p, c) => (c.age > 3 ? 0.3 + (p.body.energy < 40 ? 0.8 : 0) + (c.age > 62 ? 0.7 : 0) + (p.body.vitality < 60 ? 1.5 : 0) + (p.body.impairments.some((i) => i.severity > 0.35) ? 2 : 0) + (c.rain > 0.4 ? 0.7 : 0) : 0),
    lay(w, p, c) { if (p.seat || p.posture === 'lie') return [wait(w, p, 3, 8, p.posture === 'lie' ? 'sleep' : 'idle', 'resting', { settled: true, gain: { energy: 1.5, stress: -3 } })]; const inside = (c.rain > 0.2 || c.cold || c.h > 20) && c.home, s = seatNear(w, p, inside ? c.home!.pos : w.at(p), inside ? 6 : 30); if (s) return [{ verb: 'sit', target: id(s.id) }, wait(w, p, 2, 6, 'idle', 'resting', { settled: true })]; return inside && p.inside !== c.home!.id ? [go(id(c.home!.id))] : [{ verb: 'sit' }, wait(w, p, 3, 7, 'look_around', 'resting', { settled: true, gain: { energy: 1.5, stress: -3 } })]; } },
  PRACTICE,
  { name: 'at the computer', means: 'sit down at the village computer', as: 'at the computer', minutes: 40, listed: true,
    // Nobody has to know it already. The curious try it first, and use teaches the rest.
    // A letter, something of their own that lies unfinished there, or what a neighbour has made draws people far more than an empty chair does.
    pull: (w, p, c) => (c.age > 9 && c.h > 7 && c.h < 22 && literate(p) && desk(w, p) ? (0.25 + Math.min(0.5, (p.skills.computing ?? 0) / 60) + 0.2 * Math.max(0, soulOf(w, p).temper.wonder)) * (trait(p, 'curious', 'restless', 'bored') ? 1.5 : 1) * (filed(w, p) ? 6 : p.letters?.length ? 5 : p.answers?.length ? 4 : unopened(w, p) ? 3 : 1) * (free(w, p) ? 1.6 : 0.3) + (matter(p) && free(w, p) && rested_(w, p, 'at the computer', 30) ? 1.9 : 0) : 0),
    lay(w, p, _c, r) { if (!literate(p)) return null; if (p.seat?.endsWith('.seat')) { const looks = (r.data?.sat as number | undefined) ?? 0; const d = (r.data ??= {}); if (looks > 8 && !d.own) return null; /* Whoever is in the middle of something of their own does not look at the clock. */ if (d.own && r.untilT - w.now < 5 * MINUTE && w.now - ((d.since ??= w.now) as number) < 3 * HOUR) r.untilT = w.now + 10 * MINUTE; const page = !d.own && !(((d.hold as number | undefined) ?? 0) > w.now) && !p.mind.request && VERBS.visit?.offered(w, p) ? w.speed < 3000 ? leaf(w, p, looks) : brisk(w, p, looks) : undefined; d.sat = looks + 1; r.thinkT = w.now; return [...(page ? [page] : []), wait(w, p, 0.8, 2, looks ? 'read' : 'type', 'at the computer', { settled: true })]; } const s = desk(w, p); if (s) return [{ verb: 'sit', target: id(s.id) }]; const q = r.chosen ? w.living().find((x) => x.seat === p.island + '.seat') : undefined; if (q) { p.outcome.push(`work: The chair at the computer is taken. ${cap(w.nameFor(p, q))} sits there.`); w.need(p); } return null; } },
  // Loose parts lie in crates and on benches wherever people work. The curious and those with good hands take them up, and whoever has begun something goes back to it.
  { name: 'handling parts', means: 'go back to something of your own that you began to make, or take loose parts out and turn them over in your hands', as: 'turning parts over in their hands', minutes: 20, listed: true,
    pull(w, p, c) { if (c.age < 9 || c.h < 8 || c.light < 0.35 || c.rain > 0.4 || p.body.energy < 40) return 0; if (pieceOfTheirs(w, p, 150)) return 1.6; const hand = witOf(p)?.hand ?? 0.4, bent = 0.05 + 0.3 * hand * hand + 0.06 * soulOf(w, p).temper.wonder + (trait(p, 'curious', 'restless', 'practical') ? 0.12 : 0) + (p.trade && MAKERS.has(p.trade) ? 0.12 : 0) + 0.3 * toil(w, p) * (0.4 + hand); return unused(w, p) ? (bent > 0.18 ? bent : 0.01) + ((weary(w, p) || bent > 0.32) && free(w, p) && rested_(w, p, 'handling parts', 100) ? 0.9 + 0.9 * hand : 0) : 0; },
    lay(w, p, _c, r) { const d = (r.data ??= {}), n = (d.turned as number | undefined) ?? 0; if (n > 3) return null; const t = w.thing(d.part as Id | undefined) ?? pieceOfTheirs(w, p, 150) ?? unused(w, p); if (!t || t.gone || t.held) return null; d.part = t.id; d.turned = n + 1; if (near(w, p, w.posOfThing(t), 1.9)) { r.fitT = w.now; r.thinkT = w.now; } return [...(near(w, p, w.posOfThing(t), 1.9) ? [] : [go(id(t.id))]), ...(closed(t) ? [{ verb: 'open', target: id(t.id) } as Habit] : []), wait(w, p, 2, 5, 'reach', 'turning parts over in their hands', { face: w.posOfThing(t), gain: { skill: 'joining', amount: 0.15 } })]; } },
  // ---- what is handed on
  ...PRAYING, ...LORE, ...HANDED, ...MASTERS, ...FORMS, ...KNIGHTS, ...QUARREL, ...HUSBANDRY, ...SICKBED, ...RITES, ...ONLOOKING,
];
const summons = new WeakMap<Person, { by: Id; about: Id; t: number }>();
/** A weapon nobody else lays claim to. */
const arms = (w: World, p: Person): Thing | undefined => { const ring = ringOf(w, p.island), own = (t: Thing): boolean => !(ring && dist2(w.posOfThing(t), ring.pos) < 9) && gettable(w, t) && mayUse(w, p, t); return nearest(w, w.at(p), 120, (t) => t.model === 'sword' && own(t), ['sword']) ?? nearest(w, w.at(p), 120, (t) => (t.model === 'spear' || t.model === 'club') && own(t), ['spear', 'club']); };
const weapon = (w: World, p: Person): Thing | undefined => { const mine = w.held(p), bow = mine.find((t) => t.model === 'bow') ?? (mine.some((t) => t.model === 'spear') ? undefined : tool(w, p, 120, 'bow')); return bow && (archer(w, p) || mine.some((t) => t.model === 'arrow') || tool(w, p, 120, 'arrow')) ? bow : best(w, p) ?? tool(w, p, 120, 'spear', 'axe', 'knife'); };
/** Only from a flock that can bear it, and never an animal that somebody has taken to heart. */
const prey = (w: World, p: Person): Person | undefined => { const all = beasts(w, p).filter((q) => q.island === p.island), n = (k: string): number => all.filter((q) => q.being!.kind === k).length; const spare = all.filter((q) => isWild(q) || !q.bears || w.age(q) > (q.being!.kind === 'hen' ? 5 : 9)); return spare.find((q) => w.age(q) > 0.8 && all.filter((x) => x.being!.kind === q.being!.kind && !x.bears).length > (q.bears ? 0 : 1) && n(q.being!.kind) > 4 && (q.ties?.[p.id]?.warmth ?? 0) < 0.5); };
const keen = (w: World, q: Person): boolean => { const age = w.age(q); return age >= 16 && age < 58 && q.body.vitality > 70 && q.body.energy > 35 && (temper(q) + way(q, 'arms') > 0.1 || q.trade === 'guard' || trait(q, 'ambitious') || (q.skills.fighting ?? 0) > 6 && temper(q) >= 0); };
/** One round a day is enough for any body, and nobody wants the same face across the ring every day. */
const rested = (w: World, p: Person): boolean => w.now - (p.routine?.last.sparring ?? -1e12) > 16 * HOUR;
const partner = (w: World, p: Person): Person | undefined => { const at = w.at(p); return w.humans().filter((q) => q.id !== p.id && rested(w, q) && (p.routine?.last['!spar ' + q.id] ?? 0) < w.now && q.island === p.island && keen(w, q) && w.conscious(q) && !q.carriedBy && !q.lease && (q.routine?.auto ?? true) && !q.routine?.chosen && q.routine?.name !== 'sparring' && tieOf(p, q).warmth > -0.15 && tieOf(q, p).warmth > -0.15 && dist2(w.at(q), at) < (ringOf(w, p.island) ? 100 : 45)).sort((a, b) => dist2(w.at(a), at) - dist2(w.at(b), at))[0]; };
/** What there is to watch over: things locked away or set aside, the houses everybody shares, and the edge of the village. */
function posts(w: World, p: Person, c: Ctx): [number, number][] {
  const out: [number, number][] = [], add = (x: number, z: number): void => { const s = w.space.stand(x, z, 4); if (s && !out.some((o) => Math.hypot(o[0] - s[0], o[1] - s[1]) < 7)) out.push(s); }; for (const t of w.around(c.centre, 110)) if ((t.lock?.locked || t.restricted) && !t.inside && out.length < 3) add(t.pos[0] + 1.4, t.pos[2] + 1.4);
  for (const s of w.store.t.structure.values()) if (s.island === p.island && ['hall', 'shrine', 'archive', 'belltower', 'pier', 'library', 'smithy'].includes(s.kind) && dist2(s.pos, c.centre) < 110) { const f = front(w, s); add(f[0], f[1]); } for (let i = 0; i < 6; i++) add(c.centre[0] + Math.cos(i * 1.047) * 38, c.centre[2] + Math.sin(i * 1.047) * 38); return out;
}
const front = (w: World, s: Structure): [number, number] => { if (s.kind === 'building' && s.doors[0]) { const [x, z] = doorSpot(s, s.doors[0], 1.4); return w.space.stand(x, z, 4) ?? [x, z]; } const d = s.doors[0], side = d ? d.side : 2, n = ([[0, -1], [1, 0], [0, 1], [-1, 0]] as const)[side] ?? [0, 1], lx = n[0] * (s.w / 2 + 1.4) + (side % 2 === 0 ? d?.offset ?? 0 : 0), lz = n[1] * (s.d / 2 + 1.4) + (side % 2 === 1 ? d?.offset ?? 0 : 0), c = Math.cos(s.yaw), q = Math.sin(s.yaw), x = s.pos[0] + lx * c + lz * q, z = s.pos[2] - lx * q + lz * c; return w.space.stand(x, z, 4) ?? [x, z]; };
const prayerTime = (c: Ctx, long: number): boolean => c.h > 7 && c.h < 7 + long || c.h > 18 && c.h < 18 + long;
const spots = new Map<string, { t: number; id?: Id }>();
/** Places hardly ever change, so they are looked up once an hour. */
const place = (w: World, site: Id, what: string, find: () => Structure | undefined): Structure | undefined => { const k = w.seed + site + what, o = spots.get(k); if (o && w.now >= o.t && w.now - o.t < HOUR) return o.id ? w.store.t.structure.get(o.id) : undefined; const s = find(); spots.set(k, { t: w.now, ...(s ? { id: s.id } : {}) }); return s; };
/** Where people pray: in the hall that a priest leads, and at a shrine where there is none. */
const shrine = (w: World, c: Ctx): Structure | undefined => place(w, c.site, 'prayer', () => { const all = [...w.store.t.structure.values()].filter((s) => s.island === c.site && (s.built ?? 1) >= 1 && dist2(s.pos, c.centre) < 160), of = (k: string): Structure | undefined => all.filter((s) => s.kind === k).sort((a, b) => dist2(a.pos, c.centre) - dist2(b.pos, c.centre))[0]; return (w.humans().some((q) => q.trade === 'priest' && q.island === c.site) ? of('hall') : undefined) ?? of('chapel') ?? of('shrine'); });
/** The fighting ring, for villages that have built one. */
const ringOf = (w: World, site: Id): Structure | undefined => place(w, site, 'ring', () => [...w.store.t.structure.values()].find((s) => s.island === site && s.kind === 'pen' && /\bring\b/.test(s.name)));
/** A place among those who pray, or nothing for somebody who is there already. */
function pew(w: World, p: Person, s: Structure, least: number, most: number): [number, number] | undefined {
  const indoors = s.kind === 'hall' || s.kind === 'chapel', f: [number, number] = indoors ? [s.pos[0], s.pos[2]] : front(w, s), r = indoors ? Math.max(1, Math.min(most, Math.min(s.w, s.d) / 2 - 0.7)) : most; if (indoors ? p.inside === s.id : dist2(w.at(p), [f[0], 0, f[1]]) < most + 0.6) return undefined; const a = around(w, p, [f[0], 0, f[1]], Math.min(least, r - 0.5), r, 'pew'); return a ?? (indoors ? front(w, s) : f);
}
const SACRED = /scripture|bible|gospel|psalm|holy|sacred|testament|commandment/i;
const holy = (w: World, t: Thing): boolean => { const e = t.text && w.store.t.edition.get(t.text.edition), k = e && w.store.t.work.get(e.work); return !!k && SACRED.test(k.title + ' ' + k.kind + ' ' + t.name); };
/** The fullest copy at hand, not a single leaf of it. */
const scripture = (w: World, p: Person): Thing | undefined => { const long = (t: Thing): number => w.store.t.edition.get(t.text!.edition)!.surface.length; let best_: Thing | undefined; /* Now and then the priest stands before a stone with a commandment instead. */ if (DIVINE.on && chance(p.id, Math.floor(w.now / (6 * HOUR)), 'stone') < 0.4) { const s = [...w.around(w.at(p), 160)].filter((t) => t.fixed && t.text && w.store.t.work.get(w.store.t.edition.get(t.text.edition)?.work ?? '')?.kind === 'commandment').sort((a, b) => (b.madeT ?? 0) - (a.madeT ?? 0))[0]; if (s) return s; } for (const t of [...w.held(p), ...w.around(w.at(p), 160)]) if (holy(w, t) && (t.held?.person === p.id || gettable(w, t) && (t.owner === p.id || mayUse(w, p, t))) && (!best_ || long(t) > long(best_))) best_ = t; return best_; };
const versesOf = new WeakMap<object, { of: string; lines: string[] }>();
const strayed = (w: World, p: Person): Person | undefined => offenders(w, p).find((q) => w.conscious(q) && (p.routine?.last['!to ' + q.id] ?? 0) < w.now && dist2(w.at(q), w.at(p)) < 200);
/** What some natures are drawn to, on top of what each occupation asks for itself. */
const LEAN: Record<string, Record<string, number>> = {
  devout: { praying: 2, reading: 1.5 }, merciful: { healing: 2.2, visiting: 1.3, hunting: 0.4 }, stern: { 'standing guard': 1.4, admonishing: 1.5, playing: 0.5 },
  ambitious: { sparring: 1.8, 'keeping company': 1.3, carpentry: 1.4, smithing: 1.4, pottery: 1.4, weaving: 1.4, building: 1.4 },
};
const CROWD: Record<string, number> = { sparring: 0.3, 'lashing a raft': 2, hunting: 1.5,  gardening: 0.45, gathering: 0.6, fishing: 0.8, woodcutting: 0.6, weaving: 0.4, carpentry: 0.4, pottery: 0.6, smithing: 1, herding: 0.8 };
const BREAD = new Set(['gardening', 'gathering', 'fishing', 'hunting', 'herding']), NEEDFUL = new Set(['cooking', 'fetching water', 'healing', 'minding the child', 'burying the dead', 'crossing the water', 'going over land', 'getting to know people', 'answering a call', 'standing guard', 'resting', 'lying ill']);
const BY_NAME = new Map(OCCUPATIONS.map((o) => [o.name, o]));

function home(w: World, p: Person, t: Thing): Habit[] { const g = nearest(w, w.at(p), 160, (b) => b.id !== t.id && (b.model === 'firewood' || b.model === 'hearth') && mayUse(w, p, b) && dist2(b.pos, t.pos) > 6); return g ? [go(id(g.id)), { verb: 'put', target: id(t.id), other: id(g.id), manner: 'beside' }] : [{ verb: 'put', target: id(t.id) }]; }
const beasts = (w: World, p: Person): Person[] => { const at = w.at(p); return w.beings().filter((q) => (q.being?.kind === 'hen' || q.being?.kind === 'goat') && dist2(w.at(q), at) < 140).sort((a, b) => dist2(w.at(a), at) - dist2(w.at(b), at)); };
/** The kept ones about, those longest without care first. */
const flock = (w: World, p: Person): Person[] => beasts(w, p).filter((q) => q.island === p.island && !isWild(q) && !q.being!.led).sort((a, b) => (a.skills.care ?? 0.5) - (b.skills.care ?? 0.5));
/** Nobody shears before the frost is over. */
const shearing = (w: World, p: Person): boolean => w.age(p) >= 12 && (w.store.meta.sites.find((s) => s.id === p.island)?.snow ?? 0) < 0.05;
const readBy = (w: World, p: Person, t: Thing): boolean => { const e = w.store.t.edition.get(t.text!.edition), k = e && w.store.t.work.get(e.work); return !!k?.readers.some((r) => r.id === p.id && r.edition === e!.id && w.now - r.t < 6 * DAY) && !placeIn(w, p, t); };
const wellNear = (w: World, p: Person): { id: Id; pos: Vec3 } | undefined => { const at = w.at(p); return [...w.store.t.structure.values()].filter((s) => s.kind === 'well' && dist2(s.pos, at) < 200).sort((a, b) => dist2(a.pos, at) - dist2(b.pos, at))[0] ?? nearest(w, at, 200, (t) => t.special?.kind === 'water') ?? (w.terrain.wide ? stream(w, at) : undefined); };
const parchedGround = (w: World, site: Id): boolean => (w.store.meta.sites.find((s) => s.id === site)?.wetness ?? 1) < 0.4;
/** Water for dry beds: from the pump beside them, or in a vessel from the well. Nothing when there is some at hand already. */
function drawn(w: World, p: Person, r: Routine, at: Vec3): Habit[] | undefined {
  const holds = (t: Thing): boolean => ['jar', 'bucket', 'barrel'].includes(t.model) && t.state?.fill !== undefined && t.material !== 'clay' && !w.contents(t).length, some = (t: Thing): boolean => holds(t) && t.state!.fill! > 0.03; if (w.held(p).some(some) || nearest(w, at, 6, (t) => some(t) && mayUse(w, p, t), ['jar', 'bucket', 'barrel'])) return undefined;
  const pump = nearest(w, at, 6.5, (t) => t.special?.kind === 'pump', ['barrel']); if (pump) return [go(id(pump.id)), { verb: 'turn_handle', target: id(pump.id), amount: 1, as: 'working the pump' }];
  const well = wellNear(w, p); if (!well || w.age(p) < 12 || r.data?.thirsty) return undefined; const v = w.held(p).find((t) => holds(t)) ?? nearest(w, w.at(p), 70, (t) => holds(t) && t.model !== 'barrel' && !t.held && gettable(w, t) && mayUse(w, p, t), ['bucket', 'jar']); if (!v) { (r.data ??= {}).thirsty = 1; return undefined; }
  return [...fetch(w, p, r, v), go(id(well.id)), { verb: 'pour', target: id(v.id) }];
}
/** Where a pump would stand among the beds of a village. The water has to lie near enough under the ground. */
const pumpSpot = (w: World, site: Id): Vec3 | undefined => { for (const s of w.store.t.structure.values()) if (s.kind === 'fence' && s.island === site && w.terrain.height(s.pos[0], s.pos[2]) < 7.1 && ![...w.around(s.pos, 14)].some((t) => t.special?.kind === 'pump') && [...plantsNear(w, s.pos, 9, CROP)].length > 5) { const a = w.space.stand(s.pos[0], s.pos[2], 3); if (a) return [a[0], w.space.ground(a[0], a[1]), a[1]]; } return undefined; };
/** Rain heavy enough to fill a vessel set out under it. */
const pouring = (w: World, p: Person): boolean => { const a = w.at(p); return w.weather.at(w.now, a[0], a[2]).rain > 0.35; };
/** A vessel to fill again: at home one that stands there, out in the wild the one brought along. */
const thirsty = (w: World, p: Person, c: Ctx): Thing | undefined => (tripOf(p) && wild(w, p.island) ? [...w.held(p), ...w.around(w.at(p), 60)].find((t) => (t.model === 'jar' || t.model === 'bucket') && !t.inside && !t.special && (t.state?.fill ?? 0) < 0.7 && !w.contents(t).length && (t.held?.person === p.id || mayUse(w, p, t))) : c.home && wild(w, p.island) && !wellNear(w, p) ? vessels(w, c.home).find((t) => (t.state?.fill ?? 0) < 0.8) : emptyJar(w, p, c));
const vessels = (w: World, st: Structure): Thing[] => within(w, st).filter((t) => (t.model === 'jar' || t.model === 'bucket') && !t.inside && !t.special && !w.contents(t).length);
/** Far from any well a home needs more to keep rain in than there are people to drink it. */
const parched = (w: World, p: Person, c: Ctx): boolean => !!c.home && !tripOf(p) && wild(w, c.site) && !wellNear(w, p) && vessels(w, c.home).length < Math.min(7, members(w, p).length + 1);
const emptyJar = (w: World, p: Person, c: Ctx): Thing | undefined => (c.home ? within(w, c.home).find((t) => (t.model === 'jar' || t.model === 'bucket') && !t.inside && (t.state?.fill ?? 0) < 0.35 && !w.contents(t).length && t.state !== undefined) : undefined);
const kitchens = new Map<string, { t: number; id?: Id }>();
export const kitchenOf = (w: World, p: Person, c: Ctx): Thing | undefined => { const k = w.seed + p.id, o = kitchens.get(k); if (o && w.now >= o.t && w.now - o.t < HOUR) return w.thing(o.id); const t = kitchenFor(w, p, c); kitchens.set(k, { t: w.now, ...(t ? { id: t.id } : {}) }); return t; };
const kitchenFor = (w: World, p: Person, c: Ctx): Thing | undefined => (p.trade === 'cook' ? nearest(w, c.centre, 130, (t) => t.model === 'oven', ['oven']) : undefined) ?? (c.home ? within(w, c.home).find((t) => t.model === 'hearth') : undefined);
const schoolOf = (w: World, c: Ctx): Thing | undefined => nearest(w, c.centre, 130, (t) => t.model === 'slate_board', ['slate_board']) ?? nearest(w, c.centre, 130, (t) => /school/.test(t.name));
const pupils = (w: World, p: Person): Person[] => w.humans().filter((q) => q.island === p.island && w.age(q) >= 5 && w.age(q) < 15 && w.conscious(q));
/** A village that thinks much of letters keeps school on most days and begins early, another does so now and then and only with the bigger ones. */
/** What a village makes of schooling: what its people think of letters, and how it has always been done there. */
const school = (w: World, site: Id): number => custom(w, site).letters + 0.8 * (chance(site, 'school') - 0.5);
const schoolDay = (w: World, c: Ctx): boolean => { const v = school(w, c.site); return c.day % 4 < (v > 0.45 ? 3 : v > 0.2 ? 2 : 1); };
/** School gives the letters first, and after them something of what the one who teaches can do. */
const lesson = (w: World, p: Person, t: Person): string => (!literate(p) ? 'letters' : (chance(p.id, w.now, 'craft') < 0.3 ? untaught(t, p).filter((k) => !k.includes('.') && !HOUSE.has(k)).sort((a, b) => (t.skills[entry(b)!.art.skill] ?? 0) - (t.skills[entry(a)!.art.skill] ?? 0))[0] : undefined) ?? 'letters');
const schooled = (w: World, p: Person, c: Ctx): boolean => { const v = school(w, c.site), own = p.parents.map((x) => w.person(x)).filter((q): q is Person => !!q?.alive); return c.age >= (v > 0.45 ? 5 : v > 0.2 ? 6 : 8) && c.age < (v > 0.2 ? 15 : 13) && (!own.length || own.some((q) => way(q, 'letters') > -0.45) || chance(p.id, 'school') < 0.3); };
const ailing = (w: World, p: Person): Person | undefined => { const at = w.at(p); return w.humans().filter((q) => q.id !== p.id && q.island === p.island && (q.body.vitality < 50 || sickness(q) > 0.25 && !keepsAway(w, p, q) || q.posture === 'collapsed' || q.body.impairments.some((i) => i.severity > 0.4)) && dist2(w.at(q), at) < 160 && (p.trade === 'healer' || tieOf(p, q).warmth > -0.15 && tieOf(q, p).warmth > -0.15) && (q.home === p.home || p.trade === 'healer' || q.posture === 'collapsed' || p.knows[q.id])).sort((a, b) => a.body.vitality - b.body.vitality)[0]; };
const bedsIn = (w: World, c: Ctx, st: Structure): number => tally(w, c, 'beds ' + st.id, () => within(w, st).filter((t) => t.model === 'bed').length);
const hearthIn = (w: World, c: Ctx): boolean => !!tally(w, c, 'hearth ' + c.home!.id, () => (within(w, c.home!).some((t) => t.model === 'hearth') ? 1 : 0));
const spareBed = (w: World, p: Person, c: Ctx): Thing | undefined => { if (!tally(w, c, 'spare beds', () => loose(w, c, 'bed').filter((t) => !t.fixed && !w.humans().some((q) => q.home === w.space.insideOf(t.pos[0], t.pos[2])?.id)).length)) return undefined; return nearest(w, c.centre, 130, (t) => t.model === 'bed' && !t.fixed && !t.held && !w.humans().some((q) => q.home === w.space.insideOf(t.pos[0], t.pos[2])?.id) && gettable(w, t), ['bed']); };
/** Bring what a building lacks: a piece that can be carried, a length sawn from a great log, or a tree first. */
function haul(w: World, p: Person, r: Routine, s: { id: Id; pos: Vec3 }, kind: 'timber' | 'cover', c: Ctx, shore?: [number, number], /** A yard this wide around the place already counts what lies in it. */ yard?: number): Habit[] | null {
  const raft = shore && yard === undefined;
  const drop_ = (t: Thing): Habit[] => [...fetch(w, p, r, t), go(shore ? spot(...shore) : id(s.id)), { verb: 'put', target: id(t.id) }], from = w.at(p), free = (t: Thing): boolean => dist2(t.pos, s.pos) > (yard ?? (shore ? 5 : 16)) && !shunned(w, t.id, from) && !t.fixed && !t.held && !t.text && !t.attached && gettable(w, t) && mayUse(w, p, t) && w.assembly(t.id).length < 2, saw = (): Thing | undefined => w.held(p).find((x) => x.model === 'axe' || x.model === 'handsaw') ?? tool(w, p, 130, 'handsaw', 'axe');
  if (kind === 'cover') { const t = nearest(w, s.pos, 150, (x) => (LIKE.fibre!(x) && (x.portions ?? 0) >= 3 || x.model === 'firewood' && /branch/.test(x.name) && x.mass < 20) && free(x)); if (t) return drop_(t); const l = [...plantsNear(w, s.pos, 150, ['reeds'])].filter((x) => x.ripe && x.island === p.island)[0]; return l ? [{ verb: 'gather', target: id(l.id) }] : null; }
  const small = nearest(w, s.pos, 160, (t) => (t.model === 'log' || t.model === 'plank') && WOODEN.has(t.material) && t.mass > 3 && t.mass < (raft ? 46 : 40) && Math.max(...extents(t.shape)) > (raft ? 1.22 : yard ? 0.2 : 0.36) && Math.max(...extents(t.shape)) < (raft ? 1.9 : 1.6) && free(t)); if (small) return drop_(small); if (c.age < 16) return null; const blade = saw(); if (!blade) return null;
  const great = nearest(w, s.pos, 160, (t) => t.model === 'log' && WOODEN.has(t.material) && (raft ? Math.max(...extents(t.shape)) >= 1.9 && t.mass / Math.max(...extents(t.shape)) < 34 : Math.max(...extents(t.shape)) >= 1.6 || t.mass >= 40 && Math.max(...extents(t.shape)) > 0.9) && !t.fixed && !t.held && w.assembly(t.id).length < 2 && !shunned(w, t.id, from) && mayUse(w, p, t)); if (great) { const e = Math.max(...extents(great.shape)); return [...fetch(w, p, r, blade), go(id(great.id)), { verb: 'cut', target: id(great.id), manner: 'across', amount: raft ? clamp((36 / great.mass) * e, 1.25, 1.5) : clamp((32 / great.mass) * e, 0.75, Math.max(0.75, e / 2)) }]; }
  const tree = (yard ? [70, 160, 230] : [160]).reduce<Plant | undefined>((x, far) => x ?? [...plantsNear(w, s.pos, far, ['pine', 'birch'])].filter((l) => l.island === p.island && l.growth > 0.6 && !shunned(w, l.id, from) && (!raft || l.scale < 0.85)).sort((a, b) => Math.hypot(a.x - s.pos[0], a.z - s.pos[2]) - Math.hypot(b.x - s.pos[0], b.z - s.pos[2]))[0], undefined); return tree ? [...fetch(w, p, r, blade), { verb: 'cut', target: id(tree.id) }] : null;
}
const WOODEN = new Set(['pine', 'driftwood']);
// What arms, walls and rank know of each other.
SERVICE.lordOf = (w, p) => { const b = bondsOf(w, p).find((x) => x.under === p.id && x.as === 'arms'); return b && w.person(b.over); }; SERVICE.mayDub = (w, p) => !!seatOf(w, p);
SERVICE.posts = (w, island) => watchPosts(w, island).map((q) => [q[0], q[2], q[1]] as const); YARD.of = (w, island) => { for (const g of worksOf(w, island)) { const y = yardOf(w, g.id); if (y) return y; } return undefined; };
LINK.depth ??= (p, skill) => depth(p, skill); LINK.isLord ??= isLord; LINK.entrust ??= entrust; LINK.holderOf ??= holderOf;
LINK.timber = (w, p, r, s) => haul(w, p, r, s, 'timber', context(w, p), [s.pos[0], s.pos[2]], s.yard); LINK.cover = (w, p, r, s) => haul(w, p, r, s, 'cover', context(w, p), [s.pos[0], s.pos[2]], s.yard);
const site = (w: World, p: Person): Structure | undefined => { const at = w.at(p); return [...w.store.t.structure.values()].filter((s) => s.built !== undefined && s.built < 1 && !s.of && !s.plan && (dist2(s.pos, at) < 150 || !!w.terrain.wide && s.island === p.island && wild(w, p.island))).sort((a, b) => dist2(a.pos, at) - dist2(b.pos, at))[0]; };
const fallen = (w: World, p: Person): Person | undefined => { let laid: Set<Id | undefined> | undefined; for (const q of w.dead()) if (!q.laid && q.posture === 'dead' && q.island === p.island && w.now - (q.diedT ?? 0) > 3 * HOUR && !(laid ??= new Set([...w.store.t.structure.values()].map((s) => s.holds))).has(q.id) && dist2(q.pos, w.at(p)) < 200 && (p.routine?.last['?' + q.id] ?? 0) < w.now) return q; return undefined; };
const graveOf = (w: World, p: Person): Structure | undefined => [...w.store.t.structure.values()].filter((s) => s.kind === 'grave' && s.holds && dist2(s.pos, w.at(p)) < 220).find((s) => { const q = w.person(s.holds); return !!q && tieOf(p, q).closeness > 0.45; });
const dark = (w: World, p: Person, c: Ctx, lit = false): Thing | undefined => nearest(w, w.at(p), 26, (t) => t.model === 'lantern' && !(t.state?.lit) !== lit && gettable(w, t) && mayUse(w, p, t) && (((st) => !st || GREAT.has(st.kind))(w.space.insideOf(t.pos[0], t.pos[2])) || p.inside === c.home?.id), ['lantern']);
/** The file somebody has begun and not finished. */
const filed = (w: World, p: Person): string | undefined => underWay(w, p).find((b) => b.path)?.path;
/** What others here have made and what runs. */
const others = (w: World, p: Person): Project[] => [...w.store.t.project.values()].filter((x) => x.kind === 'app' && x.island === p.island && x.status === 'running' && x.author !== p.id);
/** Something of a neighbour they know, made or changed in these days, that they have not opened yet. */
const unopened = (w: World, p: Person): string | undefined => others(w, p).find((x) => w.now - x.lastT < 6 * DAY && !!p.knows[x.author] && !x.uses.some((u) => u.who === p.id && u.t >= x.lastT))?.name;
const othersApp = (w: World, p: Person): string | undefined => { const l = others(w, p); return unopened(w, p) ?? (l.length ? l[Math.floor(chance(p.id, Math.floor(w.now / HOUR), 'app') * l.length)]!.name : undefined); };
/** While the days fly by every page costs the whole world a moment. So only letters, begun work and once a day the square and what others have made are really opened. */
const opened = new WeakMap<World, Map<Id, number>>();
const brisk = (w: World, p: Person, looks: number): Habit | undefined => {
  if (p.letters?.length) return { verb: 'visit', text: 'mail' }; const mine = filed(w, p); if (mine) return looks ? undefined : { verb: 'open_file', label: mine };
  const m = opened.get(w) ?? new Map<Id, number>(), day = Math.floor(w.now / DAY); opened.set(w, m); if (!looks) { if (m.get(p.island) === day) return undefined; m.set(p.island, day); return { verb: 'visit', text: 'square' }; }
  const other = looks === 1 && p.screen ? othersApp(w, p) : undefined; return other ? { verb: 'visit', text: other } : undefined;
};
const MAKERS = new Set(['smith', 'carpenter', 'mender', 'clock keeper', 'potter']);
/** A switch somebody has wired to a lamp, the other way round than wanted. */
const switched = (w: World, p: Person, on: boolean): Thing | undefined => nearest(w, w.at(p), 26, (t) => t.device?.kind === 'switch' && !!t.device.on !== on && feeds(w, t, 'lamp') && gettable(w, t) && mayUse(w, p, t), ['switch']);
/** Whether a wire leads from this device to one of that kind, over others if need be. */
export function feeds(w: World, t: Thing, kind: ThingModel): boolean { const seen = new Set<Id>([t.id]); for (const at of seen) for (const l of w.store.t.link.values()) if (l.kind === 'wire' && l.a === at && l.b && !seen.has(l.b)) { if (w.thing(l.b)?.device?.kind === kind) return true; seen.add(l.b); } return false; }
/** How often the same was done by hand in these eight days, as a share of a hundred. */
const toil = (w: World, p: Person): number => Math.min(1, Object.values(p.toil ?? {}).reduce((n, l) => n + l.filter((t) => w.now - t < 8 * DAY).length, 0) / 100);
/** Parts nobody has fitted anywhere yet: a crate of parts, or a loose piece beside a bench. */
const unused = (w: World, p: Person): Thing | undefined => nearest(w, w.at(p), 150, (t) => gettable(w, t) && mayUse(w, p, t) && w.contents(t).some((x) => x.device || x.model === 'fastener'), ['crate', 'box', 'chest']) ?? nearest(w, w.at(p), 40, (t) => gettable(w, t) && mayUse(w, p, t) && t.mass < 12 && w.assembly(t.id).length < 2, ['part', 'offcut', 'lever', 'counterweight', 'clay_lump']);
/** Whoever sits at the machine without a purpose turns its pages, as others leaf through a book: letters that have come, what stands in the common places, a chapter of the manual. Writing anything is no habit. */
const COMMON = ['square', 'library', 'apps', 'code'], CHAPTERS = ['desk', 'pages', 'controller', 'changing', 'shell', 'bench', 'publishing'];
const leaf = (w: World, p: Person, looks: number): Habit => { const mine = looks === 1 ? filed(w, p) : undefined; if (mine && !p.letters?.length) return { verb: 'open_file', label: mine }; const other = looks === 3 ? othersApp(w, p) : looks === 1 && !p.letters?.length ? (p.answers?.length ? 'square' : unopened(w, p)) : undefined; if (other) return { verb: 'visit', text: other }; const turn = Math.floor((p.skills.computing ?? 0) / 0.9), at = !looks ? undefined : p.letters?.length ? 'mail' : looks % 2 ? COMMON[(turn + (looks >> 1)) % COMMON.length] : 'hall.local/manual/' + CHAPTERS[(turn + (looks >> 1)) % CHAPTERS.length]; return { verb: 'visit', ...(at ? { text: at } : {}) }; };
/** They have not been at it for so many hours. What somebody has wanted for years has its turn now and then among the work of the day, and not every hour of it. */
const rested_ = (w: World, p: Person, what: string, hours: number): boolean => w.now - (p.routine?.last[what] ?? -1e12) > hours * HOUR;
/** One and the same thing done by hand so often in the last days that they have had enough of it. */
const weary = (w: World, p: Person): boolean => Object.values(p.toil ?? {}).some((l) => l.filter((t) => w.now - t < 8 * DAY).length >= 30);
/** Nobody has just spoken to them, nobody of their own lies badly ill, and they are neither worn out nor hungry. Only then is there room in a head for something of their own. */
const free = (w: World, p: Person): boolean => !(w.now - (p.heard.findLast((h) => h.toMe)?.t ?? -1e12) < 10 * MINUTE) && p.body.energy > 24 && p.body.food > 30 && sickness(p) < 0.35 && !w.humans().some((q) => q.id !== p.id && q.island === p.island && (q.home === p.home && !!p.home || p.partners.includes(q.id) || q.caregivers.includes(p.id)) && (sickness(q) > 0.6 || q.body.vitality < 40 || q.posture === 'collapsed'));
const desk = (w: World, p: Person): Thing | undefined => { const t = w.thing(p.island + '.seat'); return t && !w.living().some((q) => q.seat === t.id && q.id !== p.id) ? t : undefined; };
const shores = new Map<string, [number, number]>();
/** A dry spot at the water's edge. */
export function shore(w: World, from: Vec3, r: number): [number, number] | undefined {
  const k = Math.floor(from[0] / 24) + ',' + Math.floor(from[2] / 24) + w.seed, old = shores.get(k); if (old && w.space.footing(...old) % 2 === 1) return old;
  for (let d = 6; d < r; d += 5) for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283 + 0.2, x = from[0] + Math.cos(a) * d, z = from[2] + Math.sin(a) * d, y = w.terrain.height(x, z); if (y > 0.2 && y < 1 && w.space.footing(x, z) % 2 === 1 && w.space.route(from, { x, z }, 1)) { if (shores.size > 200) shores.clear(); shores.set(k, [x, z]); return [x, z]; } } return undefined;
}
/** Open soil where the village already grows food. */
function plot(w: World, p: Person, c: Ctx): [number, number] | undefined {
  const crops = [...plantsNear(w, c.centre, 130, CROP)], beds = [...w.store.t.structure.values()].filter((s) => s.kind === 'fence' && s.island === c.site), from: Vec3[] = [...beds.map((s) => s.pos), ...crops.slice(0, 6).map((l): Vec3 => [l.x, 0, l.z])];
  for (let i = 0; i < 24 && from.length; i++) { const o = from[Math.floor(chance(p.id, w.now, 'bed', i) * from.length)]!, x = o[0] + (chance(p.id, w.now, i, 'x') - 0.5) * 13, z = o[2] + (chance(p.id, w.now, i, 'z') - 0.5) * 13; if (w.terrain.cover(x, z) === 5 && w.space.footing(x, z) % 2 === 1 && mayWork(w, p, x, z) && !crops.some((l) => Math.hypot(l.x - x, l.z - z) < 1.6)) return [x, z]; }
  // No bed has room left, or none is remembered: break new ground at the edge of the village.
  if (crops.length < people(w, c) * 6) for (let i = 0; i < 30; i++) { const a = chance(p.id, w.now, i, 'new') * 6.283, r = 14 + 60 * chance(p.id, w.now, i, 'far'), x = c.centre[0] + Math.cos(a) * r, z = c.centre[2] + Math.sin(a) * r, soil = w.terrain.cover(x, z); if (![0, 1, 4, 6, 9].includes(soil) && w.terrain.height(x, z) > 1.2 && w.space.footing(x, z) === 1 && !w.space.insideOf(x, z) && mayWork(w, p, x, z) && !crops.some((l) => Math.hypot(l.x - x, l.z - z) < 1.6)) return [x, z]; }
  return undefined;
}

// ------------------------------------------------------------ the day
export function context(w: World, p: Person): Ctx {
  const d = dateOf(w.now, w.store.meta.calendar), at = w.at(p), air = w.weather.at(w.now, at[0], at[2]), s = w.store.meta.sites.find((x) => x.id === p.island), table = w.thing(p.island + '.commons'), bucket = Math.floor(w.now / (20 * MINUTE)), h = homeOf(w, p);
  return { h: d.hour + d.minute / 60, day: Math.floor((w.now + w.store.meta.calendar.dawnOffset) / DAY), age: w.age(p), light: w.weather.daylight(w.now), rain: Math.max(air.rain, air.snow), cold: air.temperature < 8, ...(h ? { home: h } : {}), centre: table?.pos ?? h?.pos ?? (s ? [s.x, 0, s.z] : at), site: p.island, roll: (k) => chance(p.id, k, bucket) };
}
/** How long somebody who was addressed or has just finished a plan of their own holds still for their next thought. */
export const patience = (w: World, kind: 'attend' | 'linger'): number => (kind === 'attend' ? clamp(14 * SECOND * w.speed, 30 * SECOND, 25 * MINUTE) : clamp(9 * SECOND * w.speed, 20 * SECOND, 15 * MINUTE));

/** The next steps of an ordinary day, done with a gift where one comes to hand. */
export const habit = (w: World, p: Person): Habit[] => rise(w, p, given(w, p, touched(w, p, wary(w, p, ordinary(w, p)))));
/** There is one chair at the computer. Whoever falls ill in it or takes up something else gets up first, or nobody else could sit there. */
const rise = (w: World, p: Person, l: Habit[]): Habit[] => (l.length && p.seat?.endsWith('.seat') && l[0]!.verb !== 'stand' && (routineOf(w, p).name !== 'at the computer' || !literate(p)) ? [{ verb: 'stand' }, ...l] : l);
const burning = (w: World, x: number, z: number, r: number): boolean => { for (const c of w.store.t.cell.values()) if (c.fire > 0.08 && Math.hypot(c.x - x, c.z - z) < r) return true; return false; };
/** Nobody walks back into a house that is on fire because it is time for supper. */
function wary(w: World, p: Person, steps: Habit[]): Habit[] {
  if (p.riding || ![...w.store.t.cell.values()].some((c) => c.fire > 0.08)) return steps; const at = w.at(p);
  for (const s of steps) { if (!s.target || dire.has(steps) || s.verb === 'gift') continue; const to = placeOf(w, p, s.target); if (to && burning(w, to[0], to[2], 7.5)) return burning(w, at[0], at[2], 7) ? steps : p.body.energy < 40 && steps.some((x) => x.verb === 'sleep') ? [{ verb: 'sleep', minutes: 180, as: 'sleeping out of reach of the fire' }] : [wait(w, p, 3, 8, 'look_around', 'keeping away from the fire')]; } return steps;
}
/** Steps laid out because of a fire. They may lead close to it. */
const dire = new WeakSet<Habit[]>(), called = new WeakMap<World, number>(), voices = new WeakMap<Person, { t: number; n: number }>();
/** Whoever sees that something burns shouts a few times, as long as somebody near sleeps or does not know. Not every sleeper hears it at once. The words, if any, come from a mind. */
function alarm(w: World, p: Person): void {
  const v = voices.get(p), often = v && w.now - v.t < 6 * HOUR ? v.n : 0; if (w.age(p) < 4 || often > 3 || v && w.now - v.t < (1 + often) * MINUTE || w.now - (called.get(w) ?? -1e12) < 8 * SECOND) return; const at = w.at(p), knows = (q: Person): boolean => !q.asleep && w.now - Math.max(q.seen.fire ?? -1e12, q.seen.flames ?? -1e12) < 20 * MINUTE;
  if (!burning(w, at[0], at[2], 30) || !w.humans().some((q) => q.id !== p.id && !knows(q) && q.posture !== 'collapsed' && dist2(w.at(q), at) < 65)) return; voices.set(p, { t: w.now, n: often + 1 }); called.set(w, w.now); w.effect({ kind: 'sound', sound: 'cry', pos: at, loudness: 1 });
  w.happen({ kind: 'fire.called', filter: 'people', text: p.name + ' shouted that something was burning', people: [p.id], pos: at }, { sight: 30, sound: 65, tell: (q, seen) => (knows(q) ? null : seen ? cap(w.nameFor(q, p)) + ' shouts and points to where it burns.' : 'Somebody shouts that something is burning, ' + w.where(q, at) + '.'), interrupt: 'loud_sound' });
  for (const q of w.humans()) { if (q.id === p.id || w.age(q) < 3 || knows(q) || q.posture === 'collapsed') continue; const loud = w.space.hears(at, w.at(q), 65); if (loud <= 0.08 || q.asleep && chance(q.id, w.now, 'shout') > 0.2 + loud) continue; q.seen.fire = w.now; if (q.asleep) { wake(w, q); w.tell(q, 'Somebody shouts that something is burning, ' + w.where(q, at) + '.'); } else w.interrupt(q, 'always'); }
}
/** Away from the nearest flames, or to whichever side is clear of all of them, and if none is, to where they are furthest. */
function flee(w: World, p: Person): Habit[] | undefined {
  const at = w.at(p), lit = [...w.store.t.cell.values()].filter((x) => x.fire > 0.1), far = (x: number, z: number): number => lit.reduce((n, c) => Math.min(n, Math.hypot(c.x - x, c.z - z)), Infinity), blaze = lit.filter((x) => Math.hypot(x.x - at[0], x.z - at[2]) < 7).sort((x, y) => Math.hypot(x.x - at[0], x.z - at[2]) - Math.hypot(y.x - at[0], y.z - at[2]))[0]; if (!blaze) return undefined;
  const away = Math.atan2(at[2] - blaze.z, at[0] - blaze.x); let a: [number, number] | undefined, best = Math.max(4, far(at[0], at[2]));
  for (const [turn_, d] of [[0, 14], [0.8, 14], [-0.8, 14], [0, 24], [1.6, 16], [-1.6, 16], [2.4, 22], [-2.4, 22], [3.14, 26]] as const) { const b = w.space.stand(at[0] + Math.cos(away + turn_) * d, at[2] + Math.sin(away + turn_) * d, 8); if (b && far(b[0], b[1]) >= 8) { a = b; break; } }
  if (!a) for (const d of [8, 14, 22, 32]) for (let i = 0; i < 16; i++) { const b = w.space.stand(at[0] + Math.cos(i * 0.3927) * d, at[2] + Math.sin(i * 0.3927) * d, 3), n = b ? far(b[0], b[1]) : 0; if (b && n > best + 0.5) { best = n; a = b; } }
  return a && [{ ...go(spot(...a), 'run'), as: 'running from the fire' }, wait(w, p, 0.3, 1, 'look_around', 'keeping away from the fire', { face: [blaze.x, 0, blaze.z] })];
}
/** Somebody in a burning place who cannot walk out: a small child, or a person who has collapsed. Their own people go in even when it is bad, others while there is a fair chance. One of them is enough. */
function trapped(w: World, p: Person): Person | undefined {
  const b = p.body, at = w.at(p); if (w.age(p) < 13 || b.vitality < 40 || b.energy < 5 || p.grip || p.riding || w.now - Math.max(p.seen.fire ?? -1e12, p.seen.flames ?? -1e12) > 25 * MINUTE) return undefined; const nerve = soulOf(w, p).temper.nerve;
  return w.humans().filter((q) => { if (q.id === p.id || q.carriedBy || q.riding || w.age(q) >= 3 && q.posture !== 'collapsed') return false; const x = w.at(q), d = dist2(x, at); if (d > 45 || !burning(w, x[0], x[2], 6)) return false;
    const own = !!p.home && q.home === p.home || q.caregivers.includes(p.id) || p.partners.includes(q.id) || q.parents.includes(p.id) || p.parents.includes(q.id), hot = [...w.store.t.cell.values()].reduce((n, c) => (Math.abs(c.x - x[0]) < 2.1 && Math.abs(c.z - x[2]) < 2.1 ? Math.max(n, c.fire) : n), 0);
    return (own ? hot < 0.95 : hot < 0.6 && nerve > -0.3 && (q.inside === q.home || w.canSee(p, x, 45))) && !w.humans().some((o) => o.id !== p.id && o.id !== q.id && o.routine?.data?.saving === q.id && w.conscious(o) && dist2(w.at(o), x) < 45); }).sort((x, y) => dist2(w.at(x), at) - dist2(w.at(y), at))[0];
}
/** Whoever has seen somebody do a terrible thing to people does not wait for them to come close, unless they are talking or are not easily frightened. */
function shy(w: World, p: Person, r: Routine): Habit[] | undefined {
  if (!MEMORY.on || w.age(p) < 5 || w.now - (r.last['?shy'] ?? -1e12) < 15 * MINUTE || soulOf(w, p).temper.nerve > 0.4) return undefined; const at = w.at(p), q = w.guests().find((x) => x.alive && dist2(w.at(x), at) < 8 && dreads(w, p, x) && w.canSee(p, w.at(x))); if (!q || w.now - (metOf(w, p, q.id)?.last ?? -1e12) < 3 * MINUTE) return undefined;
  r.last['?shy'] = w.now; const a = away(w, p, w.at(q), 9); return a && [{ ...go(spot(...a)), as: 'keeping their distance' }, wait(w, p, 0.5, 2, 'look_around', 'keeping their distance', { face: w.at(q) })];
}
/** A fire close by comes before everything else: a shout, whoever cannot walk out, water while it is small, and otherwise away from it. */
function peril(w: World, p: Person, r: Routine): Habit[] | undefined {
  if (r.data?.saving) delete r.data.saving; if (![...w.store.t.cell.values()].some((c) => c.fire > 0.05)) return shy(w, p, r); alarm(w, p); const urgent = (s: Habit[] | undefined): Habit[] | undefined => { if (s) dire.add(s); return s; };
  const held = p.grip && w.person(p.grip.target), at = w.at(p); if (held && held.carriedBy === p.id) { const s = flee(w, p); if (s) return urgent(s); if (held.posture === 'collapsed' || w.age(held) >= 5) return urgent([{ verb: 'release' }]); return burning(w, at[0], at[2], 30) ? urgent([wait(w, p, 0.5, 2, 'hold_child', 'holding a child')]) : undefined; }
  const q = trapped(w, p); if (q) { (r.data ??= {}).saving = q.id; return urgent([...w.held(p).filter((t) => !t.attached && t.held!.slot !== 'back').map((t): Habit => ({ verb: 'put', target: id(t.id) })), { ...go(id(q.id), 'run'), as: 'running to get ' + (w.age(q) < 3 ? 'a child' : 'somebody') + ' out' }, { verb: 'carry', target: id(q.id) }]); }
  const water = QUENCH ? quench(w, p, r) : undefined; if (water) return urgent(water); const s = flee(w, p); if (s) { w.need(p); return urgent(s); }
  // Nobody lies down while their own house stands in flames.
  const own = p.body.energy > 6 && w.age(p) > 3 ? w.store.t.structure.get(p.home ?? '') : undefined; if (own && dist2(own.pos, at) < 45 && [...w.store.t.cell.values()].some((x) => x.fire > 0.2 && w.space.insideOf(x.x, x.z)?.id === own.id)) return urgent([wait(w, p, 1, 3, 'look_around', 'watching their house burn', { face: [own.pos[0], 0, own.pos[2]] })]); return undefined;
}
/** Whoever knows of a fire that is still small runs for water. A large one is left to burn, and so is one that somebody stands in. */
function quench(w: World, p: Person, r: Routine): Habit[] | undefined {
  const at = w.at(p), name = 'putting out a fire', known = Math.max(p.seen.fire ?? -1e12, p.seen.flames ?? -1e12), b = p.body; if (w.now - known > 25 * MINUTE || w.age(p) < 14 || p.riding || b.energy < 22 || b.vitality < 50 || b.water < 20 || (r.last['!' + name] ?? 0) > w.now || soulOf(w, p).temper.nerve < -0.5) return undefined;
  const lit = [...w.store.t.cell.values()].filter((c) => c.fire > 0.05).map((c) => ({ c, d: Math.hypot(c.x - at[0], c.z - at[2]) })).filter((x) => x.d < 70).sort((x, y) => x.d - y.d); if (!lit.length || lit.length > 9 || lit.some(({ c }) => Math.abs(c.x - at[0]) < 2.1 && Math.abs(c.z - at[2]) < 2.1)) return undefined;
  const safe = (t: Thing): boolean => { const x = w.posOfThing(t); return !burning(w, x[0], x[2], 6); }, sorts: ThingModel[] = ['bucket', 'jar'], mine = w.held(p).find((t) => sorts.includes(t.model) && !t.special), take = (least: number): Thing | undefined => nearest(w, at, 60, (t) => sorts.includes(t.model) && !t.special && !t.held && (t.state?.fill ?? 0) >= least && !w.contents(t).length && gettable(w, t) && safe(t), sorts), v = mine ?? take(0.3) ?? take(0); if (!v) return undefined;
  const c = lit[0]!.c; let steps: Habit[] | undefined;
  if ((v.state?.fill ?? 0) >= 0.3) { const from = Math.atan2(at[2] - c.z, at[0] - c.x); for (const turn of [0, 0.7, -0.7, 1.5, -1.5, 3.1]) { const s = w.space.stand(c.x + Math.cos(from + turn) * 3.8, c.z + Math.sin(from + turn) * 3.8, 1.2); if (!s || lit.some((x) => Math.abs(x.c.x - s[0]) < 2.2 && Math.abs(x.c.z - s[1]) < 2.2)) continue; steps = [...fetch(w, p, r, v), { ...go(spot(...s), 'run'), as: 'running with water' }, { verb: 'pour', target: id(v.id), other: spot(c.x, c.z), as: name }]; break; } }
  else { const well = wellNear(w, p); if (well && !burning(w, well.pos[0], well.pos[2], 6)) steps = [...fetch(w, p, r, v), { ...go(id(well.id), 'run'), as: 'running for water' }, { verb: 'pour', target: id(v.id) }]; }
  if (steps) { r.name = name; r.chosen = false; r.untilT = 0; (r.data ??= {}).need = name; } return steps;
}
/** What habit does in a body without hands: it drinks, goes about, and sleeps where it is. Whatever else that body does are acts of its own. */
function onFours(w: World, p: Person, c: Ctx, r: Routine): Habit[] {
  const b = p.body, at = w.at(p), later = (k: string, m: number): boolean => { if ((r.last['!' + k] ?? 0) > w.now) return false; r.last['!' + k] = w.now + m * MINUTE; return true; }; if (r.name) end(w, r);
  if (b.water < 48 && later('lapping', 20)) { const s = drink(w, p); if (s?.length) return s; }
  if (b.energy < 16 || (c.h > 21 || c.h < 4.6) && b.energy < 78) return [{ verb: 'sleep', minutes: 180 } as Habit];
  const a = 6.283 * chance(p.id, w.now, 'fours'), s = !p.riding && later('about', 12) ? w.space.stand(at[0] + Math.cos(a) * 45, at[2] + Math.sin(a) * 45, 12) : undefined;
  return [...(s && w.space.islandOf(s[0], s[1]) === p.island ? [{ ...go(spot(...s)), as: 'going about on the scent of something' }] : []), wait(w, p, 4, 9, 'look_around', 'sniffing about')];
}
/** Never empty for somebody awake who is not being carried. */
function ordinary(w: World, p: Person): Habit[] {
  if (p.carriedBy || p.posture === 'collapsed' || !p.alive) return []; const c = context(w, p), r = routineOf(w, p), b = p.body;
  if (c.age < 3) return infant(w, p, c);
  if (p.asleep) { p.asleep = false; }
  const struck = answer(w, p); if (struck) return struck;
  if (UNDER.steps) { const s = (w.speed <= 1 && UNDER.below?.(w, p) ? waiting(w, p, r) : undefined) ?? UNDER.steps(w, p); if (s) return s; }
  if (tripOf(p)) landed(w, p);
  // Water first of all, then fire.
  const stand = w.at(p); if (w.swimming(p) || !p.riding && w.space.footing(stand[0], stand[2]) === 2) { unburden(w, p); return waiting(w, p, r) ?? ashore(w, p); }
  if (p.riding) { const t = w.thing(p.riding); const s = t && (b.water > 25 && b.food > 15 && b.energy > 24 || ['home', 'back'].includes(tripOf(p)?.why ?? '') && b.energy > 8) ? sail(w, p) : undefined; if (s) return s; if (t && floating(w, t) && (b.water < 45 || b.food < 35 || b.energy < 25 || b.warmth < 25)) { unburden(w, p); return [{ verb: 'stand' }]; } if (t && floating(w, t)) return waiting(w, p, r) ?? [wait(w, p, 0.5, 2, 'look_around', 'holding on')]; }
  const fire = peril(w, p, r); if (fire) return fire;
  // Nobody stands listening or staring until they drop, however often they are spoken to or alarmed. Thirst, hunger and exhaustion come first, and an hour of it is enough.
  if (p.mods) { const s = MODS.flees?.(w, p); if (s) return s; }
  let held = b.energy < 18 || b.water < 25 || b.food < 15 || b.warmth < 30 ? undefined : waiting(w, p, r); const heeds = held && (held[0]?.as === 'listening' || held[0]?.as === 'looking round');
  if (heeds && w.speed > 1) { const since = (r.last['?heed'] ??= w.now); if (w.now - since > 4 * HOUR) r.last['?heed'] = w.now; else if (w.now - since > HOUR) held = undefined; } if (held) return held;
  if (p.mods) { const s = MODS.steps?.(w, p); if (s?.length) return s; } else if (p.learnt && c.h > 14 && c.h < 21) { const s = MODS.wards?.(w, p); if (s?.length) return s; }
  if (p.guise && !p.guise.keeps?.includes('hands')) return onFours(w, p, c, r);
  // The body.
  const banned = (k: string): boolean => (r.last['!' + k] ?? 0) > w.now, attempt = (k: string, s: Habit[] | null): Habit[] | undefined => { if (!s?.length || banned(k)) return undefined; r.name = k; r.chosen = false; r.untilT = 0; (r.data ??= {}).need = k; return s; };
  const mealtime = c.h > 6 && c.h < 9.3 || c.h > 11.8 && c.h < 14.2 || c.h > 17.8 && c.h < 20.8, bed = NIGHT_FROM(p, c.age), night = (p.mods ? MODS.abed?.(w, p) : undefined) ?? (c.h >= bed || c.h < 4.6);
  if (b.warmth < 34) { const s = attempt('getting warm', warm(w, p, c)); if (s) return s; }
  if (b.water < 48 || b.water < 66 && night) { const s = attempt('drinking', drink(w, p)); if (s) return s; }
  if (b.food < 38 || mealtime && b.food < 76) { const s = attempt('eating', meal(w, p)); if (s) return s; }
  // A child alone out there does not wait for the morning.
  if (b.energy > 12 && !banned(passage(w)) && leftBehind(w, p)) { const o = BY_NAME.get(passage(w))!; if (r.name !== o.name) { end(w, r); begin(w, p, o, false, o.minutes); } const s = o.lay(w, p, c, r); if (s?.length) return s; r.last['!' + o.name] = w.now + 30 * MINUTE; end(w, r); }
  const small = charge(w, p); if (small && !small.carriedBy && !banned('feeding a child') && (small.body.food < 52 || small.body.water < 45)) { const s = attempt('feeding a child', nurse(w, p, small, r)); if (s) return s; }
  // A child nobody has thought of a name for by the third day is called after something that was there when it came.
  const nameless = c.age > 15 && !banned('naming') ? w.humans().find((q) => !q.named && !q.visitor && q.caregivers.includes(p.id) && w.now - q.bornT > 2 * DAY && dist2(w.at(q), w.at(p)) < 30) : undefined;
  if (nameless) { const s = attempt('naming', [go(id(nameless.id)), { verb: 'name', target: id(nameless.id), text: calling(w, nameless) }]); if (s) return s; }
  // At a fast pace there are too few thoughts for every question of the heart. People then ask and answer by what they already feel.
  if (w.speed > 1 && c.age >= 18) {
    const open = [...w.store.t.offer.values()].find((o) => o.to === p.id && o.state === 'open' && w.now - o.t > 3 * HOUR), from = w.person(open?.from), yes = open && from ? DEALS[open.data.deal as string]?.leans?.(w, p, from, open) ?? leaning(w, p, from, open.kind) : undefined;
    if (yes !== undefined) return [{ verb: 'answer', target: id(open!.id), manner: yes ? 'agree' : 'decline' }];
    if (!night && !banned('asking')) { const wish = yearning(w, p); if (wish && !wish.q.asleep && w.conscious(wish.q) && wish.q.island === p.island && (wish.kind === 'household' || larder(w, c) > 3 && tripOf(p)?.stage !== 'guest')) { const s = attempt('asking', [go(id(wish.q.id)), { verb: 'propose', target: id(wish.q.id), manner: wish.kind }]); r.last['!asking'] = w.now + DAY; if (s) return s; } }
  }
  if (p.grip && w.person(p.grip.target)?.carriedBy === p.id && r.name !== 'minding the child' && tripOf(p)?.stage !== 'out' && !r.chosen) { const s = attempt('minding the child', BY_NAME.get('minding the child')!.lay(w, p, c, r)); if (s) return s; }
  if (p.other) { const s = attempt('looking for what the body asks for', BODY.asks?.(w, p) ?? null); if (s) return s; }
  if ((night || b.energy < 16) && !((r.chosen || r.name === 'keeping vigil') && r.untilT > w.now && b.energy > 12)) { const s = attempt('sleeping', toBed(w, p, c)); if (s) return s; return [b.energy < 78 ? { verb: 'sleep', minutes: 480 } : wait(w, p, 8, 20, 'idle', 'sitting quietly')]; }
  if (c.rain > 0.6 && !p.inside && !riteDue(w, p) && !(wild(w, p.island) && thirsty(w, p, c) && !wellNear(w, p)) && c.home && !r.chosen && !banned('sheltering') && c.age < 70) { const s = attempt('sheltering', [go(id(c.home.id), 'run'), wait(w, p, 2, 6, 'look_around', 'waiting for the rain to ease')]); if (s) return s; }
  const cross = r.chosen ? undefined : friction(w, p); if (cross?.length) return cross;
  const now = r.chosen ? undefined : due(w, p, c, r); if (now && !(p.mods && MODS.shuns?.(w, p).has(now.name))) { begin(w, p, now, false, now.minutes); const s = now.lay(w, p, c, r); if (s?.length) return s; r.last['!' + now.name] = w.now + 30 * MINUTE; end(w, r); }
  // Carry on, or take something up.
  if (r.name && r.untilT > w.now) {
    // Steps that take no time are steps on the spot. Whoever is caught in them leaves the work alone for an hour.
    const d = (r.data ??= {}), laid = (d.laid = ((d.laid as number | undefined) ?? 0) + 1); if (laid > 30 && !r.chosen && w.now - r.startT < laid * 2 * SECOND * Math.min(4, w.speed) || laid > 90 && w.speed > 60) { r.last['!' + r.name] = w.now + HOUR; end(w, r); return [wait(w, p, 1, 2, 'look_around', 'looking round')]; }
    const o = BY_NAME.get(r.name), s = o?.lay(w, p, c, r); if (s?.length) return s; if ((r.fails ?? 0) > 0 && !r.chosen) r.last['!' + r.name] = w.now + HOUR; end(w, r); const t = stow(w, p); if (t.length) return t; }
  else if (r.name && BY_NAME.has(r.name)) { end(w, r); const t = stow(w, p); if (t.length) return t; }
  const follow = guardian(w, p, c); if (follow) return follow;
  // Work that others are already at calls less loudly.
  const busy = new Map<string, number>(); for (const q of w.humans()) if (q.id !== p.id && q.island === p.island && q.routine?.name) busy.set(q.routine.name, (busy.get(q.routine.name) ?? 0) + 1);
  const lean = p.dispositions.map((d) => LEAN[d]).filter((x) => !!x);
  // In a hungry village everybody looks for food, and everything that can wait does.
  const lack = larder(w, c) < 2.5;
  const not = p.mods ? MODS.shuns?.(w, p) : undefined, pulls = OCCUPATIONS.map((o) => { if (banned(o.name) || not?.has(o.name)) return { o, v: 0 }; const last = r.last[o.name], pull = o.pull(w, p, c); if (!pull) return { o, v: 0 }; return { o, v: pull * (!lack ? 1 : BREAD.has(o.name) ? 3 : NEEDFUL.has(o.name) ? 1 : 0.2) * lean.reduce((n, l) => n * (l[o.name] ?? 1), 1) * (BREAD.has(o.name) || NEEDFUL.has(o.name) ? Math.max(0.6, habitOf(p, o.name)) : habitOf(p, o.name)) * (BREAD.has(o.name) || NEEDFUL.has(o.name) ? Math.max(1, tilt(w, p, o.name)) : tilt(w, p, o.name)) / (1 + (CROWD[o.name] ?? 0) * (busy.get(o.name) ?? 0)) * (0.45 + 1.1 * chance(p.id, o.name, Math.floor(w.now / (25 * MINUTE)))) * (last === undefined ? 1 : clamp((w.now - last) / (3 * HOUR), 0.3, 1)) }; }).filter((x) => x.v > 0.02).sort((x, y) => y.v - x.v);
  for (const { o } of pulls.slice(0, 5)) { begin(w, p, o, false, o.minutes * (0.6 + 0.8 * chance(p.id, w.now, 'len'))); const s = o.lay(w, p, c, r); if (s?.length) return s; r.last['!' + o.name] = w.now + 30 * MINUTE; end(w, r); }
  return [wait(w, p, 2, 5, (['idle', 'look_around', 'stretch'] as Anim[])[Math.floor(chance(p.id, w.now) * 3)]!, 'standing about')];
}
/** What does not wait until the present work is done: the way off a land that starves them, a call for a guard, the hour of prayer for the priest, and for whoever feels drawn to join. */
function due(w: World, p: Person, c: Ctx, r: Routine): Occupation | undefined {
  // Where the land no longer feeds anybody, one more hour of fishing only makes it later.
  const way = passage(w); if (r.name !== way && wild(w, p.island) && (r.last['!' + way] ?? 0) < w.now && (tripOf(p)?.why === 'back' || p.body.food < 30 || p.body.water < 38 || overdue(w, p) || astray(w, p) || wish(w, p) === 'back')) { const o = BY_NAME.get(way)!; if (o.pull(w, p, c) > 0) return o; const b = BY_NAME.get('lashing a raft')!; if (r.name !== b.name && (r.last['!' + b.name] ?? 0) < w.now && b.pull(w, p, c) > 0) return b; }
  const rite = riteDue(w, p); if (rite && rite === r.name) return undefined; if (rite) { const o = BY_NAME.get(rite)!; if (o.pull(w, p, c) > 0) return o; }
  if (MASTERY.on && r.name !== 'a duel' && (r.last['!a duel'] ?? 0) < w.now) { const o = BY_NAME.get('a duel')!; if (o.pull(w, p, c) > 0) return o; }
  if (p.knight && !p.knight.fallen && MASTERY.on) for (const k of ['keeping vigil', 'giving the accolade']) { const o = BY_NAME.get(k)!; if (r.name !== k && (r.last['!' + k] ?? 0) < w.now && o.pull(w, p, c) > 0) return o; }
  if (r.name !== 'going below' && (r.last['!going below'] ?? 0) < w.now && UNDER.missed?.(w, p)) return BY_NAME.get('going below');
  if (summons.has(p) || p.trade === 'priest') for (const k of ['answering a call', 'leading prayers']) { const o = BY_NAME.get(k)!; if (r.name !== k && (r.last['!' + k] ?? 0) < w.now && o.pull(w, p, c) > 0) return o; }
  if (larder(w, c) < 1.5 || !prayerTime(c, 2.2) || r.name === 'praying' || r.name === 'answering a call' || (r.last['!praying'] ?? 0) > w.now || w.now - (r.last.praying ?? -1e12) < 2 * HOUR) return undefined; const o = BY_NAME.get('praying')!, v = o.pull(w, p, c); return v > 0 && chance(p.id, 'pew', c.day, c.h > 12 ? 1 : 0) < v * habitOf(p, 'praying') * (trait(p, 'devout') ? 0.4 : 0.17) ? o : undefined;
}
function begin(w: World, p: Person, o: Occupation, chosen: boolean, minutes: number): void { const r = routineOf(w, p); r.name = o.name; r.startT = w.now; r.untilT = w.now + minutes * MINUTE; r.chosen = chosen; r.data = { took: (r.data?.took as Id[] | undefined) ?? [] }; w.touch(p); }
function end(w: World, r: Routine): void { if (r.name) r.last[r.name] = w.now; r.name = undefined; r.untilT = 0; r.chosen = false; r.data = { took: (r.data?.took as Id[] | undefined) ?? [] }; }
/** What is done without getting up from the computer, or with the pieces that lie beside it. */
const SEATED = new Set(['visit', 'click', 'type', 'press', 'scroll', 'terminal', 'open_file', 'save_file', 'publish', 'withdraw', 'install', 'sit', 'say', 'gesture', 'turn', 'pray', 'look', 'read', 'wait', 'measure', 'take', 'put', 'give', 'join', 'connect', 'disconnect', 'loosen', 'shape', 'cut', 'load', 'unload', 'allow', 'use', 'answer', 'remember']);
/** Whoever gets up from the computer because something else matters more has left it. Habit does not lead them back to the chair after every errand. Only a letter or something of their own that waits there draws them again before long. */
export function getsUp(w: World, p: Person, steps: readonly Step[]): void {
  const r = p.routine, on = 'at the computer'; if (r?.name !== on || steps.every((s) => (s.verb === 'work' ? s.manner === on : SEATED.has(s.verb)))) return;
  end(w, r); r.last['!' + on] = w.now + (filed(w, p) || p.letters?.length || p.answers?.length ? 20 * MINUTE : 3 * HOUR);
}
/** A visitor who has come close draws the eye. */
const guest = (w: World, p: Person): Person | undefined => w.guests().find((q) => dist2(w.at(q), w.at(p)) < 9 && w.canSee(p, w.at(q)));
/** Somebody spoke to them, or a plan of their own has just ended. They hold still for a moment, facing whoever it is. */
function waiting(w: World, p: Person, r: Routine): Habit[] | undefined {
  // Nobody stands still in the middle of a duel to think about the last blow.
  if (!p.mind.need || duelOf(w, p)) return undefined; const urgent = p.mind.urgent, since = urgent !== undefined ? w.now - urgent : Infinity, last = p.heard.findLast((h) => h.toMe), q = last && urgent !== undefined && urgent - last.t < 2 * MINUTE ? w.person(last.from) : guest(w, p);
  // A greeting by hand is answered by hand before any thought, as manners have it. Those slow to trust often only look.
  const sign = signTo(p); if (sign && !sign.back && w.now - sign.t < MINUTE) { sign.back = true; w.touch(p); const by = w.person(sign.from); if (by?.alive) { const cool = tieOf(p, by).warmth < -0.15 || chance(p.id, sign.t, 'back') < (trait(p, 'private', 'slow to trust') ? 0.5 : 0.08); if (!cool && p.posture !== 'collapsed' && !p.carriedBy) return [{ verb: 'gesture', target: id(by.id), text: sign.wave && chance(p.id, sign.t, 'how') < 0.75 ? 'waves' : 'nods' }]; } }
  if (since < patience(w, 'attend')) return [{ verb: 'wait', minutes: Math.max(0.05, Math.min(0.12 * w.speed, (patience(w, 'attend') - since) / MINUTE)), anim: q ? 'listen' : 'look_around', as: q ? 'listening' : 'looking round', settled: !q, ...(q ? { with: q.id } : {}) }];
  const linger = r.data?.linger as number | undefined; if (linger !== undefined && w.now - linger < patience(w, 'linger') * (p.screen ? 5 : 1)) return [{ verb: 'wait', minutes: Math.max(0.05, 0.1 * Math.min(w.speed, 60)), anim: p.screen ? 'read' : 'look_around', as: p.screen ? 'at the computer' : 'thinking something over', settled: true }];
  return undefined;
}
function ashore(w: World, p: Person): Habit[] { const at = w.at(p); let best: [number, number] | undefined; for (let d = 6; d < 1600 && !best; d += d < 60 ? 6 : 25) { if (d === 60 && (best = w.space.bank(at))) break; for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283, x = at[0] + Math.cos(a) * d, z = at[2] + Math.sin(a) * d; if (w.space.depth(x, z) < -0.1 && (d > 60 || !best) && w.space.straight(at, [Math.cos(a), Math.sin(a)], d, true).stopped !== 'blocked') { best = [x, z]; break; } } } return best ? [{ verb: 'go', target: spot(...best), manner: 'swim' }] : [wait(w, p, 0.5, 1.5, 'float', 'floating')]; }
const r_ = (p: Person): Routine => p.routine!;
/** Young children stay within call of the people who raise them. */
function guardian(w: World, p: Person, c: Ctx): Habit[] | undefined {
  if (c.age >= 7) return undefined; const g = p.caregivers.map((x) => w.person(x)).filter((q): q is Person => !!q?.alive && q.island === p.island).sort((a, b) => dist2(w.at(a), w.at(p)) - dist2(w.at(b), w.at(p)))[0]; if (!g || dist2(w.at(g), w.at(p)) < (c.age < 5 ? 28 : 50) || (r_(p).last['!near'] ?? 0) > w.now) return undefined; r_(p).last['!near'] = w.now + 10 * MINUTE;
  if (c.home && dist2(c.home.pos, w.at(p)) < 25) return undefined; return [go(id(g.id), 'run'), wait(w, p, 0.4, 1.2, 'look_around', 'staying close to their own people', { with: g.id })];
}
const CALLED = ['Dawn', 'Rain', 'Reed', 'Ember', 'Fern', 'Wren', 'Pebble', 'River', 'Star', 'Clover', 'Moss', 'Snow', 'Hazel', 'Tide', 'Lark', 'Birch', 'Dew', 'Acorn', 'Heron', 'Barley', 'Mist', 'Honey', 'Thistle', 'Swallow', 'Willow', 'Sparrow', 'Harbour', 'Lantern', 'Shell', 'Bramble', 'Frost', 'Meadow', 'Otter', 'Flint', 'Rowan', 'Finch', 'Gull', 'Nettle', 'Harvest', 'Breeze', 'Sage', 'Ivy', 'Alder', 'Plum', 'Copper', 'Thunder', 'Feather', 'Spring', 'Autumn', 'Hollow', 'Oak', 'Seal', 'Clay', 'Ash', 'Poppy', 'Badger', 'Silver', 'Evening', 'Cloud', 'Root'];
/** The same for a Russian village, daughters and sons apart, as the words themselves are. */
const CALLED_RU: [daughters: string[], sons: string[]] = [
  ['Искра', 'Роса', 'Снежка', 'Иволга', 'Звезда', 'Весна', 'Верба', 'Калина', 'Малина', 'Луна', 'Волна', 'Чайка', 'Капелька', 'Заря', 'Рябина', 'Ягода', 'Поляна', 'Сосна', 'Пташка', 'Травка', 'Ромашка', 'Кувшинка', 'Белка', 'Пчёлка', 'Ласточка', 'Зарница', 'Осока', 'Купава', 'Берёзка', 'Метель'],
  ['Жаворонок', 'Клён', 'Камушек', 'Мох', 'Вечер', 'Мак', 'Гром', 'Ветер', 'Туман', 'Колос', 'Сокол', 'Стриж', 'Воробей', 'Ручей', 'Клевер', 'Орешек', 'Василёк', 'Уголёк', 'Тростник', 'Берег', 'Маяк', 'Ястреб', 'Дубок', 'Снегирь', 'Кремень', 'Барсук', 'Зайчик', 'Журавль', 'Щегол', 'Янтарь'],
];
function calling(w: World, q: Person): string {
  if (raceOf(q) !== 'human') { const now = new Set([...w.store.t.person.values()].filter((x) => x.alive || w.now - (x.diedT ?? 0) < 25 * w.year).map((x) => x.name.toLowerCase())); return callName(raceOf(q), q.tongue, q.bears, (k) => chance(w.seed, q.id, 'called', k), (s) => now.has(latin(s).toLowerCase())); }
  if (w.language.natural(q.tongue) === 'ru') { const now = new Set([...w.store.t.person.values()].filter((x) => x.alive || w.now - (x.diedT ?? 0) < 25 * w.year).map((x) => x.name.toLowerCase())), l = CALLED_RU[q.bears ? 0 : 1], at = Math.floor(chance(w.seed, q.id, 'called') * l.length), free = (s: string): boolean => !now.has(latin(s).replace(/\s+/g, '-').slice(0, 24).toLowerCase()); for (let i = 0; i < l.length; i++) { const s = l[(at + i) % l.length]!; if (free(s)) return s; } for (let i = 0; i < l.length ** 2; i++) { const s = l[(at + i) % l.length]! + ' ' + l[(at + 7 + Math.floor(i / l.length)) % l.length]!; if (free(s)) return s; } return l[at]!; }
  const used = new Set([...w.store.t.person.values()].filter((x) => x.alive || w.now - (x.diedT ?? 0) < 25 * w.year).map((x) => x.name.toLowerCase())), from = Math.floor(chance(w.seed, q.id, 'called') * CALLED.length);
  for (let i = 0; i < CALLED.length; i++) { const word = CALLED[(from + i) % CALLED.length]!; if (!used.has(w.language.render(q.tongue, word).toLowerCase())) return word; }
  for (let i = 0; i < CALLED.length ** 2; i++) { const pair = CALLED[(from + i) % CALLED.length]! + ' ' + CALLED[(from + 7 + Math.floor(i / CALLED.length)) % CALLED.length]!; if (!used.has(w.language.render(q.tongue, pair).replace(/\s+/g, '-').slice(0, 24).toLowerCase())) return pair; } return CALLED[from]!;
}
function nurse(w: World, p: Person, q: Person, r: Routine): Habit[] | null {
  const at = w.at(q), f = w.held(p).find((t) => portions(t) >= 1) ?? nearest(w, at, 2.4, (t) => portions(t) >= 1 && reachable(w, t)) ?? findFood(w, p); if (!f) return null;
  return [...(f.held || dist2(w.posOfThing(f), at) < 2.4 ? [] : fetch(w, p, r, f, 3)), go(id(q.id)), { verb: 'feed', target: id(q.id), other: id(f.id) }, ...(q.body.food < 40 ? [{ verb: 'feed', target: id(q.id), other: id(f.id) } as Habit] : [])];
}
function infant(w: World, p: Person, c: Ctx): Habit[] {
  if (p.asleep) return [wait(w, p, 5, 12, 'sleep', 'sleeping', { settled: true })]; const off = c.age > 1.2 ? flee(w, p) : undefined; if (off) { dire.add(off); return off; } const minder = minderOf(w, p), open = (ref: string, near: number): boolean => { /* Asked just as the walk itself asks, or a child would begin what is refused at once, again and again in the same instant. */ const at = placeOf(w, p, ref), from = w.at(p); return !!at && !shunned(w, resolve(p, ref) ?? ref, from) && !!w.space.route(from, { x: at[0], z: at[2], y: at[1] }, near); }, hungry = p.body.food < 45 || p.body.water < 40 || p.body.warmth < 38;
  if (c.age < 0.7) return [wait(w, p, 1, 4, hungry ? 'cry' : 'idle', hungry ? 'crying' : 'lying awake', { settled: true })];
  if (hungry && c.age > 1.5) { const s = meal(w, p); if (s && findFood(w, p, 14)) return s; }
  if (c.age > 1 && minder && dist2(w.at(minder), w.at(p)) > 5 && dist2(w.at(minder), w.at(p)) < 25 && !minder.motion && c.rain < 0.3 && open(id(minder.id), 1.3)) return [go(id(minder.id)), wait(w, p, 0.4, 1.5, 'sit_play', 'playing', { with: minder.id })];
  const a = chance(p.id, w.now, 'move') < 0.45 ? around(w, p, w.at(p), 0.8, 2.6, 'crawl') : undefined; return [...(a && (!p.inside || w.space.insideOf(...a)?.id === p.inside) && open(spot(...a), 1.1) ? [go(spot(...a))] : []), wait(w, p, 0.6, 3, hungry ? 'cry' : c.age < 1.2 ? 'crawl' : 'sit_play', hungry ? 'crying' : 'playing', { ...(minder && dist2(w.at(minder), w.at(p)) < 4 ? { with: minder.id } : {}) })];
}

// ------------------------------------------------------------ what a mind sees of it
/** Every occupation anybody may take up, whether it is open to them now or not. */
export const LISTED = OCCUPATIONS.filter((o) => o.listed).map((o) => ({ name: o.name, means: o.means }));
/** Habits that belong to a part which is switched on when a world is opened. */
export function takeUp(l: Occupation[]): void { for (const o of l) { OCCUPATIONS.push(o); BY_NAME.set(o.name, o); if (o.listed) LISTED.push({ name: o.name, means: o.means }); } }
/** What habit seldom leads to is still open to everybody who can get there, and a list cut short would hide it from nearly all of them. */
const SELDOM = new Set(['at the computer', 'handling parts']);
const ever = <T extends { o: Occupation }>(l: T[], most: number): T[] => [...l.slice(0, most), ...l.slice(most).filter((x) => SELDOM.has(x.o.name))];
export function pursuits(w: World, p: Person): { name: string; means: string }[] {
  const c = context(w, p), r = routineOf(w, p), over = openShores(w, p).map(({ name, means }) => ({ name, means })); return [...over, ...ever(OCCUPATIONS.filter((o) => o.listed && o.name !== (w.terrain.wide ? 'crossing the water' : 'going over land') && !(over.length && o.name === passage(w)) && (r.last['!' + o.name] ?? 0) < w.now).map((o) => ({ o, v: o.pull(w, p, c) })).filter((x) => x.v > 0 || ['walking', 'resting', 'keeping company'].includes(x.o.name)).sort((a, b) => b.v - a.v), 12 - over.length).map(({ o }) => ({ name: o.name, means: o.means }))];
}
export function busyWith(w: World, p: Person): string | undefined {
  // Whoever is asked is awake, whatever the night was meant for.
  const r = p.routine; if (p.act && !r?.auto || r?.name === 'sleeping') return undefined; const o = r?.name ? BY_NAME.get(r.name) : undefined; if (!o) return r?.data?.need as string | undefined; const left = (r!.untilT - w.now) / MINUTE;
  return o.as + (left > 50 ? ', for about another hour' : left > 20 ? ', for a while yet' : '');
}
VERBS.work = { means: 'Take up an everyday occupation for a while and leave the small movements to habit. Manner names it, minutes say how long.', fields: ['manner', 'minutes'], offered: (_w, p) => p.posture !== 'collapsed' && !p.carriedBy,
  begin(w, p, s) {
    const word = (s.manner ?? s.label ?? s.text ?? '').toLowerCase().trim(), o = BY_NAME.get(word) ?? OCCUPATIONS.find((x) => word && (x.name.includes(word) || word.includes(x.name) || x.as.includes(word))); if (!o) return 'You know no such work.';
    const over = o.name === passage(w) ? shoreOf(w, p, word) : undefined; begin(w, p, o, true, clamp(s.minutes ?? o.minutes, 10, 360)); if (over) r_(p).data!.shore = over; delete routineOf(w, p).last['!' + o.name]; const next = o.lay(w, p, context(w, p), routineOf(w, p)); if (!next?.length) { end(w, routineOf(w, p)); return 'There is nothing to do for that just now.'; } return { ms: 400 };
  } };
/** Failure of a habitual step. After two the occupation is left alone for a while. */
export function stumble(w: World, p: Person): void { const r = routineOf(w, p), k = r.name ?? (r.data?.need as string | undefined); r.fails = (r.fails ?? 0) + 1; const d = (r.data ??= {}); if (k === 'drinking' && d.water) { for (const x of Object.keys(r.last)) if (x.startsWith('!at ') && r.last[x]! <= w.now) delete r.last[x]; r.last['!at ' + d.water] = w.now + DAY; } const falls = (d.falls = ((d.falls as number | undefined) ?? 0) + 1); if ((r.fails >= 2 || falls > 4) && k) { r.last['!' + k] = w.now + (['eating', 'drinking', 'sleeping'].includes(k) ? 12 : 60) * MINUTE; end(w, r); r.fails = 0; } }
