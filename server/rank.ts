// Where somebody stands among others, and what of it can be seen: what they hold, whom they serve, what they are known for, whom they were born to.
// Standing is never a number a person could read. It shows in dress, in how others greet, in who sits where and eats what.
import { DAY, type Id } from '../shared/units.ts';
import type { PersonRef, SocietyBond, SocietyPlace, SocietyView, Standing } from '../shared/api.ts';
import type { Look } from '../shared/scene.ts';
import type { EventRecord, Person } from './state.ts';
import type { World } from './world.ts';
import type { Occupation } from './routine.ts';
import type { Bond } from './bonds.ts';
import { ESTATE, acres, bequeath, entrusted, estates, fedBy, heldBy, houseStore, mayReap, measure, shares, worth } from './estate.ts';
import { BONDS, PACTS, accounts, bondsOf, fame, share, sworn } from './bonds.ts';
import { CROWN, LAWS, RULES, TITLES, crownOf, isLord, offend, rule, ruling, seatOf, succeed, support } from './crown.ts';
import './rights.ts';
import { SEATS, wallsKnown } from './seats.ts';
import { titleOf } from './peoples.ts';
import { cap, offerable } from './verbs.ts';
import { conduct } from './life.ts';
import { RANK } from './society.ts';
import { weightOf } from './wits.ts';
import { clamp } from './util.ts';

let arranged = false;
/** Called when a world is opened. Nothing in the world is changed by it. Gives the habits that belong to it. */
export function arrange(): Occupation[] {
  if (!RANK.on || arranged) return []; arranged = true; TITLES.of = titleOf; conduct.shares = shares; conduct.mayReap = mayReap; conduct.rulerFor = (w, p) => { const c = crownOf(w, p.island); return c && (c.stands[p.id] ?? 0) >= 0 ? ruling(w, c) : undefined; }; conduct.seated = (w, p) => seatOf(w, p)?.s.title; const before = conduct.whose; if (before) conduct.whose = (w, p, t) => (entrusted(w, p, t) || t.owner && fedBy(w, p, w.person(t.owner) ?? p) ? [] : before(w, p, t));
  offerable(PACTS, 'With "serve" you ask to work for their house, with "hire" you offer them a place in yours. With "tenancy" you ask for ground of theirs to work, with "lease" you offer them yours, for a share. With "oath" you offer to stand by them with arms, with "retain" you ask them to stand by you. With "borrow" you ask for food to pay back later, with "lend" you offer it. With "relief" you ask to be let off a part of what you owe. Amount is the portions, or the share between 0 and 1.');
  return [...ESTATE, ...BONDS, ...CROWN, ...SEATS];
}
/** Once a day, after everything else has been settled. */
export function reckon(w: World): void { if (!RANK.on) return; estates(w); accounts(w); rule(w); if (Math.floor(w.now / DAY) % 4 === 0) for (const p of w.humans()) if (p.fame) for (const k of ['deeds', 'craft', 'piety'] as const) p.fame[k] *= 0.96; }
/** Told of everything that enters the record. */
export function mark(w: World, e: EventRecord): void {
  if (!RANK.on) return; const p = w.person(e.people[0]);
  if (e.kind === 'person.died' && p && !p.visitor) { succeed(w, p, e.seq); bequeath(w, p, e.seq); }
  if (e.kind === 'fight.struck' || e.kind === 'person.killed' || e.kind === 'wrong.taken' || e.kind === 'land.reaped') offend(w, e);
  if (p?.alive && DEED[e.kind] && !e.veil?.[p.id]) fame(w, p, DEED[e.kind]![0], DEED[e.kind]![1]);
}
const DEED: Record<string, ['deeds' | 'craft' | 'piety', number]> = { 'person.killed': ['deeds', -3], 'wrong.taken': ['deeds', -1.5], 'alms.given': ['piety', 1], 'feast.held': ['deeds', 1.5], 'structure.finished': ['craft', 3], 'thing.made': ['craft', 0.15], 'work.written': ['craft', 1], 'care.given': ['deeds', 0.3], 'person.rescued': ['deeds', 4], 'fire.put_out': ['deeds', 1], 'prayer.said': ['piety', 0.1], 'skill.taught': ['craft', 0.3] };

