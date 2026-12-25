// Who an animal is: a nature from birth, a memory that fits an animal, and what follows from both: a friend, a rival, somebody it holds to, a dread, a place to lie, a game.
// Nothing here is a scene. What it does with all that is weighed at every crossroads in animal-ways.ts.
import { DAY, HOUR, type Id, type Vec3 } from '../shared/units.ts';
import { DREADS, GAMES, LEANS, type Deed, type Leaning, type Leanings, type Self, type Trace, type TraceKind, type Want } from '../shared/somebody.ts';
import { BEASTS, beastOf } from '../shared/beasts.ts';
import { grownUp, isBeast, isWild } from './animals.ts';
import { ANIMALS, KNOWN, WATCH } from './animals-switch.ts';
import type { Person } from './state.ts';
import type { World } from './world.ts';
import { chance, clamp, dist2 } from './util.ts';

// ---------------------------------------------------------------- what it is born with
/** What a kind is like on the whole. One animal can be far from it. */
const KIND: Record<string, Leanings> = {
  hen: { nerve: -0.2, wonder: 0, herd: 0.3, greed: 0.3, will: -0.05, play: -0.25, gentle: 0.15, wit: -0.25 },
  goat: { nerve: 0.1, wonder: 0.25, herd: 0.1, greed: 0.2, will: 0.25, play: 0.1, gentle: 0.05, wit: 0.05 },
  cat: { nerve: 0, wonder: 0.2, herd: -0.3, greed: 0, will: 0.15, play: 0.15, gentle: 0, wit: 0.2 },
  dog: { nerve: 0.15, wonder: 0.15, herd: 0.35, greed: 0.15, will: -0.1, play: 0.2, gentle: 0.15, wit: 0.2 },
};
const EVEN: Leanings = { nerve: 0, wonder: 0, herd: 0, greed: 0, will: 0, play: 0, gentle: 0, wit: 0 };
function kindly(p: Person): Leanings {
  const k = beastOf(p.being!.form); if (!k) return KIND[p.being!.kind] ?? EVEN;
  return { nerve: k.terror * 0.6 - 0.1, wonder: k.mind === 'clever' ? 0.35 : k.roams ? 0.15 : -0.15, herd: k.pack[1] > 2 ? 0.35 : -0.35, greed: k.food === 'nothing' ? -0.3 : 0.25, will: k.way === 'guards' ? 0.4 : 0.05, play: k.mind === 'machine' || k.mind === 'dead' ? -0.4 : 0, gentle: k.way === 'keeps' ? 0.35 : -0.35, wit: k.mind === 'clever' ? 0.55 : k.mind === 'machine' || k.mind === 'dead' ? -0.35 : 0 };
}
const round = (v: number): number => Math.round(v * 100) / 100;
/** Partly from the parents, partly chance. */
function nature(w: World, p: Person, parents: Self[]): Leanings {
  const base = kindly(p), out = {} as Leanings;
  for (const k of LEANS) { const own = (chance(w.seed, p.id, k, 'one') + chance(w.seed, p.id, k, 'two') - 1) * 1.15, up = parents.length ? parents.reduce((n, q) => n + q.n[k], 0) / parents.length : undefined; out[k] = round(clamp(up === undefined ? base[k] + own : 0.25 * base[k] + 0.5 * up + 0.85 * own, -1, 1)); }
  return out;
}

// ---------------------------------------------------------------- what it remembers
/** What stays for life. Everything else goes, the small things first. */
const LIFE = 0.85, MOST = 26, SOLE = new Set<TraceKind>(['lost', 'came']);
const BOUND: Partial<Record<TraceKind, number>> = { grew: 0.35, fed: 0.5, stroked: 0.45, milked: 0.12, given: 0.05, freed: 1, played: 0.45, beside: 0.3, again: 0.4, young: 0.5, hit: -1.3, scared: -0.4, shorn: -0.08, caught: -0.15, fought: -0.7, strange: -0.25 };
export const left = (w: World, s: Self, m: Trace): number => (m.w >= LIFE ? 1 : Math.exp(-(w.now - m.t) / (DAY * (1.5 + 26 * m.w * m.w) * (1 + 0.5 * s.n.wit) * (1 + 0.3 * Math.min(m.n, 8)))));
/** Something happened that it will know again. The same thing with the same one runs together. */
export function mark(w: World, p: Person, k: TraceKind, much: number, o: { who?: Person | undefined; at?: Vec3 | undefined; as?: string; t?: number; n?: number } = {}): void {
  const s = selfOf(w, p), t = o.t ?? w.now, at: [number, number] | undefined = o.at && [Math.round(o.at[0]), Math.round(o.at[2])], old = SOLE.has(k) ? undefined : s.m.find((m) => m.k === k && (o.who ? m.who === o.who.id : !!at && !!m.at && Math.hypot(m.at[0] - at[0], m.at[1] - at[1]) < 8));
  if (old) { old.w = round(clamp(Math.max(old.w * left(w, s, old), much) + 0.02, 0, 1)); old.n += o.n ?? 1; old.t = Math.max(old.t, t); if (at) old.at = at; }
  else { s.m.push({ k, t, w: round(clamp(much, 0, 1)), n: o.n ?? 1, ...(o.who ? { who: o.who.id } : {}), ...(o.as ? { as: o.as } : {}), ...(at ? { at } : {}) }); if (s.m.length > MOST + 6) prune(w, s); }
  w.touch(p);
}
function prune(w: World, s: Self): void { s.m = s.m.map((m) => ({ m, n: left(w, s, m) * (0.2 + m.w) })).filter((x) => x.n > 0.04).sort((a, b) => b.n - a.n).slice(0, MOST).map((x) => x.m).sort((a, b) => a.t - b.t); }

