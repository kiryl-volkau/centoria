// An ability that a mind outside the world writes for one person, when the owner's sign-in allows it. It is asked for in the morning of the day
// on which it is given and tried out on a copy of the world. When nothing good has come by the evening, the stock gives as always.
import { z } from 'zod';
import type { Minds } from '../shared/mind.ts';
import { MINUTE, type Id } from '../shared/units.ts';
import type { Person, Program } from './state.ts';
import type { World } from './world.ts';
import { roomForGreat, working, type Invented } from './boons.ts';
import { guide } from './guide.ts';
import type { RiteState } from './rite.ts';
import { soulOf } from './soul.ts';
import { DUE } from './stock.ts';
import { chance, newId } from './util.ts';
import type { Rehearsed } from './rehearsal.ts';
import { inspected, rehearse } from './wish.ts';

const Answer = z.object({
  name: z.string().min(2).max(60), can: z.string().min(4).max(200), sign: z.string().min(4).max(200), code: z.string().min(20).max(20_000), tier: z.number().int().min(0).max(3),
  aim: z.enum(['self', 'person', 'far', 'dead', 'thing', 'place', 'creature']), when: z.enum(['meal', 'thirst', 'cold', 'tired', 'hurt', 'mine', 'dark', 'worn', 'field', 'fire', 'foe', 'dead', 'home', 'idle', 'work', 'turned', 'never', 'dear', 'thing', 'try', 'sky']),
  price: z.string().max(300), tells: z.array(z.object({ what: z.string().regex(/^[a-z]{2,20}$/), text: z.string().min(4).max(200) })).max(4),
  ru: z.object({ name: z.string().max(60), can: z.string().max(240), price: z.string().max(360), tells: z.array(z.string().max(240)).max(4) }).optional(),
});
const TASK = [
  '# This time',
  'There is no wish. Somebody of this world receives an ability of their own tonight, and you make it up: one thing that nobody has yet, plain to see when it is done, and made for who this person is, or cruelly at odds with it. It can be small and homely, useful, strange or frightening. Take nothing from a book, a game or a film.',
  'It has a price that nobody knows at first and that shows by what happens: soon, or years later, each time or only now and then. When it comes due the program calls due("word"), or due("word", id) when it comes over somebody. tells has one short sentence for each such word, as the owner of the ability would see it happen, with {who} for that person. price tells the whole price for the one who keeps the records and is never told in the world. Without a price leave price and tells empty.',
  'Answer with JSON instead of the form above, all in English: name; can, which goes on from "You can" and has {you}, {your} and {yourself} for its owner; sign, what everybody sees or hears at the altar when it is given; code; tier 0 small, 1 useful, 2 strong, 3 great; aim, what it is meant for; when, the occasion on which its owner would turn to it out of habit, never for something that has to be decided each time; price; tells; ru, the same name, can, price and tells in the same order in plain Russian for the one who keeps the records, can without {you} and in the infinitive.',
  'The owner is not a visitor but lives here. Leave out asks, secret and stop. due and way are there already, do not declare them. A creature that may go for people gets way: way(), never "hunts". Nothing hurts more than two people at once.',
].join('\n');
/** What it did when it was tried out may be more than it said of itself. */
const weight = (seen: Rehearsed): number => Math.max(0, ...seen.trial.map((f) => (f.deed === 'revive' ? 3 : ['turn', 'hurt', 'call', 'raise', 'gift', 'age', 'alter', 'hand'].includes(f.deed) ? 2 : ['charm', 'move', 'weather', 'fire', 'heal', 'skill'].includes(f.deed) ? 1 : 0)));

