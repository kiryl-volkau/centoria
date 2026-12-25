// Over the water and back: who feels like going, the way by sea, and the days as a guest on the other shore.
import { DAY, HOUR, MINUTE, type Id, type Quat, type Vec3 } from '../shared/units.ts';
import type { Person, Routine, Site, Structure, Thing } from './state.ts';
import type { World } from './world.ts';
import { id, spot, type Habit } from './habit.ts';
import { AFLOAT, VERBS, cap, gettable, placeOf } from './verbs.ts';
import { consume, floating } from './matter.ts';
import { extents } from './catalog.ts';
import { drop } from './life.ts';
import { settleIn } from './craft.ts';
import { emptyHomes } from './village.ts';
import { isHome } from '../shared/house.ts';
import { friends, lonely, suits, tieOf } from './ties.ts';
import { broughtAshore } from './animals.ts';
import { herdsman } from './herds.ts';
import { heardOf, onward, stream } from './roam.ts';
import { bearingOf, chance, clamp, cross, dist2, dot, newId, pointOf, quatInv, quatMul, rotate, sub, turn } from './util.ts';
import { TENDER } from './money-switch.ts';

type Reason = 'hunger' | 'company' | 'kin' | 'trade' | 'sight' | 'land' | 'back' | 'home' | 'fetch';
export interface Trip {
  from: Id; to: Id; why: Reason; t: number; stage: 'out' | 'guest';
  /** Days they mean to stay before they turn home. */
  days: number;
  raft?: Id; way?: [number, number][]; land?: [number, number];
  /** The roof they sleep under as a guest. */
  lodge?: Id;
  /** Whom they travel with. The one who follows steers nothing. */
  with?: Id; follows?: boolean; waited?: number; near?: number; pushed?: number; mustered?: number; mark?: [number, number, number];
  /** What they took along for a land where nobody waits for them, and how often they went to fetch some of it. */
  gear?: Id[]; packed?: number;
  /** Sights seen on a land where hardly anybody lives, the day they last asked themselves whether to stay, and the answer. */
  seen?: string[]; asked?: number; stays?: boolean;
}
type Abroad = Routine & { trip?: Trip };
export const tripOf = (p: Person): Trip | undefined => (p.routine as Abroad | undefined)?.trip;
const setTrip = (w: World, p: Person, t: Trip | undefined): void => { const r = p.routine as Abroad | undefined; if (!r) return; r.trip = t; w.touch(p); };
const homeland = (w: World, p: Person): Id | undefined => w.store.t.structure.get(p.home ?? '')?.island;
/** The roof somebody sleeps under tonight: their own, or that of whoever took them in. */
export const roof = (w: World, p: Person): Id | undefined => { const t = tripOf(p); return t?.stage === 'guest' && t.lodge && p.island === t.to ? t.lodge : homeland(w, p) === p.island ? p.home : undefined; };

/** How many people have their home on a shore. Where there are few of them, nobody comes to a stranger's help. */
const residents = (w: World, s: Id): number => w.humans().filter((q) => homeland(w, q) === s).length;
const VILLAGE = 8;
/** What the journey is called: over the water between islands, on foot over the endless land. */
export const passage = (w: World): string => (w.terrain.wide ? 'going over land' : 'crossing the water');
/** On foot nobody needs a raft, and a poor wind only makes it unpleasant. */
const afoot = (w: World): boolean => !!w.terrain.wide;
/** Without a well a land stays wild, however many have come to live on it. */
export const wild = (w: World, s: Id): boolean => { for (const x of w.store.t.structure.values()) if (x.kind === 'well' && x.island === s) { let n = 0; for (const q of w.humans()) if (homeland(w, q) === s && ++n >= VILLAGE) return false; return true; } return true; };
/** Out in the wild without a home there. */
const exposed = (w: World, p: Person): boolean => homeland(w, p) !== p.island && wild(w, p.island);

// ------------------------------------------------------------ the sea between
const CELL = 12, DEEP = -1.45;
const ways = new Map<string, [number, number][] | null>();
/** A way over deep water around whatever land lies between, as few straight stretches as it takes. */
export function seaway(w: World, from: [number, number], to: [number, number]): [number, number][] | undefined {
  const key = [w.seed, ...[...from, ...to].map((v) => Math.round(v / CELL))].join(), old = ways.get(key); if (old !== undefined) return old ? [...old] : undefined;
  const deep = (i: number, j: number): boolean => w.terrain.height(i * CELL, j * CELL) < DEEP, near = ([x, z]: [number, number]): [number, number] | undefined => { const a = Math.round(x / CELL), b = Math.round(z / CELL); for (let r = 0; r < 7; r++) { let best: [number, number] | undefined, d = Infinity; for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (Math.max(Math.abs(i), Math.abs(j)) === r && deep(a + i, b + j) && Math.hypot(i, j) < d) { d = Math.hypot(i, j); best = [a + i, b + j]; } if (best) return best; } return undefined; };
  const a = near(from), b = near(to), keep = (v: [number, number][] | null): [number, number][] | undefined => { if (ways.size > 60) ways.clear(); ways.set(key, v); return v ? [...v] : undefined; }; if (!a || !b) return keep(null);
  const cost = new Map([[a.join(), 0]]), back = new Map<string, [number, number]>(), open: { at: [number, number]; f: number }[] = [{ at: a, f: 0 }], done = new Set<string>();
  while (open.length) {
    let k = 0; for (let i = 1; i < open.length; i++) if (open[i]!.f < open[k]!.f) k = i; const { at } = open.splice(k, 1)[0]!, n = at.join(); if (done.has(n)) continue; done.add(n); if (done.size > 9000) break;
    if (at[0] === b[0] && at[1] === b[1]) {
      const line: [number, number][] = [at]; for (let x = back.get(n); x; x = back.get(x.join())) line.unshift(x); const pts = line.map(([i, j]): [number, number] => [i * CELL, j * CELL]), out: [number, number][] = [pts[0]!];
      const clear = (p: [number, number], q: [number, number]): boolean => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); for (let s = 0; s <= l; s += 5) if (w.terrain.height(p[0] + ((q[0] - p[0]) * s) / l, p[1] + ((q[1] - p[1]) * s) / l) >= DEEP + 0.15) return false; return true; };
      for (let i = 0; i < pts.length - 1;) { let j = pts.length - 1; while (j > i + 1 && !clear(pts[i]!, pts[j]!)) j--; out.push(pts[j]!); i = j; } return keep(out);
    }
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { if (!i && !j) continue; const q: [number, number] = [at[0] + i, at[1] + j], m = q.join(); if (done.has(m) || !deep(...q)) continue; const c = cost.get(n)! + Math.hypot(i, j); if (c < (cost.get(m) ?? Infinity)) { cost.set(m, c); back.set(m, at); open.push({ at: q, f: c + Math.hypot(b[0] - q[0], b[1] - q[1]) }); } }
  }
  return keep(null);
}
/** A pier stops a float like a wall. This tells whether a spot lies within so much room of one. */
export function piers(w: World): (x: number, z: number, room: number) => Structure | undefined {
  const all = [...w.store.t.structure.values()].filter((s) => s.kind === 'pier'); return (x, z, room) => all.find((s) => { const [a, b] = turn(x - s.pos[0], z - s.pos[2], -s.yaw); return Math.abs(a) < s.w / 2 + room && Math.abs(b) < s.d / 2 + room; });
}
const BERTH = 1.3;
/** The next point to steer for, around the end of a pier that lies across the way. */
function around(w: World, near: ReturnType<typeof piers>, at: Vec3, to: [number, number]): [number, number] {
  const across = (a: [number, number], b: [number, number]): Structure | undefined => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let s = 0; s < Math.min(l, 60); s += 0.8) { const st = near(a[0] + ((b[0] - a[0]) * s) / l, a[1] + ((b[1] - a[1]) * s) / l, BERTH); if (st) return st; } return undefined; };
  const here: [number, number] = [at[0], at[2]], st = across(here, to); if (!st) return to; let best = to, least = Infinity;
  for (const i of [-1, 1]) for (const j of [-1, 1]) { const [x, z] = turn(i * (st.w / 2 + 4), j * (st.d / 2 + 4), st.yaw), c: [number, number] = [st.pos[0] + x, st.pos[2] + z], d = Math.hypot(c[0] - here[0], c[1] - here[1]); if (d < 1.5 || w.terrain.height(...c) > w.space.tide - 0.6 || across(here, c)) continue; const n = d + Math.hypot(to[0] - c[0], to[1] - c[1]) + (across(c, to) ? 40 : 0); if (n < least) { least = n; best = c; } }
  return best;
}
const landings = new Map<string, [number, number] | null>();
/** Where people of a place come and go by water: beside the pier, or the nearest open shore. */
function landing(w: World, s: Site, from: Vec3): [number, number] | undefined {
  const k = w.seed + s.id + Math.round(from[0] / 60) + ',' + Math.round(from[2] / 60), old = landings.get(k); if (old !== undefined && (!old || w.space.footing(...old) % 2 === 1)) return old ?? undefined;
  const pier = [...w.store.t.structure.values()].find((x) => x.kind === 'pier' && x.island === s.id), aim: Vec3 = pier?.pos ?? from, all: { at: [number, number]; d: number }[] = [];
  for (let i = 0; i < 64; i++) { const a = (i / 64) * 6.283; for (let r = s.radius * 1.7; r > 8; r -= 2) { const x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r, h = w.terrain.height(x, z); if (h > 0.45) { if (h < 1.6 && w.space.footing(x, z) % 2 === 1) all.push({ at: [x, z], d: Math.abs(Math.hypot(x - aim[0], z - aim[2]) - (pier ? 17 : 0)) }); break; } } }
  const middle: Vec3 = [s.x, 0, s.z], hub = w.thing(s.id + '.commons')?.pos ?? middle, got = all.sort((a, b) => a.d - b.d).slice(0, 14).find(({ at }) => w.space.route([at[0], w.space.ground(...at), at[1]], { x: hub[0], z: hub[2] }, 4))?.at ?? null; if (landings.size > 60) landings.clear(); landings.set(k, got); return got ?? undefined;
}
/** Just above the highest tide. */
const HIGH = 0.72;
/** The piece to stand on: the broadest one, and among equals the one in the middle. */
function deckOf(all: Thing[]): Thing {
  const mid = [0, 2].map((k) => all.reduce((n, t) => n + t.pos[k]!, 0) / all.length), broad = (t: Thing): number => { const e = extents(t.shape); return Math.max(e[0], e[1], e[2]) * [...e].sort((a, b) => b - a)[1]!; }, best = Math.max(...all.map(broad));
  return all.filter((t) => broad(t) > best * 0.75).sort((a, b) => Math.hypot(a.pos[0] - mid[0]!, a.pos[2] - mid[1]!) - Math.hypot(b.pos[0] - mid[0]!, b.pos[2] - mid[1]!))[0]!;
}
/** Whether enough of it is still tied together to bear somebody. */
const whole = (w: World, t: Thing | undefined): boolean => { if (!t || t.gone) return false; const all = w.assembly(t.id); return all.length >= 4 && all.reduce((n, x) => n + x.mass, 0) >= 90; };
const moored = new Map<string, { t: number; ids: Id[] }>();
/** Flat things that bear a person and lie at the edge of the water. */
export function rafts(w: World, site: Id): Thing[] {
  const s = w.store.meta.sites.find((x) => x.id === site); if (!s) return []; const k = w.seed + site; let c = moored.get(k);
  if (!c || w.now < c.t || w.now - c.t > HOUR) {
    const seen = new Set<Id>(), ids: Id[] = []; for (const l of w.store.t.link.values()) { if (l.kind !== 'lashing' || seen.has(l.a)) continue; const all = w.assembly(l.a); for (const t of all) seen.add(t.id); if (all.length < 4 || all.reduce((n, t) => n + t.mass, 0) < 90 || all.some((t) => t.held || t.inside || t.fixed || t.wear > 0.85)) continue; const deck = deckOf(all), h = w.terrain.height(deck.pos[0], deck.pos[2]); if (Math.hypot(deck.pos[0] - s.x, deck.pos[2] - s.z) < s.radius * 1.9 && h < 2.7 && h > -7) ids.push(deck.id); }
    moored.set(k, (c = { t: w.now, ids }));
  }
  return c.ids.map((x) => w.thing(x)).filter((t): t is Thing => !!t && !t.gone && !w.living().some((q) => q.riding === t.id));
}
const BLADE = /\b(?:paddle|oar)s?\b/;
const claimed = (w: World, t: Id, p: Person): boolean => w.humans().some((q) => q.id !== p.id && !!tripOf(q)?.raft && tripOf(q)!.with !== p.id && w.assembly(t).some((x) => x.id === tripOf(q)!.raft));
/** Whoever is out on a land with few people and has only this to come home on. */
const keeper = (w: World, all: Thing[]): Person | undefined => w.humans().find((q) => { const t = tripOf(q); return t?.stage === 'guest' && q.island === t.to && !!t.raft && all.some((x) => x.id === t.raft); });

