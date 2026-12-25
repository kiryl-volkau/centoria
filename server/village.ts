// What outlives a single life in a village: trades and offices that somebody takes up again, apprentices, and houses that do not stay empty.
import { DAY, type Id } from '../shared/units.ts';
import type { Group, Person, Structure } from './state.ts';
import type { World } from './world.ts';
import { tieOf } from './ties.ts';
import { ARTS } from './arts.ts';
import { chance, clamp, hash } from './util.ts';
import { isHome } from '../shared/house.ts';

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** The hand each trade asks for first, then what helps. */
const HANDS: Record<string, string[]> = {
  gardener: ['growing'], woodcutter: ['timber'], carpenter: ['joining', 'timber'], weaver: ['weaving'], cook: ['cooking'], healer: ['care'], teacher: ['teaching', 'writing'], fisher: ['fishing'], potter: ['shaping'], smith: ['smithing'], herder: ['herding', 'care'],
  'keeper of records': ['writing', 'reckoning'], 'clock keeper': ['measuring', 'smithing'], mender: ['joining', 'weaving'], storyteller: ['music', 'writing'], priest: ['writing', 'care', 'teaching'], guard: ['fighting'], hunter: ['fighting', 'timber'],
};
const NATURE: Record<string, RegExp> = { priest: /devout|patient|gentle|merciful/, guard: /stern|fearless|watchful|quick to anger|stubborn/, healer: /gentle|merciful|patient|easily moved/, teacher: /patient|curious|talkative/, storyteller: /talkative|laugh|moved/, smith: /careful|proud|stubborn/, 'keeper of records': /routine|private|careful/, 'clock keeper': /routine|careful|curious/ };
/** What a village misses most when nobody does it. */
const FIRST = ['healer', 'cook', 'gardener', 'priest', 'smith', 'teacher', 'fisher', 'guard', 'carpenter', 'weaver', 'woodcutter', 'potter', 'herder'];
export const handOf = (trade: string): string => HANDS[trade]?.[0] ?? 'care';
const bent = (w: World, p: Person, trade: string): number => HANDS[trade] ? HANDS[trade]!.reduce((n, s, i) => n + Math.min(40, p.skills[s] ?? 0) * (i ? 0.4 : 1), 0) + (NATURE[trade] && p.dispositions.some((d) => NATURE[trade]!.test(d)) ? 14 : 0) + (p.parents.some((x) => w.person(x)?.trade === trade) ? 12 : 0) + 7 * ARTS.filter((a) => a.key !== 'letters' && a.trades.includes(trade) && p.arts?.[a.key]).length + 10 * chance(w.seed, p.id, trade, 'calling') : 0;
const folk = (w: World, site: Id): Person[] => w.humans().filter((q) => q.island === site && (!q.home || w.store.t.structure.get(q.home)?.island === site));

/** Whom a young person watches at work: their own people first, then whoever is getting old in a trade that nobody else knows. */
export function masterOf(w: World, p: Person): Person | undefined {
  const all = folk(w, p.island), week = Math.floor(w.now / (4 * DAY)); let best: Person | undefined, top = -Infinity;
  for (const q of all) { if (!q.trade || q.id === p.id || !HANDS[q.trade] || w.age(q) < 18) continue; const alone = !all.some((x) => x.id !== q.id && x.trade === q.trade), s = (p.parents.includes(q.id) || p.home === q.home ? 1.4 : 0) + (alone ? 0.6 : 0) + clamp((w.age(q) - 45) / 25, 0, 1) + tieOf(p, q).warmth + (NATURE[q.trade] && p.dispositions.some((d) => NATURE[q.trade!]!.test(d)) ? 0.8 : 0) + 1.2 * chance(p.id, q.id, week, 'master'); if (s > top) { top = s; best = q; } }
  return best;
}