// ---------------------------------------------------------------- how it stands with somebody
/** Hands of a stranger's shape smell wrong, whoever is inside. A change of clothes does not matter to a nose. */
export const strange = (q: Person): boolean => !!q.guise || !!q.being?.was || !!q.mods?.some((x) => x.form);
/** What draws it to somebody, or away: what they did, how long it has known them, and a taste of its own that nobody can account for. From about -1 to 1. */
export function bond(w: World, p: Person, q: Person): number {
  const s = selfOf(w, p); let n = 0.3 * (p.ties?.[q.id]?.warmth ?? 0); for (const m of s.m) if (m.who === q.id) { const b = BOUND[m.k]; if (b) n += b * left(w, s, m) * m.w * (0.55 + 0.15 * Math.min(m.n, 6)) * (b < 0 ? 1.25 - 0.25 * s.n.nerve : 1); }
  if (n > 0) n *= 0.7 + 0.6 * chance(w.seed, p.id, q.id, 'taste'); if (strange(q)) n = Math.min(n, 0.15) - 0.3 + (s.n.wit > 0.3 && n > 0.5 ? 0.3 : 0); return clamp(n, -1, 1);
}
export const alive = (w: World, id: Id | undefined): Person | undefined => { const q = w.person(id); return q?.alive ? q : undefined; };

/** Kept with the animal, made when it is born. One that was there before gets a nature that fits what is recorded of it. */
export function selfOf(w: World, p: Person): Self {
  const had = p.being!.self; if (had) return had;
  const parents = p.parents.map((x) => w.person(x)?.being?.self).filter((x): x is Self => !!x), n = nature(w, p, parents), r = (k: string): number => chance(w.seed, p.id, k), s: Self = { n, t: w.now, m: [], did: {}, game: GAMES[Math.floor(r('game') * GAMES.length)]!, bed: [0, 0] }; p.being!.self = s;
  // Many who fed it make one bold, a blow makes one wary, and whoever came to people by itself was never a timid one.
  const add = (k: Leaning, v: number): void => { n[k] = round(clamp(n[k] + v, -1, 1)); }, ties = Object.entries(p.ties ?? {}); if (w.now > p.bornT + HOUR) {
    const warm = ties.filter(([, t]) => t.warmth > 0.5).length, sore = ties.filter(([, t]) => t.warmth < -0.15); if (warm > 5) { add('nerve', 0.12); add('gentle', 0.1); } if (sore.length) { add('nerve', -0.25); add('gentle', -0.15); } if (isBeast(p) && isWild(p)) add('nerve', -0.2);
    if (isBeast(p)) for (const e of w.store.events({ ref: p.id, limit: 60 }).reverse()) { const by = w.person(e.people[0]), place: Vec3 | undefined = e.pos && [...e.pos]; if (e.kind === 'animal.joined') { add('nerve', 0.2); add('wonder', 0.2); } else if (e.kind === 'animal.crossed') add('wonder', 0.25); else if (e.kind === 'animal.born') mark(w, p, 'young', 0.6, { t: e.t, at: place }); else if (e.kind === 'animal.brought' || e.kind === 'animal.tamed') mark(w, p, e.kind === 'animal.tamed' ? 'caught' : 'given', 0.6, { who: by, t: e.t, at: place }); }
    for (const [id, t] of ties.sort((a, b) => b[1].closeness - a[1].closeness).slice(0, 12)) { const q = w.person(id); if (q) mark(w, p, t.warmth < 0 ? 'hit' : 'fed', clamp(Math.abs(t.warmth) * 0.7, 0.15, 0.7), { who: q, t: t.t, n: Math.max(1, Math.round(t.closeness * 10)) }); }
  }
  // The timid have a dread. A bold one may have none.
  if (r('dread') < 0.55 - 0.6 * n.nerve) { const all = DREADS.filter((d) => !(d === 'dogs' && p.being!.kind === 'dog') && !(d === 'crowds' && n.herd > 0.4)); s.dread = all[Math.floor(r('which') * all.length)]!; }
  // Whoever likes company lies close to the others, a loner a few steps off, a bold one further out.
  const a = r('way') * 6.283, d = clamp(1.6 - 2.6 * n.herd + 1.2 * n.nerve + r('far'), 0.5, 5); s.bed = [round(Math.cos(a) * d), round(Math.sin(a) * d)];
  const mother = p.parents.map((x) => w.person(x)).find((q) => q?.being); if (mother) mark(w, p, 'grew', 0.8, { who: mother, t: p.bornT }); w.touch(p); return s;
}