/** Slide something heavy over the sand until it floats. Rollers and patience do what one back cannot. */
AFLOAT.launch = (w, p, t) => {
  const all = w.assembly(t.id), kg = all.reduce((n, x) => n + x.mass, 0), depth = w.space.tide - 0.62, near = piers(w); if (kg > 900) return 'It is far too heavy to move.';
  for (let r = 0; r <= 26; r += 1) for (let i = 0; i < (r ? 24 : 1); i++) { const a = (i / 24) * 6.283, x = Math.cos(a) * r, z = Math.sin(a) * r; if (all.every((q) => w.terrain.height(q.pos[0] + x, q.pos[2] + z) < depth && !near(q.pos[0] + x, q.pos[2] + z, 2.4))) return { ms: Math.round((2 + r * clamp(kg / 220, 0.5, 4) / clamp(w.strength(p), 0.4, 1.2)) * MINUTE * 0.5), by: [x, z] }; }
  return 'The water is too far away.';
};

// ------------------------------------------------------------ who goes, and when
const wishes = new Map<string, { day: number; why?: Reason }>();
/** Children on this shore who would have nobody left to look after them if this person went. */
const wards = (w: World, p: Person): Person[] => w.humans().filter((c) => c.island === p.island && c.caregivers.includes(p.id) && w.age(c) < 14 && !c.caregivers.some((x) => { const q = x === p.id ? undefined : w.person(x); return !!q?.alive && q.island === p.island && !q.riding && tripOf(q)?.stage !== 'out'; }));
const LAP = 5, lap = (w: World): number => (afoot(w) ? 3 : LAP), expecting = (w: World, p: Person): boolean => [...w.store.t.birth.values()].some((b) => b.bearer === p.id);
/** Whom somebody has to bring away from a shore where nobody lives: their wards, and their own half-grown ones as well. */
const brood = (w: World, p: Person): Person[] => { const all = wards(w, p); return exposed(w, p) ? [...all, ...w.humans().filter((c) => c.island === p.island && w.age(c) >= 14 && w.age(c) < 18 && (c.parents.includes(p.id) || c.caregivers.includes(p.id)) && exposed(w, c) && !tripOf(c)?.stays && !p.parents.includes(c.id))] : all; };
const heft = (w: World, q: Person): number => 8 + 62 * (w.height(q) / 1.75) ** 2.6;
/** Kilograms seven lashed logs still carry with a hand's breadth to spare. */
const BURDEN = 205;
/** Whether a raft holds all of them up, with something in hand for what they bring. */
const bears = (w: World, raft: Thing, folk: Person[]): boolean => w.assembly(raft.id).reduce((n, t) => { const e = extents(t.shape); return n + e[0] * e[1] * e[2] * (t.shape.type === 'cylinder' ? 785 : 1000) - t.mass; }, 0) > folk.reduce((n, q) => n + heft(w, q), 0) * 1.12;
/** A couple that can take all its children along on one raft: not too heavy, arms enough for the small ones, no newborn, and nobody else at home who minds them. */
function movable(w: World, p: Person): boolean {
  const m = p.partners.map((x) => w.person(x)).find((q) => q?.alive); if (!m || m.island !== p.island || m.home !== p.home || expecting(w, p) || expecting(w, m)) return false; const kids = w.humans().filter((q) => w.age(q) < 14 && (q.caregivers.includes(p.id) || q.caregivers.includes(m.id)));
  return [p, m, ...kids].reduce((n, q) => n + heft(w, q), 0) < BURDEN && kids.length <= 3 && kids.filter((c) => w.age(c) < LAP).length <= 2 && kids.every((c) => w.age(c) >= 1 && c.island === p.island && c.home === p.home && c.body.vitality > 60 && c.caregivers.every((x) => x === p.id || x === m.id || !w.person(x)?.alive));
}
const lefts = new WeakMap<World, { t: number; of: Map<Id, Id>; since: Map<Id, number> }>();
/** A child who is out there on foot with nobody grown near. Whoever looks after it goes as soon as it is missed, and after some hours a neighbour does if none of them can. */
export function leftBehind(w: World, p: Person): Person | undefined {
  if (!afoot(w)) return undefined; let c = lefts.get(w);
  if (!c || w.now < c.t || w.now - c.t > 5 * MINUTE) {
    const old = c && w.now >= c.t ? c.since : new Map<Id, number>(); c = { t: w.now, of: new Map(), since: new Map() }; lefts.set(w, c); const grown = w.humans().filter((q) => w.age(q) >= 14 && w.conscious(q));
    for (const q of w.humans()) {
      if (w.age(q) >= 14 || q.carriedBy || !(exposed(w, q) || q.home && homeland(w, q) === q.island && !grown.some((g) => g.island === q.island) && wild(w, q.island)) || w.age(q) >= 7 && tripOf(q)?.stage === 'out' && w.now - tripOf(q)!.t < 3 * HOUR) continue; const at = w.at(q); if (grown.some((g) => dist2(w.at(g), at) < 150 || g.island === q.island && q.caregivers.includes(g.id) && dist2(w.at(g), at) < 700)) continue;
      const since = old.get(q.id) ?? w.now, long = w.now - since, own = (g: Person): boolean => q.caregivers.includes(g.id) || q.parents.includes(g.id), near = (l: Person[]): Person | undefined => l.sort((a, b) => dist2(w.at(a), at) - dist2(w.at(b), at))[0]; c.since.set(q.id, since); if (long < (w.age(q) < 5 ? 0 : HOUR)) continue;
      const free = grown.filter((g) => !g.visitor && !c!.of.has(g.id) && g.body.energy > 15 && (tripOf(g)?.stage !== 'out' || tripOf(g)!.why === 'fetch')), home = homeland(w, q);
      const g = near(free.filter((g) => tripOf(g)?.why === 'fetch' && tripOf(g)!.with === q.id)) ?? near(free.filter(own)) ?? (long > 5 * HOUR ? near(free.filter((g) => homeland(w, g) === home && g.island === home && w.age(g) >= 18 && w.age(g) < 60 && g.body.energy > 45 && g.body.vitality > 60 && !expecting(w, g) && !ties(w, g))) : undefined); if (g) c.of.set(g.id, q.id);
    }
  }
  const q = w.person(c.of.get(p.id)); return q?.alive && !q.carriedBy ? q : undefined;
}
/** Back to the child, up with it, and home. */
function fetchChild(w: World, p: Person, c: Person): Habit[] {
  const home = homeland(w, p) ?? p.island; if (home === c.island && dist2(w.at(c), w.at(p)) < 40) { setTrip(w, p, undefined); lefts.get(w)?.of.delete(p.id); return [go(c.id)]; } if (dist2(w.at(c), w.at(p)) > 1.2) { if (tripOf(p)?.why !== 'fetch') { setTrip(w, p, { from: p.island, to: c.island, why: 'fetch', t: w.now, stage: 'out', days: 1, with: c.id }); w.remember(p, cap(w.nameFor(p, c)) + ' was missing, and I went out to look.', { salience: 0.85, cues: [c.name, 'child', 'land'] }); } return [...(p.grip ? [{ verb: 'release' } as Habit] : []), ...(w.held(p).some((x) => !x.attached && x.held!.slot === 'both') ? w.held(p).filter((x) => !x.attached && x.held!.slot === 'both').map((x): Habit => ({ verb: 'put', target: id(x.id) })) : []), go(c.id, 'run')]; }
  setTrip(w, p, { from: c.island, to: home, why: 'home', t: w.now, stage: 'out', days: 1, with: c.id }); w.remember(p, 'I found ' + w.nameFor(p, c) + ' alone out there and took them home.', { salience: 0.85, cues: [c.name, 'child', 'land'] }); lefts.get(w)?.of.delete(p.id); if (w.age(c) >= 7) { setTrip(w, c, { from: c.island, to: home, why: 'home', t: w.now, stage: 'out', days: 1, with: p.id, follows: true }); beckon(w, c); return [{ verb: 'wait', minutes: 1, anim: 'look_around', as: 'getting ready to go', with: c.id }]; }
  return [...w.held(p).filter((x) => !x.attached && x.held!.slot !== 'back').map((x): Habit => ({ verb: 'put', target: id(x.id) })), { verb: 'carry', target: id(c.id) }];
}
/** Where no well and no neighbour helps out, one's own body or that of a child says when it is time to go. */
const failing = (w: World, p: Person): boolean => wild(w, p.island) && (p.body.water < 36 || p.body.food < (afoot(w) ? 26 : 15) || wards(w, p).some((c) => c.body.water < (afoot(w) ? 36 : 45) || c.body.food < 30));
/** Whoever leaves a home behind still knows the way there. */
const knowsBack = (w: World, p: Person, from: Id): void => { const s = afoot(w) && w.store.meta.sites.find((x) => x.id === from); if (s && !p.places.some((x) => x.id === s.id)) p.places.push({ id: s.id, name: s.label, x: s.x, z: s.z }); };
const ties = (w: World, p: Person): boolean => w.humans().some((q) => q.caregivers.includes(p.id) && w.age(q) < 14);
/** The other places where people live, the nearest first. */
const others = (w: World, p: Person): Site[] => { const at = w.at(p); return w.store.meta.sites.filter((s) => s.id !== p.island && residents(w, s.id) > 0 && (!afoot(w) || heardOf(w, p, s.id))).sort((a, b) => Math.hypot(a.x - at[0], a.z - at[2]) - Math.hypot(b.x - at[0], b.z - at[2])); };
const stores = new Map<string, { t: number; v: number }>();
/** Hungry in a place that has next to nothing left. */
function starving(w: World, p: Person): boolean {
  if (p.body.food > 45 || w.humans().some((q) => q.caregivers.includes(p.id) && w.age(q) < 8)) return false; const k = w.seed + p.island, o = stores.get(k); if (o && w.now >= o.t && w.now - o.t < 3 * HOUR) return o.v < 1.5;
  const s = w.store.meta.sites.find((x) => x.id === p.island); if (!s) return false; let n = 0; for (const t of w.around([s.x, 0, s.z], s.radius)) if (t.model === 'food' && !((t.spoilT ?? Infinity) < w.now)) n += t.portions ?? 0; const v = n / Math.max(1, w.humans().filter((q) => q.island === p.island).length); stores.set(k, { t: w.now, v }); return v < 1.5;
}
const boldness = (p: Person): number => (p.dispositions.some((d) => /restless|curious|bored|fearless|ambitious/.test(d)) ? 1.8 : p.dispositions.some((d) => /timid|routine|private/.test(d)) ? 0.5 : 1);
const crowds = new Map<string, { t: number; v: number }>();
/** How full a village has grown, 0 to 1: many people, no empty roof, too few beds and little to eat. */
export function crowding(w: World, site: Id): number {
  const k = w.seed + site, o = crowds.get(k); if (o && w.now >= o.t && w.now - o.t < DAY / 2) return o.v; const s = w.store.meta.sites.find((x) => x.id === site); if (!s) return 0;
  const n = residents(w, site); let beds = 0, food = 0; for (const t of w.around([s.x, 0, s.z], s.radius * 1.2)) if (t.model === 'bed' || t.model === 'cot') beds++; else if (t.model === 'food' && !((t.spoilT ?? Infinity) < w.now)) food += t.portions ?? 0;
  const v = n < VILLAGE ? 0 : clamp(clamp((n - 26) / 40, 0, 0.5) + (emptyHomes(w, site).length ? 0 : 0.2) + (beds < n * 0.85 ? 0.15 : 0) + (food < n * 3 ? 0.25 : 0), 0, 1); crowds.set(k, { t: w.now, v }); return v;
}
/** Those who feel like seeing a land where nobody lives. A small village holds on to its people, and never do many go at a time. */
function drawnOut(w: World, p: Person, day: number): boolean {
  if (chance(w.seed, p.id, day, 'land') >= 0.005 * boldness(p) * (1 + 4 * crowding(w, p.island)) || w.age(p) > 56 || residents(w, p.island) < 18 || expecting(w, p)) return false; const at = w.at(p);
  return w.weather.at(w.now, at[0], at[2]).temperature > 5 && w.humans().filter((q) => homeland(w, q) === p.island && tripOf(q) && wild(w, tripOf(q)!.to)).length < 3;
}
/** Whoever sets out to look for animals knows where there may be some. */
const flocks = new Map<string, { day: number; to: Id }>();
/** Which shore a wish points to. The lonely go where somebody could suit them, the hungry where most people are, the curious where hardly anybody is. */
function goal(w: World, p: Person, why: Reason): Id | undefined {
  if (why === 'home') return homeland(w, p); if (afoot(w) && (why === 'land' || why !== 'back' && !others(w, p).length)) return onward(w, p)?.id; const flock = flocks.get(w.seed + p.id); if (flock && (why === 'land' || why === 'trade') && flock.day === Math.floor(w.now / DAY)) return flock.to; const at = w.at(p), all = others(w, p), most = (n: (s: Site) => number): Id | undefined => [...all].sort((a, b) => n(b) - n(a))[0]?.id;
  if (why === 'land') { const day = Math.floor(w.now / (5 * DAY)), far = (s: Site): number => Math.hypot(s.x - at[0], s.z - at[2]) / 900 + (p.places.some((x) => x.id === s.id) ? 0.6 : 0) - 1.6 * chance(w.seed, p.id, s.id, day, 'which'); return w.store.meta.sites.filter((s) => s.id !== p.island && wild(w, s.id)).sort((a, b) => far(a) - far(b))[0]?.id; }
  if (why === 'company') return most((s) => w.humans().filter((q) => homeland(w, q) === s.id && suits(w, p, q)).length + (wild(w, s.id) ? 0 : 0.5));
  if (why === 'kin') return w.humans().filter((q) => q.island !== p.island && all.some((s) => s.id === q.island)).sort((a, b) => tieOf(p, b).closeness - tieOf(p, a).closeness)[0]?.island ?? all[0]?.id;
  if (why === 'back') return most((s) => residents(w, s.id) + 400 * w.humans().filter((q) => homeland(w, q) === s.id && (p.partners.includes(q.id) || q.caregivers.includes(p.id) && w.age(q) < 14)).length + 60 * w.humans().filter((q) => homeland(w, q) === s.id && (p.parents.includes(q.id) || q.parents.includes(p.id))).length);
  return why === 'sight' ? all[0]?.id : (all.find((s) => !wild(w, s.id)) ?? all[0])?.id;
}
/** Out on the land without having meant to go, out of play or after berries, and old enough to walk home alone. */
export const astray = (w: World, p: Person): boolean => afoot(w) && !!p.home && !p.visitor && !p.carriedBy && !tripOf(p) && w.age(p) >= 4 && homeland(w, p) !== p.island && exposed(w, p) && !w.humans().some((q) => q.island === p.island && q.id !== p.id && w.age(p) < 14 && (p.caregivers.includes(q.id) || p.parents.includes(q.id)));
/** Once a day the other shore comes to mind. Those who are alone among their kin feel it most. */
export function wish(w: World, p: Person): Reason | undefined {
  if (tripOf(p) || p.visitor || p.being) return undefined; const age = w.age(p), day = Math.floor(w.now / DAY); if (age < 18 && astray(w, p)) return 'home'; if (age < 14 || p.body.vitality < 20) return undefined; if (homeland(w, p) === p.island && failing(w, p)) return 'back';
  // Half grown and left behind where nobody lives.
  if (age < 18 && p.home && exposed(w, p) && !w.humans().some((q) => q.island === p.island && (p.parents.includes(q.id) || p.caregivers.includes(q.id)))) return 'home'; if (age < 18 || age > 62 || p.body.vitality < 60) return undefined;
  const abroad = p.home && homeland(w, p) !== p.island; if (abroad) return 'home'; if ((p.routine?.last['!wish'] ?? 0) > w.now || afoot(w) && expecting(w, p)) return undefined; const k = w.seed + p.id, old = wishes.get(k); if (starving(w, p)) return wild(w, p.island) ? 'back' : 'hunger'; if (old && (old.day === day || old.why === 'land' && day > old.day && day - old.day < 5)) return old.why; const settler = wild(w, p.island) && !ties(w, p); const luck = chance(w.seed, p.id, day, 'sea'); let why: Reason | undefined;
  // Alone on an island of one's own the evenings grow long.
  if (settler && chance(w.seed, p.id, day, 'alone') < (p.dispositions.some((d) => /private/.test(d)) ? 0.03 : 0.1) && !w.humans().some((q) => q.id !== p.id && homeland(w, q) === p.island && w.age(q) > 14)) why = 'back';
  else if (luck < 0.3 && !ties(w, p)) {
    const bold = boldness(p);
    if (lonely(w, p) && luck < 0.2 * bold) why = 'company'; else if (luck < 0.012 * bold && w.humans().some((q) => q.island !== p.island && tieOf(p, q).closeness > 0.45)) why = 'kin'; else if (luck < 0.007 * bold) why = p.trade ? 'trade' : 'sight';
  }
  if (!why && drawnOut(w, p, day) && (!ties(w, p) || movable(w, p))) why = 'land';
  if (!why && !ties(w, p)) { const to = herdsman(w, p, day); if (to && (!afoot(w) || heardOf(w, p, to))) { why = wild(w, to) ? 'land' : 'trade'; flocks.set(k, { day, to }); } }
  if (!why && !ties(w, p) && luck < 0.12 && TENDER.away?.(w, p)) why = 'trade';
  if (wishes.size > 900) wishes.clear(); wishes.set(k, { day, ...(why ? { why } : {}) }); return why;
}
export const fair = (w: World, at: Vec3, need = false): boolean => { const a = w.weather.at(w.now, at[0], at[2]), b = w.weather.at(w.now + HOUR, at[0], at[2]); if (need) return a.windSpeed < 10 && b.windSpeed < 11 && w.weather.daylight(w.now) > 0.3; return a.rain + a.snow < 0.12 && b.rain + b.snow < 0.2 && a.windSpeed < 6.5 && b.windSpeed < 7 && w.weather.daylight(w.now) > 0.45 && w.weather.daylight(w.now + 1.5 * HOUR) > 0.3; };
/** On a land with few people nobody waits for the last day when the body has had enough of it. */
const spent = (w: World, p: Person): boolean => { const b = p.body; return exposed(w, p) && (failing(w, p) || afoot(w) && (expecting(w, p) || w.humans().some((q) => q.caregivers.includes(p.id) && w.age(q) < 3 && q.island === p.island)) || b.water < 38 || b.food < 30 || b.warmth < 28 || b.vitality < 60 || b.impairments.some((i) => i.severity > 0.35)); };
const due = (w: World, p: Person): boolean => { const t = tripOf(p); return !!t && (t.stage === 'out' || w.now - t.t > t.days * DAY || spent(w, p)); };
/** Still a guest in the wild after the days they meant to stay. */
export const overdue = (w: World, p: Person): boolean => { const t = tripOf(p); return exposed(w, p) && (!t || t.stage === 'guest' && !t.stays && w.now - t.t > (t.days + 0.5) * DAY); };
/** Without a raft it is a quarter of an hour in the water. For home or out of loneliness many would do it. */
const swims = (w: World, p: Person, why: Reason): boolean => p.grip || wards(w, p).length ? false : wild(w, p.island) && (why === 'back' || exposed(w, p)) ? p.body.energy > 45 : (why === 'home' || why === 'back' || why === 'company' && chance(w.seed, p.id, 'swims') < 0.7) && w.age(p) < 58 && p.body.energy > 70 && !p.body.impairments.some((i) => i.severity > 0.3);
/** How strongly the water calls just now, 0 when there is nothing to go in or no weather for it. */
export function drawOfSea(w: World, p: Person): number {
  if (leftBehind(w, p)) return 14; if (tripOf(p)?.why === 'fetch') setTrip(w, p, undefined);
  const t = tripOf(p); if (t?.follows && (t.stage === 'guest' || afoot(w)) && (!w.person(t.with)?.alive || w.person(t.with)!.island !== p.island && !(afoot(w) && tripOf(w.person(t.with)!)))) { delete t.follows; delete t.with; } if (t?.follows) { const lead = w.person(t.with); return lead && afoot(w) ? (tripOf(lead) || t.stage === 'out' ? 12 : 0) : lead?.routine?.name === 'crossing the water' && lead.island === p.island ? 12 : 0; }
  // Where nobody could help, a poor day for the sea is better than another night.
  const why = t ? undefined : wish(w, p); if (!(t ? due(w, p) : why)) return 0; const flees = (t?.why ?? why) === 'back', rough = exposed(w, p) || flees, last = rough && (flees || spent(w, p)), starved = (t?.why ?? why) === 'hunger' || (t?.why ?? why) === 'back';
  if (p.body.energy < (rough ? 25 : 60) || p.body.food < (rough ? 0 : starved ? 10 : 45) || p.body.water < (rough ? 0 : 50) || p.grip && w.person(p.grip.target)?.carriedBy !== p.id || !fair(w, w.at(p), last) || !afoot(w) && !rafts(w, p.island).some((x) => !claimed(w, x.id, p)) && !swims(w, p, t?.why ?? why!)) return 0;
  if (!last && !afoot(w) && headwind(w, p, t ? (t.stage === 'guest' ? homeland(w, p) ?? t.from : t.to) : goal(w, p, why!), !t || w.now - t.t < (t.stage === 'guest' ? t.days + 3 : 3) * DAY)) return 0; return t || why === 'home' ? 9 : 5;
}
/** Whoever can choose waits for a wind that does not blow in their face, though not for ever. */
function headwind(w: World, p: Person, to: Id | undefined, patient: boolean): boolean {
  const a = w.at(p), s = w.store.meta.sites.find((x) => x.id === to); if (!s) return false; const dx = s.x - a[0], dz = s.z - a[2], l = Math.hypot(dx, dz) || 1;
  return [0, 0.7].some((h) => { const c = w.weather.at(w.now + h * HOUR, a[0], a[2]); return ((Math.sin(c.windBearing) * dx - Math.cos(c.windBearing) * dz) / l) * c.windSpeed < (patient ? -0.8 : -3); });
}
const label = (w: World, s: Id): string => w.store.meta.sites.find((x) => x.id === s)?.label ?? 'the other shore';
/** The next steps on dry land: to the landing, with a paddle in hand, and out onto the water. */
export function setOut(w: World, p: Person, tool: (ok: (t: Thing) => boolean, at: Vec3, r?: number) => Thing | undefined, fetch: (t: Thing, amount?: number) => Habit[]): Habit[] | null {
  const lost = leftBehind(w, p); if (lost) return fetchChild(w, p, lost); if (tripOf(p)?.why === 'fetch') setTrip(w, p, undefined);
  let t = tripOf(p); if (w.age(p) < 14 && !t?.follows && !(t ? afoot(w) && t.stage === 'out' : astray(w, p))) { setTrip(w, p, undefined); return null; } let named = p.routine?.data?.shore as Id | undefined; if (named?.startsWith('~')) { named = onward(w, p, Number(named.slice(1)), 0)?.id; if (!named) return null; p.routine!.data!.shore = named; } const meant = named === p.island ? undefined : named; if (!t || t.stage === 'guest' || meant && t.to !== meant && !p.riding) {
    const r = p.routine, rest = r?.last['!wish'] ?? 0; if (t && !due(w, p) && (!r?.chosen || rest - 4 * DAY >= r.startT)) return null; if (!t && r && homeland(w, p) === p.island && rest > w.now && !failing(w, p) && (!r.chosen || rest - 4 * DAY >= r.startT)) return null; const why: Reason = meant ? (meant === homeland(w, p) ? 'home' : wild(w, meant) ? 'land' : p.trade ? 'trade' : 'sight') : t || homeland(w, p) !== p.island ? 'home' : wish(w, p) ?? (p.trade ? 'trade' : 'sight'), aim = meant ?? goal(w, p, why); if (!aim || aim === p.island) { setTrip(w, p, undefined); return null; }
    const old = t, own = exposed(w, p) ? p.partners.map((x) => w.person(x)).find((q) => q?.alive && q.island === p.island && exposed(w, q) && (!tripOf(q)?.stays || afoot(w) && spent(w, p))) : undefined, mate = own?.id ?? old?.with ?? (why === 'land' || why === 'back' ? companion(w, p, why)?.id : undefined); if (why === 'land' && !mate && ties(w, p)) { wishes.delete(w.seed + p.id); if (r) r.last['!wish'] = w.now + DAY; return null; } t = { from: p.island, to: aim, why, t: w.now, stage: 'out', days: 1.6 + (why === 'company' || why === 'hunger' ? 2.6 : why === 'land' ? 2 : 1.2) * chance(p.id, w.now, 'stay'), ...(mate ? { with: mate } : {}), ...(old?.gear ? { gear: old.gear } : {}), ...(old?.raft ? { raft: old.raft } : {}) }; setTrip(w, p, t);
    const q = w.person(mate), theirs = q && tripOf(q); if (q?.alive && q.island === p.island && (!theirs ? why === 'land' || why === 'back' || q === own : theirs.stage === 'guest' && (!theirs.stays || q === own) && (theirs.with === p.id || q === own) && exposed(w, q))) setTrip(w, q, { from: p.island, to: aim, why, t: w.now, stage: 'out', days: t.days, with: p.id, follows: true, ...(theirs?.gear ? { gear: theirs.gear } : {}) }), beckon(w, q);
  }
  // Whoever led the way is there already. The rest of it they walk alone.
  if (t.follows && t.stage === 'out' && afoot(w)) { const l = w.person(t.with); if (!l?.alive || !tripOf(l) && l.island !== p.island) { delete t.follows; delete t.with; } }
  const at = w.at(p), lead = t.follows ? w.person(t.with) : undefined; if (t.follows && (!lead?.alive || lead.island !== p.island && !(afoot(w) && tripOf(lead)) || !tripOf(lead) && !lead.riding)) { if (exposed(w, p)) { delete t.follows; delete t.with; } else setTrip(w, p, undefined); return null; }
  if ((t.why === 'land' || t.gear?.length) && !p.riding) { const s = pack(w, p, t, tool, fetch); if (s) return s; }
  if (!p.riding && w.age(p) >= 14) { const s = gather(w, p, !!lead); if (s) return s; }
  if (afoot(w)) return onFoot(w, p, t, lead);
  const raft = lead ? w.thing(tripOf(lead)?.raft) : (whole(w, w.thing(t.raft)) ? w.thing(t.raft) : undefined) ?? rafts(w, p.island).filter((x) => !claimed(w, x.id, p)).sort((a, b) => dist2(a.pos, at) - dist2(b.pos, at)).find((x, _i, all) => { const mate = w.person(t.with), folk = [p, ...(mate?.alive && mate.island === p.island ? [mate] : []), ...brood(w, p).filter((q) => q.id !== t.with)]; return folk.length < 3 || bears(w, x, folk) || exposed(w, p) && !all.some((y) => bears(w, y, folk)); }); if (!lead && !raft && swims(w, p, t.why)) return swimOver(w, p, t); if (lead && !raft && !lead.riding) return [...(dist2(w.at(lead), at) > 4 ? [go(lead.id)] : []), { verb: 'wait', minutes: 2, anim: 'look_around', as: 'getting ready to go', with: lead.id }]; if (!raft || raft.gone || w.space.islandOf(at[0], at[2]) !== p.island || dist2(raft.pos, at) > 400) { delete t.raft; if (!lead && t.why === 'land' && !exposed(w, p) && ties(w, p)) callOff(w, p); return null; } if (!lead) t.raft = raft.id;
  if (lead) { if (lead.riding !== raft.id) return [...(dist2(raft.pos, at) > 9 ? [go(raft.id)] : []), { verb: 'wait', minutes: 4, anim: 'look_around', as: 'waiting at the water', with: lead.id }]; return board(w, p, raft); }
  const s = w.store.meta.sites.find((x) => x.id === t.to)!; t.land ??= landing(w, s, raft.pos); if (!t.land) { setTrip(w, p, undefined); return null; }
  const spare = w.held(p).filter((x) => !x.attached && !BLADE.test(x.name) && x.held!.slot !== 'back' && x.model !== 'food'); if (spare.length) return spare.slice(0, 3).map((x) => ({ verb: 'put', target: id(x.id) }));
  const hasBlade = w.held(p).some((x) => BLADE.test(x.name)), blade = hasBlade ? undefined : tool((x) => BLADE.test(x.name) && !x.fixed, raft.pos); if (blade) return fetch(blade);
  const late = muster(w, p, t, raft); return late === undefined ? board(w, p, raft) : late;
}
/** Over open land to where they mean to go. Whoever comes along keeps close to the one who leads, and finds the way alone if they lose each other. */
function onFoot(w: World, p: Person, t: Trip, lead: Person | undefined): Habit[] | null {
  const s = w.store.meta.sites.find((x) => x.id === t.to), at = w.at(p); if (!s) { setTrip(w, p, undefined); return null; } const to: Habit = { verb: 'go', target: spot(s.x, s.z) };
  if (lead && tripOf(lead)?.stage === 'out') { const d = dist2(w.at(lead), at); if (d < 60 && !lead.motion) return d > 5 ? [go(lead.id)] : [{ verb: 'wait', minutes: 2, anim: 'look_around', as: 'getting ready to go', with: lead.id }]; if (d > 4 && d < 40 && w.canSee(p, w.at(lead))) return [{ verb: 'follow', target: id(lead.id), minutes: 20 }]; return [to]; }
  if (!lead && w.space.islandOf(at[0], at[2]) === t.from) { const late = muster(w, p, t, { id: p.id, pos: at } as Thing); if (late !== undefined) return late; }
  // Whoever is turned back by rock and water too often lets it be.
  if ((t.pushed = (t.pushed ?? 0) + 1) > 14 || w.now - t.t > 4 * DAY) { if (lead) { delete t.follows; delete t.with; } if (p.island === t.from && !exposed(w, p)) { callOff(w, p); return null; } t.pushed = 0; }
  return [to];
}
/** The journey is off for whoever leads it and for all who would have come along. On a land where they are only guests they stay together and soon try again. */
function callOff(w: World, p: Person): void {
  const lead = tripOf(p); for (const q of w.humans()) { const t = tripOf(q); if (q.id !== p.id && !(q.island === p.island && t?.follows && t.with === p.id)) continue; setTrip(w, q, exposed(w, q) && w.age(q) >= 14 ? { from: t!.from, to: q.island, why: t!.why, t: w.now, stage: 'guest', days: 0.05, ...(q.id === p.id ? (t!.with ? { with: t!.with } : {}) : { with: p.id, follows: true }), ...(t!.gear ? { gear: t!.gear } : {}), ...(q.id === p.id && lead?.raft ? { raft: lead.raft } : {}) } : undefined); } if (p.routine) p.routine.last['!wish'] = w.now + 2 * DAY; wishes.delete(w.seed + p.id); }