export type Place = 'crown' | 'lord' | 'sworn' | 'free' | 'tenant' | 'servant' | 'poor' | 'child';
const seen = new WeakMap<Person, { t: number; k: Place }>();
/** The place somebody has among others. Looked up anew every quarter of an hour. */
export function placeOf(w: World, p: Person): Place { const o = seen.get(p); if (o && w.now >= o.t && w.now - o.t < DAY / 96) return o.k; const k = standsAs(w, p); seen.set(p, { t: w.now, k }); return k; }
function standsAs(w: World, p: Person): Place {
  if (seatOf(w, p) || household_(w, p).some((q) => seatOf(w, q)) || ofBlood(w, p)) return 'crown'; if (isLord(w, p) || household_(w, p).some((q) => isLord(w, q))) return 'lord'; if (w.age(p) < 13) return 'child'; const b = bondsOf(w, p).filter((x) => x.under === p.id); if (b.some((x) => x.as === 'arms')) return 'sworn'; if (b.some((x) => x.as === 'house')) return 'servant'; if (acres(w, p)) return 'free'; if (b.some((x) => x.as === 'land' && !x.place)) return 'tenant'; if (b.some((x) => x.as === 'debt' && x.owed > 8)) return 'poor'; /* Where the ground is still everybody's, an empty shelf at home makes nobody poor. */ return houseStore(w, p) < 3 && [...w.store.t.holding.values()].filter((h) => h.what === 'land' && h.owner && h.island === p.island).length >= 4 ? 'poor' : 'free';
}
/** Whoever has a parent or a child on a seat belongs to the crown, under whatever roof. */
const ofBlood = (w: World, p: Person): boolean => [...w.store.t.crown.values()].some((c) => c.seats.some((s) => { const q = s.until || s.how === 'shared' ? undefined : w.person(s.person); return !!q && (p.parents.includes(q.id) || q.parents.includes(p.id)); }));
const household_ = (w: World, p: Person): Person[] => (p.home ? w.humans().filter((q) => q.id !== p.id && q.home === p.home && (p.partners.includes(q.id) || p.parents.includes(q.id) || q.parents.includes(p.id))) : []);
/** From about -1 to 3: what everybody would agree on without ever putting it into numbers. */
export function esteem(w: World, p: Person): number { const at = { crown: 2, lord: 1.1, sworn: 0.7, free: 0.2, tenant: -0.1, servant: -0.25, poor: -0.45, child: 0 }[placeOf(w, p)], f = p.fame; return clamp(at + (f ? 0.02 * (f.deeds + f.craft + f.piety) : 0) + Math.min(0.4, worth(w, p) / 500) + weightOf(p), -1, 3); }