/** What is wrong with it, or the ability when it may be given. */
async function tried(w: World, a: z.infer<typeof Answer>, most: number, program: Program, quiet: boolean): Promise<{ faults: string[] } | { made: Invented }> {
  const read = inspected(program); if ('fault' in read) return { faults: [read.fault] };
  const no: string[] = []; if (read.asks || read.stop || read.secret) no.push('asks, stop and secret have to be left out.'); if (/["'`]hunts["'`]/.test(a.code)) no.push('A creature gets way: way(), never "hunts".'); if (/\p{Script=Cyrillic}/u.test(a.name + a.can + a.sign)) no.push('Everything has to be in English.'); if (no.length) return { faults: no };
  // Tried as somebody who lives there. A visitor can be neither charmed nor turned, and whatever did that to its owner always failed.
  const seen = await rehearse(w, program, undefined, { as: 'resident', quiet }); if (seen.faults.length) return { faults: seen.broken ? ['broken'] : [...seen.faults, ...seen.log.slice(0, 3)] };
  const tier = Math.max(a.tier, weight(seen)); if (tier > most) return { faults: ['It is too strong. Nothing in it may bring back the dead, and tier is ' + most + ' at most.'] };
  if (seen.trial.some((f) => f.deed === 'hurt' && (f.n ?? 1) > 2)) return { faults: ['It hurt more than two people at once.'] };
  return { made: { name: a.name.trim(), can: a.can.trim().replace(/\.$/, ''), sign: a.sign.trim().replace(/\.$/, ''), code: program.code, hides: a.price.trim() || 'It costs nothing.', tier: tier as Invented['tier'], aim: a.aim, when: a.when, tells: Object.fromEntries(a.tells.map((x) => [x.what, x.text])), ...(a.ru ? { ru: { name: a.ru.name, can: a.ru.can, sign: '', bound: '', hides: a.ru.price || 'Это ничего не стоит.', tells: Object.fromEntries(a.tells.map((x, i) => [x.what, a.ru!.tells[i] ?? x.text])) } } : {}) } };
}
const facts = (w: World, p: Person): string => {
  const s = soulOf(w, p), taken = w.living().flatMap((q) => (q.boon ? [q.boon.name] : [])).slice(-60), craft = Object.entries(p.skills).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k]) => k);
  return JSON.stringify({ person: { age: Math.floor(w.age(p)), ...(p.trade ? { trade: p.trade } : {}), knows: craft, loves: s.loves, cannot: s.cannot, fears: s.fear, weakness: s.flaw }, fits: chance(w.seed, p.id, 'invented odds') < 0.2 ? 'cruelly at odds with who they are' : 'who they are', takenAlready: taken });
};
/** Tries at one ability, and how long the evening has to be off, in minutes of the owner's clock. */
const TRIES = 3, AHEAD = 6;
export async function inventFor(w: World, p: Person, read: Minds['read'], signal: AbortSignal = AbortSignal.timeout(20 * MINUTE), /** Long before it is needed. */ quiet = false): Promise<Invented | undefined> {
  const most = roomForGreat(w, p) ? 3 : 2, begin = facts(w, p) + '\nThe highest tier is ' + most + '.'; let user = begin;
  for (let i = 0; i < TRIES; i++) {
    const said = await read({ system: guide() + '\n' + TASK, user, schema: z.toJSONSchema(Answer), long: true }, signal); if (said === null) return undefined;
    let a: z.infer<typeof Answer>; try { a = Answer.parse(JSON.parse(said)); } catch { user = begin + '\nYour last answer was not the JSON that was asked for. Answer again, shorter.'; continue; }
    const program: Program = { id: newId('pg'), name: a.name, wish: 'the giving', owner: p.id, code: DUE + '\n' + a.code.trim(), says: [], cannot: [], madeT: w.now, uses: 0, hooks: [], faults: [] }, r = await tried(w, a, most, program, quiet); if ('made' in r) return r.made; if (r.faults[0] === 'broken') return undefined;
    user = begin + '\nYou answered:\n' + said.slice(0, 20_000) + '\nIt was tried on a copy of the world and failed:\n' + r.faults.slice(0, 5).join('\n') + '\nMend it and answer with the whole JSON again.';
  }
  return undefined;
}
/** In the morning: what was made in advance, at any pace of the world. Asks nobody and waits for nothing. */
export function prepared(w: World, m: RiteState | undefined, site: Id, ready: (w: World, p: Person) => Invented | undefined): void { for (const x of m?.open[site]?.called ?? []) { const p = w.person(x.id); if (p?.alive && !p.boon && !x.made && !x.given) { const made = ready(w, p); if (made) x.made = made; } } }
/** In the morning, for those who turned sixteen, and now and then for somebody grown. Whatever comes too late is dropped. */
export async function invent(w: World, m: RiteState | undefined, site: Id, read: Minds['read'] | undefined): Promise<void> {
  const g = m?.open[site]; if (!read || !working() || !g || (g.t - w.now) / w.speed < AHEAD * MINUTE) return; const young = g.called.filter((x) => !x.own).slice(0, 2), some = young.length ? young : chance(w.seed, site, g.t, 'invented') < 0.34 ? g.called.slice(0, 1) : [];
  try { for (const x of some) { const p = w.person(x.id); if (!p?.alive || p.boon || x.made) continue; const made = await inventFor(w, p, read); if (made && m?.open[site] === g && !x.given && g.now !== x.id && !p.boon) x.made = made; } } catch { /* The stock gives instead. */ }
}