/** Nobody pushes off before those who come along stand at the water. A family that does not get together stays at home. */
function muster(w: World, p: Person, t: Trip, raft: Thing): Habit[] | null | undefined {
  const mine = brood(w, p), late = w.humans().filter((q) => q.id !== p.id && q.island === p.island && !q.riding && !q.carriedBy && (tripOf(q)?.follows && tripOf(q)!.with === p.id || mine.includes(q)) && (dist2(w.at(q), raft.pos) > 14 || w.age(q) < lap(w))); if (!late.length) return undefined;
  if ((t.mustered = (t.mustered ?? 0) + 1) > (t.why === 'land' ? 40 : 15)) { if (exposed(w, p) ? !late.some((q) => p.partners.includes(q.id)) : t.why !== 'land' || !ties(w, p)) return undefined; callOff(w, p); return null; }
  if (t.mustered % 4 === 2) for (const q of late) if (q.routine?.name !== passage(w)) beckon(w, q);
  return [...(dist2(raft.pos, w.at(p)) > 9 ? [go(raft.id)] : []), { verb: 'wait', minutes: 2, anim: 'look_around', as: afoot(w) ? 'waiting for the others' : 'waiting at the water' }];
}
/** Nobody sails off and leaves a child alone on the shore. The small ones are carried, the bigger ones come along on their own feet. */
function gather(w: World, p: Person, second: boolean): Habit[] | undefined {
  const t = tripOf(p)!, all = brood(w, p); for (const c of all) if (w.age(c) >= lap(w) && tripOf(c)?.with !== p.id && !second) { setTrip(w, c, { from: p.island, to: t.to, why: t.why, t: w.now, stage: 'out', days: t.days, with: p.id, follows: true }); beckon(w, c); }
  if (p.grip) return undefined; const small = all.filter((c) => w.age(c) < lap(w) && !c.carriedBy).sort((a, b) => w.age(a) - w.age(b)), c = second && !w.person(t.with)?.grip ? small[1] : small[0]; if (!c) return undefined;
  return [...w.held(p).filter((x) => !x.attached && x.held!.slot !== 'back').map((x): Habit => ({ verb: 'put', target: id(x.id) })), ...(dist2(w.at(c), w.at(p)) > 1.2 ? [go(c.id)] : []), { verb: 'carry', target: id(c.id) }];
}
/** Somebody comes to fetch them: what they are busy with can wait. */
function beckon(w: World, q: Person): void { const r = q.routine; if (!r || r.chosen) return; r.untilT = w.now; if (r.auto && !q.asleep && !q.riding) w.free(q); }
/** Who comes along: a partner, or a friend who feels like it. Nobody leaves small children behind. */
function companion(w: World, p: Person, why: Reason): Person | undefined {
  const day = Math.floor(w.now / DAY), free = (q: Person | undefined): q is Person => !!q?.alive && q.island === p.island && q.home !== undefined && !tripOf(q) && !q.visitor && w.conscious(q) && w.age(q) >= 18 && w.age(q) < 60 && q.body.vitality > (why === 'back' ? 35 : 60) && q.body.energy > (why === 'back' ? 20 : 40) && !q.routine?.chosen && (why === 'back' || !expecting(w, q) && (!ties(w, q) || p.partners.includes(q.id) && movable(w, q))), mate = p.partners.map((x) => w.person(x)).find((q) => q?.alive);
  if (mate) return free(mate) && (why === 'back' || chance(w.seed, mate.id, day, 'along') < 0.55 + 0.2 * boldness(mate)) ? mate : undefined; if (why === 'back') return undefined;
  return friends(w, p, 0.4).filter((q) => free(q) && !q.partners.some((x) => w.person(x)?.alive)).slice(0, 4).find((q) => chance(w.seed, q.id, day, 'along') < 0.3 * boldness(q));
}
/** Fresh water that does not depend on the sky. */
const source = (w: World, s: Id, at: Vec3): { id: Id; pos: Vec3 } | undefined => [...[...w.store.t.structure.values()].filter((x) => x.kind === 'well' && x.island === s), ...[...w.around(at, 260)].filter((x) => x.special?.kind === 'water' && w.space.islandOf(x.pos[0], x.pos[2]) === s)].sort((a, b) => dist2(a.pos, at) - dist2(b.pos, at))[0] ?? (afoot(w) ? stream(w, at) : undefined);
const eatable = (w: World, x: Thing): boolean => x.model === 'food' && (x.portions ?? 0) >= 3 && !((x.spoilT ?? Infinity) < w.now), BLADED = (x: Thing): boolean => x.model === 'axe' || x.model === 'handsaw';
/** Slung over the shoulder it leaves the hands free for the paddle, and it is no longer something that habit puts back. */
function shoulder(w: World, p: Person, t: Trip, x: Thing): void { if (x.held?.slot !== 'back' && w.held(p).filter((y) => y.held!.slot === 'back').length < 4) w.hold(p, x, 'back'); if (!t.gear?.includes(x.id)) (t.gear ??= []).push(x.id); const took = p.routine?.data?.took as Id[] | undefined; if (took) p.routine!.data!.took = took.filter((y) => y !== x.id); w.touch(p); }
/** What somebody takes to a land where nobody waits for them with a meal: water, some food, and something to cut wood with if the village can spare it. On the way back, whatever of it is left. */
function pack(w: World, p: Person, t: Trip, tool: (ok: (t: Thing) => boolean, at: Vec3, r?: number) => Thing | undefined, fetch: (t: Thing, amount?: number) => Habit[]): Habit[] | undefined {
  if ((t.packed ?? 0) > 9) return undefined; t.packed = (t.packed ?? 0) + 1; const at = w.at(p), mine = w.held(p).filter((x) => !x.attached), bucket = mine.find((x) => x.model === 'bucket'), filled = (bucket?.state?.fill ?? 0) > 0.85;
  for (const x of mine) if (x.model === 'bucket' ? filled || t.why !== 'land' : BLADED(x) || eatable(w, x) && x.mass < 4) shoulder(w, p, t, x); if (w.held(p).filter((y) => y.held!.slot === 'back').length >= 4) return undefined;
  if (t.why !== 'land') { const x = t.gear?.map((y) => w.thing(y)).find((y) => y && !y.gone && !y.held && !y.inside && y.model !== 'food' && w.space.islandOf(y.pos[0], y.pos[2]) === p.island && dist2(y.pos, at) < 160 && gettable(w, y)); return x ? fetch(x) : undefined; }
  if (!bucket) { const x = tool((y) => y.model === 'bucket' && !y.special && !w.contents(y).length, at, 140); if (x) return fetch(x); } else if (!filled) { const s = source(w, p.island, at); if (s) return [go(s.id), { verb: 'pour', target: id(bucket.id) }]; shoulder(w, p, t, bucket); }
  if (!mine.some((x) => eatable(w, x))) { const x = tool((y) => eatable(w, y), at, 160); if (x) return fetch(x, 6); }
  if (!mine.some(BLADED)) { const all = [...w.around(at, 200)].filter(BLADED), x = all.length > 2 ? tool(BLADED, at, 160) : undefined; if (x) return fetch(x); } return undefined;
}
function swimOver(w: World, p: Person, t: Trip): Habit[] | null {
  const at = w.at(p), sites = w.store.meta.sites, here = sites.find((x) => x.id === p.island), from = here && landing(w, here, at), to = landing(w, sites.find((x) => x.id === t.to)!, at), way = from && to ? seaway(w, from, to) : undefined; if (!from || !to || !way) { setTrip(w, p, undefined); return null; }
  for (const x of w.held(p)) if (!x.attached) return [{ verb: 'put', target: id(x.id) }]; t.land = to; return [{ verb: 'go', target: spot(...from) }, ...[...way, to].map((x): Habit => ({ verb: 'go', target: spot(...x), manner: 'swim' }))];
}
const go = (x: Id, manner?: string): Habit => ({ verb: 'go', target: id(x), ...(manner ? { manner } : {}) });
/** Out to where it lies, on foot or with a few strokes, and off. */
const board = (w: World, p: Person, raft: Thing): Habit[] => { const at = w.at(p), d = dist2(raft.pos, at); if (d <= 2.8) return [go(raft.id, 'launch')]; if (w.terrain.height(raft.pos[0], raft.pos[2]) > -0.35 && w.space.route(at, { x: raft.pos[0], z: raft.pos[2] }, 1.1)) return [go(raft.id), go(raft.id, 'launch')]; const s = w.store.meta.sites.find((x) => x.id === p.island), l = s && landing(w, s, raft.pos); if (!l) return []; unburden(w, p); return [...(dist2(at, [l[0], 0, l[1]]) > 2 ? [{ verb: 'go', target: spot(...l) } as Habit] : []), go(raft.id, 'swim'), go(raft.id, 'launch')]; };
/** Where somebody could lash logs together to go over the water: only where a paddle or somebody who has been across tells what for, and no raft is left on any shore. */
const slips = new Map<string, { t: number; at?: [number, number] }>();
export function slip(w: World, site: Id): [number, number] | undefined {
  const k = w.seed + site, o = slips.get(k); if (o && w.now >= o.t && w.now - o.t < HOUR) return o.at; const at = needed(w, site); slips.set(k, { t: w.now, ...(at ? { at } : {}) }); return at;
}
function needed(w: World, site: Id): [number, number] | undefined {
  const s = w.store.meta.sites.find((x) => x.id === site); if (!s) return undefined; const all = w.store.meta.sites.map((x) => ({ far: wild(w, x.id), n: rafts(w, x.id) })), stuck = wild(w, site) && !rafts(w, site).length && w.humans().some((q) => q.island === site && w.age(q) < 14); if (!stuck && (all.some((x) => !x.far && x.n.length) || all.reduce((n, x) => n + x.n.length, 0) > 4 || w.living().some((q) => floating(w, w.thing(q.riding) ?? ({ held: {} } as Thing)))) || ![...w.around([s.x, 0, s.z], 260)].some((t) => BLADE.test(t.name) && w.space.islandOf(t.pos[0], t.pos[2]) === site) && !w.humans().some((q) => q.island === site && w.age(q) > 15 && w.store.recall.get(q.id)?.some((m) => m.cues.includes('crossing') || m.cues.includes('sea') && m.cues.includes('home')))) return undefined; return landing(w, s, [s.x, 0, s.z]);
}
/** Rafts that got away wash up again, sooner on a shore that has none. */
export function strays(w: World): void {
  const seen = new Set<Id>(); for (const l of [...w.store.t.link.values()]) {
    if (l.kind !== 'lashing' || seen.has(l.a)) continue; const all = w.assembly(l.a); for (const t of all) seen.add(t.id); if (all.length < 4 || all.reduce((n, t) => n + t.mass, 0) < 90 || all.some((t) => t.held || t.inside || t.fixed || t.wear > 0.85) || w.living().some((q) => all.some((t) => t.id === q.riding))) continue;
    const at = all[0]!.pos, far = w.terrain.height(at[0], at[2]) < -2.2; if (!far && !(w.speed > 60 && all.some((t) => w.terrain.height(t.pos[0], t.pos[2]) < 0.6))) continue; const left = keeper(w, all), s = left ? w.store.meta.sites.find((x) => x.id === left.island) : w.store.meta.sites.filter((x) => residents(w, x.id)).sort((a, b) => Math.hypot(a.x - at[0], a.z - at[2]) + 500 * rafts(w, a.id).length - Math.hypot(b.x - at[0], b.z - at[2]) - 500 * rafts(w, b.id).length)[0], l0 = s && landing(w, s, left ? w.at(left) : at); if (s && l0) { draw(w, all, l0, s.id); if (far) w.store.emit({ kind: 'thing.washed', filter: 'places', text: 'The sea brought ' + all[0]!.name + ' back to ' + s.label, things: [all[0]!.id], pos: all[0]!.pos, site: s.id }); }
  }
}
/** The next stroke, for somebody who is out on the water of their own will. Undefined when they are just drifting. */
export function sail(w: World, p: Person): Habit[] | undefined {
  const t = tripOf(p), base = w.thing(p.riding); if (!base || t?.stage !== 'out') return undefined; const at = w.at(p), hold = (as: string): Habit[] => { if (w.speed >= 1000) for (const x of w.assembly(base.id)) w.physics.rest(x.id); delete t!.mark; return [{ verb: 'wait', minutes: 0.5, anim: 'look_around', as }]; };
  if (t.follows) { const lead = w.person(t.with); return lead?.riding ? hold('holding on') : ashore(w, p, t); }
  // A raft in the shallows lies off the island already, so what counts is whether it has begun to move.
  const moored = !t.way && p.island === t.from, mate = w.person(t.with); if (mate?.alive && mate.island === p.island && tripOf(mate)?.follows && !mate.riding && moored && (t.waited ?? 0) < 60) { t.waited = (t.waited ?? 0) + 1; return hold('waiting for somebody'); }
  // A child who is not aboard yet is not left to the tide: back on land, and once more.
  if (moored) { const c = w.humans().find((q) => q.island === p.island && !q.riding && !q.carriedBy && w.age(q) < 18 && !p.partners.includes(q.id) && tripOf(q)?.with === p.id && tripOf(q)!.follows); if (c || wards(w, p).some((q) => !q.riding && !q.carriedBy)) { if ((t.waited ?? 0) < 60) { t.waited = (t.waited ?? 0) + 1; return hold('waiting for somebody'); } t.waited = 0; t.mustered = 0; if (t.why === 'land' && !exposed(w, p)) callOff(w, p); return [{ verb: 'stand' }]; } }
  if (mate && !mate.riding && mate.island === t.from && tripOf(mate)?.follows && tripOf(mate)!.with === p.id && moored) { if (t.why === 'land' && ties(w, p) || exposed(w, p) && p.partners.includes(mate.id)) { callOff(w, p); return [{ verb: 'stand' }]; } delete t.with; if (!exposed(w, mate)) setTrip(w, mate, undefined); else { delete tripOf(mate)!.follows; delete tripOf(mate)!.with; } }
  t.land ??= landing(w, w.store.meta.sites.find((x) => x.id === t.to)!, at); if (!t.land) return undefined; const left = dist2(at, [t.land[0], 0, t.land[1]]); if (left < 5 || left < 40 && (t.near = (t.near ?? 0) + 1) > 4 || !floating(w, base)) return ashore(w, p, t);
  // The ebb can set a raft down before everybody is aboard, or something hold it, and then no stroke moves it. Whoever feels that gets off and pushes.
  if (!t.mark || Math.hypot(at[0] - t.mark[0], at[2] - t.mark[1]) > 4) t.mark = [at[0], at[2], w.now];
  const near = piers(w), held = w.now - t.mark[2] > 6 * MINUTE; if (held) delete t.mark; if (held || w.assembly(base.id).some((x) => w.terrain.height(x.pos[0], x.pos[2]) > w.space.tide - 0.36) || near(at[0], at[2], BERTH)) { if (left < 40 || (t.pushed = (t.pushed ?? 0) + 1) > 4) { t.pushed = 0; return ashore(w, p, t); } if (left > 40) delete t.way; return [{ verb: 'stand' }, go(base.id, 'launch')]; }
  t.way ??= seaway(w, [at[0], at[2]], t.land); if (!t.way) { setTrip(w, p, undefined); return undefined; } while (t.way.length && Math.hypot(t.way[0]![0] - at[0], t.way[0]![1] - at[2]) < 11) t.way.shift();
  const next = around(w, near, at, t.way[0] ?? t.land); return [{ verb: 'go', target: spot(...next) }];
}
/** Nobody swims with full hands. What is too much stays on the raft. */
export const unburden = (w: World, p: Person): void => { if (w.load(p) > 4.8 || w.held(p).some((t) => t.held!.slot === 'both')) drop(w, p); };
const ashore = (w: World, p: Person, t: Trip): Habit[] => { const at = w.at(p), land = t.land && dist2(at, [t.land[0], 0, t.land[1]]) < 60 ? t.land : undefined; if (p.riding) for (const x of w.assembly(p.riding)) w.physics.rest(x.id); unburden(w, p); t.waited = (t.waited ?? 0) + 1; const l = land ? Math.hypot(land[0] - at[0], land[1] - at[2]) || 1 : 1, open = !!land && l > 1.5 && w.terrain.height(at[0], at[2]) < -0.5 && w.space.straight(at, [(land[0] - at[0]) / l, (land[1] - at[2]) / l], l, true).stopped !== 'blocked'; return land && open ? [{ verb: 'go', target: spot(...land), manner: 'swim' }] : [{ verb: 'stand' }]; };