// ------------------------------------------------------------ what can be seen of it
/** What anybody sees on somebody: a crown, good cloth or patches, the badge of a house. */
export function dress(w: World, p: Person): string[] {
  if (!RANK.on || p.being || !p.alive) return []; const x = seatOf(w, p), k = placeOf(w, p), out: string[] = []; if (x?.s.crowned && !x.s.until && !w.worn(p, 'head')) out.push('wearing a crown'); if (k === 'crown' || k === 'lord') out.push('in fine cloth'); else if (k === 'poor') out.push('in patched clothes'); else if (k === 'sworn') out.push('wearing the badge of a house'); else if (k === 'servant') out.push('dressed like somebody who serves in a house'); return out;
}
/** The same for the eye. */
export function attire(w: World, p: Person, look: Look): Look { if (!RANK.on || p.being || p.visitor && !seatOf(w, p)) return look; const k = placeOf(w, p), crown = !!seatOf(w, p)?.s.crowned && !w.worn(p, 'head'), cloth = k === 'crown' || k === 'lord' ? 'fine' as const : k === 'poor' ? 'patched' as const : undefined; return crown || cloth ? { ...look, ...(crown ? { crown: true as const } : {}), ...(cloth ? { cloth } : {}) } : look; }
/** What is between two people, as the first of them knows it. */
export function between(w: World, p: Person, q: Person): string {
  if (!RANK.on || q.being || p.being) return ''; const out: string[] = [], x = seatOf(w, q); if (x && x.c.island === p.island) out.push(x.s.how === 'shared' ? `${x.s.title} here, beside the one who rules` : x.s.regent ? 'rules here for a child' : x.s.crowned ? `${x.s.title} here` : 'rules here');
  for (const b of bondsOf(w, p)) { if (b.over !== q.id && b.under !== q.id) continue; const up = b.over === q.id, n = Math.round(b.owed); if (b.as === 'arms') out.push(up ? 'you swore to stand by them with arms' : 'swore to stand by you with arms'); else if (b.as === 'house') out.push(up ? 'you serve in their house' : 'serves in your house'); else if (b.as === 'land') out.push(b.place ? (up ? 'owns the house you live in' : 'lives in a house of yours') : up ? 'you work their ground for a share' : 'works your ground for a share'); if (n >= 1) out.push(up ? `you owe them ${n} portions` : `owes you ${n} portions`); }
  return out.join(', ');
}
/** Somebody's own lot, in facts. */
export function lot(w: World, p: Person): string[] {
  if (!RANK.on || p.being || w.age(p) < 5) return []; const out: string[] = [], held = heldBy(w, p), n = held.filter((h) => h.what === 'land').length, name = (k: Id): string => { const q = w.person(k); return q ? w.nameFor(p, q) : 'somebody'; }, x = seatOf(w, p), c = crownOf(w, p.island), r = ruling(w, c);
  if (x) { out.push(x.s.how === 'shared' ? `You are ${x.s.title} here beside the one who rules.` : x.s.regent ? 'You rule here until the heir is grown.' : `You rule here${x.s.crowned ? ` as ${x.s.title}` : ''}. ${count(support(w, x.c).yes, 'grown person acknowledges', 'grown people acknowledge')} it, ${count(support(w, x.c).no, 'refuses', 'refuse')}.`); }
  else if (r && c) { out.push(`${cap(name(r.id))} rules here${c.part ? ` and asks for ${Math.round(c.part * 100)} parts in a hundred of every harvest` : ''}. You ${(c.stands[p.id] ?? 0) > 0 ? 'acknowledge it' : (c.stands[p.id] ?? 0) < 0 ? 'refuse it' : 'have not said what you think of it'}.`); }
  const laws = c && r ? LAWS.filter((k) => c.laws[k]).map((k) => RULES[k]) : []; if (laws.length) out.push(`The law here says ${laws.join(', and ')}.`);
  if (n) out.push(`You hold ${count(n, 'piece of ground', 'pieces of ground')}.`); out.push(...wallsKnown(w, p)); const store = Math.round(houseStore(w, p)); if (store >= 1 && w.age(p) >= 13) out.push(`Your household has ${count(store, 'portion of food', 'portions of food')} of its own put by.`);
  for (const b of bondsOf(w, p).slice(0, 6)) { const up = b.under === p.id, o = name(up ? b.over : b.under); if (b.as === 'arms') out.push(up ? `You swore to stand by ${o} with arms, and they owe you food and protection.` : `${cap(o)} swore to stand by you with arms, and you owe them food and protection.`); else if (b.as === 'house') out.push(up ? `You serve in the house of ${o}${b.cause === 'debt' ? ' to work off a debt' : ' for food and a roof'}. You may leave.` : `${cap(o)} serves in your house for food and a roof.`); else if (b.as === 'land') out.push(b.place ? (up ? `You live in a house of ${o} and owe them something for it every day.` : `${cap(o)} lives in a house of yours and owes you something for it every day.`) : up ? `You work ground of ${o}, and ${share(b.part)} of what it yields is theirs.` : `${cap(o)} works ground of yours, and ${share(b.part)} of what it yields is yours.`); if (b.owed >= 1) out.push(up ? `You owe ${o} ${Math.round(b.owed)} portions of food${b.dueT && b.dueT < w.now ? ', and the day for it has passed' : ''}.` : `${cap(o)} owes you ${Math.round(b.owed)} portions of food.`); }
  return out;
}
const count = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