const days = new WeakMap<World, number>();
/** Once a day somebody may grow into a trade or an office that has stood empty. Nobody is told to: it is what they are found doing and asked for. */
export function heirs(w: World): void {
  const day = Math.floor(w.now / DAY); if (days.get(w) === day) return; days.set(w, day);
  for (const site of w.store.meta.sites) {
    const all = folk(w, site.id); if (all.length < 3) continue; const held = new Map<string, number>(); for (const q of all) if (q.trade && w.age(q) < 76) held.set(q.trade, (held.get(q.trade) ?? 0) + 1);
    const known = new Set<string>(); for (const q of w.store.t.person.values()) if (q.trade && !q.being && !q.visitor && HANDS[q.trade] && (q.island === site.id || w.store.t.structure.get(q.home ?? '')?.island === site.id)) known.add(q.trade); if (all.length > 5) for (const k of FIRST.slice(0, 3)) known.add(k);
    const empty = [...known].filter((k) => !held.has(k)).sort((a, b) => (FIRST.indexOf(a) + 1 || 99) - (FIRST.indexOf(b) + 1 || 99)), free = all.filter((q) => w.age(q) >= 17 && w.age(q) < 66 && (!q.trade || (held.get(q.trade) ?? 0) > 1));
    const take = (q: Person, trade: string): void => { const old = q.trade; q.trade = trade; w.touch(q); w.remember(q, 'People have begun to come to me when they need a ' + trade + '.', { salience: 0.75, cues: [trade] }); w.store.emit({ kind: 'trade.taken', filter: 'people', text: q.name + ' became known as a ' + trade + (old ? ', no longer as a ' + old : ''), people: [q.id], pos: w.at(q), site: site.id }); };
    let done = false; for (const trade of empty) { const best = free.filter((q) => !q.trade || FIRST.indexOf(trade) >= 0 && FIRST.indexOf(trade) < 9).sort((a, b) => bent(w, b, trade) - (b.trade ? 25 : 0) - bent(w, a, trade) + (a.trade ? 25 : 0))[0]; if (best) { take(best, trade); done = true; break; } }
    if (!done) { const q = all.find((x) => !x.trade && w.age(x) >= 20 && w.age(x) < 60); if (q) { const trade = Object.keys(HANDS).filter((k) => known.has(k)).sort((a, b) => bent(w, q, b) - 9 * (held.get(b) ?? 0) - bent(w, q, a) + 9 * (held.get(a) ?? 0))[0]; if (trade) take(q, trade); } }
    for (const g of w.store.t.group.values()) {
      if (g.island !== site.id) continue; const now = g.members.filter((m) => !m.untilT && w.person(m.person)?.alive);
      for (const last of g.members) {
        if (!last.office || now.some((m) => m.office === last.office)) continue; const trusted = (q: Person): number => all.reduce((n, x) => n + (x.id === q.id ? 0 : tieOf(x, q).warmth), 0) / all.length + clamp(w.age(q) / 90, 0, 0.6) + (q.dispositions.includes('ambitious') ? 0.2 : 0) + (last.person && q.parents.includes(last.person) ? 0.25 : 0);
        const inside = now.map((m) => w.person(m.person)!).filter((q) => w.age(q) >= 22 && q.island === site.id && !now.find((m) => m.person === q.id)?.office), next = (inside.length ? inside : !g.public ? [] : all.filter((q) => w.age(q) >= 25 && !now.some((m) => m.person === q.id))).sort((a, b) => trusted(b) - trusted(a))[0]; if (!next) continue;
        const m = g.members.find((x) => x.person === next.id && !x.untilT); if (m) m.office = last.office; else g.members.push({ person: next.id, office: last.office, sinceT: w.now }); now.push(g.members.find((x) => x.person === next.id && !x.untilT)!); w.store.touch('group', g.id);
        w.remember(next, 'I am ' + last.office + ' of ' + g.name + ' now.', { salience: 0.9, cues: [last.office, g.name] }); w.store.emit({ kind: 'office.taken', filter: 'people', text: next.name + ' became ' + last.office + ' of ' + g.name, people: [next.id], pos: w.at(next), site: site.id }); break;
      }
      // A circle with hardly anybody left finds young members again.
      if (now.length < 3 && g.public && hash(g.id, day) % 4 === 0) { const q = all.filter((x) => w.age(x) >= 18 && !now.some((m) => m.person === x.id)).sort((a, b) => hash(g.id, a.id) - hash(g.id, b.id))[0]; if (q) { g.members.push({ person: q.id, sinceT: w.now }); w.store.touch('group', g.id); w.remember(q, 'I belong to ' + g.name + ' now.', { salience: 0.7, cues: [g.name] }); w.store.emit({ kind: 'group.joined', filter: 'people', text: q.name + ' joined ' + g.name, people: [q.id], pos: w.at(q), site: site.id }); } }
      if (!g.public && now.length < 3 && hash(g.id, day) % 4 === 0) ask(w, g, now.map((m) => w.person(m.person)!).filter((q) => q.island === site.id && w.age(q) >= 20), all, day);
    }
  }
}