// ------------------------------------------------------------ on the other shore
/** Draw the raft up on the sand, clear of any other, and leave the paddle by it. */
function beach(w: World, p: Person, raft: Thing | undefined): void {
  const at = w.at(p); for (const x of w.held(p)) if (BLADE.test(x.name)) w.place(x, [at[0] + 0.4, at[1] + 0.3, at[2] + 0.4]); if (!raft || raft.gone || dist2(raft.pos, at) > 60 || w.living().some((q) => q.riding === raft.id)) return;
  mend(w, w.assembly(raft.id), at); draw(w, w.assembly(raft.id), [at[0], at[2]], p.island);
}
/** Whoever draws a raft up looks over its lashings and renews what has worn or come loose, if there is cord in the village. */
function mend(w: World, all: Thing[], at: Vec3): void {
  const cord = [...w.around(at, 120)].filter((t) => (t.model === 'rope' && !t.special && !/fibre|flax|reed/.test(t.name) || t.model === 'cord_reel') && (t.portions ?? 0) >= 2 && gettable(w, t)).sort((a, b) => dist2(a.pos, at) - dist2(b.pos, at))[0], ids = new Set(all.map((t) => t.id)), links = [...w.store.t.link.values()].filter((l) => l.kind === 'lashing' && ids.has(l.a)); let used = 0; const left = (): boolean => !!cord && (cord.portions ?? 0) - used >= 1;
  for (const l of links) { l.strain = 0; if ((l.wear > 0.05 || l.strength < 4600) && left()) { l.wear = 0; l.strength = Math.max(l.strength, 4600); used += 0.25; } w.store.touch('link', l.id); }
  const deck = deckOf(all);
  for (const t of all) { if (t === deck || !left()) continue; const own = links.filter((l) => l.a === t.id || l.b === t.id); if (own.length >= 2 || own.length === 0) continue; const o = w.thing(own[0]!.a === t.id ? own[0]!.b ?? undefined : own[0]!.a); if (!o) continue; const e = extents(t.shape), k = e[0] >= e[2] ? 0 : 2, side = Math.sign((own[0]!.a === t.id ? own[0]!.pa : own[0]!.pb)[k]) || 1, r = rotate(t.quat, k === 0 ? [-side * e[0] * 0.36, 0, 0] : [0, 0, -side * e[2] * 0.36]), m: Vec3 = [t.pos[0] + r[0], (t.pos[1] + o.pos[1]) / 2, t.pos[2] + r[2]]; const l = { id: newId('ln'), kind: 'lashing' as const, a: t.id, b: o.id, pa: rotate(quatInv(t.quat), sub(m, t.pos)), pb: rotate(quatInv(o.quat), sub(m, o.pos)), strength: own[0]!.strength, strain: 0, wear: 0 }; w.store.put('link', l); w.physics.addLink(l); used += 1; }
  if (cord && used >= 1) consume(w, cord, Math.floor(used));
}
/** Turn a raft that lies askew or on its back flat again, all pieces together. */
function level(all: Thing[]): void {
  const base = all.reduce((a, t) => (Math.max(...extents(t.shape)) > Math.max(...extents(a.shape)) + 0.01 ? t : a)), e = extents(base.shape), k = e[0] >= e[1] && e[0] >= e[2] ? 0 : e[1] >= e[2] ? 1 : 2, long = rotate(base.quat, [k === 0 ? 1 : 0, k === 1 ? 1 : 0, k === 2 ? 1 : 0]);
  let side: Vec3 = [0, 0, 0], most = 0; for (const t of all) for (const o of all) { const d = sub(t.pos, o.pos), along = dot(d, long), c: Vec3 = [d[0] - long[0] * along, d[1] - long[1] * along, d[2] - long[2] * along], l = Math.hypot(...c); if (l > most) { most = l; side = c; } } if (most < 0.3) return;
  let n = cross(long, side); const l = Math.hypot(...n); n = [n[0] / l, n[1] / l, n[2] / l]; if (n[1] < 0) n = [-n[0], -n[1], -n[2]]; if (n[1] > 0.995) return;
  // The shortest turn that brings the flat of it upwards.
  const m = Math.hypot(-n[2], 0, n[0], 1 + n[1]), q: Quat = [-n[2] / m, 0, n[0] / m, (1 + n[1]) / m], mid: Vec3 = [0, 1, 2].map((i) => all.reduce((x, t) => x + t.pos[i]!, 0) / all.length) as Vec3; for (const t of all) { const r = rotate(q, sub(t.pos, mid)); t.pos = [mid[0] + r[0], mid[1] + r[1], mid[2] + r[2]]; t.quat = quatMul(q, t.quat); }
}
/** Lay a raft at the water's edge below a spot on the shore. */
function draw(w: World, all: Thing[], [ax, az]: [number, number], site: Id): void {
  level(all); const raft = deckOf(all), s = w.store.meta.sites.find((x) => x.id === site)!, at: Vec3 = [ax, 0, az], low = Math.min(...all.map((x) => x.pos[1] - extents(x.shape)[1] / 2)), a = Math.atan2(at[2] - s.z, at[0] - s.x), lie = rafts(w, site).filter((x) => x.id !== raft.id);
  // Above the highest tide, or the next one takes it away again.
  for (const [lo, hi] of [[HIGH, 1.7], [0.3, 2.6]] as const) for (const turn of [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4]) for (let r = 24; r > -24; r -= 0.75) {
    const x = at[0] + Math.cos(a + turn) * r, z = at[2] + Math.sin(a + turn) * r, dx = x - raft.pos[0], dz = z - raft.pos[2]; if (w.terrain.height(x, z) < lo || w.terrain.height(x, z) > hi) continue; const under = all.map((q) => w.terrain.height(q.pos[0] + dx, q.pos[2] + dz)), up = Math.max(...under) + 0.03 - low;
    if (Math.min(...under) < lo || Math.max(...under) > hi + 0.4 || Math.max(...under) - Math.min(...under) > 0.6 || lie.some((q) => Math.hypot(q.pos[0] - x, q.pos[2] - z) < 4.5) || w.space.footing(x, z) % 4 === 0) continue;
    for (const q of all) w.place(q, [q.pos[0] + dx, q.pos[1] + up, q.pos[2] + dz]); for (const q of all) w.physics.rest(q.id); moored.clear(); return;
  }
  for (const q of all) w.place(q, q.pos);
}
/** Feet on dry ground again. Home ends the journey, anywhere else they look for a roof. */
export function landed(w: World, p: Person): void {
  const t = tripOf(p); if (t?.stage === 'guest' && homeland(w, p) === p.island) return rooted(w, p, t);
  // Whoever waded ashore is there, before they have taken a step inland.
  if (t?.stage === 'out' && !p.riding && !w.swimming(p)) { const here = w.space.islandOf(w.at(p)[0], w.at(p)[2]); if (here && here !== p.island) { p.island = here; w.touch(p); } const c = w.person(p.grip?.target); if (here && c?.carriedBy === p.id && c.island !== here) { c.island = here; w.touch(c); } } if (t?.stage !== 'out' || p.riding || w.swimming(p) || w.space.islandOf(w.at(p)[0], w.at(p)[2]) !== p.island || p.island === t.from && w.now - t.t < DAY / 2 || afoot(w) && p.island !== t.to && w.now - t.t < 4 * DAY) return; if (p.island === t.from || p.island !== t.to) return setTrip(w, p, undefined);
  // Where a child lives is for whoever brought it to say.
  if (t.follows && w.age(p) < 14) return setTrip(w, p, undefined);
  beach(w, p, w.thing(t.raft ?? (t.follows ? tripOf(w.person(t.with)!)?.raft : undefined))); const own = homeland(w, p) === p.island; if (afoot(w)) w.happen({ kind: 'journey.ended', filter: 'places', text: p.name + ' came ' + (own ? 'home to ' : 'on foot to ') + label(w, p.island), people: [p.id], pos: w.at(p), site: p.island }, { sight: 90, salience: 0.4, tell: (q) => cap(w.nameFor(q, p)) + (own ? ' is back from a long way.' : ' came on foot from far away.') }); else w.happen({ kind: 'sea.crossed', filter: 'places', text: p.name + ' crossed the water ' + (own ? 'home to ' : 'to ') + label(w, p.island), people: [p.id], pos: w.at(p), site: p.island }, { sight: 90, salience: 0.4, tell: (q) => cap(w.nameFor(q, p)) + ' came ashore from over the water.' }); broughtAshore(w, p, own); const r = p.routine!; r.last['!wish'] = w.now + 4 * DAY;
  if (own) { w.remember(p, afoot(w) ? 'I came home from a long way on foot.' : 'I came home over the water.', { salience: 0.5, cues: ['sea', 'home'] }); unpack(p, t); return setTrip(w, p, undefined); }
  if (wild(w, p.island)) return pitched(w, p, t);
  const full = (s: Structure): number => w.humans().filter((q) => q.home === s.id || tripOf(q)?.lodge === s.id).length, beds = (s: Structure): number => [...w.around(s.pos, Math.hypot(s.w, s.d) / 2 + 0.3)].filter((x) => x.model === 'bed').length, known = new Set(friends(w, p, 0.3).map((q) => q.home));
  const houses = [...w.store.t.structure.values()].filter((s) => s.island === p.island && isHome(s) && (s.built ?? 1) >= 1), score = (s: Structure): number => (known.has(s.id) ? 4 : 0) + clamp(beds(s) - full(s), -2, 2) + (full(s) ? 0.8 : 0) + chance(p.id, s.id, 'lodge') * 0.5, lodge = houses.sort((a, b) => score(b) - score(a))[0];
  t.stage = 'guest'; t.t = w.now; delete t.near; delete t.way; delete t.raft; delete t.land; delete t.waited; if (lodge) t.lodge = lodge.id; p.bed = undefined; w.touch(p);
  // Whoever gave up a home elsewhere is one of the household from the first evening.
  if (t.why === 'back' && lodge) { settleIn(w, p, lodge); return setTrip(w, p, undefined); }
  if (!p.places.some((x) => x.id === p.island) && afoot(w)) { const s = w.store.meta.sites.find((x) => x.id === p.island)!; p.places.push({ id: s.id, name: s.label, x: s.x, z: s.z }); }
  w.remember(p, (afoot(w) ? 'I walked to ' : 'I crossed the water to ') + label(w, p.island) + (lodge ? ' and was given a place to sleep' : '') + '.', { salience: 0.8, cues: ['sea', 'crossing', 'guest'] }); // What they make of one another is for each of them to find out.
  for (const q of w.humans()) if (lodge && q.home === lodge.id && w.age(q) > 6) w.remember(q, cap(w.nameFor(q, p)) + (afoot(w) ? ' came on foot from far away and stays' : ' came over the water and stays')+ ' under our roof for some days.', { salience: 0.6, cues: ['guest', 'sea'] });
}
const SHELTER = ['hut', 'house', 'shed', 'ruin_hall', 'keep', 'tower', 'chapel', 'stable', 'building'];
/** Ashore where hardly anybody lives: the raft stays theirs, what they brought is carried up, and any roof still standing will do for the night. */
function pitched(w: World, p: Person, t: Trip): void {
  const at = w.at(p), raft = w.thing(t.raft), s = w.store.meta.sites.find((x) => x.id === p.island)!, lodge = [...w.store.t.structure.values()].filter((x) => x.island === p.island && SHELTER.includes(x.kind) && (x.built ?? 1) >= 1 && w.space.sheltered(x.pos[0], x.pos[2])).sort((a, b) => dist2(a.pos, at) - dist2(b.pos, at))[0];
  for (const x of t.gear ?? []) { const y = w.thing(x); if (y && !y.gone && !y.held && !y.inside && dist2(y.pos, at) < 90) { if (w.held(p).filter((z) => z.held!.slot === 'back').length < 4) w.hold(p, y, 'back'); else { const l = w.space.stand(s.x + (at[0] - s.x) * 0.9, s.z + (at[2] - s.z) * 0.9, 4) ?? [at[0], at[2]]; w.place(y, [l[0], w.space.ground(...l) + 0.2, l[1]]); } } }
  setTrip(w, p, { from: t.from, to: t.to, why: t.why, t: w.now, stage: 'guest', days: t.days, ...(t.with ? { with: t.with } : {}), ...(t.follows ? { follows: true } : {}), ...(t.gear ? { gear: t.gear } : {}), ...(raft && !raft.gone && !t.follows && dist2(raft.pos, at) < 90 ? { raft: raft.id } : {}), ...(lodge ? { lodge: lodge.id } : {}) }); p.bed = undefined;
  const first = afoot(w) && !heardOf(w, p, s.id); if (!p.places.some((x) => x.id === s.id)) p.places.push({ id: s.id, name: s.label, x: at[0], z: at[2] }); if (first && !residents(w, s.id)) return void w.remember(p, 'I walked to a place in the ' + pointOf(bearingOf(s.x - (w.store.meta.sites.find((x) => x.id === t.from)?.x ?? 0), s.z - (w.store.meta.sites.find((x) => x.id === t.from)?.z ?? 0))) + ' where I saw no smoke and nobody came to meet me. I called it ' + s.label + '.', { salience: 0.85, cues: ['journey', 'land', s.label.toLowerCase()] }); w.remember(p, (afoot(w) ? 'I walked to ' : 'I crossed the water to ') + s.label + ', where ' + (residents(w, s.id) ? 'hardly anybody lives.' : 'I saw no smoke and nobody came to meet me.'), { salience: 0.85, cues: ['sea', 'crossing', 'land'] });
}
/** A home of their own on the new shore ends the journey, for a partner and for a friend who wanted to stay as well. */
function rooted(w: World, p: Person, t: Trip): void {
  setTrip(w, p, undefined); unpack(p, t); knowsBack(w, p, t.from); const st = w.store.t.structure.get(p.home!)!;
  for (const q of w.humans()) { const o = tripOf(q); if (!o || o.stage !== 'guest' || q.island !== p.island || o.with !== p.id && t.with !== q.id) continue; if (p.partners.includes(q.id) || o.stays) { knowsBack(w, q, o.from); settleIn(w, q, st); } else { delete o.follows; delete o.with; w.touch(q); } }
}
/** What they carried about with them goes back to where such things are kept. */
const unpack = (p: Person, t: Trip): void => { const r = p.routine; if (r && t.gear) (r.data ??= {}).took = [...((r.data.took as Id[] | undefined) ?? []), ...t.gear]; };
/** Whether somebody means to live where they came as a guest. They ask themselves once a day, after they have seen a little of the land. */
export function staying(w: World, p: Person): boolean {
  const t = tripOf(p); if (t?.stage !== 'guest' || !exposed(w, p) || spent(w, p)) return false; const day = Math.floor(w.now / DAY); if (t.stays || t.asked === day || w.now - t.t < 0.6 * DAY) return !!t.stays && w.now - t.t < t.days * DAY; t.asked = day;
  const from = homeland(w, p), mate = w.person(t.with), here = mate?.alive && mate.island === p.island ? mate : undefined, pair = !!here && p.partners.includes(here.id), full = from ? crowding(w, from) : 0.5; if (p.partners.some((x) => w.person(x)?.alive && w.person(x)!.island !== p.island) || from && residents(w, from) < 24 || w.age(p) < 19 || w.age(p) > 55) return false;
  const at = w.at(p); if (!emptyHomes(w, p.island).length && ![...w.held(p), ...w.around(at, 200), ...(here ? w.held(here) : [])].some(BLADED)) return false;
  const like = here && tripOf(here)?.stays ? (pair ? 1 : 0.6) : (0.05 * boldness(p) + (pair ? 0.14 : here ? 0.05 : 0) + 0.35 * full) * (source(w, p.island, at) || w.space.brook(at[0], at[2]) ? 1 : 0.45);
  if (chance(w.seed, p.id, p.island, day, 'stay') < like) { t.stays = true; t.days = (w.now - t.t) / DAY + 9; w.remember(p, 'I like it here. I want to build a house on ' + label(w, p.island) + ' and live in it.', { salience: 0.9, cues: ['home', 'land'] }); w.touch(p); } return !!t.stays;
}
/** Somewhere on a new land they have not been yet. What they have seen of it stays with them. */
export function sight(w: World, p: Person): [number, number] | undefined {
  const t = tripOf(p), s = w.store.meta.sites.find((x) => x.id === p.island); if (t?.stage !== 'guest' || !s || !wild(w, s.id)) return undefined; const at = w.at(p), seen = (t.seen ??= []), all: { k: string; x: number; z: number }[] = [];
  for (let i = 0; i < 16; i++) { const a = i * 0.785 + (i > 7 ? 0.4 : 0), r = s.radius * (i > 7 ? 0.75 : 0.35); all.push({ k: 'p' + i, x: s.x + Math.cos(a) * r, z: s.z + Math.sin(a) * r }); } for (const x of w.store.t.structure.values()) if (x.island === s.id && x.kind !== 'grave') all.push({ k: x.id, x: x.pos[0] + x.w / 2 + 1.5, z: x.pos[2] + x.d / 2 + 1.5 }); const wet = [...w.around([s.x, 0, s.z], s.radius)].find((x) => x.special?.kind === 'water'); if (wet) all.push({ k: wet.id, x: wet.pos[0], z: wet.pos[2] + 1 });
  for (const o of all.filter((x) => !seen.includes(x.k)).sort((a, b) => Math.hypot(a.x - at[0], a.z - at[2]) - Math.hypot(b.x - at[0], b.z - at[2]))) {
    seen.push(o.k); const l = w.terrain.height(o.x, o.z) > 0.4 ? w.space.stand(o.x, o.z, 5) : undefined; if (!l || !w.space.route(at, { x: l[0], z: l[1] }, 1.5, 'patient') && !w.space.pondering) continue; w.touch(p);
    if (!seen.includes('told') && seen.length > 9) { seen.push('told'); const grows = new Set([...w.store.t.plant.values()].filter((x) => x.island === s.id).map((x) => x.kind)); w.remember(p, 'I looked round ' + s.label + '. ' + (grows.has('pine') || grows.has('birch') ? 'There is wood' : 'There is hardly a tree') + (grows.has('berries') ? ' and there are berries' : '') + '. ' + (wet && seen.includes(wet.id) ? 'A spring gives fresh water.' : 'I found no fresh water but the rain.'), { salience: 0.8, cues: [s.label.toLowerCase(), 'land', 'water'] }); }
    return l;
  }
  return undefined;
}

