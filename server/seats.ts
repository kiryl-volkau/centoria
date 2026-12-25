// Whose a great work is. What people raised for a common reason belongs to nobody and stands open to all, until somebody says that it is theirs.
// What comes of that is up to those who built it, to whoever holds it, and to who stands in the yard. Nothing here is due to happen.
import type { Id } from '../shared/units.ts';
import type { GreatWork, Person } from './state.ts';
import type { World } from './world.ts';
import type { Occupation } from './routine.ts';
import { id, type Habit } from './habit.ts';
import { entrust, greed, heldBy, holderOf, near, ponder, together, wait } from './estate.ts';
import { bondsOf } from './bonds.ts';
import { crownOf, isLord, ruling } from './crown.ts';
import { LINK } from './plans.ts';
import { cap } from './verbs.ts';
import { hold } from './quarrel.ts';
import { tieOf } from './ties.ts';
import { way } from './ways.ts';
import { RANK } from './society.ts';
import { DAY } from '../shared/units.ts';
import { chance, turn } from './util.ts';

const within = (g: GreatWork, x: number, z: number, out = 3): boolean => { const [a, c] = turn(x - g.x, z - g.z, -g.yaw); return Math.abs(a) < g.plan.w / 2 + out && Math.abs(c) < g.plan.d / 2 + out; };
const stands = (g: GreatWork): boolean => g.parts.some(Boolean);
/** The great work somebody stands in or right beside. */
export function workAt(w: World, p: Person): GreatWork | undefined { const a = w.at(p); let best: GreatWork | undefined; for (const g of w.store.t.raising.values()) if (stands(g) && within(g, a[0], a[2]) && (!best || g.plan.w * g.plan.d < best.plan.w * best.plan.d)) best = g; return best; }
/** Hours somebody gave to it, all kinds of labour together. */
export const gave = (g: GreatWork, p: Id): number => Object.values(g.hours[p] ?? {}).reduce((n, h) => n + (h ?? 0), 0);
/** Those alive who had a hand in it, whoever of the claimer's own house left out. */
const hands = (w: World, g: GreatWork, p: Person): Person[] => Object.keys(g.hours).map((k) => w.person(k)).filter((q): q is Person => !!q?.alive && !q.being && w.age(q) >= 13 && !together(p, q) && gave(g, q.id) > 0);
/** Whoever is there, awake, and keeps it for the one who holds it. */
export const keepers = (w: World, g: GreatWork, o: Person): Person[] => w.humans().filter((q) => w.conscious(q) && !q.asleep && w.age(q) >= 13 && within(g, w.at(q)[0], w.at(q)[2], 8) && (together(o, q) || bondsOf(w, q).some((b) => b.under === q.id && b.over === o.id && (b.as === 'arms' || b.as === 'house'))));
/** How somebody who gave their hands to it takes it that another keeps it for themselves, by feeling. */
function grants(w: World, q: Person, p: Person): number {
  const c = crownOf(w, p.island), r = ruling(w, c), b = bondsOf(w, q).some((x) => x.under === q.id && x.over === p.id && x.as !== 'debt'), s = c?.stands[q.id] ?? 0;
  return 0.5 * tieOf(q, p).warmth + 0.4 * way(q, 'order') - 0.55 * way(q, 'share') - 0.3 * Math.max(0, greed(q)) + (b ? 0.3 : 0) + (r?.id === p.id ? 0.3 * s : 0) - (q.grudges?.find((x) => x.who === p.id)?.heat ?? 0) + 0.3 * (chance(q.id, p.id, 'grants') - 0.5) - 0.3;
}
/** Somebody says before everybody that a great work is theirs. Where nobody holds it those who built it have a say, each by the hours they gave. Where somebody holds it, it takes that nobody is there to keep it for them. */
export function claimWork(w: World, p: Person, g: GreatWork): string {
  const o = holderOf(w, g.id); if (o && together(p, o)) return 'You hold it already.'; const keep = o ? keepers(w, g, o) : []; if (o && keep.length) return cap(w.nameFor(p, keep[0]!)) + (keep[0]!.id === o.id ? ' is here and holds it.' : ` is here and keeps it for ${w.nameFor(p, o)}.`);
  const built = hands(w, g, p), all = built.reduce((n, q) => n + gave(g, q.id), 0), against = built.filter((q) => grants(w, q, p) < 0), no = against.reduce((n, q) => n + gave(g, q.id), 0), people = [p.id, ...(o ? [o.id] : [])];
  if (!o && w.speed > 1 && all > 0 && no > all / 2) { w.happen({ kind: 'work.denied', filter: 'people', text: `${p.name} wanted ${g.name} for themselves, and those who had built it would not have it`, people, pos: w.at(p) }, { sight: 50, tell: (q) => `${cap(w.nameFor(q, p))} wants ${g.name} for themselves, and those who built it will not have it.`, salience: 0.6, cues: ['building', p.name] }); if (p.routine) p.routine.last['?unheld'] = w.now; return 'Those who built it will not have it.'; }
  entrust(w, g.id, p.id, o ? 'taken' : 'claimed');
  const seq = w.happen({ kind: o ? 'work.taken' : 'work.claimed', filter: 'people', text: o ? `${p.name} took ${g.name} from ${o.name}, and nobody was there to keep it` : `${p.name} claimed ${g.name} as their own`, people, pos: w.at(p) }, { sight: 60, tell: (q) => (o ? `${cap(w.nameFor(q, p))} takes ${g.name} from ${w.nameFor(q, o)}.` : `${cap(w.nameFor(q, p))} says before everybody that ${g.name} is theirs from now on.`), salience: 0.7, cues: ['building', p.name] });
  if (o) hold(w, o, p, 'taken', 0.7, 'took {r} walls and hall', seq);
  // Whoever is somewhere else hears of it. What they make of it is their own affair.
  for (const q of built) { const n = Math.round(gave(g, q.id)); if (!o && against.includes(q)) hold(w, q, p, 'share', 0.18 + 0.4 * (gave(g, q.id) / all) + 0.2 * Math.max(0, way(q, 'share')), 'kept for themselves what {s} had helped to build', seq); if (n >= 1) w.tell(q, `${cap(w.nameFor(q, p))} holds ${g.name} now. You gave ${n === 1 ? 'an hour' : n + ' hours'} of work to it.`); if (w.speed <= 1) w.need(q); }
  return 'It is yours as far as others respect it.';
}
/** Whoever holds it opens it to everybody, or somebody else does while nobody is there to keep it. */
export function openWork(w: World, p: Person, g: GreatWork): string {
  const o = holderOf(w, g.id); if (!o) return 'It belongs to nobody, and everybody may use it.'; const mine = together(p, o), keep = mine ? [] : keepers(w, g, o); if (keep.length) return `${cap(w.nameFor(p, keep[0]!))} is here and will not have it.`;
  entrust(w, g.id, undefined, mine ? 'given up' : 'taken'); const seq = w.happen({ kind: 'work.opened', filter: 'people', text: `${p.name} opened ${g.name} to everybody`, people: mine ? [p.id] : [p.id, o.id], pos: w.at(p) }, { sight: 60, tell: (q) => `${cap(w.nameFor(q, p))} says before everybody that ${g.name} belongs to all from now on.`, salience: 0.6, cues: ['building', p.name] }); if (!mine) hold(w, o, p, 'taken', 0.6, 'took {r} walls and hall', seq); return 'It belongs to everybody now.';
}
/** Whose the great works around somebody are, in facts. */
export function wallsKnown(w: World, p: Person): string[] {
  if (!RANK.on) return []; const here = workAt(w, p)?.id, out: string[] = []; for (const g of w.store.t.raising.values()) { if (g.island !== p.island || !stands(g)) continue; const n = Math.round(gave(g, p.id)), o = holderOf(w, g.id); if (g.id !== here && !n && o?.id !== p.id) continue; if (out.length < 3) out.push((o ? (o.id === p.id ? `You hold ${g.name} here.` : `${cap(w.nameFor(p, o))} holds ${g.name} here.`) : `${cap(g.name)} here belongs to nobody, and everybody may use it.`) + (n ? ` You gave ${n === 1 ? 'an hour' : n + ' hours'} of work to it.` : '')); } return out;
}