// ------------------------------------------------------------ for the operator
export function society(w: World, ref: (id: Id) => PersonRef): SocietyView {
  const who = (k: Id | undefined): PersonRef | undefined => (k && w.person(k) ? ref(k) : undefined), places = w.store.meta.sites.flatMap((s): SocietyPlace[] => {
    const here = w.humans().filter((q) => !q.visitor && (w.store.t.structure.get(q.home ?? '')?.island ?? q.island) === s.id); if (!here.length) return []; const c = crownOf(w, s.id), r = ruling(w, c), n = c && support(w, c), main = c?.seats.find((x) => !x.until && !x.regent && x.how !== 'shared'), other = c?.seats.find((x) => !x.until && x !== main);
    const homes = new Map<string, Person[]>(); for (const q of here) homes.set(q.home ?? q.id, [...(homes.get(q.home ?? q.id) ?? []), q]);
    const holders = [...homes.values()].map((l) => { const head = [...l].sort((a, b) => worthOwn(w, b) - worthOwn(w, a) || a.bornT - b.bornT)[0]!; const all = l.flatMap((q) => heldBy(w, q)); return { person: who(head.id)!, place: placeOf(w, head), people: l.length, land: all.filter((h) => h.what === 'land').length, houses: all.filter((h) => h.what === 'house').length, works: all.filter((h) => h.what === 'work').length, store: Math.round(houseStore(w, head)), bound: l.reduce((k, q) => k + sworn(w, q.id).filter((b) => b.as !== 'debt').length, 0), worth: Math.round(l.reduce((k, q) => k + worth(w, q), 0)) }; }).sort((a, b) => b.worth - a.worth);
    const places_: Partial<Record<Place, number>> = {}; for (const q of here) { const k = placeOf(w, q); places_[k] = (places_[k] ?? 0) + 1; }
    return [{ id: s.id, label: s.label, now: measure(w, s.id), past: (w.store.meta.society?.[s.id] ?? []).map((x) => ({ t: x.t, gini: x.gini, top: x.top, living: x.living })), places: places_, holders: holders.slice(0, 14), poorest: holders.length > 14 ? holders.slice(-3) : [],
      ...(c && r && n && main ? { rule: { person: who(main.person)!, seat: main.title, how: main.how, sinceT: main.t, crowned: !!main.crowned, ...(other ? { beside: { person: who(other.person)!, seat: other.title } } : {}), part: c.part, laws: LAWS.filter((k) => c.laws[k]), yes: n.yes, no: n.no, of: n.of } } : {}),
      former: [...w.store.t.crown.values()].filter((x) => x.island === s.id).flatMap((x) => x.seats.filter((y) => y.until && !y.regent && y.how !== 'shared').map((y) => ({ person: who(y.person)!, seat: y.title, how: y.how, sinceT: y.t, untilT: y.until!, end: y.end ?? 'gone' }))).filter((x) => x.person).sort((a, b) => b.untilT - a.untilT).slice(0, 12),
      bonds: [...w.store.t.bond.values()].filter((b) => !b.end && b.island === s.id && w.person(b.over) && w.person(b.under)).sort((a, b) => b.owed - a.owed || a.t - b.t).slice(0, 60).map((b) => bondSeen(b, ref)) }];
  }); return { on: RANK.on, places };
}
const bondSeen = (b: Bond, ref: (id: Id) => PersonRef): SocietyBond => ({ as: b.place ? 'roof' : b.as, over: ref(b.over), under: ref(b.under), sinceT: b.t, part: b.part, owed: Math.round(b.owed), kept: b.kept, failed: b.failed, ...(b.dueT ? { dueT: b.dueT } : {}), ...(b.refuse ? { refuse: true } : {}) });
/** The same for one person alone, for their own page. */
export function standing(w: World, p: Person, ref: (id: Id) => PersonRef): Standing | undefined {
  if (!RANK.on || p.being || p.visitor || !p.alive) return undefined; const own = heldBy(w, p), n = (k: string): number => own.filter((h) => h.what === k).length, s = seatOf(w, p)?.s;
  return { place: placeOf(w, p), ...(s ? { seat: s.title } : {}), land: n('land'), houses: n('house'), works: n('work'), store: Math.round(houseStore(w, p)), bonds: bondsOf(w, p).filter((b) => !b.end && w.person(b.over) && w.person(b.under)).map((b) => bondSeen(b, ref)) };
}
const worthOwn = (w: World, p: Person): number => (w.age(p) >= 16 ? 1 : 0) + worth(w, p);