// ------------------------------------------------------------ what a mind can choose
/** The other shores as somebody knows them: by name if they have been there or speak of it, else by where the land lies. */
export function shores(w: World, p: Person): { to: Id; name: string; means: string }[] {
  if (afoot(w)) return trails(w, p); const at = w.at(p), own = homeland(w, p), used = new Set<string>(); return w.store.meta.sites.filter((s) => s.id !== p.island).sort((a, b) => Math.hypot(a.x - at[0], a.z - at[2]) - Math.hypot(b.x - at[0], b.z - at[2])).map((s) => {
    const named = s.id === own || p.places.some((x) => x.id === s.id || x.name.includes(s.label)) || !!p.aim?.toLowerCase().includes(s.label.toLowerCase()), way = pointOf(bearingOf(s.x - at[0], s.z - at[2])), where = named ? s.label : (used.has(way) ? 'the far land in the ' : 'the land in the ') + way; if (!named) used.add(way);
    return { to: s.id, name: 'crossing the water to ' + where, means: s.id === own ? 'go home over the water' : wild(w, s.id) ? 'go over to a land where you know of hardly anybody, look round and perhaps stay' : 'go over the water to the people there' };
  });
}
/** On foot: every place they know of, and the open country in four directions. */
function trails(w: World, p: Person): { to: Id; name: string; means: string }[] {
  const at = w.at(p), own = homeland(w, p), head = passage(w) + ' to ', far = (s: { x: number; z: number }): number => Math.hypot(s.x - at[0], s.z - at[2]);
  return [...w.store.meta.sites.filter((s) => s.id !== p.island && heardOf(w, p, s.id)).sort((a, b) => far(a) - far(b)).slice(0, 8).map((s) => ({ to: s.id, name: head + s.label, means: s.id === own ? 'walk home' : wild(w, s.id) ? 'walk to a place where hardly anybody lives, look round and perhaps stay' : 'walk to the people there' })), ...['north', 'east', 'south', 'west'].map((d, i) => ({ to: '~' + i * 90, name: head + 'the open country in the ' + d, means: 'walk a long way to where you have not been, look round and perhaps stay' }))];
}
/** Which shore somebody means, by what they say or else by what they have set their mind on. */
export function shoreOf(w: World, p: Person, words: string): Id | undefined {
  const all = shores(w, p); for (const text of [words, p.aim ?? '']) { const l = text.toLowerCase(), hit = all.filter((x) => l.includes(x.name.slice(passage(w).length + 4).toLowerCase())).sort((a, b) => b.name.length - a.name.length)[0] ?? all.find((x) => l.includes(label(w, x.to).toLowerCase())); if (hit) return hit.to; } return undefined;
}
/** The shores that are open to somebody just now, once the sea is on their mind: near a raft, by an aim, or because they feel drawn. */
export function openShores(w: World, p: Person): { to: Id; name: string; means: string }[] {
  const t = tripOf(p); if (w.age(p) < 16 || p.riding || t?.stage === 'out' || p.body.energy < 35) return []; if (afoot(w)) return t || /\b(?:walk|lands?|far|beyond|country|road|journey|travel|leave|away|over there|mountains?|north|south|east|west)\b/i.test(p.aim ?? '') || shoreOf(w, p, '') || drawOfSea(w, p) > 0 ? shores(w, p).filter((x) => !wild(w, x.to) || !ties(w, p) || movable(w, p)) : []; const boats = rafts(w, p.island).filter((x) => !claimed(w, x.id, p)); if (!boats.length) return []; const at = w.at(p);
  return t || /\b(?:water|sea|raft|shore|lands?|islands?|over there)\b/i.test(p.aim ?? '') || shoreOf(w, p, '') || boats.some((x) => dist2(x.pos, at) < 45) || drawOfSea(w, p) > 0 ? shores(w, p).filter((x) => !wild(w, x.to) || !ties(w, p) || movable(w, p)) : [];
}
// Walking to a place beyond the water turns into the journey there, for whoever chose the place. Habit never means it. On endless land the journey is that same walk, and one that found no way would begin again without end.
const walk = VERBS.go!.begin; VERBS.go!.begin = (w, p, s) => {
  const got = walk(w, p, s); if (got !== 'There is water between here and there.' || w.terrain.wide || s.target?.startsWith('#') || p.visitor || p.riding || w.age(p) < 16) return got; const at = placeOf(w, p, s.target), land = at && w.space.islandOf(at[0], at[2]), name = shores(w, p).find((x) => x.to === land)?.name; if (!name) return got;
  const work = VERBS.work!.begin(w, p, { verb: 'work', manner: name }); return typeof work === 'string' ? got : work;
};

/** Two who share a household but come from two shores settle which of them it is. Whoever has small children stays with them. */
export function whichShore(w: World, a: Person, b: Person): { stays: Person; comes: Person; far: boolean } {
  const [host, guest] = homeland(w, a) === a.island ? [a, b] : [b, a]; const far = homeland(w, guest) !== undefined && !ties(w, host) && (ties(w, guest) || chance(w.seed, host.id, guest.id, 'shore') < 0.4); return far ? { stays: guest, comes: host, far } : { stays: host, comes: guest, far };
}
/** After a household was agreed on across the water: either the guest stays for good, or both go over together. */
export function joinShores(w: World, stays: Person, comes: Person, far: boolean): void {
  if (!far) { setTrip(w, comes, undefined); return; } const t = tripOf(stays); if (!t) return; t.days = 0; t.with = comes.id; if (comes.routine) setTrip(w, comes, { from: comes.island, to: t.from, why: 'home', t: w.now, stage: 'out', days: 0, with: stays.id, follows: true });
}