/** Something it is seen doing. Kept as a share that slowly gives way to what it does later. */
export function did(w: World, p: Person, k: Deed, much = 1, who?: Id): void { const s = selfOf(w, p); s.did[k] = round((s.did[k] ?? 0) + much); WATCH.deed?.(w, p, k, who); }
export const shares = (s: Self): { k: Deed; share: number }[] => { const all = Object.entries(s.did) as [Deed, number][], sum = all.reduce((n, x) => n + x[1], 0) || 1; return all.map(([k, n]) => ({ k, share: n / sum })).sort((a, b) => b.share - a.share); };

// ---------------------------------------------------------------- half a day later
const FRIENDS = new Set(['hen', 'goat', 'cat', 'dog']);
/** How much it cares for another animal. */
const fond = (w: World, p: Person, q: Person): number => bond(w, p, q) + (q.being!.kind === p.being!.kind ? 0.12 : -0.1) + 0.35 * (chance(w.seed, [p.id, q.id].sort().join(), 'pair') - 0.35);
export const GRIEF = { days: (s: Self, much: number): number => clamp(2 + 5 * much + 3 * s.n.herd + 1.5 * s.n.gentle, 1, 10) };
/** Somebody it was attached to is gone for good. */
export function bereaved(w: World, p: Person, q: Person, much: number, at: Vec3): void {
  const s = selfOf(w, p), as = q.being ? undefined : q.name; mark(w, p, 'lost', clamp(0.5 + 0.5 * much, 0.5, 1), { who: q, at, ...(as ? { as } : {}) }); s.want = { k: 'mourn', who: q.id, ...(as ? { as } : {}), at: [at[0], at[2]], t: w.now, untilT: w.now + GRIEF.days(s, much) * DAY }; if (s.pal === q.id) s.pal = undefined; if (s.dear === q.id) s.dear = undefined; s.at = undefined;
}
const graveOf = (w: World, q: Person): Vec3 => { for (const st of w.store.t.structure.values()) if (st.holds === q.id) return st.pos; return w.at(q); };
/** Twice a day it settles who is who for it. Everything here follows from its memory and its nature. */
function half(w: World, p: Person): void {
  const s = selfOf(w, p), at = w.at(p), { n } = s; prune(w, s); for (const k of Object.keys(s.did) as Deed[]) { s.did[k] = round(s.did[k]! * 0.93); if (s.did[k]! < 0.05) delete s.did[k]; }
  if (s.old && (Math.hypot(s.old.x - p.being!.home[0], s.old.z - p.being!.home[2]) < 60 || w.now - s.old.t > 8 * DAY)) s.old = undefined;
  if (s.want && w.now > s.want.untilT) s.want = undefined;
  // Whom it loses it misses, whether it saw the end of them or only never meets them again.
  const dear = w.person(s.dear); if (dear && !dear.alive) bereaved(w, p, dear, bond(w, p, dear), graveOf(w, dear));
  let pal: Person | undefined, best = 0.18 - 0.22 * n.herd, foe: Person | undefined, worst = -0.12 + 0.1 * n.gentle;
  for (const q of w.beings()) { if (q === p || q.island !== p.island || !FRIENDS.has(q.being!.kind) || dist2(w.at(q), at) > 60) continue; const v = fond(w, p, q) + (q.id === s.pal ? 0.12 : 0); if (v > best) { best = v; pal = q; } if (v < worst) { worst = v; foe = q; } }
  if (!pal && s.pal && alive(w, s.pal) && !s.want) { const q = alive(w, s.pal)!, m = s.m.find((x) => x.who === q.id && x.k === 'beside'); if (m && m.n > 3 && n.herd > 0 && dist2(w.at(q), at) < 260 && q.being!.led === undefined) s.want = seeks(w, q, w.at(q)); } else s.pal = pal?.id; s.foe = foe?.id;
  // The hen quarrels with whoever is nearest in rank, whether or not they ever fell out.
  if (!s.foe && n.gentle < -0.25) s.foe = w.beings().filter((q) => q !== p && q.island === p.island && q.being!.kind === p.being!.kind && q.id !== s.pal && grownUp(w, q) && dist2(w.at(q), at) < 30).sort((a, b) => chance(p.id, a.id, 'foe') - chance(p.id, b.id, 'foe'))[0]?.id;
  let mate: Person | undefined, most = 0.42 - 0.12 * n.herd; for (const id of new Set([...Object.keys(p.ties ?? {}), ...s.m.flatMap((m) => (m.who ? [m.who] : []))])) { const q = alive(w, id); if (!q || q.being || q.visitor && !q.alive) continue; const v = bond(w, p, q) + (id === s.dear ? 0.15 : 0) - (q.island !== p.island ? 0.5 : 0); if (v > most) { most = v; mate = q; } } if (mate || !s.want) s.dear = mate?.id;
  // It has not met them for days. A dog or a cat goes and looks.
  if (mate && s.seen && !s.want && w.now - s.seen.t > 1.5 * DAY && (p.being!.kind === 'dog' || p.being!.kind === 'cat') && n.wonder + n.herd + n.nerve > 0 && mate.island === p.island) { const home = w.store.t.structure.get(mate.home ?? '')?.pos; s.want = seeks(w, mate, home ?? [s.seen.x, 0, s.seen.z]); }
  if (!s.want && s.old && !p.being!.led && !isWild(p) && !p.riding) { const pull = 0.35 * n.will + 0.25 * n.wit - 0.35 * n.wonder + 0.15 * n.nerve + 0.35 * chance(w.seed, p.id, s.old.t, 'back'), far = Math.hypot(s.old.x - at[0], s.old.z - at[2]); if (pull > 0.38 && far > 60 && far < 2600) s.want = { k: 'home', at: [s.old.x, s.old.z], t: w.now, untilT: w.now + 3 * DAY }; }
  w.touch(p);
}
const seeks = (w: World, q: Person, at: Vec3): Want => ({ k: 'seek', who: q.id, ...(q.being ? {} : { as: q.name }), at: [Math.round(at[0]), Math.round(at[2])], t: w.now, untilT: w.now + DAY });

