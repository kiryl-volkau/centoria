// What people make of illness: the signs they see, the cause they settle on, rightly or not, lying down, looking after one another, keeping away, and what stays with them.
import { DAY, HOUR, dateOf, type Id } from '../shared/units.ts';
import type { Illness, Person } from './state.ts';
import type { World } from './world.ts';
import type { Occupation } from './routine.ts';
import { id, type Habit } from './habit.ts';
import { cap } from './verbs.ts';
import { AILMENTS, bedside, foulWell, sickness, symptoms, worst } from './illness.ts';
import { practised } from './matter.ts';
import { roof } from './crossing.ts';
import { learn } from './lore.ts';
import { dreads } from './kith.ts';
import { feel, tieOf } from './ties.ts';
import { chance, dist2 } from './util.ts';
import { BODY } from './strange-switch.ts';

const trait = (p: Person, x: RegExp): boolean => p.dispositions.some((d) => x.test(d));
const kin = (p: Person, q: Person): boolean => p.home === q.home || p.partners.includes(q.id) || q.parents.includes(p.id) || p.parents.includes(q.id) || q.caregivers.includes(p.id);
/** Whom somebody saw with the same signs before they fell ill themselves. */
const before = (w: World, p: Person): Person[] => w.humans().filter((q) => q.id !== p.id && q.island === p.island && !!p.knows[q.id] && sickness(q) > 0.12 && (q.body.ill?.[0]?.t ?? Infinity) < w.now - 4 * HOUR && dist2(w.at(q), w.at(p)) < 60);
/** What somebody believes brought it on. They have only what they could notice, so they are often wrong. Knowing about care helps. */
function guess(w: World, p: Person, i: Illness): { text: string; who?: Person } {
  const roll = (k: string): number => chance(w.seed, p.id, i.t, k), at = w.at(p), air = w.weather.at(w.now, at[0], at[2]), lately = p.body.lately, l: { text: string; who?: Person; v: number }[] = [];
  const add = (text: string, v: number, right: boolean, who?: Person): void => { l.push({ text, v: v * (0.4 + roll(text)) + (right ? 1.4 * practised(p, 'care') : 0), ...(who ? { who } : {}) }); };
  if (p.body.warmth < 50 || air.rain + air.snow > 0.1) add('the cold and the wet', 1, i.cause === 'cold'); if (lately?.food && w.now - lately.food < DAY) add('something I ate', 1.3, i.cause === 'food'); if (lately?.water && w.now - lately.water < 2 * DAY) add('the water', 1, i.cause === 'water');
  const seen = before(w, p); if (seen.length) { const q = w.person(i.from), near = q && seen.includes(q) ? q : seen.sort((a, b) => tieOf(p, a).warmth - tieOf(p, b).warmth)[0]!; add('', 0.95, near.id === i.from, near); }
  const guest = w.humans().find((q) => q.island === p.island && !!p.knows[q.id] && w.store.t.structure.get(q.home ?? '')?.island !== p.island); if (guest && trait(p, /slow to trust|timid|watchful/)) add('', 0.8, guest.id === i.from, guest);
  if (i.kind === 'festering') add('the wound', 2.2, true); if (i.kind === 'exhaustion') add('too much work', 2, true); if (trait(p, /devout/)) add('something I did wrong', 0.7, false); add('bad air', 0.6, false); add('nothing I can name', 0.55, i.kind === 'wasting');
  const g = l.sort((a, b) => b.v - a.v)[0]!; return { text: g.text, ...(g.who ? { who: g.who } : {}) };
}
bedside.fell = (w, p, i) => {
  if (w.age(p) >= 5 && !p.visitor) {
    const g = guess(w, p, i); i.guess = g.who ? g.who.id : g.text; const slight = i.kind === 'cold';
    w.remember(p, 'I fell ill. ' + (g.who ? 'I think I caught it from ' + w.nameFor(p, g.who) + '.' : g.text === 'nothing I can name' ? 'I cannot say what it came from.' : 'I think it came from ' + g.text + '.'), { salience: slight ? 0.35 : 0.7, certainty: 0.6, cues: ['ill', 'sick', ...(g.who ? [p.knows[g.who.id] ?? ''] : [g.text])] });
    if (g.who && !kin(p, g.who) && !slight && trait(p, /anger|slow to trust|fierce|stubborn|blunt/)) { feel(w, p, g.who, -0.1, 0.01, 'I fell ill after being near them'); w.store.emit({ kind: 'illness.blamed', filter: 'people', text: p.name + ' blamed ' + g.who.name + ' for falling ill', people: [p.id, g.who.id], pos: w.at(p), ...(i.seq ? { parent: i.seq } : {}) }); }
    w.interrupt(p, slight ? 'something_unfamiliar' : 'always');
  }
  if (i.kind !== 'cold') for (const q of w.humans()) if (q.id !== p.id && kin(q, p) && q.island === p.island && w.age(q) > 5 && dist2(w.at(q), w.at(p)) < 60) { const s = symptoms(p); if (s.length) w.tell(q, cap(w.nameFor(q, p)) + ' looks ill: ' + s[0] + '.'); w.remember(q, cap(w.nameFor(q, p)) + ' fell ill.', { salience: 0.55, cues: [q.knows[p.id] ?? '', 'ill', 'sick'] }); }
  note(w, p, i, 'ill');
};
bedside.rose = (w, p, i) => {
  if (i.kind !== 'cold' && w.age(p) >= 4) {
    const days = Math.max(1, Math.round((w.now - i.t) / DAY)), by = (i.by ?? []).map((x) => w.person(x)).filter((q): q is Person => !!q?.alive);
    w.remember(p, 'I was ill for ' + days + (days > 1 ? ' days' : ' day') + ' and got over it.', { salience: 0.55, cues: ['ill', 'sick'] });
    for (const q of by.slice(0, 2)) { w.remember(p, cap(w.nameFor(p, q)) + ' looked after me when I was ill.', { salience: 0.75, cues: [p.knows[q.id] ?? '', 'ill', 'care'] }); feel(w, p, q, 0.14, 0.08, 'They looked after me when I was ill'); w.remember(q, cap(w.nameFor(q, p)) + ' is well again' + (i.cure === 'better' ? '. The herbs helped.' : i.cure === 'worse' ? ', though the herbs only made it worse.' : i.cure === 'nothing' ? '. The herbs made no difference.' : '.'), { salience: 0.5, certainty: 0.7, cues: [q.knows[p.id] ?? '', 'herbs', 'ill'] }); }
  }
  note(w, p, i, 'over');
};