/** Into a closed circle nobody grows by themselves. One of its people asks somebody they trust, and what it is about they hear from that one or not at all. Once the last member is gone, only somebody who came upon what it kept can take it up again. */
function ask(w: World, g: Group, circle: Person[], all: Person[], day: number): void {
  const join = (q: Person, by?: Person): void => { g.members.push({ person: q.id, sinceT: w.now }); w.store.touch('group', g.id); w.remember(q, by ? cap(w.nameFor(q, by)) + ' asked me whether I can keep something to myself, and took me into ' + g.name + '.' : 'Nobody is left of ' + g.name + '. What they kept, I keep now.', { salience: 0.85, cues: [g.name, ...(by ? [w.nameFor(q, by)] : [])] }); if (by) w.remember(by, 'I took ' + w.nameFor(by, q) + ' into ' + g.name + '.', { salience: 0.75, cues: [g.name, w.nameFor(by, q)] }); w.store.emit({ kind: 'group.joined', filter: 'people', text: q.name + ' joined ' + g.name + (by ? ', asked by ' + by.name : ' after everybody in it had died'), people: [q.id, ...(by ? [by.id] : [])], pos: w.at(q), site: g.island }); };
  const new_ = all.filter((x) => w.age(x) >= 18 && w.age(x) < 62 && !g.members.some((m) => m.person === x.id)); if (!g.members.some((m) => !m.untilT && w.person(m.person)?.alive)) { const q = new_.find((x) => w.store.recall.get(x.id)?.some((m) => m.kept?.of === g.id)); if (q && chance(g.id, q.id, day, 'again') < 0.12) join(q); return; }
  const by = circle.sort((a, b) => hash(g.id, a.id, day) - hash(g.id, b.id, day))[0], trust = (x: Person): number => tieOf(by!, x).warmth + 0.6 * tieOf(by!, x).closeness + (x.dispositions.some((d) => /private|patient|careful|routine/.test(d)) ? 0.3 : 0) - (x.dispositions.some((d) => /talkative/.test(d)) ? 0.3 : 0) + (x.parents.includes(by!.id) ? 0.2 : 0); if (!by) return; const q = new_.sort((a, b) => trust(b) - trust(a))[0]; if (q && trust(q) > 0.15) join(q, by);
}

/** Houses nobody lives in, the nearest to the middle of the village first. */
export const emptyHomes = (w: World, site: Id): Structure[] => { const lived = new Set(w.humans().map((q) => q.home)); return [...w.store.t.structure.values()].filter((s) => s.island === site && isHome(s) && (s.built ?? 1) >= 1 && s.wear < 0.9 && !lived.has(s.id)); };
/** Why somebody would rather live elsewhere: apart from their partner, without a roof, or grown and still among many under the roof of others. */
export function restless(w: World, p: Person, beds: number): 'partner' | 'roof' | 'room' | undefined {
  const st = w.store.t.structure.get(p.home ?? ''), age = w.age(p); if (age < 18 || st && st.island !== p.island) return undefined; const mate = p.partners.map((x) => w.person(x)).find((q) => q?.alive); if (mate && mate.home !== p.home && mate.island === p.island && mate.home && p.id > mate.id) return 'partner';
  if (!st || st.wear >= 0.9) return 'roof'; const all = w.humans().filter((q) => q.home === st.id), elder = all.some((q) => q.id !== p.id && !p.partners.includes(q.id) && w.age(q) > age + 10); return elder && (all.length > beds && !mate || !!mate && p.id < mate.id) ? 'room' : undefined;
}