// ---------------------------------------------------------------- what others do to it
const FELT: Record<string, [TraceKind, number]> = { fed: ['fed', 0.35], stroked: ['stroked', 0.4], milked: ['milked', 0.3], shorn: ['shorn', 0.35], caught: ['caught', 0.5], given: ['given', 0.6], hit: ['hit', 0.9], ate: ['fed', 0.2] };
/** Somebody grown may be butted or nipped for it. Whoever is under thirteen never is, whatever they do. */
export const mayNip = (w: World, q: Person): boolean => !q.being && w.age(q) >= 13;
if (ANIMALS.on) {
  KNOWN.felt = (w, p, q, by, why) => {
    const f = why ? FELT[why] : undefined; if (!f || q.being && !q.being.was) return; if (strange(q)) mark(w, p, 'strange', 0.4, { who: q });
    // Hunger that somebody stills goes deeper than a full crib.
    mark(w, p, f[0], f[1] + (f[0] === 'fed' ? 0.4 * clamp(1 - p.body.food / 100, 0, 1) : 0), { who: q, at: w.at(p) }); if (f[0] === 'fed' && why === 'fed') mark(w, p, 'food', 0.3, { at: w.at(p) }); void by;
  };
  KNOWN.scared = (w, p, from) => { let q: Person | undefined, d = 3; for (const x of w.living()) { if (x === p || x.being && !x.being.form || w.hidden(x)) continue; const l = dist2(w.at(x), from); if (l < d) { d = l; q = x; } } const s = selfOf(w, p); mark(w, p, 'scared', clamp(0.35 - 0.2 * s.n.nerve, 0.12, 0.6), { who: q, ...(q ? {} : { at: from }) }); if (p.body.vitality < 60) mark(w, p, 'hurt', 0.9, { at: w.at(p) }); s.at = undefined; };
  KNOWN.born = (w, q, p) => { const s = selfOf(w, p); q.being!.self = undefined; const kin = selfOf(w, q); mark(w, p, 'young', 0.75, { who: q, at: w.at(p) }); if (s.pal === undefined && s.n.herd > 0) s.pal = q.id; kin.pal = p.id; for (const x of w.beings()) if (x !== q && x.parents[0] === p.id && w.now - x.bornT < DAY) { mark(w, q, 'grew', 0.7, { who: x }); mark(w, x, 'grew', 0.7, { who: q }); } };
  KNOWN.moves = (w, p) => { const s = selfOf(w, p), h = p.being!.home; if (s.want?.k !== 'home') s.old = { x: h[0], z: h[2], t: w.now }; s.at = undefined; };
  KNOWN.half = half; KNOWN.bed = (w, p) => { const s = selfOf(w, p), h = p.being!.home; return [h[0] + s.bed[0], h[2] + s.bed[1]]; };
}
export { BEASTS };