// ------------------------------------------------------------ when many are ill at once
interface Wave { t: number; ill: Set<Id>; kind: Illness['kind'] }
const waves = new WeakMap<World, Map<string, Wave>>();
const LONG: Partial<Record<Illness['kind'], string>> = { fever: 'a fever', spots: 'the spotted fever', flux: 'a sickness of the belly' };
/** Keeps count while something goes round. When nobody has it any more, those who were there know how it was, and the old tell it. */
function note(w: World, p: Person, i: Illness, what: 'ill' | 'over'): void {
  if (!LONG[i.kind]) return; const all = waves.get(w) ?? waves.set(w, new Map()).get(w)!, key = p.island + ' ' + i.kind, o = all.get(key) ?? { t: w.now, ill: new Set<Id>(), kind: i.kind }; if (what === 'ill' && w.now - o.t > 12 * DAY && !w.humans().some((q) => q.id !== p.id && q.island === p.island && q.body.ill?.some((x) => x.kind === i.kind))) { o.t = w.now; o.ill.clear(); } all.set(key, o); if (what === 'ill') { o.ill.add(p.id); return; }
  if (w.humans().some((q) => q.id !== p.id && q.island === p.island && q.body.ill?.some((x) => x.kind === i.kind))) return; all.delete(key); if (o.ill.size < 5) return;
  const site = w.store.meta.sites.find((s) => s.id === p.island), dead = [...o.ill].filter((x) => { const q = w.person(x); return q && !q.alive && q.causeOfDeath && [AILMENTS[i.kind].name, AILMENTS.lungs.name].includes(q.causeOfDeath); }).length, year = dateOf(o.t, w.store.meta.calendar).year, tail = o.ill.size + ' fell ill and ' + (dead ? dead + ' died' : 'nobody died') + '.', name = LONG[i.kind]!;
  w.store.emit({ kind: 'illness.wave', filter: 'health', text: cap(name) + ' went round ' + (site?.label ?? 'the island') + '. ' + tail, people: [...o.ill], pos: w.at(p), site: p.island });
  const there = w.humans().filter((q) => q.island === p.island && w.age(q) > 7); for (const q of there) w.remember(q, cap(name) + ' went round here. ' + tail, { salience: dead ? 0.85 : 0.6, cues: ['ill', 'sick', 'fever'] });
  if (dead > 1) { const core = 'In the year ' + year + ' ' + name + ' went round ' + (site?.label ?? 'here') + '. ' + tail; for (const q of there.sort((a, b) => a.bornT - b.bornT).slice(0, 3)) learn(w, q, { of: 'tale', key: 'illness ' + p.island + ' ' + Math.floor(o.t / DAY), core, hops: 0 }, core, { source: 'lived', certainty: 0.95, salience: 0.85, cues: ['ill', 'fever'] }); }
}

