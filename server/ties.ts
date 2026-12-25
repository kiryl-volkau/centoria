// How people stand with one another. Each side keeps its own view and nobody sees the other's.
import type { Id } from '../shared/units.ts';
import { DAY } from '../shared/units.ts';
import type { Person, Tie } from './state.ts';
import type { World } from './world.ts';
import { swayed } from './laid.ts';
import { related } from './life.ts';
import { seek } from './soul.ts';
import { warmthOf } from './wits.ts';
import { chance, clamp } from './util.ts';
import { LOOKS, pleasing } from './looks.ts';

const kinOf = (p: Person, q: Person): boolean => p.parents.includes(q.id) || q.parents.includes(p.id) || p.caregivers.includes(q.id) || q.caregivers.includes(p.id);
/** The present feeling. Without a history it follows from household and acquaintance. */
export function tieOf(p: Person, q: Person): Tie {
  const t = p.ties?.[q.id]; if (t) return t;
  if (p.partners.includes(q.id)) return { warmth: 0.75, closeness: 0.9, t: 0 };
  if (kinOf(p, q)) return { warmth: 0.75, closeness: 0.9, t: 0 };
  if (p.parents.some((x) => q.parents.includes(x))) return { warmth: 0.5, closeness: 0.75, t: 0 };
  if (p.home && p.home === q.home) return { warmth: 0.4, closeness: 0.6, t: 0 };
  return p.knows[q.id] ? { warmth: 0.12, closeness: 0.25, t: 0 } : { warmth: 0, closeness: 0, t: 0 };
}
/** Move a feeling a little. warmth and closeness are changes. Strong feelings move slowly, bad news moves faster than good. */
export function feel(w: World, p: Person, q: Person, warmth: number, closeness = 0, note?: string): void {
  if (p.being || q.being || p.visitor || p.id === q.id || !p.alive) return;
  // What an unknown animal does is laid at nobody's door.
  if (q.guise && !q.guise.saw.includes(p.id)) return;
  if (warmth > 0) warmth *= warmthOf(q); const old = tieOf(p, q), room = warmth > 0 ? 1 - Math.max(0, old.warmth) : 1.2;
  const t: Tie = { warmth: clamp(old.warmth + warmth * room, -1, 1), closeness: clamp(old.closeness + closeness * (1 - old.closeness), 0, 1), t: w.now, ...(note ? { note: note.slice(0, 160) } : old.note ? { note: old.note } : {}) };
  (p.ties ??= {})[q.id] = t; w.touch(p);
}
/** Without contact closeness thins out. The feeling itself lasts longer. */
export function fade(w: World, p: Person): void {
  for (const [id, t] of Object.entries(p.ties ?? {})) {
    const q = w.person(id); if (!q || w.now - t.t < 2 * DAY) continue;
    if (!q.alive && !kinOf(p, q) && !p.partners.includes(id)) continue;
    if (kinOf(p, q) || p.partners.includes(id)) continue;
    t.closeness = Math.max(p.knows[id] ? 0.1 : 0, t.closeness - 0.004); t.warmth *= 0.999;
  }
}
/** Nobody lives beside somebody for long without picking up what they are called. */
export function acquaint(w: World, p: Person): void {
  if (p.being || p.visitor || w.age(p) < 3) return;
  for (const q of w.humans()) if (q.id !== p.id && !p.knows[q.id] && q.named && !q.visitor && q.island === p.island && (tieOf(p, q).closeness > 0.2 || !!p.ties?.[q.id] && [p.home, q.home].every((h) => !!h && w.store.t.structure.get(h)?.island === p.island))) { p.knows[q.id] = q.name; w.touch(p); }
}
/** Where somebody stands among all the living this person has feelings for, 0 for the nearest. In a small village everybody grows on one another, and only a few are truly close. */
export function standing(w: World, p: Person): Map<Id, number> { return new Map(Object.entries(p.ties ?? {}).filter(([id]) => w.person(id)?.alive).sort((a, b) => b[1].warmth + b[1].closeness - a[1].warmth - a[1].closeness).map(([id], i) => [id, i])); }
export function phrase(p: Person, q: Person, place = 0): string | undefined {
  const { warmth: a, closeness: c, note } = tieOf(p, q); if (c < 0.08 && Math.abs(a) < 0.08) return undefined;
  const far = kinOf(p, q) || p.partners.includes(q.id) ? 0 : place;
  const s = a > 0.15 && far >= 16 ? 'a neighbour you get on well with' : a > 0.4 && far >= 6 ? 'you like them' : a < -0.55 ? 'you cannot stand them' : a < -0.2 ? 'there is bad blood between you' : a < -0.06 ? 'you are wary of them' : a > 0.7 ? (c > 0.6 ? 'very dear to you' : 'you are very fond of them') : a > 0.4 ? (c > 0.5 ? 'close to you' : 'you like them a good deal') : a > 0.15 ? 'you get on well' : c > 0.4 ? 'you know each other well' : 'you know them a little';
  return note ? `${s}. ${note}` : s;
}
/** The wish for a child in a shared house. It comes and goes from day to day, and some never have it. */
export function longing(w: World, p: Person): Person | undefined {
  const age = w.age(p); if (age < 20 || age >= 46 || !p.partners.length || chance(w.seed, p.id, 'children') <= 0.08 || chance(w.seed, p.id, Math.floor(w.now / DAY), 'longing') >= 0.4) return undefined;
  const mate = p.partners.map((id) => w.person(id)).find((q) => q?.alive && q.bears !== p.bears); if (!mate || [...w.store.t.birth.values()].some((b) => b.bearer === p.id || b.other === p.id)) return undefined;
  return [...w.humans()].some((q) => q.parents.includes(p.id) && w.age(q) < 3) ? undefined : mate;
}
/** Whether a child is something this person wants at all just now, asked or not. */
const wishes = (w: World, p: Person): boolean => { const age = w.age(p); return age >= 20 && age < 46 && chance(w.seed, p.id, 'children') > 0.08 && ![...w.humans()].some((q) => q.parents.includes(p.id) && w.age(q) < 3); };
export const attached = (w: World, p: Person): boolean => p.partners.some((id) => w.person(id)?.alive);
/** How much one heart takes to another. Most of it is there from the start, and a long acquaintance adds to it. */
const taste = (w: World, p: Person, q: Person): number => (LOOKS.on ? 0.5 * chance(w.seed, p.id, q.id, 'drawn') + 0.5 * pleasing(w, p, q) : chance(w.seed, p.id, q.id, 'drawn')) + 1.1 * Math.max(0, tieOf(p, q).closeness - 0.4);
/** Both grown, free and of no near kin, whatever they feel. */
export const suits = (w: World, p: Person, q: Person): boolean => { const age = w.age(p); return age >= 18 && w.age(q) >= 18 && p.id !== q.id && q.alive && !q.being && !q.visitor && q.bears !== p.bears && Math.abs(w.age(q) - age) <= 14 && !attached(w, p) && !attached(w, q) && !kinOf(p, q) && !related(w, p, q); };
/** Somebody unattached, grown and of no near kin, whom this person has come to like and feels drawn to. */
export const drawnTo = (w: World, p: Person, q: Person): boolean => { if (q.bears === p.bears) return false; const t = tieOf(p, q); return t.closeness > 0.3 && t.warmth > 0.25 && taste(w, p, q) > 0.55 && suits(w, p, q); };
/** A no is remembered: two years where a household was asked for, half a year for a child. */
export const refused = (w: World, p: Person, q: Person, kind: string): boolean => { const long = (kind === 'child' ? 0.5 : 2) * w.year; for (const o of w.store.t.offer.values()) if (o.from === p.id && o.to === q.id && o.kind === kind && (o.state === 'declined' || o.state === 'lapsed') && w.now - o.t < (o.state === 'lapsed' ? DAY * 2 : long)) return true; return false; };
/** Grown, alone, and nobody at home who could ever be more than a neighbour. */
export const lonely = (w: World, p: Person): boolean => { const age = w.age(p); return age >= 18 && age < 52 && !attached(w, p) && !w.humans().some((q) => q.island === p.island && suits(w, p, q) && taste(w, p, q) > 0.45 && !refused(w, p, q, 'household')); };
/** How many children this person would like to have in a life, two to five. An emptied village makes people wish for more, a crowded one for fewer. */
const enough = (w: World, p: Person): boolean => { let own = 0, near = 0; for (const q of w.humans()) { if (q.parents.includes(p.id)) own++; if (q.island === p.island) near++; } return own >= 2 + Math.floor(4 * chance(w.seed, p.id, 'many')) + (near < 20 ? 3 : near < 30 ? 2 : near < 36 ? 1 : near > 52 ? -2 : near > 42 ? -1 : 0); };
/** What a grown person would ask today by feeling alone, when time runs too fast to think it over. */
export function yearning(w: World, p: Person): { q: Person; kind: 'child' | 'household' } | undefined {
  if (w.age(p) < 18 || p.body.food < 45 || p.body.stress > 60 || swayed(w, p)) return undefined; const mate = longing(w, p); if (mate) return enough(w, p) || refused(w, p, mate, 'child') ? undefined : { q: mate, kind: 'child' };
  if (attached(w, p) || chance(w.seed, p.id, Math.floor(w.now / DAY), 'asks') > 0.35) return undefined;
  const q = [...w.humans()].filter((x) => x.island === p.island && drawnTo(w, p, x) && !refused(w, p, x, 'household')).sort((a, b) => tieOf(p, b).warmth - tieOf(p, a).warmth)[0]; return q ? { q, kind: 'household' } : undefined;
}
/** The answer the heart gives by itself. Undefined where only a thought can tell. */
export function leaning(w: World, p: Person, from: Person, kind: string): boolean | undefined {
  if (swayed(w, p) || swayed(w, from)) return undefined; const t = tieOf(p, from); if (kind === 'child') return wishes(w, p) && !enough(w, p) && t.warmth > 0 && p.body.food > 30;
  return kind === 'household' ? !attached(w, p) && t.warmth > 0.3 && taste(w, p, from) > 0.4 : undefined;
}
/** Quiet pulls that a grown body and a long acquaintance bring by themselves. A person may ignore every one of them. */
export function stirrings(w: World, p: Person, seen: Person[]): string[] {
  const out: string[] = [], age = w.age(p); if (age < 16 || p.body.food < 20 || p.body.stress > 60) return out;
  if (!p.partners.some((id) => w.person(id)?.alive)) for (const q of seen) {
    if (drawnTo(w, p, q)) out.push(`You notice how often you look at ${w.nameFor(p, q)}.`);
  }
  const small = [...w.humans()].find((q) => !q.named && !q.visitor && q.caregivers.includes(p.id)); if (small) out.unshift(`${seen.includes(small) ? 'The child near you, ' + (small.parents.includes(p.id) ? 'your own' : 'in your care') + ',' : 'The child in your care'} still has no name. You could give it one.`);
  // A question finds out what somebody already felt. The answer stays theirs.
  for (const o of w.store.t.offer.values()) if (o.to === p.id && o.state === 'open') {
    const q = w.person(o.from); if (!q) continue; const t = tieOf(p, q), name = w.nameFor(p, q);
    if (o.kind === 'child') out.unshift(wishes(w, p) && t.warmth > 0 ? `You have wished for a child with ${name} yourself, and your heart leaps at being asked.` : 'A child is not what you long for just now.');
    else if (o.kind === 'household' && !p.partners.some((id) => w.person(id)?.alive)) out.unshift(t.warmth > 0.3 && taste(w, p, q) > 0.4 ? `You had hoped ${name} would ask you this.` : t.warmth > 0.1 ? `You like ${name}, but you had not thought of this.` : `You feel nothing of the kind for ${name}.`);
  }
  const mate = longing(w, p); if (mate) out.push(`You catch yourself thinking about having a child with ${w.nameFor(p, mate)}${seen.includes(mate) ? ', who is near you now' : ''}.`);
  return out.slice(0, 2);
}
export const friends = (w: World, p: Person, min = 0.3): Person[] => [...w.humans()].filter((q) => q.id !== p.id && q.island === p.island && tieOf(p, q).closeness >= min && tieOf(p, q).warmth > 0.05).sort((a, b) => tieOf(p, b).warmth + tieOf(p, b).closeness + seek(w, p, b) - tieOf(p, a).warmth - tieOf(p, a).closeness - seek(w, p, a));
export type { Id };