const hallFree = (w: World, island: Id): GreatWork | undefined => { for (const g of w.store.t.raising.values()) if (g.island === island && !holderOf(w, g.id) && LINK.hall?.(w, g.id)) return g; return undefined; };
export const SEATS: Occupation[] = [
  { name: 'claiming a hall', means: 'say before everybody that a great work which nobody holds is yours', as: 'speaking before everybody', minutes: 30, listed: true,
    pull(w, p, c) { const last = p.routine?.last ?? {}; if (c.age < 22 || c.h < 8 || c.h > 19.5 || c.light < 0.2 || w.now - (last['claiming a hall'] ?? -1e12) < 8 * DAY || w.now - (last['?unheld'] ?? -1e12) < 40 * DAY || !isLord(w, p) || heldBy(w, p, 'work').length) return 0; const v = 0.35 + greed(p) - 0.5 * Math.max(0, way(p, 'share')); return v > 0.15 && hallFree(w, p.island) && chance(w.seed, p.id, c.day, 'hall') < 0.2 ? 0.8 + v : 0; },
    lay(w, p, _c, r) { const d = (r.data ??= {}), g = hallFree(w, p.island), st = g && LINK.hall?.(w, g.id); if (!g || !st || d.done || ponder(w, p, r, cap(g.name) + ' here belongs to nobody. Whoever says that it is theirs and is respected holds it from then on.')) return null; if (!near(w, p, st.pos, 6) && !within(g, w.at(p)[0], w.at(p)[2])) { if (d.went) return null; d.went = 1; return [{ verb: 'go', target: id(st.id) } as Habit]; } d.done = 1; claimWork(w, p, g); return [wait(w, p, 6, 14, 'talk', 'speaking before everybody')]; } },
];