/** Whether somebody would rather not come near a person who shows signs. Those of one house and healers seldom mind. */
export function keepsAway(w: World, p: Person, q: Person): boolean {
  if (q.other && BODY.shuns?.(w, p, q) || dreads(w, p, q)) return true;
  const i = worst(q); if (!i || i.v < 0.15 || !symptoms(q).length || kin(p, q) || p.trade === 'healer') return false; const blames = p.body.ill?.some((x) => x.guess === q.id);
  return blames || chance(w.seed, p.id, q.id, Math.floor(w.now / DAY), 'shy') < (trait(p, /timid|watchful|careful|slow to trust/) ? 0.75 : trait(p, /merciful|generous|fearless/) ? 0.1 : 0.4) * (i.v > 0.4 ? 1.2 : 0.7);
}
/** Ill enough that others think they should be in bed. */
export const bedridden = (p: Person): boolean => sickness(p) > 0.33;

export const SICKBED: Occupation[] = [
  { name: 'lying ill', means: 'lie down and stay in bed until it passes', as: 'lying ill', minutes: 150, listed: true,
    pull(w, p, c) { const v = sickness(p); if (v < 0.22 || p.riding || p.visitor) return 0; return (v > 0.6 ? 14 : v > 0.33 ? 6 : 1.2) * (trait(p, /stubborn|restless|proud|fierce/) ? 0.55 : 1) * (c.age < 14 ? 1.4 : 1); },
    lay(w, p) {
      if (sickness(p) < 0.15) return null; const lie = (min: number): Habit => ({ verb: 'wait', minutes: min, anim: 'sleep', as: 'lying ill', settled: true, gain: { stress: -2 } }) as Habit; if (p.posture === 'lie') return [lie(12 + 18 * chance(p.id, w.now, 'lie'))];
      const house = roof(w, p), bed = w.thing(p.bed), own = bed && !bed.held && w.space.insideOf(bed.pos[0], bed.pos[2])?.id === house && !w.living().some((q) => q.id !== p.id && q.seat === bed.id) ? bed : house ? [...w.around(w.store.t.structure.get(house)!.pos, 6)].find((t) => t.model === 'bed' && w.space.insideOf(t.pos[0], t.pos[2])?.id === house && !w.living().some((q) => q.seat === t.id)) : undefined;
      if (own) return [{ verb: 'lie_down', target: id(own.id) }, lie(15)]; if (house && p.inside !== house) return [{ verb: 'go', target: id(house) }, { verb: 'lie_down' }, lie(15)]; return [{ verb: 'lie_down' }, lie(15)];
    } },
  { name: 'cleaning the well', means: 'clear out the well, for its water is cloudy and smells', as: 'clearing out the well', minutes: 70, listed: true,
    pull(w, p, c) { if (c.age < 14 || c.h < 7 || c.h > 19 || bedridden(p) || !p.body.lately?.water || w.now - p.body.lately.water > 2 * DAY || w.humans().some((q) => q.id !== p.id && q.island === p.island && q.routine?.name === 'cleaning the well')) return 0; return foulWell(w, p) ? 2.2 * (trait(p, /careful|routine|tidy|generous|watchful/) ? 1.8 : 1) * (p.trade === 'healer' ? 1.6 : 1) : 0; },
    lay(w, p, _c, r) {
      const d = (r.data ??= {}), s = foulWell(w, p); if (!s) return null; const n = (d.dug = ((d.dug as number | undefined) ?? 0) + 1) as number; if (dist2(w.at(p), s.pos) > 3.4) return n > 4 ? null : [{ verb: 'go', target: id(s.id) }];
      if (n < 5) return [{ verb: 'wait', minutes: 8 + 6 * chance(p.id, w.now, 'well'), anim: n % 2 ? 'pull' : 'dig', as: 'clearing out the well', face: s.pos } as Habit]; s.foul = 0; s.foulT = w.now; w.store.touch('structure', s.id);
      w.happen({ kind: 'place.tidied', filter: 'work', text: p.name + ' cleared out the well', people: [p.id], pos: s.pos, site: p.island }, { sight: 35, tell: (q) => (q.id === p.id ? null : cap(w.nameFor(q, p)) + ' has cleared out the well.'), salience: 0.4, cues: ['well', 'water'] }); w.remember(p, 'I cleared out the well. The water had gone bad.', { salience: 0.6, cues: ['well', 'water'] }); return null;
    } },
];
